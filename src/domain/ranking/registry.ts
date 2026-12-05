import { buchholz } from './buchholz'
import { medianBuchholz } from './medianBuchholz'
import { opponentPerformance } from './opponentPerformance'
import { headToHead } from './headToHead'
import { sonnebornBerger } from './sonnebornBerger'
import {
  gameDifference,
  pointDifference,
  wins,
  gamesLost,
  gamesWon,
  lastLoss,
  pointsConceded,
  pointsScored,
} from './defaultTieBreakers'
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
}

/** Exactly the ranking order of earlier versions: after the match points. */
export const DEFAULT_TIE_BREAKERS: TieBreakerId[] = [
  'lastLoss',
  'gamesWon',
  'gamesLost',
  'pointsScored',
  'pointsConceded',
]
