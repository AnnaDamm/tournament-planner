import { getMatchGames, getOutcome, getWinnerAndLoser } from './games'
import { isNumericGame } from './gameRules'
import type { ScoringRules } from './types'

/** Football: one score line per match; a draw is possible unless the format forbids it. */
export const singleScoreRules: ScoringRules = {
  id: 'singleScore',
  entry: 'single',
  usesGamePoints: false,
  supportsFixedGames: false,
  allowsDraw: (format) => !format.noDraws,
  isGameComplete: isNumericGame,
  getGameError: (game, format) =>
    format.noDraws && isNumericGame(game) && Number(game.a) === Number(game.b)
      ? { key: 'eliminationNoDraw' }
      : null,
  getResult: (match, format) => {
    const game = getMatchGames(match).find(isNumericGame)
    if (!game) {
      return null
    }
    const a = Number(game.a)
    const b = Number(game.b)
    if (a === b && format.noDraws) {
      return null
    }
    const outcome = getOutcome(a, b)
    return {
      outcome,
      ...getWinnerAndLoser(match, outcome),
      games: [game],
      // The goals are the "games" of this rule, so the table shows one goals column.
      gamesA: a,
      gamesB: b,
      pointsA: a,
      pointsB: b,
    }
  },
  // Football-style forfeit: 3:0 for the awarded side.
  getWalkoverResult: (match, side) => ({
    outcome: side,
    ...getWinnerAndLoser(match, side),
    games: [side === 'a' ? { a: '3', b: '0' } : { a: '0', b: '3' }],
    gamesA: side === 'a' ? 3 : 0,
    gamesB: side === 'a' ? 0 : 3,
    pointsA: side === 'a' ? 3 : 0,
    pointsB: side === 'a' ? 0 : 3,
  }),
  getMaxGameCount: () => 1,
  getVisibleGameCount: () => 1,
  getByeCredit: () => ({ gamesWon: 0, points: 0 }),
}
