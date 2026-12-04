import type { EvaluationContext } from './evaluation'
import { isUnknownParticipantId } from './ids'
import type { Match, ParticipantId, Round } from './types'

/** Participants playing on one side; a drawn lineup replaces the side id. */
export const getMatchSideIds = (match: Match, side: 'a' | 'b'): ParticipantId[] =>
  (side === 'a' ? match.lineupA : match.lineupB) ?? [side === 'a' ? match.a : match.b]

/** The side of a match a participant plays on (lineup-aware), or null. */
export const getParticipantSide = (match: Match, id: ParticipantId): 'a' | 'b' | null => {
  if (getMatchSideIds(match, 'a').includes(id)) {
    return 'a'
  }
  return getMatchSideIds(match, 'b').includes(id) ? 'b' : null
}

export const getMatchParticipantIds = (match: Match): ParticipantId[] => [
  ...getMatchSideIds(match, 'a'),
  ...getMatchSideIds(match, 'b'),
]

export const hasMatchParticipant = (round: Round, participantId: ParticipantId) =>
  round.matches.some((match) => getMatchParticipantIds(match).includes(participantId))

/** Whether a participant is part of any generated round (match, drawn lineup, bye or rest), planned or played. */
export const isParticipantInRounds = (rounds: Round[], id: ParticipantId) =>
  rounds.some(
    (round) =>
      round.bye === id || Boolean(round.rest?.includes(id)) || hasMatchParticipant(round, id),
  )

/** A participant can only be deleted while no round refers to them; afterwards they can withdraw. */
export const canDeleteParticipant = (rounds: Round[], id: ParticipantId) =>
  !isParticipantInRounds(rounds, id)

/** The bye of a round when it is a known participant who is not also playing a match. */
export const getValidByeId = (round: Round): ParticipantId | undefined =>
  round.bye && !isUnknownParticipantId(round.bye) && !hasMatchParticipant(round, round.bye)
    ? round.bye
    : undefined

export const hasValidBye = (round: Round) => Boolean(getValidByeId(round))

export const getValidByeIds = (rounds: Round[]): ParticipantId[] =>
  rounds.flatMap((round) => {
    const bye = getValidByeId(round)
    return bye ? [bye] : []
  })

export const isByeCounted = (round: Round, nextRound?: Round) =>
  Boolean(nextRound?.startedAt && hasValidBye(round))

/** The people sitting out of a round with drawn teams count like a bye, under the same rules. */
export const getCountedRest = (
  round: Round,
  nextRound: Round | undefined,
  ctx: Pick<EvaluationContext, 'countedByeRound'>,
): ParticipantId[] =>
  round.rest?.length && (nextRound?.startedAt || ctx.countedByeRound === round.number)
    ? round.rest
    : []

/** isByeCounted, also counting the bye of the last round of a phase whose successor started. */
export const isRoundByeCounted = (
  round: Round,
  nextRound: Round | undefined,
  ctx: Pick<EvaluationContext, 'countedByeRound'>,
) => isByeCounted(round, nextRound) || (ctx.countedByeRound === round.number && hasValidBye(round))
