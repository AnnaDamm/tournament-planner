import type { Phase, Round } from '../types'
import { getPhaseMode } from './registry'

export type RoundProgress = {
  /** 1-based position of the round within its phase. */
  position: number
  total: number
}

/** "Round x of y" per round number, for the phases that plan a number of rounds. */
export const getRoundProgress = (phases: Phase[], rounds: Round[]): Map<number, RoundProgress> => {
  const progress = new Map<number, RoundProgress>()
  for (const phase of phases) {
    const mode = getPhaseMode(phase.mode)
    const config = mode && (mode.parseConfig(phase.config) ?? mode.defaultConfig())
    const total = mode?.getPlannedRounds?.(config)
    if (total === undefined) {
      continue
    }
    const phaseRounds = rounds.filter((round) => round.phaseId === phase.id)
    phaseRounds.forEach((round, index) =>
      progress.set(round.number, { position: index + 1, total }),
    )
  }
  return progress
}
