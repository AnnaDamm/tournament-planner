import { isUnknownParticipantId } from '../ids'
import { hasEnteredScore } from '../scoring/games'
import type { MatchReport } from '../types'
import { canonicalEntry, isSameEntry, isValidEntry } from './entry'
import type { MachineContext, Pairing, PlayerEvent, Refusal, Transition } from './machineTypes'
import { refused, steps, type Turn } from './playerSteps'
import { getSideOf } from './sides'

const isRecordedSubmission = ({ report, event }: Turn) =>
  [report?.first, report?.correction].some(
    (submission) =>
      submission?.by === event.participantId && submission.submissionId === event.submissionId,
  )

/** Agreeing is not recorded with an id, so its repeats are recognised by the state. */
const isRepeatedAgreement = ({ report, event, side, entry }: Turn) => {
  if (report?.state === 'confirmed') {
    if (event.type === 'confirm') {
      return side !== report.first.side
    }
    return event.type === 'report' && entry !== null && isSameEntry(report.first.entry, entry)
  }
  if (report?.state === 'accepted') {
    if (event.type === 'accept') {
      return side === report.first.side
    }
    return event.type === 'report' && entry !== null && isSameEntry(report.correction.entry, entry)
  }
  return false
}

const isRepeat = (turn: Turn) => {
  const isResentReport = turn.event.type === 'report' && isRecordedSubmission(turn)
  return isResentReport || isRepeatedAgreement(turn)
}

/** Why nobody may report on the match as it is now, or null. */
const matchRefusal = (
  report: MatchReport | undefined,
  { match, isRoundStarted }: Pairing,
): Refusal | null => {
  if (report?.locked) {
    return 'locked'
  }
  if (hasEnteredScore(match)) {
    return 'has-result'
  }
  if (!isRoundStarted) {
    return 'not-started'
  }
  if (isUnknownParticipantId(match.a) || isUnknownParticipantId(match.b)) {
    return 'sides-unknown'
  }
  return null
}

/**
 * Swapped participants keep the match id. Values from somebody who is no longer on that side must
 * not be confirmed by the new opponent, so such a report counts as not there.
 */
const isFromThisPairing = ({ first, correction }: MatchReport, { match }: Pairing) =>
  [first, correction].every(
    (submission) => !submission || getSideOf(match, submission.by) === submission.side,
  )

const currentReport = (report: MatchReport | undefined, pairing: Pairing) => {
  if (!report || report.locked || isFromThisPairing(report, pairing)) {
    return report
  }
  return undefined
}

export const reducePlayerEvent = (
  report: MatchReport | undefined,
  event: PlayerEvent,
  context: MachineContext,
): Transition => {
  const { pairing, matchId, isSelfReportingEnabled } = context
  if (!pairing) {
    return refused(report, 'unknown-match')
  }
  if (!isSelfReportingEnabled) {
    return refused(report, 'disabled')
  }
  const side = getSideOf(pairing.match, event.participantId)
  if (!side) {
    return refused(report, 'not-your-match')
  }
  const current = currentReport(report, pairing)
  const entry = canonicalEntry(pairing, event.entry)
  const isUsable = entry !== null && (event.type !== 'report' || isValidEntry(pairing, entry))
  const turn: Turn = {
    report: current,
    event,
    matchId,
    pairing,
    side,
    entry: isUsable ? entry : null,
  }
  // Before the checks of the match: after an agreement it has a result already.
  if (isRepeat(turn)) {
    return { report: current, effects: [] }
  }
  const refusal = matchRefusal(current, pairing)
  if (refusal) {
    return refused(report, refusal)
  }
  const step = steps[current?.state ?? 'none'][event.type]
  if (!step) {
    return refused(report, 'not-allowed')
  }
  const transition = step(turn)
  // A refused action changes nothing, not even an outdated report.
  return transition.refusal ? { ...transition, report } : transition
}
