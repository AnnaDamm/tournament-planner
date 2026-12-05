import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPhaseMode } from './domain/phases/registry'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from './domain/snapshot'
import type { PhaseModeId, TournamentSnapshot } from './domain/types'
import { addTournament, getStoredSnapshot } from './storage'
import { createTournamentStore } from './store'
import { stubLocalStorage } from './test/localStorageStub'
import { serializeTournament } from './tournamentExport'
import {
  createRound,
  drawTeams,
  setParticipantMembers,
  startFirstPhase,
} from './tournamentCommands'

afterEach(() => vi.unstubAllGlobals())

const fixture = (name: string) =>
  readFileSync(new URL(`./test/fixtures/${name}`, import.meta.url), 'utf8')

/** What the import buttons do with a chosen file: parse its text, then store it as a new tournament. */
const importText = (text: string) => {
  const snapshot = parseTournamentSnapshot(JSON.parse(text))
  expect(snapshot).not.toBeNull()
  return {
    snapshot: snapshot as TournamentSnapshot,
    id: addTournament(snapshot as TournamentSnapshot),
  }
}

const generate = (mode: PhaseModeId, participantType: 'players' | 'teams' = 'players') => {
  const base = createEmptyTournamentSnapshot()
  const phase = { ...base.phases[0], mode, config: getPhaseMode(mode)?.defaultConfig() }
  const players = Array.from({ length: 8 }, (_, index) => ({
    id: `p${index + 1}`,
    name: `Player ${index + 1}`,
  }))
  const store = createTournamentStore({
    ...base,
    participantType,
    players,
    phases: [phase],
    courtCount: 2,
  })
  if (participantType === 'teams') {
    players.forEach((player, index) => {
      store.dispatch(
        setParticipantMembers(player.id, [
          { id: `m${index}a`, name: 'A' },
          { id: `m${index}b`, name: 'B' },
        ]),
      )
    })
    store.dispatch(drawTeams())
  }
  store.dispatch(startFirstPhase())
  if (store.getState().tournament.rounds.length === 0) {
    store.dispatch(createRound())
  }
  const tournament = store.getState().tournament
  // Play the first round, so scores, sets and standings are part of the export.
  const rounds = tournament.rounds.map((round, index) =>
    index === 0
      ? {
          ...round,
          startedAt: '2026-01-01T10:00:00.000Z',
          matches: round.matches.map((item) => ({
            ...item,
            sets: [{ a: '21', b: '15' }],
          })),
        }
      : round,
  )
  return { ...tournament, rounds }
}

describe('exporting and importing a tournament again', () => {
  it('imports the exported file of the app as a new tournament', () => {
    stubLocalStorage()
    const { snapshot, id } = importText(fixture('exported-tournament.json'))
    expect(id).toBeTruthy()
    expect(getStoredSnapshot(id as string)?.tournamentName).toBe(snapshot.tournamentName)
    expect(snapshot.rounds).toHaveLength(1)
  })

  it.each([
    ['swiss', 'players'],
    ['singleElimination', 'players'],
    ['doubleElimination', 'players'],
    ['roundRobin', 'players'],
    ['placement', 'players'],
    ['swiss', 'teams'],
  ] as const)('round-trips a generated %s tournament of %s', (mode, type) => {
    stubLocalStorage()
    const exported = generate(mode, type)
    expect(exported.rounds.length).toBeGreaterThan(0)
    const { snapshot, id } = importText(serializeTournament(exported))
    expect(id).toBeTruthy()
    expect(snapshot.rounds).toEqual(exported.rounds)
    expect(snapshot.players).toEqual(exported.players)
    expect(snapshot.phases).toEqual(exported.phases)
  })

  it.each([1, 64])('keeps %s courts, also on a match', (courts) => {
    stubLocalStorage()
    const exported = generate('singleElimination')
    const rounds = exported.rounds.map((round) => ({
      ...round,
      courtCount: courts,
      matches: round.matches.map((item) => ({ ...item, court: courts })),
    }))
    const { snapshot } = importText(
      serializeTournament({ ...exported, courtCount: courts, rounds }),
    )
    expect(snapshot.courtCount).toBe(courts)
    expect(snapshot.rounds[0].courtCount).toBe(courts)
    expect(snapshot.rounds[0].matches[0].court).toBe(courts)
  })

  it('keeps edge values of match formats', () => {
    stubLocalStorage()
    const exported = generate('singleElimination')
    const format = { winningGames: 99, fixedGames: 99, gamePoints: 1_000_000 }
    const rounds = exported.rounds.map((round) => ({
      ...round,
      matches: round.matches.map((item) => ({ ...item, format })),
    }))
    const { snapshot } = importText(serializeTournament({ ...exported, rounds }))
    expect(snapshot.rounds[0].matches[0].format).toEqual(format)
  })

  it.each(['v1-small-finished.json', 'v1-mid-unknowns.json', 'v1-teams-courts-bye.json'])(
    'accepts the committed fixture %s',
    (name) => {
      expect(parseTournamentSnapshot(JSON.parse(fixture(name)))).not.toBeNull()
    },
  )
})
