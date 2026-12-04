import type { EvaluationContext } from '../evaluation'
import { calculateStandings } from '../standings/standings'
import type { Match, Participant, ParticipantId, Round } from '../types'
import type { PhaseCapabilities, RoundPlan } from '../phases/types'
import {
  chunk,
  getEffectiveTeamSize,
  getRedrawTeamCount,
  getRedrawTeamSize,
  shuffle,
  type Random,
} from './draw'

const TEAM_ID_PREFIX = '__team__:'

/** Ephemeral id of one side of a match whose team is drawn for that round. */
export const teamSideId = (roundNumber: number, index: number) =>
  `${TEAM_ID_PREFIX}${roundNumber}:${index}`

export const isTeamSideId = (id: string) => id.startsWith(TEAM_ID_PREFIX)

const pairKey = (first: ParticipantId, second: ParticipantId) =>
  first < second ? `${first}|${second}` : `${second}|${first}`

/** How often every two people have been partners in the given earlier teams. */
export const countPartners = (previousLineups: ParticipantId[][]) => {
  const counts = new Map<string, number>()
  previousLineups.forEach((lineup) =>
    lineup.forEach((first, index) =>
      lineup.slice(index + 1).forEach((second) => {
        const key = pairKey(first, second)
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }),
    ),
  )
  return counts
}

const MAX_RESTARTS = 40

/** The cost of a team: every pair of members counts quadratically with how often it was a team. */
const createTeamCost = (counts: Map<string, number>) => (team: ParticipantId[]) =>
  team.reduce(
    (sum, first, index) =>
      sum +
      team.slice(index + 1).reduce((inner, second) => {
        const times = counts.get(pairKey(first, second)) ?? 0
        return inner + times * times
      }, 0),
    0,
  )

type TeamCost = ReturnType<typeof createTeamCost>

/** Swaps single members between two teams while that lowers their combined cost. */
const improveTeamPair = (
  teams: ParticipantId[][],
  first: number,
  second: number,
  teamCost: TeamCost,
) => {
  let improved = false
  for (let x = 0; x < teams[first].length; x += 1) {
    for (let y = 0; y < teams[second].length; y += 1) {
      const before = teamCost(teams[first]) + teamCost(teams[second])
      const swappedFirst = teams[first].map((id, index) => (index === x ? teams[second][y] : id))
      const swappedSecond = teams[second].map((id, index) => (index === y ? teams[first][x] : id))
      if (teamCost(swappedFirst) + teamCost(swappedSecond) < before) {
        teams[first] = swappedFirst
        teams[second] = swappedSecond
        improved = true
      }
    }
  }
  return improved
}

/** One sweep over all pairs of teams; true when any swap helped. */
const improvePass = (teams: ParticipantId[][], teamCost: TeamCost) => {
  let improved = false
  for (let first = 0; first < teams.length; first += 1) {
    for (let second = first + 1; second < teams.length; second += 1) {
      improved = improveTeamPair(teams, first, second, teamCost) || improved
    }
  }
  return improved
}

/**
 * Forms the teams of one round. People are shuffled into teams of `size` (the leftover forms
 * ONE smaller team); then members are swapped between teams as long as that reduces the number
 * of repeated partnerships (a pair that already was a team counts quadratically with how often
 * it happened). Several random restarts are tried and the best result is kept; a result
 * without any repeated partner ends the search at once. With enough people this avoids repeated
 * partners completely; otherwise it minimises them.
 */
export const drawRoundLineups = (
  playerIds: ParticipantId[],
  size: number,
  previousLineups: ParticipantId[][] = [],
  random: Random = Math.random,
): ParticipantId[][] => {
  if (playerIds.length === 0) {
    return []
  }
  const counts = countPartners(previousLineups)
  const teamSize = getEffectiveTeamSize(playerIds.length, size)
  const teamCost = createTeamCost(counts)
  const improve = (teams: ParticipantId[][]) => {
    let improved = true
    while (improved) {
      improved = improvePass(teams, teamCost)
    }
    return teams
  }
  let best: ParticipantId[][] = []
  let bestCost = Infinity
  for (let attempt = 0; attempt < MAX_RESTARTS && bestCost > 0; attempt += 1) {
    const teams = improve(chunk(shuffle(playerIds, random), teamSize))
    const cost = teams.reduce((sum, team) => sum + teamCost(team), 0)
    if (cost < bestCost) {
      best = teams
      bestCost = cost
    }
  }
  return best
}

/** The drawn teams of all rounds before (every side of every match). */
const getPreviousLineups = (rounds: Round[]) =>
  rounds.flatMap((round) =>
    round.matches.flatMap((match) => [match.lineupA, match.lineupB].filter((lineup) => lineup)),
  ) as ParticipantId[][]

const countRests = (rounds: Round[]) => {
  const rested = new Map<ParticipantId, number>()
  rounds.forEach((round) => round.rest?.forEach((id) => rested.set(id, (rested.get(id) ?? 0) + 1)))
  return rested
}

/** The team that sits out when the number of teams is odd: the one that rested least so far. */
const chooseResting = (
  teams: ParticipantId[][],
  rested: Map<ParticipantId, number>,
  random: Random,
) => {
  const load = (team: ParticipantId[]) =>
    team.reduce((sum, id) => sum + (rested.get(id) ?? 0), 0) / team.length
  const lowest = Math.min(...teams.map(load))
  const candidates = teams.filter((team) => load(team) === lowest)
  return candidates[Math.floor(random() * candidates.length)]
}

/**
 * Plans a round in which the teams are drawn anew ("draw every round"): people are ranked
 * individually, the teams exist for this round only. Sides get the ephemeral ids
 * `__team__:<round>:<n>` plus `lineupA`/`lineupB`; the teams are paired randomly.
 *
 * Teams are never undersized: the people who cannot fill a full team sit out individually
 * (`rest`), preferring those who rested the fewest times; when the number of full teams is
 * odd, one full team sits out as well (again the one that rested least).
 */
// oxlint-disable-next-line eslint/max-params -- positional public API, pinned by the tests
export const planTeamRound = (
  entrants: Participant[],
  previousRounds: Round[],
  roundNumber: number,
  size: number,
  ctx: EvaluationContext,
  random: Random = Math.random,
): RoundPlan => {
  const active = entrants.filter((player) => !player.withdrawn)
  // Results against participants who withdrew later still count in the table.
  const standings = calculateStandings(entrants, previousRounds, ctx).filter(
    (item) => !item.withdrawn,
  )
  const rested = countRests(previousRounds)
  const teamSize = getRedrawTeamSize(active.length, size)
  const playingCount = getRedrawTeamCount(active.length, size) * teamSize
  // Fewest rests first; the shuffle decides between equals.
  const byRests = shuffle(
    active.map((player) => player.id),
    random,
  ).sort((first, second) => (rested.get(first) ?? 0) - (rested.get(second) ?? 0))
  const leftover = byRests.slice(0, active.length - playingCount)
  const leftoverSet = new Set(leftover)
  const lineups = drawRoundLineups(
    byRests.filter((id) => !leftoverSet.has(id)),
    teamSize,
    getPreviousLineups(previousRounds),
    random,
  )
  const restingTeam = lineups.length % 2 === 1 ? chooseResting(lineups, rested, random) : undefined
  const playing = shuffle(
    lineups.filter((team) => team !== restingTeam),
    random,
  )
  const matches: Match[] = Array.from({ length: Math.floor(playing.length / 2) }, (_, index) => ({
    id: `${roundNumber}-${index}-${random().toString(36).slice(2, 8)}`,
    a: teamSideId(roundNumber, index * 2),
    b: teamSideId(roundNumber, index * 2 + 1),
    lineupA: playing[index * 2],
    lineupB: playing[index * 2 + 1],
    scoreA: '',
    scoreB: '',
  }))
  const rest = [...leftover, ...(restingTeam ?? [])]
  return { standings, bye: null, matches, ...(rest.length ? { rest } : {}) }
}

/** Rounds with drawn teams cannot swap single people or move a bye. */
export const getRoundCapabilities = (
  round: Round,
  capabilities: PhaseCapabilities,
): PhaseCapabilities =>
  round.matches.some((match) => match.lineupA || match.lineupB)
    ? { ...capabilities, swapParticipants: false, rerollBye: false, fillUnknown: false }
    : capabilities
