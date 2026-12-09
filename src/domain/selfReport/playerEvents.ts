import { isUnknownParticipantId } from '../ids'
import { hasEnteredScore } from '../scoring/games'
import type { MatchReport } from '../types'
import { canonicalEntry, isSameEntry, isValidEntry } from './entry'
import type { MachineContext, Pairing, PlayerEvent, Refusal, Transition } from './machineTypes'
import { refused, steps, type Turn } from './playerSteps'
import { getSideOf, isFromThisPairing } from './sides'

/** Also true for one the same participant has replaced since, or one that caused a conflict. */
const isRecordedSubmission = (report: MatchReport | undefined, event: PlayerEvent) => {
  const recorded = [report?.first, report?.correction, ...(report?.superseded ?? [])]
  return recorded.some(
    (submission) =>
      submission?.by === event.participantId && submission.submissionId === event.submissionId,
  )
}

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

/** Whether players could report on the match, leaving aside what is already reported on it. */
export const isMatchOpenForReports = (pairing: Pairing) => matchRefusal(undefined, pairing) === null

const currentReport = (report: MatchReport | undefined, pairing: Pairing) => {
  if (!report || report.locked || isFromThisPairing(report, pairing.match)) {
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
  const side = getSideOf(pairing.match, event.participantId)
  if (!side) {
    return refused(report, 'not-your-match')
  }
  // Against the stored report: a late copy must not come back after the pairing changed, and a
  // repeat of the step that locked the match is no refusal.
  if (isRecordedSubmission(report, event)) {
    return { report, effects: [] }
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
  if (isRepeatedAgreement(turn)) {
    return { report: current, effects: [] }
  }
  // After the repeats: a repeat of what is recorded is no refusal, whatever the setting is now.
  if (!isSelfReportingEnabled) {
    return refused(report, 'disabled')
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
