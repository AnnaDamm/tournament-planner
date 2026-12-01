import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../../snapshot'
import type { Match, Phase, TournamentSnapshot } from '../../types'
import { applyPhaseResolution, buildPhaseContext } from '../phaseState'
import { buildPlacementRounds, getWalkovers, placementMode, splitPlaces } from './placement'

const makeSnapshot = (count: number): TournamentSnapshot => {
  const base = createEmptyTournamentSnapshot()
  const phase: Phase = {
    ...base.phases[0],
    mode: 'placement',
    config: { seeding: 'standard', thirdPlaceMatch: false, formatByRoundFromEnd: [] },
    format: { winningGames: 1 },
  }
  return {
    ...base,
    players: Array.from({ length: count }, (_, index) => ({
      id: `p${index + 1}`,
      name: `Player ${index + 1}`,
    })),
    phases: [phase],
    courtCount: 8,
  }
}

const context = (snapshot: TournamentSnapshot) =>
  buildPhaseContext(snapshot, snapshot.phases[0].id)! as never

const create = (snapshot: TournamentSnapshot) =>
  applyPhaseResolution({
    ...snapshot,
    rounds: placementMode.initPhase(context(snapshot), 1),
  })

const play = (snapshot: TournamentSnapshot, match: Match, winner: 'a' | 'b') =>
  applyPhaseResolution({
    ...snapshot,
    rounds: snapshot.rounds.map((round) => ({
      ...round,
      matches: round.matches.map((item) =>
        item.id === match.id
          ? { ...item, sets: [winner === 'a' ? { a: '21', b: '5' } : { a: '5', b: '21' }] }
          : item,
      ),
    })),
  })

/** The better seed (lower number) wins; returns the finished snapshot. */
const playAll = (start: TournamentSnapshot) => {
  let snapshot = start
  const number = (id: string) => Number(id.slice(1))
  for (let index = 0; index < start.rounds.length; index += 1) {
    for (const original of start.rounds[index].matches) {
      const current = snapshot.rounds[index].matches.find((item) => item.id === original.id)!
      snapshot = play(snapshot, current, number(current.a) < number(current.b) ? 'a' : 'b')
    }
  }
  return snapshot
}

describe('placement bracket', () => {
  it('splits places into an upper and a lower half', () => {
    expect(splitPlaces([1, 16])).toEqual({ winner: [1, 8], loser: [9, 16] })
    expect(splitPlaces([1, 3])).toEqual({ winner: [1, 2], loser: [3, 3] })
    expect(splitPlaces([5, 6])).toEqual({ winner: [5, 5], loser: [6, 6] })
  })

  it('plays for 1-8 and 9-16, then 1-4, 5-8, 9-12 and 13-16 with 16 participants', () => {
    const rounds = buildPlacementRounds({
      ids: Array.from({ length: 16 }, (_, index) => `p${index + 1}`),
      phaseId: 'x',
      firstRoundNumber: 1,
      formatFor: () => ({ winningGames: 1 }),
    })
    expect(rounds.map((round) => round.matches.length)).toEqual([8, 8, 8, 8])
    expect(rounds[0].matches.every((match) => match.places?.join() === '1,16')).toBe(true)
    expect(new Set(rounds[1].matches.map((match) => match.places?.join()))).toEqual(
      new Set(['1,8', '9,16']),
    )
    expect(new Set(rounds[2].matches.map((match) => match.places?.join()))).toEqual(
      new Set(['1,4', '5,8', '9,12', '13,16']),
    )
    expect(rounds[1].matches[0].label).toMatch(/^M\d+ · \d+–\d+$/)
    expect(rounds[2].matches.map((match) => match.label)).toContain('M19 · 5–8')
  })

  it.each([2, 3, 5, 7, 8, 9, 12, 13, 16, 17])(
    'gives %i participants unique exact places in ceil(log2 N) rounds',
    (count) => {
      const bracket = create(makeSnapshot(count))
      expect(bracket.rounds).toHaveLength(Math.ceil(Math.log2(count)))
      const done = playAll(bracket)
      expect(placementMode.isComplete(context(done))).toBe(true)
      const placements = placementMode.getPlacements(context(done))
      expect(placements.map((placement) => placement.place)).toEqual(
        Array.from({ length: count }, (_, index) => index + 1),
      )
      expect(placements.every((placement) => placement.placeTo === undefined)).toBe(true)
      // the better seed always wins, so the final order is the seed order
      expect(placements.map((placement) => placement.participantId)).toEqual(
        Array.from({ length: count }, (_, index) => `p${index + 1}`),
      )
    },
  )

  it('lets the middle entry of an odd group pass as a walkover into the upper half (12)', () => {
    const bracket = create(makeSnapshot(12))
    expect(bracket.rounds.map((round) => round.matches.length)).toEqual([6, 6, 4, 4])
    // 6 -> 3 and 3: each group of 3 plays one match for the places of its upper two
    expect(
      bracket.rounds[2].matches
        .map((match) => match.places?.join())
        .sort((a, b) => Number(a?.split(',')[0]) - Number(b?.split(',')[0])),
    ).toEqual(['1,3', '4,6', '7,9', '10,12'])
  })

  it('narrows the places while the bracket is played', () => {
    const bracket = create(makeSnapshot(8))
    expect(
      placementMode
        .getPlacements(context(bracket))
        .every((item) => item.place === 1 && item.placeTo === 8),
    ).toBe(true)
    const first = bracket.rounds[0].matches[0]
    const played = play(bracket, first, 'a')
    const placements = placementMode.getPlacements(context(played))
    expect(placements.find((item) => item.participantId === first.a)).toMatchObject({
      place: 1,
      placeTo: 4,
    })
    expect(placements.find((item) => item.participantId === first.b)).toMatchObject({
      place: 5,
      placeTo: 8,
    })
  })

  it('does not advance anybody on a draw', () => {
    const bracket = create(makeSnapshot(4))
    const drawn = applyPhaseResolution({
      ...bracket,
      rounds: bracket.rounds.map((round, index) =>
        index === 0
          ? {
              ...round,
              matches: round.matches.map((item, position) =>
                position === 0 ? { ...item, sets: [{ a: '10', b: '10' }] } : item,
              ),
            }
          : round,
      ),
    })
    expect(drawn.rounds[1].matches[0].a).toMatch(/^__unknown__:/)
    expect(placementMode.isComplete(context(drawn))).toBe(false)
  })

  it('narrows a walkover participant to the places of the next match at once', () => {
    const find = (count: number) => {
      const bracket = create(makeSnapshot(count))
      return { bracket, placements: placementMode.getPlacements(context(bracket)) }
    }
    // 5 participants: p3 has a walkover and is seated in the match for places 1-3.
    const five = find(5)
    expect(five.placements.find((item) => item.participantId === 'p3')).toMatchObject({
      place: 1,
      placeTo: 3,
    })
    expect(five.placements.find((item) => item.participantId === 'p1')).toMatchObject({
      place: 1,
      placeTo: 5,
    })
    // 3 participants: the middle seed passes into the match for places 1-2.
    const three = find(3)
    expect(three.placements.find((item) => item.participantId === 'p2')).toMatchObject({
      place: 1,
      placeTo: 2,
    })
    expect(getWalkovers(three.bracket.rounds)).toEqual([
      expect.objectContaining({ roundNumber: 1, places: [1, 3] }),
    ])
  })

  it('lists one walkover per odd group with 12 participants', () => {
    const bracket = create(makeSnapshot(12))
    const walkovers = getWalkovers(bracket.rounds)
    expect(walkovers.map((item) => [item.roundNumber, item.places.join('-')])).toEqual([
      [3, '1-3'],
      [3, '4-6'],
      [3, '7-9'],
      [3, '10-12'],
    ])
  })
})
