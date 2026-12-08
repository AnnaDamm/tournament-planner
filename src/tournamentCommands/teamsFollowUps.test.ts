import { describe, expect, it } from 'vitest'
import { phaseModes } from '../domain/phases/registry'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import { getParticipantSide } from '../domain/participants'
import { createEvaluationContext } from '../domain/evaluation'
import { calculateStandings } from '../domain/standings/standings'
import { getDirectStats } from '../pages/rounds/PlayerComparisonDialog'
import type { Round, TournamentSnapshot } from '../domain/types'
import { createTournamentStore } from '../store'
import { makeDevice, makeSelfReport } from '../test/selfReportFixtures'
import {
  applySettingsToSnapshot,
  createRound,
  drawTeams,
  reroll,
  saveTournamentSettings,
  startFirstPhase,
  startScheduledRound,
  undoTeamDraw,
} from '.'

const people = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: `p${index + 1}`, name: `P${index + 1}` }))

const create = (
  mode: 'fixed' | 'drawOnce' | 'drawEachRound',
  count: number,
  phaseMode: 'swiss' | 'singleElimination' = 'swiss',
): TournamentSnapshot => {
  const base = createEmptyTournamentSnapshot()
  const phaseModeImpl = phaseModes[phaseMode]!
  return {
    ...base,
    participantType: 'teams',
    teams: { mode, teamSize: 2 },
    players: people(count),
    phases: [{ ...base.phases[0], mode: phaseMode, config: phaseModeImpl.defaultConfig() }],
  }
}

describe('startScheduledRound keeps a planned round', () => {
  it('keeps the bye of a planned first round', () => {
    const store = createTournamentStore(create('fixed', 5))
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    const planned = store.getState().tournament.rounds[0]
    expect(planned.bye).toBeTruthy()
    store.dispatch(startScheduledRound(Date.now()))
    const started = store.getState().tournament.rounds[0]
    expect(started.bye).toBe(planned.bye)
    expect(started.matches.map((match) => match.id)).toEqual(
      planned.matches.map((match) => match.id),
    )
  })

  it('keeps the people sitting out of a redrawn first round', () => {
    const store = createTournamentStore(create('drawEachRound', 9))
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    const planned = store.getState().tournament.rounds[0]
    expect(planned.rest?.length).toBeGreaterThan(0)
    store.dispatch(startScheduledRound(Date.now()))
    const started = store.getState().tournament.rounds[0]
    expect(started.rest).toEqual(planned.rest)
    expect(started.matches.map((match) => match.id)).toEqual(
      planned.matches.map((match) => match.id),
    )
  })
})

describe('draw once with a knockout phase', () => {
  const sideIds = (state: TournamentSnapshot) =>
    state.rounds.flatMap((round) => round.matches.flatMap((match) => [match.a, match.b]))

  it('draws the teams before the bracket is built (start first phase)', () => {
    const store = createTournamentStore(create('drawOnce', 8, 'singleElimination'))
    store.dispatch(startFirstPhase())
    const state = store.getState().tournament
    const teamIds = new Set(state.players.map((player) => player.id))
    expect(state.players).toHaveLength(4)
    expect(state.rounds.length).toBeGreaterThan(0)
    sideIds(state)
      .filter((id) => !id.startsWith('__unknown__'))
      .forEach((id) => expect(teamIds.has(id)).toBe(true))
  })

  it('draws the teams before the bracket is built (start scheduled round)', () => {
    const store = createTournamentStore(create('drawOnce', 8, 'singleElimination'))
    store.dispatch(startScheduledRound(Date.now()))
    const state = store.getState().tournament
    const teamIds = new Set(state.players.map((player) => player.id))
    expect(state.players.every((player) => player.members?.length === 2)).toBe(true)
    sideIds(state)
      .filter((id) => !id.startsWith('__unknown__'))
      .forEach((id) => expect(teamIds.has(id)).toBe(true))
  })

  it('locks drawing and undoing once a bracket exists', () => {
    const store = createTournamentStore(create('drawOnce', 8, 'singleElimination'))
    store.dispatch(startFirstPhase())
    const before = store.getState().tournament
    store.dispatch(undoTeamDraw())
    store.dispatch(drawTeams())
    expect(store.getState().tournament).toBe(before)
  })
})

describe('phones of people who are drawn into teams', () => {
  const withPhone = (snapshot: TournamentSnapshot): TournamentSnapshot => ({
    ...snapshot,
    selfReport: { ...makeSelfReport(), devices: { p1: [makeDevice('d1')] } },
  })

  it.each([
    ['starting the bracket', () => startFirstPhase(), 'singleElimination'],
    ['rerolling the first round', () => reroll(1), 'swiss'],
  ] as const)('lose their registration when %s', (_name, command, phaseMode) => {
    const store = createTournamentStore(withPhone(create('drawOnce', 8, phaseMode)))
    if (phaseMode === 'swiss') {
      store.dispatch(createRound())
    }
    store.dispatch(command())
    expect(store.getState().tournament.selfReport?.revokedDeviceIds).toContain('d1')
  })

  it('lose it too when a stored tournament dissolves its teams', () => {
    const store = createTournamentStore(create('drawOnce', 6))
    store.dispatch(drawTeams())
    const drawn = store.getState().tournament
    const [team] = drawn.players
    const stored = {
      ...drawn,
      selfReport: { ...makeSelfReport(), devices: { [team.id]: [makeDevice('team-phone')] } },
    }
    const settings = { ...stored, teams: { mode: 'drawEachRound' as const, teamSize: 2 } }
    const applied = applySettingsToSnapshot(stored, settings)
    expect(applied.selfReport?.revokedDeviceIds).toContain('team-phone')
  })
})

describe('saving settings with teams', () => {
  it('dissolves drawn teams when switching to draw every round', () => {
    const store = createTournamentStore(create('drawOnce', 6))
    store.dispatch(drawTeams())
    expect(store.getState().tournament.players).toHaveLength(3)
    const settings = store.getState().tournament
    store.dispatch(
      saveTournamentSettings({ ...settings, teams: { mode: 'drawEachRound', teamSize: 2 } }),
    )
    const state = store.getState().tournament
    expect(state.teams.mode).toBe('drawEachRound')
    expect(state.players.map((player) => player.id).sort()).toEqual(people(6).map((p) => p.id))
    expect(state.players.some((player) => player.members)).toBe(false)
  })

  it('drops the members of fixed teams when switching to draw every round', () => {
    const snapshot = create('fixed', 2)
    snapshot.players = [
      {
        id: 't1',
        name: 'Team 1',
        members: [
          { id: 'a', name: 'A' },
          { id: 'b', name: 'B' },
        ],
      },
      {
        id: 't2',
        name: 'Team 2',
        members: [
          { id: 'c', name: 'C' },
          { id: 'd', name: 'D' },
        ],
      },
    ]
    const store = createTournamentStore(snapshot)
    store.dispatch(
      saveTournamentSettings({ ...snapshot, teams: { mode: 'drawEachRound', teamSize: 2 } }),
    )
    expect(store.getState().tournament.players.map((player) => player.id)).toEqual([
      'a',
      'b',
      'c',
      'd',
    ])
  })

  it('rejects non-Swiss phases once a tournament with redrawn teams has started', () => {
    const store = createTournamentStore(create('drawEachRound', 8))
    store.dispatch(startScheduledRound(Date.now()))
    const state = store.getState().tournament
    store.dispatch(
      saveTournamentSettings({
        ...state,
        phases: [
          {
            ...state.phases[0],
            mode: 'singleElimination',
            config: phaseModes.singleElimination!.defaultConfig(),
          },
        ],
      }),
    )
    expect(store.getState().tournament.phases[0].mode).toBe('swiss')
    expect(store.getState().tournament.teams.mode).toBe('drawEachRound')
  })
})

describe('people sitting out', () => {
  const ctxOf = (snapshot: TournamentSnapshot) => createEvaluationContext(snapshot)
  const rest = (startedNext: boolean): Round[] => {
    const first: Round = {
      number: 1,
      phaseId: 'phase-1',
      format: { winningGames: 1 },
      rest: ['p9'],
      matches: [],
    }
    const second: Round = {
      number: 2,
      phaseId: 'phase-1',
      format: { winningGames: 1 },
      matches: [],
    }
    return [first, startedNext ? { ...second, startedAt: '2026-01-01T10:00:00.000Z' } : second]
  }

  it('credits a win like a bye once the next round started', () => {
    const snapshot = create('drawEachRound', 9)
    const row = (rounds: Round[]) =>
      calculateStandings(snapshot.players, rounds, ctxOf(snapshot)).find((p) => p.id === 'p9')!
    expect(row(rest(false)).wins).toBe(0)
    const credited = row(rest(true))
    expect(credited.wins).toBe(1)
    expect(credited.setsWon).toBeGreaterThan(0)
  })
})

describe('direct comparison with drawn teams', () => {
  const ctx = ctxFor()
  function ctxFor() {
    return createEvaluationContext(createEmptyTournamentSnapshot())
  }
  const round: Round = {
    number: 1,
    phaseId: 'phase-1',
    format: { winningGames: 1 },
    matches: [
      {
        id: 'm',
        a: '__team__:1:0',
        b: '__team__:1:1',
        lineupA: ['p1', 'p2'],
        lineupB: ['p3', 'p4'],
        scoreA: '',
        scoreB: '',
        sets: [{ a: '21', b: '10' }],
      },
    ],
  }

  it('counts opponents in drawn lineups and ignores partners', () => {
    const [first, second] = getDirectStats(ctx, 'p1', 'p3', [round])
    expect([first.played, first.wins, second.losses]).toEqual([1, 1, 1])
    const [partner] = getDirectStats(ctx, 'p1', 'p2', [round])
    expect(partner.played).toBe(0)
    expect(getParticipantSide(round.matches[0], 'p4')).toBe('b')
  })
})
