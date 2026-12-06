import { MAX_MINUTES } from '../snapshot/shape'
import type { Round } from '../types'

const MS_PER_MINUTE = 60_000
const MS_PER_SECOND = 1000

/** Points of the countdown at which the screen reader announces it, from mild to strict. */
export type CountdownThreshold = 'fiveMinutes' | 'oneMinute' | 'expired'

const thresholdOrder: CountdownThreshold[] = ['fiveMinutes', 'oneMinute', 'expired']

type RemainingInput = {
  round: Pick<Round, 'startedAt' | 'extraMinutes'>
  /** The tournament setting; undefined means no time limit. */
  limitMinutes: number | undefined
  /** The current time in milliseconds since the epoch. */
  now: number
}

/**
 * Milliseconds left in the round (negative once the time is up), or null without a time limit
 * or before the round started. Every device computes it from startedAt, so viewers need no
 * extra sync. The organiser's clock wrote startedAt: a viewer whose clock is behind would
 * see more than the limit, so the elapsed time never counts as negative.
 */
export const getRemainingMs = ({ round, limitMinutes, now }: RemainingInput): number | null => {
  if (limitMinutes === undefined || !round.startedAt) {
    return null
  }
  const startedAtMs = new Date(round.startedAt).getTime()
  if (Number.isNaN(startedAtMs)) {
    return null
  }
  const limitMs = (limitMinutes + (round.extraMinutes ?? 0)) * MS_PER_MINUTE
  const elapsedMs = Math.max(0, now - startedAtMs)
  return limitMs - elapsedMs
}

const formatClock = (totalSeconds: number) => {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/**
 * "mm:ss" of the time left, rounded up so 00:00 is only shown once the time is up; the
 * overtime after that counts up (rounded down) in the same format.
 */
export const formatCountdown = (remainingMs: number) => {
  if (remainingMs > 0) {
    return formatClock(Math.ceil(remainingMs / MS_PER_SECOND))
  }
  return formatClock(Math.floor(-remainingMs / MS_PER_SECOND))
}

/** The strictest announcement threshold that the remaining time has reached, if any. */
export const getCountdownThreshold = (remainingMs: number): CountdownThreshold | null => {
  if (remainingMs <= 0) {
    return 'expired'
  }
  if (remainingMs <= MS_PER_MINUTE) {
    return 'oneMinute'
  }
  if (remainingMs <= 5 * MS_PER_MINUTE) {
    return 'fiveMinutes'
  }
  return null
}

/**
 * The threshold to announce when the countdown moved from `previous` to `current`: only a
 * stricter one is announced, so extending the time or a re-render stays silent.
 */
export const getThresholdToAnnounce = (
  previous: CountdownThreshold | null,
  current: CountdownThreshold | null,
): CountdownThreshold | null => {
  if (!current) {
    return null
  }
  const previousRank = previous ? thresholdOrder.indexOf(previous) : -1
  return thresholdOrder.indexOf(current) > previousRank ? current : null
}

/** The rounds with `minutes` more time for one round (the total is capped at one day). */
export const addRoundExtraMinutes = (rounds: Round[], number: number, minutes: number): Round[] =>
  rounds.map((round) => {
    if (round.number !== number) {
      return round
    }
    const extraMinutes = Math.min(MAX_MINUTES, (round.extraMinutes ?? 0) + minutes)
    return { ...round, extraMinutes }
  })
