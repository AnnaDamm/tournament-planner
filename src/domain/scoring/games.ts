import type { GameScore, Match } from '../types'
import type { MatchResult } from './types'

/** The entered games; the legacy single score fields count as one game. */
export const getMatchGames = (match: Match): GameScore[] => {
  if (match.sets?.length) {
    return match.sets
  }
  if (match.scoreA !== '' || match.scoreB !== '') {
    return [{ a: match.scoreA, b: match.scoreB }]
  }
  return []
}

/** The outcome of a match from the wins (or goals) of both sides. */
export const getOutcome = (valueA: number, valueB: number): MatchResult['outcome'] => {
  if (valueA > valueB) {
    return 'a'
  }
  return valueB > valueA ? 'b' : 'draw'
}

/** Winner and loser of a decided match; both are null for a draw. */
export const getWinnerAndLoser = (match: Match, outcome: MatchResult['outcome']) => {
  if (outcome === 'draw') {
    return { winner: null, loser: null }
  }
  return outcome === 'a' ? { winner: match.a, loser: match.b } : { winner: match.b, loser: match.a }
}

export const hasEnteredScore = (match: Match) =>
  match.outcome !== undefined ||
  match.walkover !== undefined ||
  getMatchGames(match).some((game) => game.a.trim() !== '' || game.b.trim() !== '')
