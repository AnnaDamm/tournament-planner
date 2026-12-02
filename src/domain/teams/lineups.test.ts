import { describe, expect, it } from 'vitest'
import { createDefaultPhase, createDefaultScoring } from '../defaults'
import { createEvaluationContext } from '../evaluation'
import { buildPhaseContext } from '../phases/phaseState'
import { swissMode } from '../phases/swiss'
import { DEFAULT_TIE_BREAKERS } from '../ranking/registry'
import { createEmptyTournamentSnapshot } from '../snapshot'
import { calculateStandings } from '../standings/standings'
import type { Participant, Round } from '../types'
import { mulberry32 } from '../../test/seededRandom'
import {
  countPartners,
  drawRoundLineups,
  getRoundCapabilities,
  isTeamSideId,
  planTeamRound,
} from './lineups'

const ids = (count: number) => Array.from({ length: count }, (_, index) => `p${index + 1}`)
const players = (count: number): Participant[] =>
  ids(count).map((id) => ({ id, name: id.toUpperCase() }))
const ctx = createEvaluationContext({
  scoring: createDefaultScoring({ winningGames: 1, gamePoints: 21 }),
  tieBreakers: [...DEFAULT_TIE_BREAKERS],
  phases: [createDefaultPhase()],
})
const repeats = (history: string[][], lineups: string[][]) => {
  const counts = countPartners(history)
  return countPartners(lineups).size === 0
    ? 0
    : [...countPartners(lineups).keys()].filter((key) => counts.has(key)).length
}

describe('drawRoundLineups', () => {
  it('forms teams of the size with everybody exactly once', () => {
    const lineups = drawRoundLineups(ids(8), 2, [], mulberry32(1))
    expect(lineups.map((team) => team.length)).toEqual([2, 2, 2, 2])
    expect(lineups.flat().sort()).toEqual(ids(8).sort())
  })

  it('puts the leftover into one smaller team', () => {
    const lineups = drawRoundLineups(ids(7), 3, [], mulberry32(1))
    expect(lineups.map((team) => team.length).sort()).toEqual([1, 3, 3])
  })

  it('avoids repeated partners while that is possible', () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const random = mulberry32(seed)
      const history: string[][] = []
      for (let round = 1; round <= 5; round += 1) {
        const lineups = drawRoundLineups(ids(8), 2, history, random)
        expect(repeats(history, lineups), `seed ${seed} round ${round}`).toBe(0)
        history.push(...lineups)
      }
    }
  })

  it('works with larger teams and odd counts without repeating partners early', () => {
    const random = mulberry32(3)
    const history: string[][] = []
    for (let round = 1; round <= 3; round += 1) {
      const lineups = drawRoundLineups(ids(12), 3, history, random)
      expect(repeats(history, lineups)).toBe(0)
      history.push(...lineups)
    }
  })

  it('minimises repeats when they cannot be avoided', () => {
    // Four people have only three different pairings; the fourth round must repeat both pairs.
    const random = mulberry32(5)
    const history: string[][] = []
    for (let round = 1; round <= 3; round += 1) {
      const lineups = drawRoundLineups(ids(4), 2, history, random)
      expect(repeats(history, lineups)).toBe(0)
      history.push(...lineups)
    }
    const fourth = drawRoundLineups(ids(4), 2, history, random)
    expect(repeats(history, fourth)).toBe(2)
  })
})

describe('planTeamRound', () => {
  it('creates matches between drawn teams with ephemeral side ids', () => {
    const plan = planTeamRound(players(8), [], 1, 2, ctx, mulberry32(1))
    expect(plan.bye).toBeNull()
    expect(plan.rest).toBeUndefined()
    expect(plan.matches).toHaveLength(2)
    plan.matches.forEach((match) => {
      expect(isTeamSideId(match.a)).toBe(true)
      expect(isTeamSideId(match.b)).toBe(true)
      expect(match.lineupA).toHaveLength(2)
      expect(match.lineupB).toHaveLength(2)
    })
    expect(plan.matches.flatMap((match) => [...match.lineupA!, ...match.lineupB!]).sort()).toEqual(
      ids(8),
    )
    expect(plan.matches.map((match) => [match.a, match.b])).toEqual([
      ['__team__:1:0', '__team__:1:1'],
      ['__team__:1:2', '__team__:1:3'],
    ])
  })

  it('never forms an undersized team: leftover people sit out individually', () => {
    const plan = planTeamRound(players(9), [], 1, 2, ctx, mulberry32(2))
    expect(plan.matches).toHaveLength(2)
    expect(plan.rest).toHaveLength(1)
    plan.matches.forEach((match) => {
      expect(match.lineupA).toHaveLength(2)
      expect(match.lineupB).toHaveLength(2)
    })
    const used = plan.matches.flatMap((match) => [...match.lineupA!, ...match.lineupB!])
    expect([...used, ...plan.rest!].sort()).toEqual(ids(9))
  })

  it('also lets one full team sit out when the number of full teams is odd', () => {
    // 7 people, size 2: three full teams (one sits out) and one leftover person.
    const plan = planTeamRound(players(7), [], 1, 2, ctx, mulberry32(4))
    expect(plan.matches).toHaveLength(1)
    expect(plan.rest).toHaveLength(3)
    const used = plan.matches.flatMap((match) => [...match.lineupA!, ...match.lineupB!])
    expect(used).toHaveLength(4)
    expect([...used, ...plan.rest!].sort()).toEqual(ids(7))
  })

  it('rotates who sits out by the fewest rests', () => {
    let rounds: Round[] = []
    const rests = new Map<string, number>()
    for (let number = 1; number <= 9; number += 1) {
      const plan = planTeamRound(players(9), rounds, number, 2, ctx, mulberry32(number))
      plan.rest!.forEach((id) => rests.set(id, (rests.get(id) ?? 0) + 1))
      rounds = [
        ...rounds,
        {
          number,
          phaseId: 'phase-1',
          format: { winningGames: 1 },
          matches: plan.matches,
          rest: plan.rest,
        },
      ]
    }
    // Nine rounds with one person sitting out each: everybody exactly once.
    expect([...rests.values()]).toEqual(Array(9).fill(1))
  })

  it('does not plan withdrawn people', () => {
    const all = players(5).map((person, index) =>
      index === 0 ? { ...person, withdrawn: true } : person,
    )
    const plan = planTeamRound(all, [], 1, 2, ctx, mulberry32(1))
    const used = plan.matches.flatMap((match) => [...match.lineupA!, ...match.lineupB!])
    expect(used).not.toContain('p1')
    expect(used).toHaveLength(4)
  })

  it('credits every member of a winning team in the standings', () => {
    const plan = planTeamRound(players(4), [], 1, 2, ctx, mulberry32(1))
    const [match] = plan.matches
    const played: Round = {
      number: 1,
      phaseId: 'phase-1',
      format: { winningGames: 1 },
      matches: [{ ...match, sets: [{ a: '21', b: '10' }] }],
    }
    const standings = new Map(
      calculateStandings(players(4), [played], ctx).map((row) => [row.id, row]),
    )
    match.lineupA!.forEach((id) => expect(standings.get(id)!.wins).toBe(1))
    match.lineupB!.forEach((id) => {
      expect(standings.get(id)!.wins).toBe(0)
      expect(standings.get(id)!.losses).toBe(1)
    })
  })

  it('gives different partners in the next round', () => {
    const first = planTeamRound(players(8), [], 1, 2, ctx, mulberry32(4))
    const round: Round = {
      number: 1,
      phaseId: 'phase-1',
      format: { winningGames: 1 },
      matches: first.matches,
    }
    const second = planTeamRound(players(8), [round], 2, 2, ctx, mulberry32(5))
    const history = first.matches.flatMap((match) => [match.lineupA!, match.lineupB!])
    const next = second.matches.flatMap((match) => [match.lineupA!, match.lineupB!])
    expect(repeats(history, next)).toBe(0)
  })
})

describe('swiss mode with teams drawn every round', () => {
  const snapshot = (mode: 'fixed' | 'drawEachRound') => ({
    ...createEmptyTournamentSnapshot(),
    participantType: 'teams' as const,
    teams: { mode, teamSize: 2 },
    players: players(8),
  })
  const plan = (mode: 'fixed' | 'drawEachRound') => {
    const state = snapshot(mode)
    const p = buildPhaseContext(state, state.phases[0].id)!
    const round: Round = {
      number: 1,
      phaseId: p.phase.id,
      format: { winningGames: 1 },
      matches: [],
    }
    return swissMode.planRound(p as never, round)
  }

  it('plans lineups only for the draw-every-round mode', () => {
    expect(plan('drawEachRound').matches.every((match) => match.lineupA && match.lineupB)).toBe(
      true,
    )
    expect(plan('fixed').matches.some((match) => match.lineupA || match.lineupB)).toBe(false)
  })

  it('removes swapping from rounds with drawn teams', () => {
    const caps = swissMode.capabilities
    const [match] = plan('drawEachRound').matches
    const round: Round = { number: 1, phaseId: 'x', format: { winningGames: 1 }, matches: [match] }
    expect(getRoundCapabilities(round, caps).swapParticipants).toBe(false)
    expect(getRoundCapabilities({ ...round, matches: [] }, caps)).toBe(caps)
  })
})
