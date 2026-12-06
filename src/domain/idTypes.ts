export type ScoringRuleId = 'sets' | 'gamesOnly' | 'singleScore' | 'outcomeOnly' | 'countdown'

export type RatingDirection = 'higherBetter' | 'lowerBetter'

export type SportId =
  'other' | 'badminton' | 'volleyball' | 'football' | 'esports' | 'snooker' | 'darts'

export type TieBreakerId =
  | 'lastLoss'
  | 'gamesWon'
  | 'gamesLost'
  | 'pointsScored'
  | 'pointsConceded'
  | 'buchholz'
  | 'medianBuchholz'
  | 'opponentPerformance'
  | 'headToHead'
  | 'gameDifference'
  | 'pointDifference'
  | 'wins'
  | 'sonnebornBerger'
  | 'rating'
