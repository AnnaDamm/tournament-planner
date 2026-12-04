import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../snapshot'
import type { Participant, Phase, Round } from '../types'
import { createDefaultPhase } from '../defaults'
import { match } from '../../test/fixtures'
import { drawTeams } from './draw'
import { canChangeDrawnTeams, getAutoDrawnPlayers } from './drawPermissions'

const people = (count: number): Participant[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    name: `Person ${index + 1}`,
  }))

describe('auto draw', () => {
  const state = (mode: 'fixed' | 'drawOnce' | 'drawEachRound') => ({
    participantType: 'teams' as const,
    teams: { mode, teamSize: 2 },
    players: people(4),
    rounds: [],
    phases: createEmptyTournamentSnapshot().phases,
  })

  it('draws on the first plan only for draw-once tournaments that are not drawn yet', () => {
    expect(getAutoDrawnPlayers(state('drawOnce'))).toHaveLength(2)
    expect(getAutoDrawnPlayers(state('fixed'))).toBeNull()
    expect(getAutoDrawnPlayers(state('drawEachRound'))).toBeNull()
    const drawn = { ...state('drawOnce'), players: drawTeams(people(4), 2) }
    expect(getAutoDrawnPlayers(drawn)).toBeNull()
  })
})

describe('canChangeDrawnTeams', () => {
  const swiss = [createDefaultPhase()]
  const bracket: Phase[] = [{ ...createDefaultPhase(), mode: 'singleElimination', config: {} }]
  const make = (number: number, sets: Array<[number, number]>): Round => ({
    number,
    phaseId: createDefaultPhase().id,
    format: { winningGames: 2 },
    matches: [match(`m${number}`, 'p1', 'p2', sets)],
  })
  const planned = (number: number) => make(number, [])
  const scored = (number: number) => make(number, [[21, 10]])

  it('allows changes before any round exists', () => {
    expect(canChangeDrawnTeams({ rounds: [], phases: swiss })).toBe(true)
  })

  it('forbids changes once a score was entered in any round', () => {
    expect(canChangeDrawnTeams({ rounds: [scored(1)], phases: swiss })).toBe(false)
    expect(canChangeDrawnTeams({ rounds: [planned(1), scored(2)], phases: swiss })).toBe(false)
  })

  it('allows one planned round without scores in a manual-rounds (Swiss) phase', () => {
    expect(canChangeDrawnTeams({ rounds: [planned(1)], phases: swiss })).toBe(true)
  })

  it('forbids changes once a bracket round is built', () => {
    expect(canChangeDrawnTeams({ rounds: [planned(1)], phases: bracket })).toBe(false)
  })

  it('forbids changes with two rounds even without scores', () => {
    expect(canChangeDrawnTeams({ rounds: [planned(1), planned(2)], phases: swiss })).toBe(false)
  })
})
