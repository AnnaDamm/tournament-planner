import { isUnknownParticipantId } from '../../ids'
import { hasEnteredScore } from '../../scoring/games'
import type { Match, Round } from '../../types'

type Side = 'a' | 'b'

/** The sides a participant had in the previous rounds, oldest first (byes are not included). */
export type SideHistory = Map<string, Side[]>

/** Longest run of one side that is still accepted; a third match in a row is avoided. */
const MAX_SAME_SIDE_IN_A_ROW = 2

export const getSideHistory = (previousRounds: Round[]): SideHistory => {
  const history: SideHistory = new Map()
  const record = (id: string, side: Side) => {
    history.set(id, [...(history.get(id) ?? []), side])
  }
  previousRounds.forEach((round) => {
    round.matches.forEach((match) => {
      // Forfeits are not played, so they do not count (as in the FIDE rules).
      if (match.walkover) {
        return
      }
      record(match.a, 'a')
      record(match.b, 'b')
    })
  })
  return history
}

/** Matches played as side A minus matches played as side B. */
export const getSideDifference = (sides: Side[] = []) =>
  sides.reduce((difference, side) => difference + (side === 'a' ? 1 : -1), 0)

const getRunLength = (sides: Side[], side: Side) => {
  let length = 0
  for (let index = sides.length - 1; index >= 0 && sides[index] === side; index -= 1) {
    length += 1
  }
  return length
}

const getRepeatViolations = (sides: Side[] = [], next: Side) =>
  getRunLength(sides, next) >= MAX_SAME_SIDE_IN_A_ROW ? 1 : 0

/** 1 when the participant would alternate from the last round, otherwise 0. */
const getAlternations = (sides: Side[] = [], next: Side) => {
  const last = sides.at(-1)
  return last !== undefined && last !== next ? 1 : 0
}

export type SideInfo = { side: Side | null; difference: number }

/** The side in one round and the difference A minus B after it; for the history of a participant. */
export const getSideInfo = (id: string, phaseRounds: Round[], roundNumber: number): SideInfo => {
  const upToRound = phaseRounds.filter((round) => round.number <= roundNumber)
  const sides = getSideHistory(upToRound).get(id) ?? []
  const round = upToRound.find((item) => item.number === roundNumber)
  const match = round?.matches.find((item) => item.a === id || item.b === id)
  const difference = getSideDifference(sides)
  if (!match) {
    return { side: null, difference }
  }
  return { side: match.a === id ? 'a' : 'b', difference }
}

type Assignment = { first: string; second: string }

/** How well "first gets side A, second gets side B" fits; every criterion is lower or higher = better as named. */
const scoreAssignment = ({ first, second }: Assignment, history: SideHistory) => {
  const firstSides = history.get(first)
  const secondSides = history.get(second)
  return {
    violations: getRepeatViolations(firstSides, 'a') + getRepeatViolations(secondSides, 'b'),
    // Positive: the participant who gets A had fewer A matches so far.
    balanceGain: getSideDifference(secondSides) - getSideDifference(firstSides),
    alternations: getAlternations(firstSides, 'a') + getAlternations(secondSides, 'b'),
  }
}

/** True when giving A to `candidate` and B to `other` is strictly better than the reverse. */
const isBetterAssignment = (candidate: Assignment, other: Assignment, history: SideHistory) => {
  const mine = scoreAssignment(candidate, history)
  const reverse = scoreAssignment(other, history)
  if (mine.violations !== reverse.violations) {
    return mine.violations < reverse.violations
  }
  if (mine.balanceGain !== reverse.balanceGain) {
    return mine.balanceGain > reverse.balanceGain
  }
  return mine.alternations > reverse.alternations
}

/**
 * Chooses who gets side A. `higher` is the participant the pairing lists first (normally the
 * better ranked one) and keeps A when nothing else decides, so the result is deterministic.
 */
const pickSideA = (higher: string, lower: string, history: SideHistory) => {
  const higherFirst: Assignment = { first: higher, second: lower }
  const lowerFirst: Assignment = { first: lower, second: higher }
  return isBetterAssignment(lowerFirst, higherFirst, history) ? lower : higher
}

const canSwapSides = (match: Match) =>
  !hasEnteredScore(match) && !match.walkover && !match.outcome && !match.sets?.length

const isKnownPair = (match: Match) =>
  !isUnknownParticipantId(match.a) && !isUnknownParticipantId(match.b)

const swapSides = (match: Match): Match => ({
  ...match,
  a: match.b,
  b: match.a,
  lineupA: match.lineupB,
  lineupB: match.lineupA,
})

/**
 * Round 1 has no history: the better seeded participant of the first pair gets A, of the second
 * pair B, and so on, so that A is spread evenly over the seeding.
 */
const shouldSwapInFirstRound = (matchIndex: number) => matchIndex % 2 === 1

/**
 * Assigns side A/B per pair without changing who plays whom. The pairing planners list the
 * better ranked participant as `a`; that participant keeps A when nothing else decides.
 * Walkovers are not part of the side history.
 */
export const balanceSides = (matches: Match[], previousRounds: Round[]): Match[] => {
  const history = getSideHistory(previousRounds)
  const isFirstRound = previousRounds.length === 0
  return matches.map((match, index) => {
    if (!canSwapSides(match) || !isKnownPair(match)) {
      return match
    }
    const shouldSwap = isFirstRound
      ? shouldSwapInFirstRound(index)
      : pickSideA(match.a, match.b, history) !== match.a
    return shouldSwap ? swapSides(match) : match
  })
}
