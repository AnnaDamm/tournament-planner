import { getMatchGames, hasEnteredScore } from '../scoring/games'
import type { Match, MatchReport, SelfReportState, TournamentSnapshot } from '../types'
import { applyTransition } from './applyTransition'
import { withEntry } from './entry'
import { hasFinalLock } from './finalLock'
import { reduceReport } from './machine'
import { buildMachineContext } from './machineContext'
import type { MachineEvent } from './machineTypes'
import { getLineups, isFromThisPairing } from './sides'

type EventType = 'organiserResult' | 'pairingChanged'

const matchesById = (snapshot: TournamentSnapshot) =>
  new Map(snapshot.rounds.flatMap((round) => round.matches).map((match) => [match.id, match]))

/** The same text for the same result, however it is stored. */
const resultKey = (match: Match) => {
  const games = getMatchGames(match)
  const lastEntered = games.findLastIndex((game) => game.a !== '' || game.b !== '')
  const entered = games.slice(0, lastEntered + 1).map((game) => [game.a, game.b])
  return JSON.stringify([entered, match.outcome, match.walkover])
}

const sidesKey = (match: Match) => {
  const { a, b } = getLineups(match)
  return JSON.stringify([a.toSorted(), b.toSorted()])
}

const agreedEntry = (report: MatchReport) => {
  if (report.state === 'confirmed') {
    return report.first?.entry
  }
  return report.state === 'accepted' ? report.correction?.entry : undefined
}

/** Whether the change only stores what both players agreed on, which is no organiser edit. */
const storesAgreement = (report: MatchReport, previous: Match, next: Match) => {
  const entry = agreedEntry(report)
  if (!entry || hasEnteredScore(previous)) {
    return false
  }
  return resultKey(next) === resultKey(withEntry(next, entry))
}

const hasChanged = (previous: Match | undefined, next: Match) =>
  !previous || sidesKey(previous) !== sidesKey(next) || resultKey(previous) !== resultKey(next)

const eventFor = (
  report: MatchReport,
  previous: Match | undefined,
  next: Match | undefined,
): EventType | null => {
  if (!previous) {
    return null
  }
  if (!next || sidesKey(previous) !== sidesKey(next)) {
    return 'pairingChanged'
  }
  if (resultKey(previous) === resultKey(next) || storesAgreement(report, previous, next)) {
    return null
  }
  return 'organiserResult'
}

type MatchChange = { previous: Match | undefined; next: Match | undefined; at: string }

/** The section after telling the state machine how one match changed. */
const syncMatch = (
  section: SelfReportState,
  matchId: string,
  { previous, next, at, after }: MatchChange & { after: TournamentSnapshot },
) => {
  const report = section.reports[matchId]
  const type = report && eventFor(report, previous, next)
  if (!type) {
    return section
  }
  const event: MachineEvent = { type, at }
  const transition = reduceReport(report, event, buildMachineContext(after, matchId))
  return applyTransition(section, matchId, transition)
}

/**
 * Tells the state machine about the matches with a report that an edit of the organiser scored,
 * cleared, re-paired or removed. Returns the section of `after`, the same object when no report
 * is concerned.
 */
export const syncReports = (
  before: TournamentSnapshot,
  after: TournamentSnapshot,
  at: string,
): SelfReportState | undefined => {
  const section = after.selfReport
  if (!section || before.rounds === after.rounds || Object.keys(section.reports).length === 0) {
    return section
  }
  const previousMatches = matchesById(before)
  const nextMatches = matchesById(after)
  return Object.keys(section.reports).reduce((current, matchId) => {
    const previous = previousMatches.get(matchId)
    const next = nextMatches.get(matchId)
    return syncMatch(current, matchId, { previous, next, at, after })
  }, section)
}

/** The conflict as it is once the organiser's result is in the match. */
const settleConflict = (conflict: MatchReport, at: string): MatchReport => {
  if (conflict.state === 'closed') {
    return conflict
  }
  const { overdueNotifiedAt: _overdue, lockedByOrganiser: _byOrganiser, ...kept } = conflict
  return { ...kept, state: 'closed', locked: true, closedAt: at }
}

/**
 * A conflict that arrived since the action is final, so no undo may lift it. It stays only on the
 * pairing it belongs to, and it is settled when the undo brings back a score, as entering that
 * score would do.
 */
const keptConflict = (now: MatchReport | undefined, restored: Match, at: string) => {
  if (!now || !hasFinalLock(now) || !isFromThisPairing(now, restored)) {
    return undefined
  }
  return hasEnteredScore(restored) ? settleConflict(now, at) : now
}

/**
 * The report from before an undone action; a lock the organiser set since stays, and so does a
 * final conflict that arrived since (see keptConflict).
 */
const reportBefore = (
  earlier: MatchReport,
  now: MatchReport | undefined,
  { restored, at }: { restored: Match; at: string },
): MatchReport => {
  const conflict = hasFinalLock(earlier) ? undefined : keptConflict(now, restored, at)
  if (conflict) {
    return conflict
  }
  if (!now?.lockedByOrganiser || earlier.lockedByOrganiser) {
    return earlier
  }
  return { ...earlier, locked: true, lockedByOrganiser: true }
}

type Undo = {
  /** The tournament as it is, with everything received since the action. */
  current: TournamentSnapshot
  /** The tournament from before the action. */
  restored: TournamentSnapshot
  at: string
}

/**
 * The section after an undo. An undo must never lose what players sent, so every match it changes
 * back gets the report it had before the action, without telling anybody it was discarded. Only
 * reports on pairings that the undo removes are given up.
 */
export const reportsAfterUndo = ({ current, restored, at }: Undo): SelfReportState | undefined => {
  const earlierReports = restored.selfReport?.reports ?? {}
  const section = current.selfReport
  if (!section || current.rounds === restored.rounds) {
    return section
  }
  const previousMatches = matchesById(current)
  const nextMatches = matchesById(restored)
  const after = { ...restored, selfReport: section }
  const matchIds = new Set([...Object.keys(section.reports), ...Object.keys(earlierReports)])
  return [...matchIds].reduce((result, matchId) => {
    const previous = previousMatches.get(matchId)
    const next = nextMatches.get(matchId)
    const earlier = earlierReports[matchId]
    if (earlier && next && hasChanged(previous, next)) {
      const report = reportBefore(earlier, result.reports[matchId], { restored: next, at })
      return applyTransition(result, matchId, { report, effects: [] })
    }
    return syncMatch(result, matchId, { previous, next, at, after })
  }, section)
}
