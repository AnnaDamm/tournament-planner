import type { MessageKey } from '../../i18n'
import type { TieBreakerTermKey } from './types'

type TieBreakerTerms = Partial<Record<TieBreakerTermKey, MessageKey>>

export const setTieBreakerTerms: Record<TieBreakerTermKey, MessageKey> = {
  gamesWonLabel: 'tieBreakersGamesWon',
  gamesWonHelp: 'tieBreakersGamesWonHelp',
  gamesLostLabel: 'tieBreakersGamesLost',
  gamesLostHelp: 'tieBreakersGamesLostHelp',
  gameDifferenceLabel: 'tieBreakersGameDifference',
  gameDifferenceHelp: 'tieBreakersGameDifferenceHelp',
  pointsScoredHelp: 'tieBreakersPointsScoredHelp',
  pointsConcededHelp: 'tieBreakersPointsConcededHelp',
  pointDifferenceHelp: 'tieBreakersPointDifferenceHelp',
}

// Football: the goals are both the "games" and the points of a match.
export const goalTieBreakerTerms: TieBreakerTerms = {
  gamesWonLabel: 'sportsGoalsWon',
  gamesWonHelp: 'sportsGoalsWonHelp',
  gamesLostLabel: 'sportsGoalsLost',
  gamesLostHelp: 'sportsGoalsLostHelp',
  gameDifferenceLabel: 'sportsGoalsDifference',
  gameDifferenceHelp: 'sportsGoalsDifferenceHelp',
  pointsScoredHelp: 'sportsGoalsPointsScoredHelp',
  pointsConcededHelp: 'sportsGoalsPointsConcededHelp',
  pointDifferenceHelp: 'sportsGoalsPointDifferenceHelp',
}

export const mapTieBreakerTerms: TieBreakerTerms = {
  gamesWonLabel: 'sportsMapsWon',
  gamesWonHelp: 'sportsMapsWonHelp',
  gamesLostLabel: 'sportsMapsLost',
  gamesLostHelp: 'sportsMapsLostHelp',
  gameDifferenceLabel: 'sportsMapsDifference',
  gameDifferenceHelp: 'sportsMapsDifferenceHelp',
}

export const frameTieBreakerTerms: TieBreakerTerms = {
  gamesWonLabel: 'sportsFramesWon',
  gamesWonHelp: 'sportsFramesWonHelp',
  gamesLostLabel: 'sportsFramesLost',
  gamesLostHelp: 'sportsFramesLostHelp',
  gameDifferenceLabel: 'sportsFramesDifference',
  gameDifferenceHelp: 'sportsFramesDifferenceHelp',
}

export const legTieBreakerTerms: TieBreakerTerms = {
  gamesWonLabel: 'sportsLegsWon',
  gamesWonHelp: 'sportsLegsWonHelp',
  gamesLostLabel: 'sportsLegsLost',
  gamesLostHelp: 'sportsLegsLostHelp',
  gameDifferenceLabel: 'sportsLegsDifference',
  gameDifferenceHelp: 'sportsLegsDifferenceHelp',
}
