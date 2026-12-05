import { applyPhaseResolution } from '../domain/phases/phaseState'
import { getPhaseCapabilities } from '../domain/phases/registry'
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

/**
 * Planned rounds of re-pairable phases (Swiss) are not awarded: a walkover would block rerolling
 * and keep the withdrawn participant paired. Round robin and brackets are fixed, so they are.
 */
const canAwardInRound = (state: State, round: Round) => {
  const phase = state.phases.find((item) => item.id === round.phaseId)
  const capabilities = phase && getPhaseCapabilities(phase)
  const isRepairable = Boolean(capabilities?.reroll || capabilities?.manualRounds)
  return !isRepairable || Boolean(round.startedAt)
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
    const awarded = applyAutoWalkovers(settled, state.players, (round) =>
      canAwardInRound(state, round),
    )
    if (awarded === settled) {
      break
    }
    settled = resolveAndStart(state, awarded, courtCount, startedAt)
  }
  return settled
}
