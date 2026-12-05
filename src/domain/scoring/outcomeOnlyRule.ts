import { getWinnerAndLoser } from './games'
import type { ScoringRules } from './types'

/** No sets, no games and no points (only wins, draws and losses count): a match is won, lost or drawn; the outcome is entered directly. */
export const outcomeOnlyRules: ScoringRules = {
  id: 'outcomeOnly',
  entry: 'outcome',
  usesGamePoints: false,
  supportsFixedGames: false,
  allowsDraw: (format) => !format.noDraws,
  isGameComplete: () => false,
  getResult: (match, format) => {
    const { outcome } = match
    if (!outcome || (outcome === 'draw' && format.noDraws)) {
      return null
    }
    return {
      outcome,
      ...getWinnerAndLoser(match, outcome),
      games: [],
      gamesA: 0,
      gamesB: 0,
      pointsA: 0,
      pointsB: 0,
    }
  },
  getWalkoverResult: (match, side) => ({
    outcome: side,
    ...getWinnerAndLoser(match, side),
    games: [],
    gamesA: 0,
    gamesB: 0,
    pointsA: 0,
    pointsB: 0,
  }),
  getMaxGameCount: () => 1,
  getVisibleGameCount: () => 1,
  getByeCredit: () => ({ gamesWon: 0, points: 0 }),
}
