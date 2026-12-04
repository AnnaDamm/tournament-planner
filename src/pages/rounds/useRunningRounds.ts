import { useMemo } from 'react'
import { getRunningMatchIdsByRound, type EvaluationContext } from '../../tournament'
import type { Round } from '../../tournamentTypes'

/** Which matches and rounds are running right now (the current round leads the list). */
export const useRunningRounds = (
  rounds: Round[],
  ctx: EvaluationContext,
  defaultCourtCount: number,
) => {
  const runningMatchIdsByRound = useMemo(
    () => getRunningMatchIdsByRound(ctx.rules, rounds, defaultCourtCount),
    [ctx.rules, defaultCourtCount, rounds],
  )
  const currentRoundNumber = rounds.find(
    (round) => (runningMatchIdsByRound.get(round.number)?.size ?? 0) > 0,
  )?.number
  const firstRunningMatchId = rounds
    .flatMap((round) =>
      round.matches.filter((match) => runningMatchIdsByRound.get(round.number)?.has(match.id)),
    )
    .at(0)?.id
  const runningRoundIndices = useMemo(
    () =>
      new Set(
        rounds.flatMap((round, index) =>
          (runningMatchIdsByRound.get(round.number)?.size ?? 0) > 0 ? [index] : [],
        ),
      ),
    [rounds, runningMatchIdsByRound],
  )
  const firstRunningRoundIndex = [...runningRoundIndices][0]
  const lastRunningRoundIndex = [...runningRoundIndices].at(-1)
  return {
    runningMatchIdsByRound,
    currentRoundNumber,
    firstRunningMatchId,
    firstRunningRoundIndex,
    lastRunningRoundIndex,
  }
}
