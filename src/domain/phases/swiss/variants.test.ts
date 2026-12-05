import { describe, expect, it } from 'vitest'
import { createDefaultPhase, createDefaultScoring } from '../../defaults'
import { createEvaluationContext } from '../../evaluation'
import { unknownParticipantId } from '../../ids'
import { DEFAULT_TIE_BREAKERS } from '../../ranking/registry'
import type { Round } from '../../types'
import { makePlayers } from '../../../test/fixtures'
import { withSeed } from '../../../test/seededRandom'
import { parseSwissConfig } from './config'
import { getVirtualWins } from './accelerated'
import { fillDanishUnknown } from './danish'
import { fillUnknownRound, rerollBye } from './pairing'
import { rankParticipants } from '../../ranking/rank'
import { getSwissPlanner } from './variants'
import { getPhaseCapabilities } from '../registry'
import { rerollByeInSnapshot } from '../phaseState'

const ctx = createEvaluationContext({
  scoring: createDefaultScoring({ winningGames: 1, gamePoints: 21 }),
  tieBreakers: [...DEFAULT_TIE_BREAKERS],
  phases: [createDefaultPhase()],
})
const finishedRound = (number: number, pairs: Array<[string, string]>): Round => ({
  number,
  phaseId: 'phase-1',
  format: { winningGames: 1 },
  matches: pairs.map(([a, b], index) => ({
    id: `r${number}-${index}`,
    a,
    b,
    scoreA: '',
    scoreB: '',
    sets: [{ a: '21', b: '10' }],
  })),
})
const ids = (plan: { matches: Array<{ a: string; b: string }> }) =>
  plan.matches.map((match) => [match.a, match.b].sort().join('-')).sort()

describe('Danish swiss', () => {
  const plan = getSwissPlanner({ variant: 'danish' })
  const players = makePlayers(6)

  it('pairs 1-2, 3-4 and 5-6 by the table, allowing rematches', () => {
    // Round 1 (seed order) already paired p1-p2, p3-p4, p5-p6; winners are p1, p3, p5.
    const rounds = [
      finishedRound(1, [
        ['p1', 'p2'],
        ['p3', 'p4'],
        ['p5', 'p6'],
      ]),
    ]
    const result = withSeed(1, () =>
      plan(players, rounds, { roundNumber: 2, isFirstRound: false }, undefined, ctx),
    )
    expect(ids(result)).toEqual(['p1-p3', 'p2-p5', 'p4-p6'])
    const again = withSeed(2, () =>
      plan(
        players,
        [
          ...rounds,
          finishedRound(2, [
            ['p1', 'p3'],
            ['p2', 'p4'],
            ['p5', 'p6'],
          ]),
        ],
        {
          roundNumber: 3,
          isFirstRound: false,
        },
        undefined,
        ctx,
      ),
    )
    expect(ids(again)).toEqual(
      ['p1-p5', 'p3-p2', 'p4-p6'].map((v) => v.split('-').sort().join('-')).sort(),
    )
  })

  it('gives the bye to the lowest ranked participant without a bye', () => {
    const five = makePlayers(5)
    const first = withSeed(3, () =>
      plan(five, [], { roundNumber: 1, isFirstRound: true }, undefined, ctx),
    )
    expect(first.bye).toBe('p5')
    const rounds: Round[] = [
      {
        ...finishedRound(1, [
          ['p1', 'p2'],
          ['p3', 'p4'],
        ]),
        bye: 'p5',
      },
    ]
    const second = withSeed(3, () =>
      plan(five, rounds, { roundNumber: 2, isFirstRound: false }, undefined, ctx),
    )
    expect(second.bye).toBe('p4')
  })

  it('fills unknown placeholders with the best ranked available participants', () => {
    const rounds = [
      finishedRound(1, [
        ['p1', 'p2'],
        ['p3', 'p4'],
        ['p5', 'p6'],
      ]),
    ]
    const draft: Round = {
      number: 2,
      phaseId: 'phase-1',
      format: { winningGames: 1 },
      bye: null,
      matches: [
        { id: 'a', a: 'p1', b: '__unknown__:2:0', scoreA: '', scoreB: '' },
        { id: 'b', a: '__unknown__:2:1', b: '__unknown__:2:2', scoreA: '', scoreB: '' },
      ],
    }
    const filled = fillDanishUnknown(draft, players, rounds, ctx)
    expect(ids(filled)).toEqual(['p1-p3', 'p2-p5'])
  })

  it('gives an open bye placeholder to the lowest ranked participant without an earlier bye', () => {
    // Only reachable with a hand-built round: the Danish planner never plans an open bye itself.
    const threePlayers = makePlayers(3)
    const rounds: Round[] = [
      { ...finishedRound(1, [['p1', 'p3']]), bye: 'p2' },
      { ...finishedRound(2, [['p3', 'p2']]), bye: 'p1' },
    ]
    const openRound: Round = {
      ...finishedRound(3, []),
      bye: unknownParticipantId(3, 0),
      matches: [{ id: 'r3-0', a: 'p1', b: unknownParticipantId(3, 1), scoreA: '', scoreB: '' }],
    }
    const filled = fillDanishUnknown(openRound, threePlayers, rounds, ctx)
    expect(filled.bye).toBe('p3')
    expect(ids(filled)).toEqual(['p1-p2'])
  })
})

describe('accelerated hook', () => {
  const players = makePlayers(8)
  const rounds = [
    finishedRound(1, [
      ['p1', 'p3'],
      ['p2', 'p4'],
      ['p5', 'p7'],
      ['p6', 'p8'],
    ]),
  ]
  it('gives no virtual wins once the accelerated rounds are over', () => {
    expect(getVirtualWins(players, 2, { variant: 'accelerated' })).toBeUndefined()
    expect(getVirtualWins(players, 1, { variant: 'accelerated' })?.size).toBe(4)
  })

  it('uses match points (win value 3) for the virtual win and keeps the tie-breaker order', () => {
    const ctx3 = {
      ...ctx,
      scoring: { ...ctx.scoring, matchPoints: { ...ctx.scoring.matchPoints, win: 3 } },
    }
    const plan = getSwissPlanner({ variant: 'accelerated' })
    const second = withSeed(5, () =>
      plan(players, rounds, { roundNumber: 2, isFirstRound: false }, undefined, ctx3),
    )
    expect(ids(second)).toEqual(['p1-p2', 'p3-p4', 'p5-p6', 'p7-p8'])
  })
})

describe('accelerated swiss', () => {
  const plan = getSwissPlanner({ variant: 'accelerated' })
  const players = makePlayers(8)

  it('pairs the first round inside the upper and the lower half', () => {
    const result = withSeed(5, () =>
      plan(players, [], { roundNumber: 1, isFirstRound: true }, undefined, ctx),
    )
    expect(ids(result)).toEqual(['p1-p3', 'p2-p4', 'p5-p7', 'p6-p8'])
  })

  it('pairs round 2 by virtual points and ignores them afterwards', () => {
    // Upper half won against the lower half would be natural; here p1, p2 win and p5, p6 win.
    const rounds = [
      finishedRound(1, [
        ['p1', 'p3'],
        ['p2', 'p4'],
        ['p5', 'p7'],
        ['p6', 'p8'],
      ]),
    ]
    const second = withSeed(5, () =>
      plan(players, rounds, { roundNumber: 2, isFirstRound: false }, undefined, ctx),
    )
    // Effective: p1,p2 = 2; p3,p4 = 1; p5,p6 = 1; p7,p8 = 0.
    expect(ids(second)).toEqual(['p1-p2', 'p3-p4', 'p5-p6', 'p7-p8'].sort())
    const rounds3 = [
      ...rounds,
      finishedRound(2, [
        ['p1', 'p2'],
        ['p5', 'p3'],
        ['p6', 'p4'],
        ['p7', 'p8'],
      ]),
    ]
    const third = withSeed(5, () =>
      plan(players, rounds3, { roundNumber: 3, isFirstRound: false }, undefined, ctx),
    )
    // acceleratedRounds = 2: no bonus any more; p1, p5, p6, p7 have 2 / 2 / 2 / 1 real wins.
    expect(third.matches).toHaveLength(4)
    const standard = withSeed(5, () =>
      getSwissPlanner({ variant: 'standard' })(
        players,
        rounds3,
        { roundNumber: 3, isFirstRound: false },
        undefined,
        ctx,
      ),
    )
    expect(ids(third)).toEqual(ids(standard))
  })

  it('parses and defaults the config', () => {
    expect(parseSwissConfig({ variant: 'accelerated', acceleratedRounds: 3 })).toEqual({
      variant: 'accelerated',
      acceleratedRounds: 3,
    })
    expect(parseSwissConfig({ variant: 'bogus' })).toBeNull()
  })
})

describe('bye reroll per variant', () => {
  const five = makePlayers(5)
  const scored = (id: string, a: string, b: string, winner: 'a' | 'b', loserScore: number) => ({
    id,
    a,
    b,
    scoreA: '',
    scoreB: '',
    sets: [
      winner === 'a' ? { a: '21', b: String(loserScore) } : { a: String(loserScore), b: '21' },
    ],
  })
  // p1 beats p2 clearly, p3 beats p4 narrowly, p5 had the bye: the lost-match order of the
  // plain ranking (p4 above p2) differs from the accelerated one (the virtual win lifts p2).
  const roundOne: Round = {
    number: 1,
    phaseId: 'phase-1',
    format: { winningGames: 1 },
    bye: 'p5',
    matches: [scored('m1', 'p1', 'p2', 'a', 2), scored('m2', 'p3', 'p4', 'a', 19)],
  }
  const snapshotFor = (config: Record<string, unknown>, currentBye: string) => ({
    phases: [{ ...createDefaultPhase(), config }],
    players: five,
    rounds: [
      roundOne,
      {
        number: 2,
        phaseId: 'phase-1',
        format: { winningGames: 1 },
        bye: currentBye,
        matches: [],
      } as Round,
    ],
    scoring: ctx.scoring,
    tieBreakers: [...DEFAULT_TIE_BREAKERS],
  })
  const rerolledBye = (config: Record<string, unknown>, currentBye: string, seed = 1) =>
    withSeed(seed, () => rerollByeInSnapshot(snapshotFor(config, currentBye), 2)[1].bye)

  it('Danish: reroll leaves the round unchanged (the Danish bye is deterministic)', () => {
    const snapshot = snapshotFor({ variant: 'danish' }, 'p2')
    for (let seed = 1; seed <= 20; seed++) {
      expect(withSeed(seed, () => rerollByeInSnapshot(snapshot, 2))).toBe(snapshot.rounds)
    }
  })

  it('Danish: hides the reroll action, other variants keep it', () => {
    const phase = (variant: string) => ({ ...createDefaultPhase(), config: { variant } })
    expect(getPhaseCapabilities(phase('danish'))?.rerollBye).toBe(false)
    expect(getPhaseCapabilities(phase('standard'))?.rerollBye).toBe(true)
    expect(getPhaseCapabilities(phase('accelerated'))?.rerollBye).toBe(true)
  })

  it('standard: reroll takes the lowest ranked candidate without a bye', () => {
    expect(rerolledBye({ variant: 'standard' }, 'p1')).toBe('p2')
  })

  it('accelerated: the virtual wins change the bye like in the pairing', () => {
    expect(rerolledBye({ variant: 'accelerated', acceleratedRounds: 2 }, 'p1')).toBe('p4')
    // Once the accelerated rounds are over the plain ranking applies again.
    expect(rerolledBye({ variant: 'accelerated', acceleratedRounds: 1 }, 'p1')).toBe('p2')
  })
})

describe('withdrawal after played rounds', () => {
  // p2 beats p1, p3 beats p4, p5 beats p6, p7 beats p8; p1 and p3 withdraw afterwards, so only
  // p2's win (against p1) exists solely against a withdrawn participant, p4's loss likewise.
  const players = makePlayers(8).map((item) =>
    item.id === 'p1' || item.id === 'p3' ? { ...item, withdrawn: true } : item,
  )
  const rounds = [
    finishedRound(1, [
      ['p2', 'p1'],
      ['p3', 'p4'],
      ['p5', 'p6'],
      ['p7', 'p8'],
    ]),
  ]
  const next = { roundNumber: 2, isFirstRound: false }
  const expected = ['p2-p5', 'p4-p7', 'p6-p8']

  it('standard: ranks by results including those against withdrawn participants', () => {
    const plan = getSwissPlanner({ variant: 'standard' })
    for (let seed = 1; seed <= 5; seed++) {
      const result = withSeed(seed, () => plan(players, rounds, next, undefined, ctx))
      expect(ids(result)).toEqual(expected)
      expect(result.standings.map((item) => item.id)).not.toContain('p1')
      expect(result.standings.find((item) => item.id === 'p2')?.wins).toBe(1)
    }
  })

  it('accelerated: the real wins count after the virtual ones', () => {
    const plan = getSwissPlanner({ variant: 'accelerated', acceleratedRounds: 1 })
    const result = withSeed(1, () => plan(players, rounds, next, undefined, ctx))
    expect(ids(result)).toEqual(expected)
  })

  it('Danish: ranks by results including those against withdrawn participants', () => {
    const plan = getSwissPlanner({ variant: 'danish' })
    const result = withSeed(1, () => plan(players, rounds, next, undefined, ctx))
    expect(ids(result)).toEqual(expected)
  })

  it('Danish fill: uses the same ranking', () => {
    const draft: Round = {
      number: 2,
      phaseId: 'phase-1',
      format: { winningGames: 1 },
      bye: null,
      matches: [
        { id: 'a', a: '__unknown__:2:0', b: '__unknown__:2:1', scoreA: '', scoreB: '' },
        { id: 'b', a: '__unknown__:2:2', b: '__unknown__:2:3', scoreA: '', scoreB: '' },
        { id: 'c', a: '__unknown__:2:4', b: '__unknown__:2:5', scoreA: '', scoreB: '' },
      ],
    }
    expect(ids(fillDanishUnknown(draft, players, rounds, ctx))).toEqual(expected)
  })

  it('standard fill: places the opponent by the record including withdrawn results', () => {
    const draft: Round = {
      number: 2,
      phaseId: 'phase-1',
      format: { winningGames: 1 },
      bye: null,
      matches: [{ id: 'a', a: 'p2', b: '__unknown__:2:0', scoreA: '', scoreB: '' }],
    }
    const filled = fillUnknownRound(draft, players, rounds, ctx)
    expect(['p5', 'p7']).toContain(filled.matches[0].b)
  })
})

describe('withdrawal with tie-breakers and byes', () => {
  it('Danish: Buchholz against withdrawn opponents decides the order', () => {
    // p5 and p6 withdraw; p1 beat p5 (who won round 2), p2 beat p6 (who lost round 2).
    const six = makePlayers(6).map((item) =>
      item.id === 'p5' || item.id === 'p6' ? { ...item, withdrawn: true } : item,
    )
    const played = [
      finishedRound(1, [
        ['p1', 'p5'],
        ['p2', 'p6'],
        ['p3', 'p4'],
      ]),
      finishedRound(2, [
        ['p5', 'p3'],
        ['p4', 'p6'],
        ['p2', 'p1'],
      ]),
    ]
    const displayed = rankParticipants(six, played, ctx)
      .filter((item) => !item.withdrawn)
      .map((item) => item.id)
    const plan = getSwissPlanner({ variant: 'danish' })
    const result = withSeed(1, () =>
      plan(six, played, { roundNumber: 3, isFirstRound: false }, undefined, ctx),
    )
    expect(ids(result)).toEqual(
      [
        [displayed[0], displayed[1]],
        [displayed[2], displayed[3]],
      ]
        .map((pair) => pair.sort().join('-'))
        .sort(),
    )
  })

  describe('odd number of active players', () => {
    // p6 and p8 withdraw after round 1; p9 had the bye. Among the winless, p7 (beaten by the
    // withdrawn p6) ranks lowest only when that result counts.
    const nine = makePlayers(9).map((item) =>
      item.id === 'p6' || item.id === 'p8' ? { ...item, withdrawn: true } : item,
    )
    const round1: Round = {
      ...finishedRound(1, [
        ['p3', 'p2'],
        ['p5', 'p4'],
        ['p6', 'p7'],
        ['p1', 'p8'],
      ]),
      bye: 'p9',
    }
    const draftRound = (bye: string): Round => ({
      number: 2,
      phaseId: 'phase-1',
      format: { winningGames: 1 },
      bye,
      matches: [],
    })

    it('gives the bye to the lowest ranked participant', () => {
      const plan = getSwissPlanner({ variant: 'standard' })
      for (let seed = 1; seed <= 5; seed++) {
        const result = withSeed(seed, () =>
          plan(nine, [round1], { roundNumber: 2, isFirstRound: false }, undefined, ctx),
        )
        expect(result.bye).toBe('p7')
      }
    })

    it('rerollBye picks the next lowest ranked candidate', () => {
      const result = rerollBye(nine, [round1, draftRound('p4')], 2, ctx)
      expect(result[1].bye).toBe('p7')
    })
  })
})
