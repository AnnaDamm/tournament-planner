import type { MessageKey } from '../../i18n'
import type { ScoringRuleId, SportId } from '../idTypes'
import type { MatchFormat, ScoringSettings } from '../types'

export type { SportId }

export type TermKey =
  | 'gamesHeader'
  | 'gameScore'
  | 'gamesPlural'
  | 'winningGames'
  | 'winningGamesHelp'
  | 'defaultWinningGames'
  | 'defaultWinningGamesHelp'
  | 'gamePoints'
  | 'gamePointsHelp'
  | 'pointsHeader'
  | 'differenceHeader'
  | TieBreakerTermKey

/** Names and explanations of the tie-breakers whose wording depends on the sport. */
export type TieBreakerTermKey =
  | 'gamesWonLabel'
  | 'gamesWonHelp'
  | 'gamesLostLabel'
  | 'gamesLostHelp'
  | 'gameDifferenceLabel'
  | 'gameDifferenceHelp'
  | 'pointsScoredHelp'
  | 'pointsConcededHelp'
  | 'pointDifferenceHelp'

export type Sport = {
  id: SportId
  labelKey: MessageKey
  rules: ScoringRuleId
  defaults: Omit<ScoringSettings, 'sport'>
  terms: Record<TermKey, MessageKey>
  editable: Array<keyof MatchFormat> // which format fields the UI shows
  /** Other rules the user may choose instead of `rules` (stored in scoring.rules). */
  alternativeRules?: ScoringRuleId[]
}
