import { hasEnteredScore } from '../scoring/games'
import type { Round } from '../types'
import type { PhaseCapabilities } from './types'

/** A round can be deleted when its phase plans rounds by hand and no result was entered. */
export const canDeleteRound = (round: Round, capabilities: PhaseCapabilities) =>
  capabilities.manualRounds && !round.matches.some(hasEnteredScore)
