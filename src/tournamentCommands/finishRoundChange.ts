import { applyPhaseResolution } from '../domain/phases/phaseState'
import { applyAutoWalkovers, isAutoWalkoverEnabled } from '../domain/walkover'
import { createEvaluationContext, startReadyRounds } from '../tournament'
import type { RootState } from '../store'
import type { Round } from '../tournamentTypes'

type State = RootState['tournament']

/** Lets phases resolve dependent matches (no-op for Swiss), then starts rounds that became ready. */
const resolveAndStart = (
  state: State,
  rounds: Round[],
  courtCount: number,
  startedAt: string | undefined,
) => {
  const resolved = applyPhaseResolution({ ...state, rounds })
  return startReadyRounds(
    createEvaluationContext(state).rules,
    resolved.rounds,
    courtCount,
    startedAt,
  )
}

const countMatches = (rounds: Round[]) =>
  rounds.reduce((sum, round) => sum + round.matches.length, 0)

/**
 * Resolves and starts rounds, then awards the open matches of withdrawn participants as
 * walkovers. A walkover advances its winner, which can fill the next match of a withdrawn
 * participant, so this repeats until nothing changes (each pass awards at least one match).
 */
export const finishRoundChange = (
  state: State,
  rounds: Round[],
  courtCount = state.courtCount,
  startedAt?: string,
) => {
  let settled = resolveAndStart(state, rounds, courtCount, startedAt)
  if (!isAutoWalkoverEnabled(state)) {
    return settled
  }
  for (let pass = 0; pass < countMatches(settled); pass += 1) {
    const awarded = applyAutoWalkovers(settled, state.players)
    if (awarded === settled) {
      break
    }
    settled = resolveAndStart(state, awarded, courtCount, startedAt)
  }
  return settled
}
