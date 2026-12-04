import type { EvaluationContext } from '../evaluation'
import type { Participant, Round } from '../types'
import { compareRankingParticipants, getRankingParticipants } from './rank'

type OrderScope = { entrants: Participant[]; rounds: Round[]; ctx: EvaluationContext }

/** What the cached orders were computed from; the order before round i depends on rounds 0..i-1 only. */
type CacheEntry = {
  entrants: Participant[]
  scoring: EvaluationContext['scoring']
  tieBreakers: EvaluationContext['tieBreakers']
  countedByeRound: EvaluationContext['countedByeRound']
  rounds: Round[]
  orders: string[][]
}

export type ParticipantOrderCache = Map<string, CacheEntry>

export const createParticipantOrderCache = (): ParticipantOrderCache => new Map()

const sameItems = <T>(a: T[], b: T[]) =>
  a === b || (a.length === b.length && a.every((item, index) => item === b[index]))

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
    previous.countedByeRound === ctx.countedByeRound
  const reusable = rulesUnchanged ? previous : undefined

  const orders: string[][] = []
  let reuse = Boolean(reusable)
  rounds.forEach((_, roundIndex) => {
    // Order i depends on rounds 0..i-1, so it stays valid while those are unchanged.
    const previousRoundChanged =
      roundIndex > 0 && reusable?.rounds[roundIndex - 1] !== rounds[roundIndex - 1]
    if (previousRoundChanged) {
      reuse = false
    }
    const cachedOrder = reuse ? reusable?.orders[roundIndex] : undefined
    if (cachedOrder) {
      orders.push(cachedOrder)
      return
    }
    reuse = false
    const ranking = getRankingParticipants(entrants, rounds.slice(0, roundIndex), ctx)
    if (roundIndex > 0) {
      ranking.sort(compareRankingParticipants)
    }
    orders.push(ranking.map((player) => player.id))
  })

  cache.set(key, {
    entrants,
    scoring: ctx.scoring,
    tieBreakers: ctx.tieBreakers,
    countedByeRound: ctx.countedByeRound,
    rounds,
    orders,
  })
  return orders
}
