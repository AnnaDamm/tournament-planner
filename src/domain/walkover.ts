import { isUnknownParticipantId } from './ids'
import { hasEnteredScore } from './scoring/games'
import type { Match, Participant, ParticipantId, Round, TournamentSettings } from './types'

/** Withdrawals count open matches as walkovers unless the setting is switched off. */
export const isAutoWalkoverEnabled = (
  settings: Pick<TournamentSettings, 'autoWalkoverOnWithdrawal'>,
) => settings.autoWalkoverOnWithdrawal !== false

/** The match with the walkover set (for the given side) or cleared (undefined). */
export const setWalkover = (match: Match, side: 'a' | 'b' | undefined, auto = false): Match => {
  const { walkover: _walkover, walkoverAuto: _auto, ...rest } = match
  if (!side) {
    return rest
  }
  return { ...rest, walkover: side, ...(auto ? { walkoverAuto: true as const } : {}) }
}

/** Whether a walkover can be awarded: both sides are known and nothing was entered yet. */
export const canAwardWalkover = (match: Match) =>
  !isUnknownParticipantId(match.a) && !isUnknownParticipantId(match.b) && !hasEnteredScore(match)

const getWithdrawnSide = (match: Match, id: ParticipantId): 'a' | 'b' | null => {
  // A drawn lineup is a group of people: one of them leaving does not forfeit the side.
  if (match.lineupA || match.lineupB) {
    return null
  }
  if (match.a === id) {
    return 'a'
  }
  return match.b === id ? 'b' : null
}

const isWithdrawnParticipant = (players: Participant[], id: ParticipantId) =>
  players.some((player) => player.id === id && player.withdrawn)

const awardOpponent = (match: Match, id: ParticipantId, players: Participant[]) => {
  const side = getWithdrawnSide(match, id)
  if (!side || !canAwardWalkover(match)) {
    return match
  }
  const opponent = side === 'a' ? match.b : match.a
  if (isWithdrawnParticipant(players, opponent)) {
    return match
  }
  return setWalkover(match, side === 'a' ? 'b' : 'a', true)
}

/** The round with changed matches; the same object when no match changed. */
const mapRoundMatches = (round: Round, change: (match: Match) => Match): Round => {
  const matches = round.matches.map(change)
  const changed = matches.some((match, index) => match !== round.matches[index])
  return changed ? { ...round, matches } : round
}

/**
 * The rounds after a participant withdrew: their open matches of started rounds go to the
 * opponents as walkovers (flagged as automatic, so re-entering can undo exactly those).
 * `players` already contains the withdrawal.
 */
export const applyWithdrawalWalkovers = (
  rounds: Round[],
  id: ParticipantId,
  players: Participant[],
): Round[] =>
  rounds.map((round) =>
    round.startedAt ? mapRoundMatches(round, (match) => awardOpponent(match, id, players)) : round,
  )

/** The rounds after a participant re-entered: only their automatic walkovers are taken back. */
export const revertWithdrawalWalkovers = (rounds: Round[], id: ParticipantId): Round[] =>
  rounds.map((round) =>
    mapRoundMatches(round, (match) => {
      const side = getWithdrawnSide(match, id)
      const isAutomaticForThem = match.walkoverAuto && side && match.walkover !== side
      return isAutomaticForThem ? setWalkover(match, undefined) : match
    }),
  )
