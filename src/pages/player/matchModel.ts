import type { Pairing } from '../../domain/selfReport/machineTypes'
import { resolveScoringRules } from '../../domain/sports/registry'
import type { Match } from '../../domain/types'
import type {
  PlayerMatch,
  PlayerReportView,
  PlayerResult,
  PlayerScoring,
  PlayerView,
} from '../../live/playerView'

/** A match as the scoring rules read it; they do not care who the sides are. */
export const toRulesMatch = (matchId: string, values: PlayerResult = {}): Match => ({
  id: matchId,
  a: 'a',
  b: 'b',
  scoreA: values.scoreA ?? '',
  scoreB: values.scoreB ?? '',
  sets: values.sets,
  outcome: values.outcome,
  walkover: values.walkover,
})

/** The same check as the organiser's side uses for an entry. */
export const toPairing = (match: PlayerMatch, scoring: PlayerScoring): Pairing => ({
  match: toRulesMatch(match.matchId),
  isRoundStarted: match.isRoundStarted,
  format: match.format,
  rules: resolveScoringRules(scoring),
  isResultBlocked: () => false,
})

export type MatchSituation =
  | 'upcoming'
  | 'enter'
  | 'waitingForOpponent'
  | 'confirmOrCorrect'
  | 'waitingForAnswer'
  | 'acceptOrReject'
  | 'agreed'
  | 'locked'
  /** The organiser has taken over. */
  | 'organiser'
  /** The organiser has typed a part of the score. */
  | 'organiserEntering'
  | 'finished'

const situationWithResult = (match: PlayerMatch, scoring: PlayerScoring): MatchSituation => {
  const { rules, format } = toPairing(match, scoring)
  const result = rules.getResult(toRulesMatch(match.matchId, match.result), format)
  return result ? 'finished' : 'organiserEntering'
}

const situationOfReport = (match: PlayerMatch, report: PlayerReportView): MatchSituation => {
  const { state, first, correction } = report
  if (state === 'reported' && first) {
    return first.side === match.side ? 'waitingForOpponent' : 'confirmOrCorrect'
  }
  if (state === 'corrected' && correction) {
    return correction.side === match.side ? 'waitingForAnswer' : 'acceptOrReject'
  }
  if (state === 'confirmed' || state === 'accepted') {
    return 'agreed'
  }
  return 'organiser'
}

export const situationOf = (match: PlayerMatch, scoring: PlayerScoring): MatchSituation => {
  if (match.result) {
    return situationWithResult(match, scoring)
  }
  if (match.locked || match.report?.state === 'conflict') {
    return 'locked'
  }
  const { a, b } = match.names
  if (!match.isRoundStarted || a.length === 0 || b.length === 0) {
    return 'upcoming'
  }
  return match.report ? situationOfReport(match, match.report) : 'enter'
}

export const wasDiscarded = ({ report, lastAction }: PlayerMatch) =>
  !report && lastAction?.action === 'discard'

/** Running matches, the next one that has not started, and the finished ones, newest first. */
export const groupMatches = ({ matches, scoring }: PlayerView) => {
  const isFinished = (match: PlayerMatch) => situationOf(match, scoring) === 'finished'
  const open = matches.filter((match) => !isFinished(match))
  const hasBegun = (match: PlayerMatch) => match.isRoundStarted || match.result !== undefined
  return {
    current: open.filter(hasBegun),
    next: open.find((match) => !hasBegun(match)),
    past: matches.filter(isFinished).toReversed(),
  }
}
