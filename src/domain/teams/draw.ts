import { createId } from '../ids'
import { getPhaseMode } from '../phases/registry'
import { hasEnteredScore } from '../scoring/games'
import type { Participant, TournamentSnapshot } from '../types'

export type Random = () => number

/** Fisher-Yates shuffle; the only source of randomness is `random`. */
export const shuffle = <T>(items: T[], random: Random = Math.random): T[] => {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

/**
 * The size teams are actually formed with: at most `size`, but small fields still make at
 * least two teams (otherwise nobody could play).
 */
export const getEffectiveTeamSize = (count: number, size: number) =>
  Math.max(1, Math.min(Math.floor(size), Math.ceil(count / 2)))

/** Cuts a list into chunks of `size`. The leftover forms ONE smaller last chunk. */
export const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  )

export const joinNames = (names: string[]) => names.join(' & ')

/** The number of matches per round when the teams are redrawn every round. */
export const getRedrawMatchesPerRound = (activeCount: number, size: number) =>
  Math.floor(getRedrawTeamCount(activeCount, size) / 2)

/**
 * Teams drawn every round are never undersized: at most `size` people per team, but small
 * fields still make two full teams.
 */
export const getRedrawTeamSize = (count: number, size: number) =>
  Math.max(1, Math.min(Math.floor(size), Math.floor(count / 2)))

/** The number of full teams of a redrawn round; the people left over sit out individually. */
export const getRedrawTeamCount = (count: number, size: number) =>
  Math.floor(count / getRedrawTeamSize(count, size))

/** Turns drawn teams back into the individual people (also keeps single participants). */
export const dissolveTeams = (players: Participant[]): Participant[] =>
  players.flatMap((player) =>
    player.members?.length ? player.members.map(({ id, name }) => ({ id, name })) : [player],
  )

export const hasDrawnTeams = (players: Participant[]) =>
  players.some((player) => player.members?.length)

/**
 * Draws random teams of `size` out of the people for the whole tournament ("draw once").
 * Existing drawn teams are dissolved first, withdrawn people are not drawn and stay as they
 * are. When the number of people is not a multiple of the size, the leftover forms one smaller
 * team. Each team becomes a participant named after its members, with `members` set.
 */
export const drawTeams = (
  players: Participant[],
  size: number,
  random: Random = Math.random,
): Participant[] => {
  const people = dissolveTeams(players)
  const active = people.filter((person) => !person.withdrawn)
  const withdrawn = people.filter((person) => person.withdrawn)
  const teamSize = getEffectiveTeamSize(active.length, size)
  const taken = new Set(people.map((person) => person.id))
  const teams = chunk(shuffle(active, random), teamSize).map((group): Participant => {
    let id = createId()
    while (taken.has(id)) id = createId()
    taken.add(id)
    return {
      id,
      name: joinNames(group.map((person) => person.name)),
      members: group.map(({ id: memberId, name }) => ({ id: memberId, name })),
    }
  })
  return [...teams, ...withdrawn]
}

type DrawState = Pick<
  TournamentSnapshot,
  'participantType' | 'teams' | 'players' | 'rounds' | 'phases'
>

/** Drawing or undoing is possible until the first score; later rounds were planned with the old teams. */
export const canChangeDrawnTeams = (state: Pick<DrawState, 'rounds' | 'phases'>) =>
  !state.rounds.some((round) => round.matches.some((match) => hasEnteredScore(match))) &&
  (state.rounds.length === 0 ||
    // One planned Swiss round can be planned again; a built bracket references the teams.
    (state.rounds.length === 1 &&
      getPhaseMode(state.phases[0]?.mode)?.capabilities.manualRounds === true))

/**
 * The people of a "draw once" tournament turned into teams, when planning the first round
 * and the teams were not drawn yet; null when nothing has to be drawn.
 */
export const getAutoDrawnPlayers = (state: DrawState): Participant[] | null =>
  state.participantType === 'teams' &&
  state.teams.mode === 'drawOnce' &&
  !hasDrawnTeams(state.players) &&
  state.players.filter((player) => !player.withdrawn).length >= 2 &&
  canChangeDrawnTeams(state)
    ? drawTeams(state.players, state.teams.teamSize)
    : null

/** Matches per round to expect for planning when the next rounds do not exist yet. */
export const getMatchesPerRound = (
  state: Pick<TournamentSnapshot, 'participantType' | 'teams' | 'players'>,
) => {
  const active = state.players.filter((player) => !player.withdrawn).length
  return state.participantType === 'teams' && state.teams.mode === 'drawEachRound'
    ? getRedrawMatchesPerRound(active, state.teams.teamSize)
    : Math.floor(active / 2)
}
