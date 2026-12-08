import { getMatchGames, hasEnteredScore } from '../scoring/games'
import type { Match, MatchReport, SelfReportState, TournamentSnapshot } from '../types'
import { applyTransition } from './applyTransition'
import { withEntry } from './entry'
import { reduceReport } from './machine'
import { buildMachineContext } from './machineContext'
import type { MachineEvent } from './machineTypes'
import { getLineups } from './sides'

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
  return Object.entries(section.reports).reduce((current, [matchId, report]) => {
    const type = eventFor(report, previousMatches.get(matchId), nextMatches.get(matchId))
    if (!type) {
      return current
    }
    const event: MachineEvent = { type, at }
    const transition = reduceReport(report, event, buildMachineContext(after, matchId))
    return applyTransition(current, matchId, transition)
  }, section)
}
