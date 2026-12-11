import { describe, expect, it } from 'vitest'
import { getPhaseName } from './phaseName'
import type { Phase } from '../../domain/types'

const phase = (id: string, mode: string, name = ''): Phase =>
  ({ id, mode, name, entry: { kind: 'all' } }) as unknown as Phase

describe('getPhaseName', () => {
  it('uses the own name or the label of the mode', () => {
    expect(getPhaseName(phase('p1', 'swiss', ' Vorrunde '))).toBe('Vorrunde')
    expect(getPhaseName(phase('p1', 'swiss'))).toBe('Swiss system')
  })

  it('numbers unnamed phases that share their mode with another unnamed phase', () => {
    const phases = [phase('p1', 'swiss'), phase('p2', 'singleElimination'), phase('p3', 'swiss')]
    expect(getPhaseName(phases[0], phases)).toBe('Swiss system (Phase 1)')
    expect(getPhaseName(phases[1], phases)).toBe('Single elimination')
    expect(getPhaseName(phases[2], phases)).toBe('Swiss system (Phase 3)')
  })

  it('keeps the plain label when the other phase of the mode has a name', () => {
    const phases = [phase('p1', 'swiss'), phase('p2', 'swiss', 'Finale')]
    expect(getPhaseName(phases[0], phases)).toBe('Swiss system')
  })
})
