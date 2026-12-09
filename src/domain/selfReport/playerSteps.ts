import type {
  MatchReport,
  MatchSide,
  ReportAction,
  ReportEntry,
  ReportState,
  ReportSubmission,
} from '../types'
import { log, notifyOrganiser, notifyPlayers, player } from './effects'
import { isSameEntry, isValidEntry, withEntry } from './entry'
import { MAX_SUPERSEDED_SUBMISSIONS } from './limits'
import type {
  OrganiserNotice,
  Pairing,
  PlayerAction,
  PlayerEvent,
  Refusal,
  Transition,
} from './machineTypes'
import { getAllPlayers, getLineups, getSidePlayers, otherSide } from './sides'

/** A player action that passed the checks which do not depend on the state of the report. */
export type Turn = {
  report: MatchReport | undefined
  event: PlayerEvent
  matchId: string
  pairing: Pairing
  side: MatchSide
  /** The canonical form of what the player sent; null when nothing usable was sent. */
  entry: ReportEntry | null
}

type Step = (turn: Turn) => Transition

export const refused = (report: MatchReport | undefined, refusal: Refusal): Transition => ({
  report,
  effects: [],
  refusal,
})

const refuseTurn = (turn: Turn, refusal: Refusal) => refused(turn.report, refusal)

const logTurn = ({ matchId, event }: Turn, action: ReportAction) =>
  log({ matchId, at: event.at, actor: player(event.participantId), action })

const toSubmission = ({ event, side }: Turn, entry: ReportEntry): ReportSubmission => ({
  side,
  by: event.participantId,
  entry,
  at: event.at,
  submissionId: event.submissionId,
})

/**
 * The same side said the same again, or changed it before it was answered. The id is recorded so
 * that the phone sees its submission arrived; the waiting time keeps running from the first one.
 */
const replaceSubmission = (
  turn: Turn,
  slot: 'first' | 'correction',
  entry: ReportEntry,
): MatchReport => {
  const { report } = turn
  const { by, submissionId, at } = report[slot]
  const superseded = [...(report.superseded ?? []), { by, submissionId }]
  return {
    ...report,
    [slot]: { ...toSubmission(turn, entry), at },
    superseded: superseded.slice(-MAX_SUPERSEDED_SUBMISSIONS),
  }
}

const toConflict = (
  turn: Turn,
  report: MatchReport,
  { action, notice }: { action: ReportAction; notice: OrganiserNotice },
): Transition => {
  const { overdueNotifiedAt: _overdue, ...kept } = report
  // The step that caused the conflict is used, so a repeat of it must be recognised as one.
  const cause = { by: turn.event.participantId, submissionId: turn.event.submissionId }
  const superseded = [...(kept.superseded ?? []), cause].slice(-MAX_SUPERSEDED_SUBMISSIONS)
  return {
    report: { ...kept, state: 'conflict', locked: true, superseded },
    effects: [
      logTurn(turn, action),
      notifyOrganiser(notice),
      notifyPlayers(getAllPlayers(turn.pairing.match), 'comeToDesk'),
    ],
  }
}

type Agreement = {
  state: 'confirmed' | 'accepted'
  action: 'confirm' | 'accept'
  notice: OrganiserNotice
  entry: ReportEntry
}

/** Both sides agree: store the result, or call the organiser when it cannot be stored. */
const agree = (turn: Turn, report: MatchReport, agreement: Agreement): Transition => {
  const { pairing } = turn
  const { state, action, notice, entry } = agreement
  const match = withEntry(pairing.match, entry)
  // The format may have changed since the values were reported.
  if (!isValidEntry(pairing, entry) || pairing.isResultBlocked(match)) {
    const conflict = toConflict(turn, report, { action: 'blocked', notice: 'resultBlocked' })
    return { ...conflict, effects: [logTurn(turn, action), ...conflict.effects] }
  }
  const { overdueNotifiedAt: _overdue, ...kept } = report
  return {
    report: { ...kept, state },
    effects: [
      { type: 'applyResult', match },
      logTurn(turn, action),
      notifyOrganiser(notice),
      notifyPlayers(getAllPlayers(match), 'resultAccepted'),
    ],
  }
}

const confirmFirst = (turn: Turn, report: MatchReport, first: ReportSubmission) =>
  agree(turn, report, {
    state: 'confirmed',
    action: 'confirm',
    notice: 'resultConfirmed',
    entry: first.entry,
  })

const acceptCorrection = (turn: Turn, report: MatchReport, correction: ReportSubmission) =>
  agree(turn, report, {
    state: 'accepted',
    action: 'accept',
    notice: 'correctionAccepted',
    entry: correction.entry,
  })

/** Nothing reported yet. */
const startReport: Step = (turn) => {
  const { entry, side, pairing } = turn
  if (!entry) {
    return refuseTurn(turn, 'invalid-entry')
  }
  return {
    report: {
      state: 'reported',
      first: toSubmission(turn, entry),
      sides: getLineups(pairing.match),
    },
    effects: [
      logTurn(turn, 'report'),
      notifyPlayers(getSidePlayers(pairing.match, otherSide(side)), 'confirmRequested'),
    ],
  }
}

/** The reporting side sends values again before the opponent answered. */
const updateOwnReport = (turn: Turn, report: MatchReport, entry: ReportEntry): Transition => {
  const { first } = report
  const next = replaceSubmission(turn, 'first', entry)
  if (isSameEntry(first.entry, entry)) {
    return { report: next, effects: [] }
  }
  const opponents = getSidePlayers(turn.pairing.match, otherSide(turn.side))
  return {
    report: next,
    effects: [logTurn(turn, 'report'), notifyPlayers(opponents, 'confirmRequested')],
  }
}

/** The opponent sends their own values instead of confirming. */
const answerWithReport = (turn: Turn, report: MatchReport, entry: ReportEntry): Transition => {
  const { first } = report
  if (isSameEntry(first.entry, entry)) {
    return confirmFirst(turn, report, first)
  }
  const { overdueNotifiedAt: _overdue, ...kept } = report
  const reporters = getSidePlayers(turn.pairing.match, first.side)
  return {
    report: { ...kept, state: 'corrected', correction: toSubmission(turn, entry) },
    effects: [logTurn(turn, 'correct'), notifyPlayers(reporters, 'correctionRequested')],
  }
}

const reportWhileReported: Step = (turn) => {
  const { report, entry, side } = turn
  if (!entry) {
    return refuseTurn(turn, 'invalid-entry')
  }
  if (side === report.first.side) {
    return updateOwnReport(turn, report, entry)
  }
  return answerWithReport(turn, report, entry)
}

const confirmWhileReported: Step = (turn) => {
  const { report, entry, side } = turn
  const { first } = report
  if (side === first.side) {
    return refuseTurn(turn, 'not-allowed')
  }
  if (!entry || !isSameEntry(first.entry, entry)) {
    return refuseTurn(turn, 'stale-entry')
  }
  return confirmFirst(turn, report, first)
}

/**
 * The correction is gone: the first values stand, so the report is a plain confirmation. The
 * correction's id stays known, so that a late copy of it is recognised.
 */
const dropCorrection = (transition: Transition, correction: ReportSubmission): Transition => {
  const { report } = transition
  if (report?.state !== 'confirmed') {
    return transition
  }
  const { correction: _correction, superseded = [], ...kept } = report
  const { by, submissionId } = correction
  const known = [...superseded, { by, submissionId }]
  return {
    ...transition,
    report: { ...kept, superseded: known.slice(-MAX_SUPERSEDED_SUBMISSIONS) },
  }
}

/**
 * The side that corrected sends values again: there is exactly one correction. Values that equal
 * the first report are no correction at all but a confirmation of it.
 */
const correctAgain = (turn: Turn, report: MatchReport, entry: ReportEntry): Transition => {
  const { first, correction } = report
  if (isSameEntry(correction.entry, entry)) {
    return { report: replaceSubmission(turn, 'correction', entry), effects: [] }
  }
  if (isSameEntry(first.entry, entry)) {
    return dropCorrection(confirmFirst(turn, report, first), correction)
  }
  return toConflict(turn, report, { action: 'correct', notice: 'conflict' })
}

/** The first side answers the correction with values instead of accept or reject. */
const reportAgainstCorrection = (
  turn: Turn,
  report: MatchReport,
  entry: ReportEntry,
): Transition => {
  const { first, correction } = report
  if (isSameEntry(correction.entry, entry)) {
    return acceptCorrection(turn, report, correction)
  }
  // Their own values again are no news, for example sent before the correction was seen.
  if (isSameEntry(first.entry, entry)) {
    return { report: replaceSubmission(turn, 'first', entry), effects: [] }
  }
  return toConflict(turn, report, { action: 'reject', notice: 'conflict' })
}

const reportWhileCorrected: Step = (turn) => {
  const { report, entry, side } = turn
  if (!entry) {
    return refuseTurn(turn, 'invalid-entry')
  }
  if (side === report.correction.side) {
    return correctAgain(turn, report, entry)
  }
  return reportAgainstCorrection(turn, report, entry)
}

const acceptWhileCorrected: Step = (turn) => {
  const { report, entry, side } = turn
  const { correction } = report
  if (side === correction.side) {
    return refuseTurn(turn, 'not-allowed')
  }
  if (!entry || !isSameEntry(correction.entry, entry)) {
    return refuseTurn(turn, 'stale-entry')
  }
  return acceptCorrection(turn, report, correction)
}

const rejectWhileCorrected: Step = (turn) => {
  const { report, entry, side } = turn
  const { correction } = report
  if (side === correction.side) {
    return refuseTurn(turn, 'not-allowed')
  }
  if (entry && !isSameEntry(correction.entry, entry)) {
    return refuseTurn(turn, 'stale-entry')
  }
  return toConflict(turn, report, { action: 'reject', notice: 'conflict' })
}

/** What players can do in which state; everything missing here is not allowed. */
export const steps: Record<ReportState | 'none', Partial<Record<PlayerAction, Step>>> = {
  none: { report: startReport },
  reported: { report: reportWhileReported, confirm: confirmWhileReported },
  corrected: {
    report: reportWhileCorrected,
    accept: acceptWhileCorrected,
    reject: rejectWhileCorrected,
  },
  open: {},
  confirmed: {},
  accepted: {},
  conflict: {},
  closed: {},
}
