import type { EvaluationContext } from '../evaluation'
import type { Participant, Round } from '../types'
import { compareRankingParticipants, getRankingParticipants } from './rank'

type OrderScope = { entrants: Participant[]; rounds: Round[]; ctx: EvaluationContext }

/** What the cached orders were computed from; the order before round i depends on rounds 0..i-1 only. */
type CacheEntry = {
  entrants: Participant[]
  scoring: EvaluationContext['scoring']
  tieBreakers: EvaluationContext['tieBreakers']
  ratingDirection: EvaluationContext['ratingDirection']
  countedByeRound: EvaluationContext['countedByeRound']
  rounds: Round[]
  orders: string[][]
}

export type ParticipantOrderCache = Map<string, CacheEntry>

export const createParticipantOrderCache = (): ParticipantOrderCache => new Map()

const sameItems = <T>(a: T[], b: T[]) =>
  a === b || (a.length === b.length && a.every((item, index) => item === b[index]))

/** The index of the first order that cannot be taken from the cache entry. */
const getFirstStaleOrderIndex = (cached: CacheEntry, rounds: Round[]) => {
  const reusableCount = Math.min(cached.orders.length, rounds.length)
  for (let roundIndex = 1; roundIndex < reusableCount; roundIndex += 1) {
    if (cached.rounds[roundIndex - 1] !== rounds[roundIndex - 1]) {
      return roundIndex
    }
  }
  return reusableCount
}

/** The ranked participant ids before one round, computed from the rounds that precede it. */
const computeOrder = ({ entrants, rounds, ctx }: OrderScope, roundIndex: number) => {
  const ranking = getRankingParticipants(entrants, rounds.slice(0, roundIndex), ctx)
  if (roundIndex > 0) {
    ranking.sort(compareRankingParticipants)
  }
  return ranking.map((player) => player.id)
}

/**
 * The ranked participant ids before every round (the order the round is planned from).
 * Orders of leading rounds that did not change since the previous call (same round objects,
 * entrants and rules) are reused, so editing the latest round costs one ranking instead of one
 * per round.
 */
export const getParticipantOrdersByRound = (
  scope: OrderScope,
  cache: ParticipantOrderCache,
  key: string,
): string[][] => {
  const { entrants, rounds, ctx } = scope
  const previous = cache.get(key)
  const rulesUnchanged =
    previous !== undefined &&
    sameItems(previous.entrants, entrants) &&
    previous.scoring === ctx.scoring &&
    previous.tieBreakers === ctx.tieBreakers &&
    previous.ratingDirection === ctx.ratingDirection &&
    previous.countedByeRound === ctx.countedByeRound
  const reusable = rulesUnchanged ? previous : undefined

  // Order i depends on rounds 0..i-1, so orders up to the first changed round stay valid.
  const firstStale = reusable ? getFirstStaleOrderIndex(reusable, rounds) : 0
  const keptOrders = reusable ? reusable.orders.slice(0, firstStale) : []
  const orders = [...keptOrders]
  for (let roundIndex = firstStale; roundIndex < rounds.length; roundIndex += 1) {
    orders.push(computeOrder(scope, roundIndex))
  }

  cache.set(key, {
    entrants,
    scoring: ctx.scoring,
    tieBreakers: ctx.tieBreakers,
    ratingDirection: ctx.ratingDirection,
    countedByeRound: ctx.countedByeRound,
    rounds,
    orders,
  })
  return orders
}
