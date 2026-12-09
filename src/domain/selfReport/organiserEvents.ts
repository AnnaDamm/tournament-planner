import { hasEnteredScore } from '../scoring/games'
import type { MatchReport, ParticipantId, ReportAction } from '../types'
import { log, notifyOrganiser, notifyPlayers, organiser, system } from './effects'
import type {
  Effect,
  MachineContext,
  OrganiserEvent,
  Pairing,
  PlayerNotice,
  SystemEvent,
  Transition,
} from './machineTypes'
import { hasFinalLock } from './finalLock'
import { getAllPlayers, getSidePlayers, isFromThisPairing, otherSide } from './sides'

type Handler<Event> = (
  report: MatchReport | undefined,
  event: Event,
  context: MachineContext,
) => Transition

const unchanged = (report: MatchReport | undefined): Transition => ({ report, effects: [] })

const logOrganiser = (context: MachineContext, at: string, action: ReportAction) =>
  log({ matchId: context.matchId, at, actor: organiser, action })

const logSystem = (context: MachineContext, at: string, action: ReportAction) =>
  log({ matchId: context.matchId, at, actor: system, action })

/** The players of the match, or those who reported when the match is gone. */
const affectedPlayers = (report: MatchReport | undefined, pairing: Pairing | undefined) => {
  if (pairing) {
    return getAllPlayers(pairing.match)
  }
  const submitters = [report?.first?.by, report?.correction?.by]
  return submitters.filter((id): id is ParticipantId => id !== undefined)
}

const notifyAffected = (to: ParticipantId[], notice: PlayerNotice): Effect[] =>
  to.length > 0 ? [notifyPlayers(to, notice)] : []

const hasFinalResult = ({ match, rules, format }: Pairing) =>
  rules.getResult(match, format) !== null

const organiserLock = { locked: true, lockedByOrganiser: true } as const

const isOnlyLock = (report: MatchReport) => report.state === 'open'

/** What stays of a report whose values are dropped: nothing but the organiser's own lock. */
const keptLockOf = (report: MatchReport): MatchReport | undefined =>
  report.lockedByOrganiser ? { state: 'open', ...organiserLock } : undefined

/**
 * Drops what players sent. Locking is a decision of its own, so the organiser's lock stays. A
 * conflict is final and cannot be discarded: the organiser has to enter the result.
 */
const discard: Handler<OrganiserEvent> = (report, { at }, context) => {
  // Players who never reported anything must not read that their report was discarded.
  if (!report?.first || hasFinalLock(report)) {
    return unchanged(report)
  }
  const players = affectedPlayers(report, context.pairing)
  return {
    report: keptLockOf(report),
    effects: [logOrganiser(context, at, 'discard'), ...notifyAffected(players, 'reportDiscarded')],
  }
}

/** The conflict the organiser resolved by entering a result, as it is when that result is gone. */
const reopenConflict = (report: MatchReport): MatchReport => {
  const { closedAt: _closedAt, ...open } = report
  return { ...open, state: 'conflict', locked: true }
}

const reopened = (report: MatchReport): Transition => ({
  report: reopenConflict(report),
  effects: [],
})

/**
 * The values belonged to the removed score; the organiser's own lock stays. A conflict stays one:
 * the organiser still has to enter a result.
 */
const removeResult: Handler<OrganiserEvent> = (report, event, context) => {
  if (!report || isOnlyLock(report)) {
    return unchanged(report)
  }
  if (hasFinalLock(report)) {
    return report.state === 'closed' ? reopened(report) : unchanged(report)
  }
  if (!report.first) {
    return { report: keptLockOf(report), effects: [] }
  }
  return discard(report, event, context)
}

/** The organiser's score closes the match, but never lifts the final lock of a conflict. */
const getLockAfterResult = (report: MatchReport, isOrganiserLock: boolean) => {
  if (hasFinalLock(report)) {
    return { locked: true } as const
  }
  return isOrganiserLock ? organiserLock : {}
}

/**
 * The organiser's score wins over everything and settles a conflict. Removing it opens the match for
 * players again. A match without a report needs none.
 */
const organiserResult: Handler<OrganiserEvent> = (report, event, context) => {
  const { pairing } = context
  if (!report) {
    return unchanged(report)
  }
  if (!pairing || !hasEnteredScore(pairing.match)) {
    return removeResult(report, event, context)
  }
  const { locked: _locked, lockedByOrganiser, overdueNotifiedAt: _overdue, ...kept } = report
  const keptLock = getLockAfterResult(report, lockedByOrganiser === true)
  const finalNotice = hasFinalResult(pairing)
    ? notifyAffected(getAllPlayers(pairing.match), 'finalResult')
    : []
  return {
    report: { ...kept, ...keptLock, state: 'closed', closedAt: event.at },
    effects: [logOrganiser(context, event.at, 'organiserResult'), ...finalNotice],
  }
}

const lock: Handler<OrganiserEvent> = (report, { at }, context) => {
  // A conflict is locked for good already.
  if (report?.lockedByOrganiser || hasFinalLock(report)) {
    return unchanged(report)
  }
  const current: MatchReport = report ?? { state: 'open' }
  return {
    report: { ...current, ...organiserLock },
    effects: [logOrganiser(context, at, 'lock')],
  }
}

const unlock: Handler<OrganiserEvent> = (report, { at }, context) => {
  if (!report?.locked || hasFinalLock(report)) {
    return unchanged(report)
  }
  const { locked: _locked, lockedByOrganiser: _byOrganiser, ...unlocked } = report
  return {
    // An open report only exists to hold the lock.
    report: report.state === 'open' ? undefined : unlocked,
    effects: [logOrganiser(context, at, 'unlock')],
  }
}

export const organiserHandlers: Record<OrganiserEvent['type'], Handler<OrganiserEvent>> = {
  organiserResult,
  discard,
  lock,
  unlock,
}

/** The submission the report waits on an answer for, if it waits for one. */
const unanswered = (report: MatchReport) => {
  if (report.state === 'reported') {
    return report.first
  }
  return report.state === 'corrected' ? report.correction : undefined
}

const isOlderThan = (since: string, now: string, minutes: number) =>
  Date.parse(now) - Date.parse(since) >= minutes * 60_000

const overdueCheck: Handler<SystemEvent> = (report, { at }, context) => {
  const { pairing, overdueMinutes, isSelfReportingEnabled } = context
  const isWatched = isSelfReportingEnabled && overdueMinutes !== undefined
  if (!isWatched || !pairing || !report || report.locked || report.overdueNotifiedAt) {
    return unchanged(report)
  }
  // Nobody of a changed pairing is to be reminded of the old one's values.
  if (!isFromThisPairing(report, pairing.match)) {
    return unchanged(report)
  }
  const waiting = unanswered(report)
  if (!waiting || hasEnteredScore(pairing.match) || !isOlderThan(waiting.at, at, overdueMinutes)) {
    return unchanged(report)
  }
  const silentPlayers = getSidePlayers(pairing.match, otherSide(waiting.side))
  return {
    report: { ...report, overdueNotifiedAt: at },
    effects: [
      logSystem(context, at, 'overdue'),
      notifyOrganiser('overdue'),
      notifyPlayers(silentPlayers, 'reminder'),
    ],
  }
}

/**
 * Only those who reported are told: after a change the match may belong to other people. The
 * organiser locked the match, not the pairing, so that lock stays while the match exists.
 */
const pairingChanged: Handler<SystemEvent> = (report, { at }, context) => {
  if (!report) {
    return unchanged(report)
  }
  const kept = context.pairing ? keptLockOf(report) : undefined
  if (kept && isOnlyLock(report)) {
    return unchanged(report)
  }
  const submitters = affectedPlayers(report, undefined)
  return {
    report: kept,
    effects: [
      logSystem(context, at, 'pairingChanged'),
      ...notifyAffected(submitters, 'organiserHandling'),
    ],
  }
}

export const systemHandlers: Record<SystemEvent['type'], Handler<SystemEvent>> = {
  overdueCheck,
  pairingChanged,
}
