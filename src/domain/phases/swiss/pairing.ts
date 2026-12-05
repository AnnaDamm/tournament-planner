import type { EvaluationContext } from '../../evaluation'
import { isUnknownParticipantId, unknownParticipantId } from '../../ids'
import { getMatchParticipantIds } from '../../participants'
import { compareRankingParticipants, getRankingParticipants } from '../../ranking/rank'
import { hasEnteredScore } from '../../scoring/games'
import { calculateStandings } from '../../standings/standings'
import type { Participant, Round } from '../../types'
import { withoutDismissedWalkover } from '../../walkover'

import {
  chooseCandidate,
  finalizedParticipantIds,
  pairByRanking,
  rankForPairing,
  selectBye,
  sortMatchesByParticipantOrder,
} from './pairingHelpers'

export { finalizedParticipantIds, sortMatchesByParticipantOrder }

export type PlannedRound = { roundNumber: number; isFirstRound: boolean }

/** Variant hooks of the standard planner; without them the planner behaves as before. */
export type PairingHooks = {
  /** Virtual match wins used for the pairing only (never for the ranking). */
  virtualWins?: Map<string, number>
}

/** Pairs a list slide-wise: the first half against the second half. */
const slidePairs = (ids: string[]): Array<[string, string]> => {
  const half = ids.length / 2
  return Array.from({ length: half }, (_, index) => [ids[index], ids[index + half]])
}

// oxlint-disable-next-line eslint/max-params -- positional public API, pinned by the tests
export const createRoundPlan = (
  players: Participant[],
  previousRounds: Round[],
  { roundNumber, isFirstRound }: PlannedRound,
  preferredBye: string | undefined,
  ctx: EvaluationContext,
  hooks: PairingHooks = {},
) => {
  const virtualWins = hooks.virtualWins?.size ? hooks.virtualWins : undefined
  const virtualOf = (id: string) => virtualWins?.get(id) ?? 0
  const activePlayers = players.filter((player) => !player.withdrawn)
  // Standings and ranking cover every participant (incl. withdrawn), then only active ones pair.
  const standings = calculateStandings(players, previousRounds, ctx).filter(
    (item) => !item.withdrawn,
  )
  const ranking = rankForPairing(players, previousRounds, isFirstRound, ctx, virtualWins)
  const participantOrder = ranking.map((player) => player.id)
  const createMatches = (pairs: Array<[string, string]>) =>
    sortMatchesByParticipantOrder(
      pairs.map(([a, b], index) => ({
        id: `${roundNumber}-${index}-${Math.random().toString(36).slice(2, 8)}`,
        a,
        b,
        scoreA: '',
        scoreB: '',
      })),
      participantOrder,
    )
  const finalizedIds = finalizedParticipantIds(activePlayers, previousRounds, ctx)
  let knownPlayers = ranking.filter((player) => finalizedIds.has(player.id))
  let bye: string | null = null
  if (knownPlayers.length === activePlayers.length && activePlayers.length % 2 === 1) {
    const knownPlayerIds = knownPlayers.map((player) => player.id)
    bye =
      preferredBye && knownPlayerIds.includes(preferredBye)
        ? preferredBye
        : selectBye(knownPlayerIds, previousRounds)
    knownPlayers = knownPlayers.filter((player) => player.id !== bye)
  }

  if (!isFirstRound) {
    const unknownIds = Array.from(
      { length: activePlayers.length - knownPlayers.length },
      (_, index) => unknownParticipantId(roundNumber, index),
    )
    const pairingIds = [...knownPlayers.map((player) => player.id), ...unknownIds]
    if (pairingIds.length % 2 === 1) {
      const pendingByeIndex = pairingIds.findIndex(isUnknownParticipantId)
      pairingIds.splice(pendingByeIndex >= 0 ? pendingByeIndex : pairingIds.length - 1, 1)
    }
    return {
      standings,
      bye,
      matches: createMatches(pairByRanking(pairingIds, previousRounds)),
    }
  }

  if (virtualWins) {
    // Accelerated: the virtual groups (top half / rest) are paired among themselves.
    const top = knownPlayers.filter((player) => virtualOf(player.id) > 0).map((player) => player.id)
    const rest = knownPlayers
      .filter((player) => virtualOf(player.id) <= 0)
      .map((player) => player.id)
    if (top.length % 2 === 1) {
      const lowestTop = top.pop()
      if (lowestTop !== undefined) {
        rest.unshift(lowestTop)
      }
    }
    return {
      standings,
      bye,
      matches: createMatches([...slidePairs(top), ...slidePairs(rest)]),
    }
  }

  const halfSize = knownPlayers.length / 2
  return {
    standings,
    bye,
    matches: createMatches(
      Array.from({ length: halfSize }, (_, index) => [
        knownPlayers[index].id,
        knownPlayers[index + halfSize].id,
      ]),
    ),
  }
}

export const fillUnknownRound = (
  round: Round,
  players: Participant[],
  previousRounds: Round[],
  ctx: EvaluationContext,
) => {
  const activePlayers = players.filter((player) => !player.withdrawn)
  const standings = calculateStandings(players, previousRounds, ctx).filter(
    (item) => !item.withdrawn,
  )
  const ranking = getRankingParticipants(players, previousRounds, ctx)
    .filter((item) => !item.withdrawn)
    .sort(compareRankingParticipants)
  const participantOrder = ranking.map((player) => player.id)
  const standingsById = new Map(standings.map((standing) => [standing.id, standing]))
  const finalizedIds = finalizedParticipantIds(activePlayers, previousRounds, ctx)
  const usedIds = new Set<string>()
  const collect = (id: string | null | undefined) => {
    if (id && !isUnknownParticipantId(id)) {
      usedIds.add(id)
    }
  }
  collect(round.bye)
  round.matches.forEach((match) => getMatchParticipantIds(match).forEach(collect))
  const available: Participant[] = ranking.filter(
    (player) => finalizedIds.has(player.id) && !usedIds.has(player.id),
  )
  let bye = round.bye
  if (
    !bye &&
    activePlayers.length % 2 === 1 &&
    activePlayers.every((player) => finalizedIds.has(player.id)) &&
    available.length > 0
  ) {
    bye = selectBye(
      available.map((player) => player.id),
      previousRounds,
    )
    available.splice(
      available.findIndex((player) => player.id === bye),
      1,
    )
  }
  const replace = (id: string, opponentId?: string) => {
    const candidate = chooseCandidate(
      opponentId,
      available,
      standingsById,
      previousRounds,
      participantOrder,
    )
    if (!candidate) {
      return id
    }
    available.splice(available.indexOf(candidate), 1)
    usedIds.add(candidate.id)
    return candidate.id
  }

  if (bye && isUnknownParticipantId(bye)) {
    bye = replace(bye)
  }
  const matches = round.matches.map((match) => {
    let a = match.a
    let b = match.b
    if (isUnknownParticipantId(a) && !isUnknownParticipantId(b)) {
      a = replace(a, b)
    }
    if (isUnknownParticipantId(b) && !isUnknownParticipantId(a)) {
      b = replace(b, a)
    }
    if (isUnknownParticipantId(a) && isUnknownParticipantId(b)) {
      a = replace(a)
      b = replace(b)
    }
    return { ...withoutDismissedWalkover(match), a, b }
  })

  return {
    ...round,
    bye,
    matches: sortMatchesByParticipantOrder(matches, participantOrder),
    standings,
  }
}

export const rerollRound = (
  players: Participant[],
  rounds: Round[],
  number: number,
  ctx: EvaluationContext,
) => {
  const index = rounds.findIndex((round) => round.number === number)
  if (index < 0) {
    return rounds
  }
  const round = rounds[index]
  if (round.matches.some(hasEnteredScore)) {
    return rounds
  }
  const plan = createRoundPlan(
    players,
    rounds.slice(0, index),
    { roundNumber: number, isFirstRound: index === 0 },
    round.bye ?? undefined,
    ctx,
  )
  return rounds.map((item, roundIndex) =>
    roundIndex === index
      ? { ...item, bye: plan.bye, matches: plan.matches, standings: plan.standings }
      : item,
  )
}

export const rerollBye = (
  players: Participant[],
  rounds: Round[],
  number: number,
  ctx: EvaluationContext,
  hooks: PairingHooks = {},
) => {
  const index = rounds.findIndex((round) => round.number === number)
  if (index < 0) {
    return rounds
  }
  const round = rounds[index]
  if (!round.bye || round.matches.some(hasEnteredScore)) {
    return rounds
  }

  const activePlayers = players.filter((player) => !player.withdrawn)
  if (activePlayers.length % 2 === 0) {
    return rounds
  }
  const virtualWins = hooks.virtualWins?.size ? hooks.virtualWins : undefined
  const ranking = rankForPairing(players, rounds.slice(0, index), index === 0, ctx, virtualWins)
  const finalizedIds = finalizedParticipantIds(activePlayers, rounds.slice(0, index), ctx)
  const candidateIds = ranking
    .filter((player) => finalizedIds.has(player.id))
    .map((player) => player.id)
  const previousBye = round.bye
  if (!previousBye || !candidateIds.includes(previousBye) || candidateIds.length < 2) {
    return rounds
  }

  const nextBye = selectBye(
    candidateIds.filter((participantId) => participantId !== round.bye),
    rounds.slice(0, index),
  )
  if (!nextBye) {
    return rounds
  }

  const swapSide = (id: string) => {
    if (id === previousBye) {
      return nextBye
    }
    return id === nextBye ? previousBye : id
  }

  return rounds.map((item, roundIndex) =>
    roundIndex === index
      ? {
          ...item,
          bye: nextBye,
          matches: item.matches.map((match) => ({
            ...match,
            a: swapSide(match.a),
            b: swapSide(match.b),
          })),
        }
      : item,
  )
}
