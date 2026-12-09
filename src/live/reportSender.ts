import type { PlayerAction } from '../domain/selfReport/machineTypes'
import type { ReportEntry } from '../domain/types'
import type { PlayerApi, ReportAnswer, SendProblem, SendRefusal } from './playerApi'
import type { PlayerRegistration } from './playerSession'
import type { PlayerMatch, PlayerView } from './playerView'
import { dropReasonOf, type DropReason } from './refusalDrops'
import type { ReportOutbox, Submission } from './reportOutbox'
import { growingDelay } from './retryDelay'
import { judgeSubmission, pairingKey, reportBasis } from './submissionRules'

export type { DropReason }

export type SenderState = {
  submissions: Submission[]
  /** By match id. */
  drops: Record<string, DropReason>
}

export type SenderOptions = {
  api: Pick<PlayerApi, 'sendReport'>
  outbox: ReportOutbox
  createSubmissionId: () => string
  now: () => number
  /** Returns a function that cancels the call. */
  schedule: (callback: () => void, delayMs: number) => () => void
}

const firstRetryMs = 2_000
const maxRetryMs = 15_000
const maxReplacedIds = 10

type Choice = { kind: PlayerAction; entry?: ReportEntry }

const isSameChoice = (submission: Submission, match: PlayerMatch, { kind, entry }: Choice) =>
  submission.kind === kind &&
  submission.basis === reportBasis(match) &&
  JSON.stringify(submission.entry) === JSON.stringify(entry)

const isOwnedBy = (registration: PlayerRegistration) => (submission: Submission) =>
  submission.tournamentId === registration.tournamentId &&
  submission.participantId === registration.participantId

/** Only a refusal of this very submission counts; one of an earlier submission is history. */
const findRefusal = (view: PlayerView, { submissionId }: Submission) =>
  view.refusals.find((refusal) => refusal.submissionId === submissionId)

const isSendRefusal = (kind: ReportAnswer['kind']): kind is SendRefusal =>
  kind === 'hasResult' || kind === 'locked' || kind === 'rejected'

const afterProblem = (
  submission: Submission,
  problem: SendProblem,
  { retryAfterMs = 0, now }: { retryAfterMs?: number; now: number },
): Partial<Submission> => {
  const failures = submission.failures + 1
  const delayMs = Math.max(growingDelay(failures, firstRetryMs, maxRetryMs), retryAfterMs)
  return { problem, failures, nextTryAt: now + delayMs }
}

/**
 * Sends what a player entered and keeps sending it, under the same id, until the tournament shows
 * it or it no longer makes sense.
 */
export const createReportSender = (options: SenderOptions) => {
  const { api, outbox, createSubmissionId, now, schedule } = options
  const inFlight = new Set<string>()
  const listeners = new Set<() => void>()
  let state: SenderState = { submissions: outbox.list(), drops: {} }
  let registration: PlayerRegistration | null = null
  // Null while no open stream confirms what the tournament looks like.
  let view: PlayerView | null = null
  let cancelRetry: (() => void) | null = null

  const publish = (drops = state.drops) => {
    state = { submissions: outbox.list(), drops }
    listeners.forEach((listener) => listener())
  }

  const withoutDrop = (matchId: string) => {
    const { [matchId]: _removed, ...rest } = state.drops
    return rest
  }

  const drop = (submission: Submission, reason: DropReason) => {
    outbox.remove(submission.submissionId)
    publish({ ...state.drops, [submission.matchId]: reason })
  }

  const handleAnswer = (submissionId: string, { kind, retryAfterMs }: ReportAnswer) => {
    const submission = outbox.list().find((item) => item.submissionId === submissionId)
    // Replaced or settled while it was on its way.
    if (!submission) {
      return
    }
    if (isSendRefusal(kind)) {
      drop(submission, kind)
      return
    }
    const changes =
      kind === 'accepted'
        ? { isAccepted: true, problem: undefined, failures: 0 }
        : afterProblem(submission, kind, { retryAfterMs, now: now() })
    outbox.update(submissionId, changes)
    publish()
  }

  const send = async (owner: PlayerRegistration, submission: Submission) => {
    const { matchId, submissionId, kind, entry } = submission
    if (inFlight.has(submissionId)) {
      return
    }
    inFlight.add(submissionId)
    const answer = await api.sendReport(owner, { matchId, submissionId, kind, entry })
    inFlight.delete(submissionId)
    handleAnswer(submissionId, answer)
    planRetry()
  }

  const waitingSubmissions = () => {
    if (!registration || !view) {
      return []
    }
    // A repeat that failed is still owed, also for what the host took before.
    const owed = outbox.list().filter((item) => !item.isAccepted || item.problem)
    return owed.filter(isOwnedBy(registration))
  }

  const planRetry = () => {
    cancelRetry?.()
    cancelRetry = null
    const waiting = waitingSubmissions().filter((item) => !inFlight.has(item.submissionId))
    if (waiting.length === 0) {
      return
    }
    const nextTryAt = Math.min(...waiting.map((item) => item.nextTryAt))
    cancelRetry = schedule(retry, Math.max(0, nextTryAt - now()))
  }

  const retry = () => {
    const owner = registration
    if (!owner) {
      return
    }
    const due = waitingSubmissions().filter((item) => item.nextTryAt <= now())
    due.forEach((item) => void send(owner, item))
    planRetry()
  }

  /** Settles what the new view answers and sends the rest again. */
  const reconcile = (owner: PlayerRegistration, latest: PlayerView) => {
    for (const submission of outbox.list().filter(isOwnedBy(owner))) {
      const verdict = judgeSubmission(latest, submission)
      // A submission the tournament shows was used, whatever else the organiser's app said to it.
      const refusal = verdict === 'delivered' ? undefined : findRefusal(latest, submission)
      if (refusal) {
        // Also for what the host has taken: the organiser's app refused it afterwards.
        drop(submission, dropReasonOf(refusal.reason))
        continue
      }
      if (verdict === 'pending') {
        // The host asked for patience; everything else is worth sending right away.
        if (submission.problem !== 'tooMany') {
          void send(owner, submission)
        }
        continue
      }
      // What the host has taken is explained by the new state of the match itself.
      if (verdict === 'delivered' || submission.isAccepted) {
        outbox.remove(submission.submissionId)
        publish()
        continue
      }
      drop(submission, verdict)
    }
  }

  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /** Call with a null view while the connection is interrupted. */
    setView: (owner: PlayerRegistration | null, latest: PlayerView | null) => {
      const isNews = latest !== view
      registration = owner
      view = latest
      if (owner && latest && isNews) {
        reconcile(owner, latest)
      }
      // Another tab may have settled something in the shared outbox.
      if (isNews) {
        publish()
      }
      planRetry()
    },
    /** Reads the outbox again after another tab changed it. */
    refresh: () => {
      publish()
      planRetry()
    },
    /** Replaces whatever was waiting for this match. A second tap changes nothing. */
    submit: async (owner: PlayerRegistration, match: PlayerMatch, choice: Choice) => {
      const previous = outbox
        .list()
        .filter(isOwnedBy(owner))
        .find((item) => item.matchId === match.matchId)
      if (previous && isSameChoice(previous, match, choice)) {
        return
      }
      const replaced = previous ? [...previous.replaces, previous.submissionId] : []
      const submission: Submission = {
        tournamentId: owner.tournamentId,
        participantId: owner.participantId,
        matchId: match.matchId,
        submissionId: createSubmissionId(),
        ...choice,
        pairing: pairingKey(match),
        basis: reportBasis(match),
        replaces: replaced.slice(-maxReplacedIds),
        isAccepted: false,
        failures: 0,
        nextTryAt: now(),
      }
      outbox.put(submission)
      publish(withoutDrop(match.matchId))
      await send(owner, submission)
    },
    forget: (tournamentId: string) => {
      outbox.removeTournament(tournamentId)
      publish({})
    },
  }
}

export type ReportSender = ReturnType<typeof createReportSender>
