import { describe, expect, it } from 'vitest'
import { getPhaseInfo } from './phaseInfo'
import type { Phase } from '../../tournamentTypes'

const makePhase = (id: string, mode: string): Phase => ({ id, mode }) as unknown as Phase

describe('getPhaseInfo', () => {
  it('provides a standings view for elimination, placement and groups', () => {
    for (const mode of ['singleElimination', 'doubleElimination', 'placement', 'roundRobin']) {
      const phases = [makePhase('p1', mode)]
      expect(getPhaseInfo(phases, 'p1').standingsView).toBeDefined()
    }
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

  it('refers to a tab only when the tabs are shown', () => {
    const phases = [makePhase('p1', 'swiss'), makePhase('p2', 'singleElimination')]
    expect(getPhaseInfo(phases, 'p2').panelLabelledBy).toBe('ranking-phase-tab-p2')
    expect(getPhaseInfo([phases[0]], 'p1').panelLabelledBy).toBeUndefined()
  })

  it('marks a later phase as not started until it has a start time', () => {
    const first = makePhase('p1', 'roundRobin')
    const later = makePhase('p2', 'singleElimination')
    const startedLater = { ...later, startedAt: '2026-12-11T10:00:00.000Z' } as Phase
    expect(getPhaseInfo([first, later], 'p1').phaseNotStarted).toBe(false)
    expect(getPhaseInfo([first, later], 'p2').phaseNotStarted).toBe(true)
    expect(getPhaseInfo([first, startedLater], 'p2').phaseNotStarted).toBe(false)
  })
})
