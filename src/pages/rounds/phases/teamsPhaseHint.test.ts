import { describe, expect, it } from 'vitest'
import { getTeamsPhaseHint } from './teamsPhaseHint'

const swiss = [{ mode: 'swiss' as const }]
const bracket = [{ mode: 'swiss' as const }, { mode: 'singleElimination' as const }]

describe('getTeamsPhaseHint', () => {
  it('has no hint for individual participants', () => {
    const hint = getTeamsPhaseHint({
      participantType: 'players',
      teamMode: 'drawEachRound',
      phases: bracket,
      started: false,
    })
    expect(hint).toBeNull()
  })

  it('has no hint while all phases are Swiss', () => {
    const hint = getTeamsPhaseHint({
      participantType: 'teams',
      teamMode: 'drawEachRound',
      phases: swiss,
      started: false,
    })
    expect(hint).toBeNull()
  })

  it('has no hint for teams that are not drawn every round', () => {
    const hint = getTeamsPhaseHint({
      participantType: 'teams',
      teamMode: 'drawOnce',
      phases: bracket,
      started: false,
    })
    expect(hint).toBeNull()
  })

  it('warns that the teams fall back to "draw once" before the start', () => {
    const hint = getTeamsPhaseHint({
      participantType: 'teams',
      teamMode: 'drawEachRound',
      phases: bracket,
      started: false,
    })
    expect(hint).toBe('teamsDrawEachRoundNeedsSwiss')
  })

  it('warns that the edit is discarded after the start', () => {
    const hint = getTeamsPhaseHint({
      participantType: 'teams',
      teamMode: 'drawEachRound',
      phases: bracket,
      started: true,
    })
    expect(hint).toBe('teamsDrawEachRoundStartedNeedsSwiss')
  })
})
