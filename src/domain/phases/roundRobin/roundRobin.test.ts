import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../../snapshot'
import type { Match, Phase, TournamentSnapshot } from '../../types'
import { buildPhaseContext, startFirstPhase, startNextPhase } from '../phaseState'
import { roundRobinMode } from './index'
import { parseTournamentSnapshot } from '../../snapshot'
import { getGroupStandings, getRestingParticipants } from './groups'
import { distributeToGroups, getCircleSchedule } from './schedule'
import { toggleParticipantWithdrawal } from '../../../tournamentActions'

const makeSnapshot = (
  count: number,
  config: Record<string, unknown> = {},
  second?: Partial<Phase>,
): TournamentSnapshot => {
  const base = createEmptyTournamentSnapshot()
  const first: Phase = {
    ...base.phases[0],
    mode: 'roundRobin',
    config: { groupCount: 2, legs: 1, seeding: 'snake', ...config },
  }
  const phases = second
    ? [
        first,
        {
          ...base.phases[0],
          id: 'phase-2',
          mode: 'swiss' as const,
          config: undefined,
          entry: { kind: 'topNPerGroup' as const, count: 2 },
          ...second,
        },
      ]
    : [first]
  return {
    ...base,
    players: Array.from({ length: count }, (_, index) => ({
      id: `p${index + 1}`,
      name: `Player ${index + 1}`,
    })),
    phases,
    courtCount: 2,
  }
}

const started = (snapshot: TournamentSnapshot) => startFirstPhase(snapshot)

const pairKey = (match: Match) => [match.a, match.b].sort().join('-')

/** The lower player number wins every match. */
const playAll = (snapshot: TournamentSnapshot): TournamentSnapshot => ({
  ...snapshot,
  rounds: snapshot.rounds.map((round) => ({
    ...round,
    matches: round.matches.map((match) => ({
      ...match,
      sets: [
        Number(match.a.slice(1)) < Number(match.b.slice(1))
          ? { a: '21', b: '5' }
          : { a: '5', b: '21' },
      ],
    })),
  })),
})

describe('schedule helpers', () => {
  it('deals the seeds in a snake over the groups', () => {
    expect(distributeToGroups(['1', '2', '3', '4', '5', '6', '7', '8'], 2)).toEqual([
      ['1', '4', '5', '8'],
      ['2', '3', '6', '7'],
    ])
  })

  it('never makes groups of one', () => {
    expect(distributeToGroups(['1', '2', '3'], 4)).toEqual([['1', '2', '3']])
  })

  it('lets everybody meet everybody once, also with an odd number', () => {
    for (const size of [2, 3, 4, 5, 6]) {
      const ids = Array.from({ length: size }, (_, index) => `p${index}`)
      const pairs = getCircleSchedule(ids)
        .flat()
        .map((pairing) => [pairing.a, pairing.b].sort().join())
      expect(new Set(pairs).size).toBe((size * (size - 1)) / 2)
      expect(pairs).toHaveLength((size * (size - 1)) / 2)
    }
  })
})

describe('group phase', () => {
  it.each([5, 8, 10])('plays %i players in 2 groups: everybody meets once per group', (count) => {
    const snapshot = started(makeSnapshot(count))
    const matches = snapshot.rounds.flatMap((round) => round.matches)
    const groups = new Set(matches.map((match) => match.group))
    expect([...groups]).toEqual(['A', 'B'])
    expect(new Set(matches.map(pairKey)).size).toBe(matches.length)
    const sizes = [...groups].map((group) => {
      const ids = new Set(matches.filter((m) => m.group === group).flatMap((m) => [m.a, m.b]))
      return ids.size
    })
    expect(matches).toHaveLength(sizes.reduce((sum, size) => sum + (size * (size - 1)) / 2, 0))
    // Nobody plays twice in one round.
    snapshot.rounds.forEach((round) => {
      const ids = round.matches.flatMap((match) => [match.a, match.b])
      expect(new Set(ids).size).toBe(ids.length)
    })
  })

  it('plays everything twice with two legs, sides swapped', () => {
    const snapshot = started(makeSnapshot(8, { legs: 2 }))
    const matches = snapshot.rounds.flatMap((round) => round.matches)
    expect(matches).toHaveLength(24)
    expect(snapshot.rounds).toHaveLength(6)
    const directed = new Set(matches.map((match) => `${match.a}>${match.b}`))
    expect(directed.size).toBe(24)
    expect(snapshot.rounds.map((round) => round.number)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('puts matches of all groups in one round and alternates them for the courts', () => {
    const snapshot = started(makeSnapshot(8))
    expect(snapshot.rounds[0].matches.map((match) => match.group)).toEqual(['A', 'B', 'A', 'B'])
  })

  it('completes after all matches and ranks per group', () => {
    const snapshot = playAll(started(makeSnapshot(8)))
    const p = buildPhaseContext(snapshot, snapshot.phases[0].id)!
    expect(roundRobinMode.isComplete(p as never)).toBe(true)
    const placements = roundRobinMode.getPlacements(p as never)
    expect(placements).toHaveLength(8)
    const groupA = placements.filter((placement) => placement.group === 'A')
    expect(groupA.map((placement) => placement.participantId)).toEqual(['p1', 'p4', 'p5', 'p8'])
  })

  it('hands the best two of every group to the next phase, cross-seeded', () => {
    const snapshot = playAll(started(makeSnapshot(8, {}, { mode: 'swiss' })))
    const next = startNextPhase(snapshot)
    // Groups: A p1 p4 p5 p8, B p2 p3 p6 p7 -> A1, B1, A2, B2
    expect(next.phases[1].entrants).toEqual(['p1', 'p2', 'p4', 'p3'])
  })

  it('adds the best remaining participants', () => {
    const snapshot = playAll(
      started({
        ...makeSnapshot(8, {}, { entry: { kind: 'topNPerGroup', count: 1, bestRemaining: 1 } }),
      }),
    )
    const next = startNextPhase(snapshot)
    // Both runners-up are equal per match: the earlier group goes first.
    expect(next.phases[1].entrants).toEqual(['p1', 'p2', 'p4'])
  })
})

describe('resting players and odd groups', () => {
  it('names the resting participant of the odd group in every round, never as bye', () => {
    const snapshot = started(makeSnapshot(5))
    // Groups: A p1 p4 p5, B p2 p3
    expect(snapshot.rounds.every((round) => round.bye === null)).toBe(true)
    const rests = snapshot.rounds.map((round) =>
      getRestingParticipants(snapshot.rounds, round, snapshot.players),
    )
    expect(rests.map((round) => round.map((item) => item.group))).toEqual([['A'], ['A'], ['A']])
    expect(new Set(rests.flatMap((round) => round[0].participantIds))).toEqual(
      new Set(['p1', 'p4', 'p5']),
    )
  })

  it('credits no bye win in the standings of odd groups', () => {
    const snapshot = playAll(started(makeSnapshot(5)))
    const p = buildPhaseContext(snapshot, snapshot.phases[0].id)!
    const standings = getGroupStandings(p.entrants, p.rounds, p.ctx)
    const rows = standings.flatMap((group) => group.rows)
    const matches = snapshot.rounds.flatMap((round) => round.matches).length
    expect(rows.reduce((sum, row) => sum + row.wins, 0)).toBe(matches)
    expect(
      rows.every((row) => row.wins + row.losses === (row.id === 'p2' || row.id === 'p3' ? 1 : 2)),
    ).toBe(true)
  })

  it('keeps the group of a match in a snapshot round trip', () => {
    const snapshot = started(makeSnapshot(8))
    const copy = parseTournamentSnapshot(JSON.parse(JSON.stringify(snapshot)))!
    expect(copy.rounds.flatMap((round) => round.matches.map((match) => match.group))).toEqual(
      snapshot.rounds.flatMap((round) => round.matches.map((match) => match.group)),
    )
  })
})

describe('topNPerGroup into a knockout phase', () => {
  const groupOf = (snapshot: TournamentSnapshot, id: string) =>
    snapshot.rounds.flatMap((round) => round.matches).find((m) => m.a === id || m.b === id)!.group

  it.each([
    [3, 24],
    [4, 16],
  ])('keeps group members apart in round one with %i groups', (groups, count) => {
    const snapshot = playAll(
      started(
        makeSnapshot(
          count,
          { groupCount: groups },
          {
            mode: 'singleElimination',
            config: undefined,
          },
        ),
      ),
    )
    const next = startNextPhase(snapshot)
    const bracket = next.rounds.filter((round) => round.phaseId === 'phase-2')
    const first = bracket[0].matches.filter((m) => !m.a.startsWith('__') && !m.b.startsWith('__'))
    expect(first.length).toBeGreaterThan(0)
    first.forEach((match) => expect(groupOf(next, match.a)).not.toBe(groupOf(next, match.b)))
    expect(next.phases[1].entrants).toHaveLength(groups * 2)
  })

  it('compares the best remaining per match across groups of different size', () => {
    // Groups A (p1 p4 p5) and B (p2 p3): third places are p5 only, B has none.
    const snapshot = playAll(
      started(makeSnapshot(5, {}, { entry: { kind: 'topNPerGroup', count: 1, bestRemaining: 2 } })),
    )
    const next = startNextPhase(snapshot)
    expect(next.phases[1].entrants).toEqual(['p1', 'p2', 'p4', 'p3'])
  })
})

describe('withdrawal in the middle of a group phase', () => {
  // Six players in two groups: A has p1, p4, p5 and B has p2, p3, p6 (snake seeding).
  const withdraw = (snapshot: TournamentSnapshot, id: string): TournamentSnapshot => ({
    ...snapshot,
    players: toggleParticipantWithdrawal(snapshot.players, id),
  })
  const standingsOf = (snapshot: TournamentSnapshot) => {
    const p = buildPhaseContext(snapshot, snapshot.phases[0].id)!
    return getGroupStandings(p.entrants, p.rounds, p.ctx)
  }

  it('keeps the matches and the standings row of the withdrawn participant', () => {
    const snapshot = withdraw(started(makeSnapshot(6)), 'p1')
    const matchCount = snapshot.rounds.flatMap((round) => round.matches).length
    expect(matchCount).toBe(6)
    const group = standingsOf(playAll(snapshot)).find((item) => item.group === 'A')!
    expect(group.rows.map((row) => row.id)).toEqual(['p1', 'p4', 'p5'])
    expect(group.rows[0]).toMatchObject({ wins: 2, losses: 0 })
  })

  it('does not list a withdrawn participant as resting', () => {
    const snapshot = withdraw(started(makeSnapshot(6)), 'p1')
    const first = snapshot.rounds[0]
    // Round one: p4-p5 and p3-p6 play; p1 and p2 rest.
    expect(getRestingParticipants(snapshot.rounds, first, snapshot.players)).toEqual([
      { group: 'B', participantIds: ['p2'] },
    ])
    expect(getRestingParticipants(snapshot.rounds, first)).toEqual([
      { group: 'A', participantIds: ['p1'] },
      { group: 'B', participantIds: ['p2'] },
    ])
  })

  it('skips the withdrawn participant when the best of each group advance', () => {
    const snapshot = withdraw(
      playAll(started(makeSnapshot(6, {}, { mode: 'singleElimination', config: undefined }))),
      'p1',
    )
    const next = startNextPhase(snapshot)
    // p1 won group A but withdrew: p4 and p5 take the places instead.
    expect(next.phases[1].entrants).toHaveLength(4)
    expect(next.phases[1].entrants).not.toContain('p1')
    expect(next.phases[1].entrants).toEqual(expect.arrayContaining(['p4', 'p5', 'p2', 'p3']))
  })

  it('skips the withdrawn participant when everybody advances', () => {
    const snapshot = withdraw(
      playAll(
        started(
          makeSnapshot(
            6,
            {},
            { mode: 'singleElimination', config: undefined, entry: { kind: 'all' } },
          ),
        ),
      ),
      'p6',
    )
    const next = startNextPhase(snapshot)
    expect(next.phases[1].entrants).toHaveLength(5)
    expect(next.phases[1].entrants).not.toContain('p6')
  })
})
