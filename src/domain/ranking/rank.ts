import type { EvaluationContext } from '../evaluation'
import { calculateStandings, collectResults } from '../standings/standings'
import type { Participant, Round } from '../types'
import { getLastLossRounds } from './defaultTieBreakers'
import { tieBreakers } from './registry'
import { groupByKey, refineKeys } from './tiedGroups'
import type { RankingInput, RankingParticipant } from './types'

export const getMatchPoints = (
  standing: { wins: number; draws?: number },
  ctx: Pick<EvaluationContext, 'scoring'>,
) =>
  standing.wins * ctx.scoring.matchPoints.win + (standing.draws ?? 0) * ctx.scoring.matchPoints.draw

/**
 * Computes every configured tie-breaker in order. Each one also learns who is still tied with
 * whom (equal match points and equal values so far), so head-to-head can look at the whole group.
 */
const computeTieBreakerValues = (input: RankingInput) => {
  let keys = new Map(
    input.participants.map((player) => [
      player.id,
      String(input.standings.get(player.id)?.matchPoints ?? 0),
    ]),
  )
  // Only head-to-head reads the groups, so nothing is grouped after the last one of them.
  const lastGroupUser = input.ctx.tieBreakers.lastIndexOf('headToHead')
  const values: Map<string, number>[] = []
  input.ctx.tieBreakers.forEach((id, index) => {
    const tieBreaker = tieBreakers[id]
    if (!tieBreaker) {
      return
    }
    const groups = index <= lastGroupUser ? groupByKey(keys) : new Map()
    const computed = tieBreaker.compute(input, groups)
    values.push(computed)
    if (index < lastGroupUser) {
      keys = refineKeys(keys, computed)
    }
  })
  return values
}

export const getRankingParticipants = (
  players: Participant[],
  rounds: Round[],
  ctx: EvaluationContext,
): RankingParticipant[] => {
  const standings = calculateStandings(players, rounds, ctx)
  const ids = players.map((player) => player.id)
  const results = collectResults(new Set(ids), rounds, ctx)
  const input: RankingInput = {
    participants: players,
    rounds,
    standings: new Map(
      standings.map((item) => [
        item.id,
        { ...item, participantId: item.id, matchPoints: getMatchPoints(item, ctx) },
      ]),
    ),
    results,
    ctx,
  }
  const values = computeTieBreakerValues(input)
  const lastLossRounds = getLastLossRounds(ids, results)
  return standings.map((player) => ({
    ...player,
    draws: player.draws ?? 0,
    setsWon: player.setsWon ?? 0,
    setsLost: player.setsLost ?? 0,
    matchPoints: getMatchPoints(player, ctx),
    lastLossRound: lastLossRounds.get(player.id) ?? 0,
    tieBreakValues: values.map((map) => map.get(player.id) ?? 0),
  }))
}

/** Match points first, then the tie-breakers in order, finally the name. */
export const compareRankingParticipants = (
  first: RankingParticipant,
  second: RankingParticipant,
) => {
  if (first.matchPoints !== second.matchPoints) {
    return first.matchPoints > second.matchPoints ? -1 : 1
  }
  for (let index = 0; index < first.tieBreakValues.length; index += 1) {
    const a = first.tieBreakValues[index]
    const b = second.tieBreakValues[index]
    if (a !== b) {
      return a > b ? -1 : 1
    }
  }
  return first.name.localeCompare(second.name)
}

export const rankParticipants = (players: Participant[], rounds: Round[], ctx: EvaluationContext) =>
  getRankingParticipants(players, rounds, ctx).sort(compareRankingParticipants)
