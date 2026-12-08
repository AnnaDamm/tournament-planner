import type { Match, MatchSide, ParticipantId } from '../types'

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
