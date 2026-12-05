import type { EvaluationContext } from '../../evaluation'
import { getMatchFormat } from '../../format'
import { expectDefined } from '../../expectDefined'
import { isUnknownParticipantId } from '../../ids'
import {
  getMatchParticipantIds,
  getMatchSideIds,
  getValidByeId,
  getValidByeIds,
} from '../../participants'
import { compareRankingParticipants, getRankingParticipants } from '../../ranking/rank'
import type { Match, Participant, Round } from '../../types'

export const randomItem = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]

export const selectBye = (candidateIds: string[], previousRounds: Round[]) => {
  const previousByeIds = new Set(getValidByeIds(previousRounds))
  if (previousByeIds.size === 0) {
    return randomItem(candidateIds)
  }

  const lowestCandidate = expectDefined(candidateIds.at(-1), 'a bye candidate')
  return [...candidateIds].reverse().find((id) => !previousByeIds.has(id)) ?? lowestCandidate
}

export const hasPlayed = (firstId: string, secondId: string, rounds: Round[]) =>
  rounds.some((round) =>
    round.matches.some((match) => {
      const sideA = getMatchSideIds(match, 'a')
      const sideB = getMatchSideIds(match, 'b')
      return (
        (sideA.includes(firstId) && sideB.includes(secondId)) ||
        (sideA.includes(secondId) && sideB.includes(firstId))
      )
    }),
  )

/**
 * The ranking the standard pairing works from: tie-breaker order, then (accelerated) effective
 * match points including the virtual wins. Shared by the pairing and the bye reroll.
 */
export const rankForPairing = (
  players: Participant[],
  previousRounds: Round[],
  isFirstRound: boolean,
  ctx: EvaluationContext,
  virtualWins?: Map<string, number>,
) => {
  // Results against participants who withdrew later still count, as in the displayed table.
  const ranking = getRankingParticipants(players, previousRounds, ctx).filter(
    (item) => !item.withdrawn,
  )
  if (!isFirstRound) {
    ranking.sort(compareRankingParticipants)
    // Stable: equal effective match points keep the tie-breaker order from above.
    if (virtualWins) {
      const effective = (id: string, matchPoints: number) =>
        matchPoints + (virtualWins.get(id) ?? 0) * ctx.scoring.matchPoints.win
      ranking.sort(
        (first, second) =>
          effective(second.id, second.matchPoints) - effective(first.id, first.matchPoints),
      )
    }
  }
  return ranking
}

export const sortMatchesByParticipantOrder = (matches: Match[], participantOrder: string[]) => {
  const orderByParticipant = new Map(participantOrder.map((id, index) => [id, index]))
  const getOrder = (id: string) => orderByParticipant.get(id) ?? Number.MAX_SAFE_INTEGER
  const getMatchOrder = (match: Match) =>
    [getOrder(match.a), getOrder(match.b)].sort((first, second) => first - second)

  return [...matches].sort((first, second) => {
    const firstOrder = getMatchOrder(first)
    const secondOrder = getMatchOrder(second)
    return (
      firstOrder[0] - secondOrder[0] ||
      firstOrder[1] - secondOrder[1] ||
      first.id.localeCompare(second.id)
    )
  })
}

export const finalizedParticipantIds = (
  players: Participant[],
  rounds: Round[],
  ctx: EvaluationContext,
) => {
  if (rounds.length === 0) {
    return new Set(players.map((player) => player.id))
  }
  const lastRound = expectDefined(rounds.at(-1), 'a last round')
  const finalized = new Set<string>()

  const lastBye = getValidByeId(lastRound)
  if (lastBye) {
    finalized.add(lastBye)
  }
  lastRound.matches.forEach((match) => {
    if (!ctx.rules.getResult(match, getMatchFormat(lastRound, match))) {
      return
    }
    getMatchParticipantIds(match).forEach((id) => {
      if (!isUnknownParticipantId(id)) {
        finalized.add(id)
      }
    })
  })
  return finalized
}

export const shuffled = <T>(items: T[]) => {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

export const pairGroup = (group: string[], rounds: Round[]): Array<[string, string]> => {
  const findWithoutRematches = (remaining: string[]): Array<[string, string]> | null => {
    if (remaining.length === 0) {
      return []
    }
    const first = remaining[0]
    for (const second of shuffled(remaining.slice(1))) {
      if (hasPlayed(first, second, rounds)) {
        continue
      }
      const next = remaining.filter((id) => id !== first && id !== second)
      const result = findWithoutRematches(next)
      if (result) {
        return [[first, second], ...result]
      }
    }
    return null
  }

  const noRematches = findWithoutRematches(shuffled(group))
  if (noRematches) {
    return noRematches
  }
  const fallback = shuffled(group)
  return Array.from({ length: fallback.length / 2 }, (_, index) => [
    fallback[index * 2],
    fallback[index * 2 + 1],
  ])
}

/**
 * Pairs the participants top-down, each with the best-ranked opponent they have not played.
 * Returns undefined as soon as somebody has played everybody that is left.
 */
export const pairInRankingOrder = (
  unfixedParticipantIds: string[],
  fixedPairs: Array<[string, string]>,
  previousRounds: Round[],
): Array<[string, string]> | undefined => {
  const remaining = [...unfixedParticipantIds]
  const pairs: Array<[string, string]> = [...fixedPairs]
  while (remaining.length >= 2) {
    const first = remaining.shift()
    if (first === undefined) {
      break
    }
    const opponentIndex = remaining.findIndex(
      (candidate) => !hasPlayed(first, candidate, previousRounds),
    )
    if (opponentIndex < 0) {
      return undefined
    }
    const [second] = remaining.splice(opponentIndex, 1)
    pairs.push([first, second])
  }
  return pairs
}

export const pairByRanking = (participantIds: string[], previousRounds: Round[]) => {
  const fixedPairs: Array<[string, string]> = []
  const fixedParticipantIds = new Set<string>()

  const getUnfixedParticipantIds = () =>
    participantIds.filter((participantId) => !fixedParticipantIds.has(participantId))

  const findBottomFix = (unfixedParticipantIds: string[]): [string, string] | null => {
    const bottomIndex = unfixedParticipantIds.length - 1
    const bottomId = unfixedParticipantIds[bottomIndex]
    if (!bottomId) {
      return null
    }

    for (let index = bottomIndex - 1; index >= 0; index -= 1) {
      const opponentId = unfixedParticipantIds[index]
      if (!hasPlayed(bottomId, opponentId, previousRounds)) {
        return [opponentId, bottomId]
      }
    }
    return null
  }

  while (true) {
    const unfixedParticipantIds = getUnfixedParticipantIds()
    const attempt = pairInRankingOrder(unfixedParticipantIds, fixedPairs, previousRounds)
    if (attempt) {
      return attempt
    }
    const bottomFix = findBottomFix(unfixedParticipantIds)
    if (!bottomFix) {
      return [...fixedPairs, ...pairGroup(unfixedParticipantIds, previousRounds)]
    }
    fixedPairs.push(bottomFix)
    fixedParticipantIds.add(bottomFix[0])
    fixedParticipantIds.add(bottomFix[1])
  }
}

export const chooseCandidate = (
  opponentId: string | undefined,
  available: Participant[],
  standingsById: Map<string, { wins: number; losses: number }>,
  previousRounds: Round[],
  participantOrder: string[],
) => {
  const orderByParticipant = new Map(participantOrder.map((id, index) => [id, index]))
  const sortByParticipantOrder = (first: Participant, second: Participant) =>
    (orderByParticipant.get(first.id) ?? Number.MAX_SAFE_INTEGER) -
    (orderByParticipant.get(second.id) ?? Number.MAX_SAFE_INTEGER)
  const opponentStanding = opponentId ? standingsById.get(opponentId) : undefined
  const sameRecord =
    opponentStanding === undefined
      ? []
      : available.filter((player) => {
          const standing = standingsById.get(player.id)
          return (
            standing?.wins === opponentStanding.wins && standing.losses === opponentStanding.losses
          )
        })
  const lowerWins =
    opponentStanding === undefined
      ? []
      : available.filter(
          (player) => (standingsById.get(player.id)?.wins ?? 0) < opponentStanding.wins,
        )
  const nextLowerWins = Math.max(
    ...lowerWins.map((player) => standingsById.get(player.id)?.wins ?? 0),
    -1,
  )
  const nextLower = lowerWins.filter(
    (player) => (standingsById.get(player.id)?.wins ?? 0) === nextLowerWins,
  )
  const possible = [sameRecord, nextLower].find((group) => group.length > 0) ?? available
  const withoutRematch = opponentId
    ? possible.filter((player) => !hasPlayed(opponentId, player.id, previousRounds))
    : possible
  return [...(withoutRematch.length > 0 ? withoutRematch : possible)].sort(
    sortByParticipantOrder,
  )[0]
}
