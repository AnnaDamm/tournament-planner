import type { Match, MatchReport, MatchSide, ParticipantId } from '../types'

/** Who plays on this side: the drawn lineup, or the participant (player or fixed team) itself. */
export const getSidePlayers = (match: Match, side: MatchSide): ParticipantId[] => {
  const lineup = side === 'a' ? match.lineupA : match.lineupB
  return lineup ?? [match[side]]
}

export const getAllPlayers = (match: Match) => [
  ...getSidePlayers(match, 'a'),
  ...getSidePlayers(match, 'b'),
]

export const otherSide = (side: MatchSide): MatchSide => (side === 'a' ? 'b' : 'a')

export const getSideOf = (match: Match, participantId: ParticipantId): MatchSide | null => {
  const sides: MatchSide[] = ['a', 'b']
  return sides.find((side) => getSidePlayers(match, side).includes(participantId)) ?? null
}

export const getLineups = (match: Match): Record<MatchSide, ParticipantId[]> => ({
  a: getSidePlayers(match, 'a'),
  b: getSidePlayers(match, 'b'),
})

const hasSamePlayers = (stored: ParticipantId[], current: ParticipantId[]) =>
  stored.length === current.length && stored.every((id) => current.includes(id))

/**
 * Swapped participants keep the match id, so a report has to be checked against who plays now.
 * Reports without stored sides can only be checked for the people who sent values.
 */
export const isFromThisPairing = ({ sides, first, correction }: MatchReport, match: Match) => {
  if (sides) {
    const current = getLineups(match)
    return hasSamePlayers(sides.a, current.a) && hasSamePlayers(sides.b, current.b)
  }
  return [first, correction].every(
    (submission) => !submission || getSideOf(match, submission.by) === submission.side,
  )
}
