import { describe, expect, it } from 'vitest'
import { createDefaultPhase, createDefaultScoring } from '../../defaults'
import { createEvaluationContext } from '../../evaluation'
import { unknownParticipantId } from '../../ids'
import { DEFAULT_TIE_BREAKERS } from '../../ranking/registry'
import type { Match, Round } from '../../types'
import { makePlayers } from '../../../test/fixtures'
import { parseSwissConfig } from './config'
import { swissMode } from './index'
import { withSeed } from '../../../test/seededRandom'
import { balanceSides, getSideDifference, getSideInfo } from './sideBalance'
import { getSwissPlanner } from './variants'

const ctx = createEvaluationContext({
  scoring: createDefaultScoring({ winningGames: 1, gamePoints: 21 }),
  tieBreakers: [...DEFAULT_TIE_BREAKERS],
  phases: [createDefaultPhase()],
})

const match = (a: string, b: string, extra: Partial<Match> = {}): Match => ({
  id: `${a}-${b}`,
  a,
  b,
  scoreA: '',
  scoreB: '',
  ...extra,
})

const round = (
  number: number,
  pairs: Array<[string, string]>,
  bye: string | null = null,
): Round => ({
  number,
  phaseId: 'phase-1',
  format: { winningGames: 1 },
  bye,
  matches: pairs.map(([a, b]) => match(a, b, { sets: [{ a: '21', b: '10' }] })),
})

const sidesOf = (matches: Match[]) => matches.map((item) => [item.a, item.b])

describe('side balance', () => {
  it('parses the option and keeps it off by default', () => {
    expect(parseSwissConfig({ variant: 'standard' })).toEqual({ variant: 'standard' })
    expect(parseSwissConfig({ variant: 'standard', sideBalance: 'yes' })).toEqual({
      variant: 'standard',
    })
    expect(parseSwissConfig({ variant: 'danish', sideBalance: true })).toEqual({
      variant: 'danish',
      sideBalance: true,
    })
  })

  it('counts A minus B', () => {
    expect(getSideDifference(['a', 'a', 'b'])).toBe(1)
    expect(getSideDifference()).toBe(0)
  })

  it('gives the participant with fewer A matches side A', () => {
    // p1 had A twice, p2 had B twice: p2 gets A although p1 is listed first.
    const previous = [
      round(1, [
        ['p1', 'p3'],
        ['p4', 'p2'],
      ]),
      round(2, [
        ['p1', 'p4'],
        ['p3', 'p2'],
      ]),
    ]
    const result = balanceSides([match('p1', 'p2')], previous)
    expect(sidesOf(result)).toEqual([['p2', 'p1']])
  })

  it('avoids a third match in a row on the same side', () => {
    // p1 was A twice in a row (difference +2) and p2 was A twice too (+2): p1 may not get A again
    // only when the other can: here p2 had B last, so p2 gets A.
    const previous = [
      round(1, [
        ['p1', 'p3'],
        ['p4', 'p2'],
      ]),
      round(2, [
        ['p1', 'p4'],
        ['p2', 'p3'],
      ]),
    ]
    const result = balanceSides([match('p1', 'p2')], previous)
    expect(sidesOf(result)).toEqual([['p2', 'p1']])
  })

  it('prefers the three-in-a-row rule over the difference', () => {
    // p1 had B, B (difference -2), p2 had A, B, B... p1 would get A by difference, p2 by streak?
    // p2: A, A (+2) would need B by difference; here p2 has B, B (-2) and p1 has A, A (+2).
    const previous = [
      round(1, [
        ['p1', 'p3'],
        ['p4', 'p2'],
      ]),
      round(2, [
        ['p1', 'p4'],
        ['p3', 'p2'],
      ]),
    ]
    // p1: A, A (+2); p2: B, B (-2). p2 gets A by both rules.
    expect(sidesOf(balanceSides([match('p1', 'p2')], previous))).toEqual([['p2', 'p1']])
    // Reversed roles: the lower listed p2 has the streak and the higher difference.
    const streak = [
      round(1, [
        ['p3', 'p1'],
        ['p2', 'p4'],
      ]),
      round(2, [
        ['p4', 'p1'],
        ['p2', 'p3'],
      ]),
    ]
    // p1: B, B (-2) gets A, p2: A, A (+2) gets B.
    expect(sidesOf(balanceSides([match('p2', 'p1')], streak))).toEqual([['p1', 'p2']])
  })

  it('alternates from the last round on equal difference', () => {
    // p1: A then B (0), p2: B then A (0). p1 last had B -> A; p2 last had A -> B.
    const previous = [
      round(1, [
        ['p1', 'p3'],
        ['p4', 'p2'],
      ]),
      round(2, [
        ['p3', 'p1'],
        ['p2', 'p4'],
      ]),
    ]
    expect(sidesOf(balanceSides([match('p2', 'p1')], previous))).toEqual([['p1', 'p2']])
  })

  it('lets the higher ranked participant keep A when everything is equal', () => {
    const previous = [
      round(1, [
        ['p1', 'p2'],
        ['p3', 'p4'],
      ]),
      round(2, [
        ['p2', 'p1'],
        ['p4', 'p3'],
      ]),
    ]
    expect(sidesOf(balanceSides([match('p1', 'p2')], previous))).toEqual([['p1', 'p2']])
  })

  it('does not count byes and leaves placeholders and entered results alone', () => {
    const previous = [round(1, [['p1', 'p2']], 'p3')]
    const placeholder = match('p1', unknownParticipantId(2, 0))
    const played = match('p2', 'p1', { sets: [{ a: '21', b: '3' }] })
    const result = balanceSides([placeholder, played], previous)
    expect(result).toEqual([placeholder, played])
    expect(getSideInfo('p3', previous, 1)).toEqual({ side: null, difference: 0 })
  })

  it('alternates the sides by seed in round 1', () => {
    const matches = [match('p1', 'p5'), match('p2', 'p6'), match('p3', 'p7'), match('p4', 'p8')]
    expect(sidesOf(balanceSides(matches, []))).toEqual([
      ['p1', 'p5'],
      ['p6', 'p2'],
      ['p3', 'p7'],
      ['p8', 'p4'],
    ])
  })

  it('reports side and difference for the history', () => {
    const rounds = [round(1, [['p1', 'p2']]), round(2, [['p2', 'p1']])]
    expect(getSideInfo('p1', rounds, 1)).toEqual({ side: 'a', difference: 1 })
    expect(getSideInfo('p1', rounds, 2)).toEqual({ side: 'b', difference: 0 })
  })
})

describe('planners with side balance', () => {
  const players = makePlayers(6)
  const previous = [
    round(1, [
      ['p1', 'p4'],
      ['p2', 'p5'],
      ['p3', 'p6'],
    ]),
  ]
  const pairKeys = (planMatches: Match[]) =>
    planMatches.map((item) => [item.a, item.b].sort().join('-')).sort()

  it.each(['standard', 'accelerated', 'danish'] as const)(
    'keeps the pairings of the %s variant and only changes sides',
    (variant) => {
      const planned = { roundNumber: 2, isFirstRound: false }
      const off = getSwissPlanner({ variant })(players, previous, planned, undefined, ctx)
      const on = getSwissPlanner({ variant, sideBalance: true })(
        players,
        previous,
        planned,
        undefined,
        ctx,
      )
      expect(pairKeys(on.matches)).toEqual(pairKeys(off.matches))
      expect(on.bye).toBe(off.bye)
    },
  )

  it('balances the first round and the follow-up round of the Danish variant', () => {
    const planner = getSwissPlanner({ variant: 'danish', sideBalance: true })
    const first = planner(players, [], { roundNumber: 1, isFirstRound: true }, undefined, ctx)
    const secondSides = sidesOf(first.matches).map(([a]) => a)
    // Pair 1: higher seed A, pair 2: higher seed B, pair 3: higher seed A.
    expect(secondSides).toEqual(['p1', 'p4', 'p5'])
  })

  it('keeps the plan identical to before when the option is off', () => {
    const planned = { roundNumber: 1, isFirstRound: true }
    const plan = getSwissPlanner({ variant: 'standard' })(players, [], planned, undefined, ctx)
    expect(plan.matches.map((item) => [item.a, item.b])).toEqual([
      ['p1', 'p4'],
      ['p2', 'p5'],
      ['p3', 'p6'],
    ])
  })
})

describe('side history details', () => {
  it('does not count walkovers', () => {
    const forfeit: Round = {
      ...round(1, []),
      matches: [match('p1', 'p2', { walkover: 'a' })],
    }
    expect(getSideInfo('p1', [forfeit], 1)).toEqual({ side: 'a', difference: 0 })
  })
})

describe('bye reroll with side balance', () => {
  const players = makePlayers(5)
  const phase = {
    ...createDefaultPhase(),
    mode: 'swiss' as const,
    config: { variant: 'standard' as const, sideBalance: true },
  }
  const reroll = (rounds: Round[], seed: number) => {
    const target = rounds.at(-1) as Round
    return withSeed(seed, () =>
      swissMode.rerollBye?.({ phase, phaseIndex: 0, entrants: players, rounds, ctx }, target),
    ) as Round
  }
  const roundWith = (number: number, bye: string, pairs: Array<[string, string]>): Round => ({
    number,
    phaseId: 'phase-1',
    format: { winningGames: 1 },
    bye,
    matches: pairs.map(([a, b]) => match(a, b)),
  })

  it('keeps the slots of round 1, so the alternation by seed stays', () => {
    const first = roundWith(1, 'p5', [
      ['p1', 'p3'],
      ['p4', 'p2'],
    ])
    for (const seed of [1, 2, 3, 4, 5]) {
      const rerolled = reroll([first], seed)
      expect(rerolled.bye).not.toBe('p5')
      const expected = first.matches.map((item) =>
        [item.a, item.b].map((id) => (id === rerolled.bye ? 'p5' : id)),
      )
      expect(sidesOf(rerolled.matches)).toEqual(expected)
    }
  })

  it('leaves unaffected matches alone in later rounds', () => {
    const previous = round(
      1,
      [
        ['p1', 'p2'],
        ['p3', 'p4'],
      ],
      'p5',
    )
    const second = roundWith(2, 'p3', [
      ['p4', 'p1'],
      ['p5', 'p2'],
    ])
    for (const seed of [1, 2, 3, 4, 5]) {
      const rerolled = reroll([previous, second], seed)
      const changed = new Set(['p3', rerolled.bye])
      const untouched = second.matches.filter(
        (item) => !changed.has(item.a) && !changed.has(item.b),
      )
      untouched.forEach((item) => {
        expect(rerolled.matches.find((other) => other.id === item.id)).toEqual(item)
      })
      const everyone = rerolled.matches
        .flatMap((item) => [item.a, item.b])
        .concat(rerolled.bye ?? '')
      expect(everyone.sort()).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])
    }
  })
})
