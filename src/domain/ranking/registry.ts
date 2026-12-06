import { buchholz } from './buchholz'
import { gameDifference } from './defaultTieBreakers'
import { gamesLost } from './defaultTieBreakers'
import { gamesWon } from './defaultTieBreakers'
import { lastLoss } from './defaultTieBreakers'
import { pointDifference } from './defaultTieBreakers'
import { pointsConceded } from './defaultTieBreakers'
import { pointsScored } from './defaultTieBreakers'
import { wins } from './defaultTieBreakers'
import { headToHead } from './headToHead'
import { medianBuchholz } from './medianBuchholz'
import { opponentPerformance } from './opponentPerformance'
import { ratingTieBreaker } from './rating'
import { sonnebornBerger } from './sonnebornBerger'
import type { TieBreaker, TieBreakerId } from './types'

// Append-only: one import line and one entry line per tie-breaker.
export const tieBreakers: Partial<Record<TieBreakerId, TieBreaker>> = {
  lastLoss,
  gamesWon,
  gamesLost,
  pointsScored,
  pointsConceded,
  buchholz,
  medianBuchholz,
  opponentPerformance,
  headToHead,
  gameDifference,
  pointDifference,
  wins,
  sonnebornBerger,
  rating: ratingTieBreaker,
}

/** Exactly the ranking order of earlier versions: after the match points. */
export const DEFAULT_TIE_BREAKERS: TieBreakerId[] = [
  'lastLoss',
  'gamesWon',
  'gamesLost',
  'pointsScored',
  'pointsConceded',
]
