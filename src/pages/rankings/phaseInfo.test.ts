import { describe, expect, it } from 'vitest'
import { getPhaseInfo } from './phaseInfo'
import type { Phase } from '../../tournamentTypes'

const makePhase = (id: string, mode: string): Phase => ({ id, mode }) as unknown as Phase

describe('getPhaseInfo', () => {
  it('shows the standings view above the participant table for elimination and placement', () => {
    for (const mode of ['singleElimination', 'doubleElimination', 'placement']) {
      const phases = [makePhase('p1', mode)]
      expect(getPhaseInfo(phases, 'p1').standingsView).toBeDefined()
    }
  })

  it('keeps the groups standings replacing the participant table', () => {
    expect(getPhaseInfo([makePhase('p1', 'roundRobin')], 'p1').showsParticipantTable).toBe(false)
    expect(getPhaseInfo([makePhase('p1', 'placement')], 'p1').showsParticipantTable).toBe(true)
    expect(getPhaseInfo([makePhase('p1', 'swiss')], 'p1').showsParticipantTable).toBe(true)
  })

  it('has no separate standings view for swiss', () => {
    const phases = [makePhase('p1', 'swiss')]
    expect(getPhaseInfo(phases, 'p1').standingsView).toBeFalsy()
  })

  it('marks only tab panels when several phases exist', () => {
    const phases = [makePhase('p1', 'swiss'), makePhase('p2', 'singleElimination')]
    expect(getPhaseInfo(phases, 'p2').panelRole).toBe('tabpanel')
    expect(getPhaseInfo([phases[0]], 'p1').panelRole).toBeUndefined()
  })
})
