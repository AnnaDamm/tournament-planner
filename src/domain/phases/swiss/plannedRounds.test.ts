import { describe, expect, it } from 'vitest'
import { twoPhaseSnapshot } from '../../../test/phases'
import type { Phase, TournamentSnapshot } from '../../types'
import { parseTournamentSnapshot } from '../../snapshot'
import { canCreateRound, getStartablePhase, isPhaseComplete } from '../phaseState'
import { getRoundProgress } from '../roundProgress'
import { mergePhasesOnSave } from '../scope'
import { swissMode } from './index'
import { parseSwissConfig, suggestSwissRounds } from './config'
import { getVirtualWins } from './accelerated'

const withPlannedRounds = (plannedRounds: number | undefined): TournamentSnapshot => {
  const snapshot = twoPhaseSnapshot()
  const [first, second] = snapshot.phases
  const config =
    plannedRounds === undefined ? { variant: 'standard' } : { variant: 'standard', plannedRounds }
  return { ...snapshot, phases: [{ ...first, config }, second] }
}

describe('parsing the planned rounds', () => {
  it('keeps a valid number and clamps it', () => {
    expect(parseSwissConfig({ variant: 'standard', plannedRounds: 5 })?.plannedRounds).toBe(5)
    expect(parseSwissConfig({ variant: 'standard', plannedRounds: 4.9 })?.plannedRounds).toBe(4)
    expect(parseSwissConfig({ variant: 'standard', plannedRounds: 5000 })?.plannedRounds).toBe(99)
  })

  it('treats 0, negative and invalid values as open-ended instead of rejecting the config', () => {
    for (const plannedRounds of [0, -3, Number.NaN, Infinity, '4', null]) {
      expect(parseSwissConfig({ variant: 'danish', plannedRounds })).toEqual({ variant: 'danish' })
    }
    expect(parseSwissConfig({ variant: 'standard' })).toEqual({ variant: 'standard' })
  })

  it('keeps the accelerated rounds within the planned rounds', () => {
    const config = parseSwissConfig({
      variant: 'accelerated',
      acceleratedRounds: 6,
      plannedRounds: 3,
    })
    expect(config).toEqual({ variant: 'accelerated', acceleratedRounds: 3, plannedRounds: 3 })
    const players = twoPhaseSnapshot().players
    expect(getVirtualWins(players, 3, config!)).toBeUndefined()
    expect(getVirtualWins(players, 2, config!)).toBeDefined()
  })

  it('survives the snapshot parser', () => {
    const parsed = parseTournamentSnapshot(withPlannedRounds(3))
    expect(parsed.phases[0].config).toMatchObject({ plannedRounds: 3 })
  })
})

describe('suggested round count', () => {
  it('is ceil(log2 N) with a minimum of one', () => {
    expect([0, 1, 2, 3, 4, 5, 8, 9, 16, 17].map(suggestSwissRounds)).toEqual([
      1, 1, 1, 2, 2, 3, 3, 4, 4, 5,
    ])
  })
})

describe('phase completion with planned rounds', () => {
  it('stays complete after every finished round without a plan (backward compatible)', () => {
    const snapshot = withPlannedRounds(undefined)
    expect(isPhaseComplete(snapshot, 'phase-1')).toBe(true)
    expect(canCreateRound(snapshot)).toBe(true)
  })

  it('is not complete while planned rounds are missing and offers another round', () => {
    const snapshot = withPlannedRounds(2)
    expect(isPhaseComplete(snapshot, 'phase-1')).toBe(false)
    expect(canCreateRound(snapshot)).toBe(true)
    expect(getStartablePhase(snapshot)).toBeUndefined()
  })

  it('is complete after the last planned round and then offers the next phase, not a round', () => {
    const snapshot = withPlannedRounds(1)
    expect(isPhaseComplete(snapshot, 'phase-1')).toBe(true)
    expect(canCreateRound(snapshot)).toBe(false)
    expect(getStartablePhase(snapshot)?.id).toBe('phase-2')
  })

  it('is not complete when the last planned round is unfinished', () => {
    const snapshot = withPlannedRounds(1)
    const [round] = snapshot.rounds
    const open = { ...round, matches: [{ ...round.matches[0], sets: [] }, round.matches[1]] }
    const unfinished = { ...snapshot, rounds: [open] }
    expect(isPhaseComplete(unfinished, 'phase-1')).toBe(false)
    expect(canCreateRound(unfinished)).toBe(false)
  })

  it('refuses to create a round beyond the plan', () => {
    const snapshot = withPlannedRounds(1)
    const context = { phase: snapshot.phases[0], rounds: snapshot.rounds }
    const p = {
      ...context,
      phase: { ...context.phase, config: { variant: 'standard', plannedRounds: 1 } },
    }
    expect(swissMode.createRound?.(p as never, 2)).toBeNull()
  })
})

describe('round progress', () => {
  it('numbers the rounds of a planned phase and skips open-ended phases', () => {
    expect(
      getRoundProgress(withPlannedRounds(3).phases, withPlannedRounds(3).rounds).get(1),
    ).toEqual({
      position: 1,
      total: 3,
    })
    const open = withPlannedRounds(undefined)
    expect(getRoundProgress(open.phases, open.rounds).size).toBe(0)
  })
})

describe('changing the plan after the phase started', () => {
  const started = (plannedRounds: number): Phase[] => withPlannedRounds(plannedRounds).phases
  const rounds = withPlannedRounds(1).rounds

  const edited = (stored: Phase[], plannedRounds: number | undefined) => {
    const config =
      plannedRounds === undefined ? { variant: 'standard' } : { variant: 'standard', plannedRounds }
    return mergePhasesOnSave(stored, [{ ...stored[0], name: 'Renamed', config }, stored[1]], rounds)
  }

  it('allows raising and clearing the planned rounds but nothing else', () => {
    const stored = started(2)
    const raised = edited(stored, 4)
    expect(raised[0].config).toEqual({ variant: 'standard', plannedRounds: 4 })
    expect(raised[0].name).toBe(stored[0].name)
    expect(edited(stored, undefined)[0].config).toEqual({ variant: 'standard' })
  })

  it('refuses to go below the rounds that exist', () => {
    const stored = started(3)
    expect(edited(stored, 0)[0].config).toEqual({ variant: 'standard' })
    const twoRounds = [...rounds, { ...rounds[0], number: 2 }]
    const merged = mergePhasesOnSave(
      stored,
      [{ ...stored[0], config: { variant: 'standard', plannedRounds: 1 } }, stored[1]],
      twoRounds,
    )
    expect(merged[0]).toBe(stored[0])
  })
})
