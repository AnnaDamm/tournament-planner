import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../snapshot'
import type { Participant } from '../types'
import { drawTeams } from './draw'
import { getAutoDrawnPlayers } from './drawPermissions'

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
