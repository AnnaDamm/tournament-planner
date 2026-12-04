import { DEFAULT_PHASE_ID } from '../domain/defaults'
import type { Match, Participant, Round } from '../domain/types'
import type { Match as V1Match, Participant as V1Participant, Round as V1Round } from './legacyApi'

type SetScore = { a: string; b: string }

export const player = (
  id: string,
  name = id,
  extra: Partial<V1Participant> = {},
): V1Participant => ({
  id,
  name,
  wins: 0,
  losses: 0,
  scored: 0,
  conceded: 0,
  ...extra,
})

export const makePlayers = (count: number): V1Participant[] =>
  Array.from({ length: count }, (_, index) =>
    player(`p${index + 1}`, `Player ${String.fromCharCode(65 + index)}`),
  )

export const set = (a: number | string, b: number | string): SetScore => ({
  a: String(a),
  b: String(b),
})

export const match = (
  id: string,
  a: string,
  b: string,
  sets: Array<[number | string, number | string]> = [],
  extra: Partial<V1Match> = {},
): V1Match => ({
  id,
  a,
  b,
  scoreA: '',
  scoreB: '',
  ...(sets.length ? { sets: sets.map(([x, y]) => set(x, y)) } : {}),
  ...extra,
})

/** Legacy (V1) round, used by the legacy API and V1 snapshot tests. */
export const legacyRound = (
  number: number,
  matches: V1Match[],
  extra: Partial<V1Round> = {},
): V1Round => ({
  number,
  winningGames: 2,
  matches,
  ...extra,
})

/** Current round in the default phase. */
export const round = (number: number, matches: Match[], extra: Partial<Round> = {}): Round => ({
  number,
  phaseId: DEFAULT_PHASE_ID,
  format: { winningGames: 2 },
  matches,
  ...extra,
})

export const people = (count: number): Participant[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    name: `Person ${index + 1}`,
  }))
