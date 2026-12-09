import type { Submission } from './reportOutbox'
import type { PlayerMatch, PlayerView } from './playerView'

export const pairingKey = ({ side, names }: PlayerMatch) => JSON.stringify([side, names.a, names.b])

/** Changes whenever something happened to the report that the player should look at again. */
export const reportBasis = ({ report, lastAction }: PlayerMatch) => {
  if (!report) {
    // The last action tells a discarded report from one that never arrived.
    return JSON.stringify(['none', lastAction?.at])
  }
  return JSON.stringify([report.state, report.first?.submissionId, report.correction?.submissionId])
}

export type Verdict = 'pending' | 'delivered' | 'changed' | 'hasResult' | 'locked'

/** The own report that arrived is one this submission was meant to replace. */
const isOwnEarlierReport = (match: PlayerMatch, { replaces }: Submission) => {
  const first = match.report?.first
  if (match.report?.state !== 'reported' || !first) {
    return false
  }
  return first.side === match.side && replaces.includes(first.submissionId)
}

const isMentioned = (match: PlayerMatch, { submissionId }: Submission) =>
  match.report?.first?.submissionId === submissionId ||
  match.report?.correction?.submissionId === submissionId ||
  match.report?.recorded?.includes(submissionId) === true

/** Whether a submission still has to be sent, judged by the latest view of the tournament. */
export const judgeSubmission = (view: PlayerView, submission: Submission): Verdict => {
  const match = view.matches.find((item) => item.matchId === submission.matchId)
  // Sent for other opponents it would become a new report about the wrong match.
  if (!match || pairingKey(match) !== submission.pairing) {
    return 'changed'
  }
  if (isMentioned(match, submission)) {
    return 'delivered'
  }
  if (match.result) {
    return 'hasResult'
  }
  if (match.locked) {
    return 'locked'
  }
  if (reportBasis(match) === submission.basis || isOwnEarlierReport(match, submission)) {
    return 'pending'
  }
  return 'changed'
}
