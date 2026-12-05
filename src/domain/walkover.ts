import { isUnknownParticipantId } from './ids'
import { hasEnteredScore } from './scoring/games'
import type { Match, Participant, ParticipantId, Round, TournamentSettings } from './types'

/** Withdrawals count open matches as walkovers unless the setting is switched off. */
export const isAutoWalkoverEnabled = (
  settings: Pick<TournamentSettings, 'autoWalkoverOnWithdrawal'>,
) => settings.autoWalkoverOnWithdrawal !== false

/** The match with the walkover set (for the given side) or removed (undefined). */
export const setWalkover = (match: Match, side: 'a' | 'b' | undefined, auto = false): Match => {
  const { walkover: _walkover, walkoverAuto: _auto, walkoverDismissed: _dismissed, ...rest } = match
  if (!side) {
    return rest
  }
  return { ...rest, walkover: side, ...(auto ? { walkoverAuto: true as const } : {}) }
}

/**
 * The match after the organiser took its walkover back. An automatic walkover is remembered as
 * dismissed, so the next change does not award it again while the participant is withdrawn.
 */
export const clearWalkover = (match: Match): Match => {
  const cleared = setWalkover(match, undefined)
  return match.walkoverAuto ? { ...cleared, walkoverDismissed: true } : cleared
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

/** The side that wins an open match because the other side withdrew; null when nobody does. */
const getAutoWalkoverSide = (match: Match, withdrawn: Set<ParticipantId>): 'a' | 'b' | null => {
  if (match.lineupA || match.lineupB || match.walkoverDismissed || !canAwardWalkover(match)) {
    return null
  }
  const aWithdrawn = withdrawn.has(match.a)
  const bWithdrawn = withdrawn.has(match.b)
  // When both sides withdrew, nobody wins by default: the organiser decides (or enters a result).
  if (aWithdrawn === bWithdrawn) {
    return null
  }
  return aWithdrawn ? 'b' : 'a'
}

/** The round with changed matches; the same object when no match changed. */
const mapRoundMatches = (round: Round, change: (match: Match) => Match): Round => {
  const matches = round.matches.map(change)
  const changed = matches.some((match, index) => match !== round.matches[index])
  return changed ? { ...round, matches } : round
}

/**
 * The rounds with every open match of a withdrawn participant awarded to the opponent as an
 * automatic walkover, in every round (started or not, so later rounds do not block either). Only
 * matches with two known sides are awarded; a bracket match gets its sides first and is picked up
 * by the next call. The same array when nothing changes.
 */
export const applyAutoWalkovers = (rounds: Round[], players: Participant[]): Round[] => {
  const withdrawn = new Set(players.filter((player) => player.withdrawn).map((player) => player.id))
  if (withdrawn.size === 0) {
    return rounds
  }
  const next = rounds.map((round) =>
    mapRoundMatches(round, (match) => {
      const side = getAutoWalkoverSide(match, withdrawn)
      return side ? setWalkover(match, side, true) : match
    }),
  )
  return next.every((round, index) => round === rounds[index]) ? rounds : next
}

/**
 * The rounds after a participant re-entered: only their automatic walkovers are taken back, and
 * their dismissed ones are forgotten so a later withdrawal awards them again.
 */
export const revertWithdrawalWalkovers = (rounds: Round[], id: ParticipantId): Round[] =>
  rounds.map((round) =>
    mapRoundMatches(round, (match) => {
      const side = getWithdrawnSide(match, id)
      if (!side) {
        return match
      }
      if (match.walkoverDismissed) {
        const { walkoverDismissed: _dismissed, ...rest } = match
        return rest
      }
      const isAutomaticForThem = match.walkoverAuto && match.walkover !== side
      return isAutomaticForThem ? setWalkover(match, undefined) : match
    }),
  )
