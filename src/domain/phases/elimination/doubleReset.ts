import { isUnknownParticipantId, unknownParticipantId } from '../../ids'
import { hasEnteredScore } from '../../scoring/games'
import type { ScoringRules } from '../../scoring/types'
import type { Match, Round } from '../../types'
import { getDecision, getResolveConflicts, resolveBracketRounds } from './advance'

export const findMatch = (rounds: Round[], bracket: Match['bracket']) => {
  for (const round of rounds) {
    const match = round.matches.find((item) => item.bracket === bracket)
    if (match) {
      return { round, match }
    }
  }
  return undefined
}

/**
 * Whether the reset match has to be played: the winner of the losers bracket (the second side
 * of the grand final) won the grand final, so both have lost once.
 */
export const isGrandFinalResetNeeded = (rules: ScoringRules, rounds: Round[]): boolean => {
  const grandFinal = findMatch(rounds, 'final')
  const decision = grandFinal && getDecision(rules, grandFinal.round, grandFinal.match)
  return Boolean(decision && decision.winner === grandFinal.match.b)
}

const placeholders = (round: Round, match: Match): Match => ({
  ...match,
  a: unknownParticipantId(round.number, 0),
  b: unknownParticipantId(round.number, 1),
  court: undefined,
  startedAt: undefined,
})

/** The reset round, marked as not needed (or not) and with the matching title. */
const withResetState = (round: Round, match: Match, notNeeded: boolean): Round => {
  if (match === round.matches[0] && Boolean(round.notNeeded) === notNeeded) {
    return round
  }
  const { notNeeded: _previous, ...rest } = round
  return {
    ...rest,
    title: {
      key: notNeeded
        ? 'doubleEliminationGrandFinalResetNotNeeded'
        : 'doubleEliminationGrandFinalReset',
    },
    matches: [match],
    ...(notNeeded ? { notNeeded: true } : {}),
  }
}

/**
 * The generic resolution with one exception: the reset match is filled in only when it is needed.
 * Once the grand final is decided without it, the reset round is marked as not needed. Returns
 * the resolved rounds and the conflicts.
 */
export const resolveDouble = (rules: ScoringRules, rounds: Round[]) => {
  const reset = findMatch(rounds, 'grandFinalReset')
  if (!reset) {
    return {
      rounds: resolveBracketRounds(rules, rounds),
      conflicts: getResolveConflicts(rules, rounds),
    }
  }
  if (isGrandFinalResetNeeded(rules, rounds)) {
    const resolved = resolveBracketRounds(rules, rounds).map((round) =>
      round.number === reset.round.number ? withResetState(round, round.matches[0], false) : round,
    )
    return { rounds: resolved, conflicts: getResolveConflicts(rules, rounds) }
  }
  // Not needed: resolve the rest and keep the reset match open.
  const rest = rounds.filter((round) => round !== reset.round)
  const resolved = resolveBracketRounds(rules, rest)
  const conflicts = getResolveConflicts(rules, rest)
  const grandFinal = findMatch(rounds, 'final')
  const decided = Boolean(grandFinal && getDecision(rules, grandFinal.round, grandFinal.match))
  let match = reset.match
  const scored = hasEnteredScore(match)
  if (scored) {
    conflicts.push(`${match.id}:reset`)
  } else if (!isUnknownParticipantId(match.a) || !isUnknownParticipantId(match.b)) {
    match = placeholders(reset.round, match)
  }
  const round = withResetState(reset.round, match, decided && !scored)
  const byNumber = new Map(resolved.map((item) => [item.number, item]))
  return {
    rounds: rounds.map((item) =>
      item === reset.round ? round : (byNumber.get(item.number) ?? item),
    ),
    conflicts,
  }
}
