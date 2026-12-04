import { rankParticipants } from '../../ranking/rank'
import type { RankingParticipant } from '../../ranking/types'
import type { EvaluationContext } from '../../evaluation'
import type { Participant, ParticipantId, Round } from '../../types'

export type GroupInfo = { group: string; participantIds: ParticipantId[] }

/** The groups of a started phase (in order) and their members, read from the group matches. */
export const getGroups = (rounds: Round[]): GroupInfo[] => {
  const groups = new Map<string, Set<ParticipantId>>()
  rounds.forEach((round) =>
    round.matches.forEach((match) => {
      if (!match.group) {
        return
      }
      const members = groups.get(match.group) ?? new Set<ParticipantId>()
      members.add(match.a)
      members.add(match.b)
      groups.set(match.group, members)
    }),
  )
  return [...groups.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([group, members]) => ({ group, participantIds: [...members] }))
}

export type GroupStanding = { group: string; rows: RankingParticipant[] }

/** The ranking of every group: only the matches of the group count. */
export const getGroupStandings = (
  entrants: Participant[],
  rounds: Round[],
  ctx: EvaluationContext,
): GroupStanding[] =>
  getGroups(rounds).map(({ group, participantIds }) => {
    const members = new Set(participantIds)
    const players = entrants.filter((player) => members.has(player.id))
    const groupRounds = rounds.map((round) => ({
      ...round,
      bye: null,
      matches: round.matches.filter((match) => match.group === group),
    }))
    return { group, rows: rankParticipants(players, groupRounds, ctx) }
  })

export type RestingGroup = { group: string; participantIds: ParticipantId[] }

/**
 * The participants of every group that have no match in this round (odd groups). Pure: the
 * resting player is derived, never stored as the bye of the round.
 */
export const getRestingParticipants = (
  rounds: Round[],
  round: Round,
  entrants: Participant[] = [],
): RestingGroup[] => {
  const withdrawn = new Set(
    entrants.filter((player) => player.withdrawn).map((player) => player.id),
  )
  return getGroups(rounds).flatMap(({ group, participantIds }) => {
    const playing = new Set(
      round.matches.filter((match) => match.group === group).flatMap((m) => [m.a, m.b]),
    )
    if (playing.size === 0) {
      return []
    }
    const resting = participantIds.filter((id) => !playing.has(id) && !withdrawn.has(id))
    return resting.length > 0 ? [{ group, participantIds: resting }] : []
  })
}
