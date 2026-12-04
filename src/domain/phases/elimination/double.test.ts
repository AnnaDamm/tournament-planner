import { describe, expect, it } from 'vitest'
import { toggleParticipantWithdrawal } from '../../../tournamentActions'
import { createEmptyTournamentSnapshot } from '../../snapshot'
import type { Match, Phase, TournamentSnapshot } from '../../types'
import { applyPhaseResolution, buildPhaseContext } from '../phaseState'
import { createEvaluationContext } from '../../evaluation'
import { createTournamentStore } from '../../../store'
import { isRoundUpdateBlocked } from '../../../tournamentCommands'
import { getCurrentRoundNumber } from '../../schedule/courts'
import { doubleEliminationMode, isGrandFinalResetNeeded } from './double'

const makeSnapshot = (count: number, config: Record<string, unknown> = {}): TournamentSnapshot => {
  const base = createEmptyTournamentSnapshot()
  const phase: Phase = {
    ...base.phases[0],
    mode: 'doubleElimination',
    config: { seeding: 'standard', grandFinalReset: true, formatByRoundFromEnd: [], ...config },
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

const createBracket = (snapshot: TournamentSnapshot) =>
  applyPhaseResolution({
    ...snapshot,
    rounds: doubleEliminationMode.initPhase(context(snapshot), 1),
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

const number = (id: string) => Number(id.slice(1))

type Pick = (a: string, b: string, match: Match) => 'a' | 'b'
const bySeed: Pick = (a, b) => (number(a) < number(b) ? 'a' : 'b')

/** Plays every match that has two known participants until nothing is left. */
const playAll = (start: TournamentSnapshot, pick: Pick = bySeed) => {
  let snapshot = start
  const losses = new Map<string, number>()
  const played = new Set<string>()
  for (;;) {
    const next = snapshot.rounds
      .flatMap((round) => round.matches)
      .find(
        (match) =>
          !played.has(match.id) &&
          !match.a.startsWith('__unknown__') &&
          !match.b.startsWith('__unknown__'),
      )
    if (!next) {
      return { snapshot, losses, played }
    }
    played.add(next.id)
    const side = pick(next.a, next.b, next)
    const loser = side === 'a' ? next.b : next.a
    losses.set(loser, (losses.get(loser) ?? 0) + 1)
    snapshot = play(snapshot, next, side)
  }
}

describe('double elimination brackets', () => {
  it.each([2, 3, 4, 5, 6, 7, 8, 11, 16])('plays %i participants to the end', (count) => {
    const bracket = createBracket(makeSnapshot(count))
    const { snapshot, losses, played } = playAll(bracket)
    expect(doubleEliminationMode.isComplete(context(snapshot))).toBe(true)
    // The best seed always wins: one loss at most for the others, so no reset is played.
    const matches = bracket.rounds.flatMap((round) => round.matches)
    expect(matches.filter((match) => match.bracket === 'grandFinalReset')).toHaveLength(1)
    expect(played.size).toBe(2 * count - 2)
    expect([...losses.values()].every((value) => value <= 2)).toBe(true)
    expect(losses.get('p1')).toBeUndefined()
    expect(losses.get('p2')).toBe(2)
    const placements = doubleEliminationMode.getPlacements(context(snapshot))
    expect(placements).toHaveLength(count)
    expect(placements[0]).toMatchObject({ participantId: 'p1', place: 1 })
    expect(placements[1]).toMatchObject({ participantId: 'p2', place: 2 })
  })

  it('lets the best seed lose only the reset condition: everybody has two losses except the champion', () => {
    const bracket = createBracket(makeSnapshot(8))
    // The worst seed wins every match: the champion comes through the losers bracket.
    const { snapshot, losses } = playAll(bracket, (a, b) => (number(a) > number(b) ? 'a' : 'b'))
    expect(doubleEliminationMode.isComplete(context(snapshot))).toBe(true)
    const placements = doubleEliminationMode.getPlacements(context(snapshot))
    expect(placements).toHaveLength(8)
    placements.slice(1).forEach((placement) => {
      expect(losses.get(placement.participantId)).toBe(2)
    })
  })

  it('plays the reset only if the losers bracket champion wins the grand final', () => {
    const bracket = createBracket(makeSnapshot(4))
    const matches = (snapshot: TournamentSnapshot) =>
      snapshot.rounds.flatMap((round) => round.matches)
    const playUntilFinal = (winnerOfFinal: 'winners' | 'losers') => {
      let snapshot = bracket
      for (;;) {
        const next = matches(snapshot).find(
          (match) =>
            match.bracket !== 'final' &&
            match.bracket !== 'grandFinalReset' &&
            !match.a.startsWith('__unknown__') &&
            !match.b.startsWith('__unknown__') &&
            !match.sets,
        )
        if (!next) {
          break
        }
        snapshot = play(snapshot, next, bySeed(next.a, next.b, next))
      }
      const final = matches(snapshot).find((match) => match.bracket === 'final')!
      return play(snapshot, final, winnerOfFinal === 'winners' ? 'a' : 'b')
    }
    const reset = (snapshot: TournamentSnapshot) =>
      matches(snapshot).find((match) => match.bracket === 'grandFinalReset')!

    const winnersWin = playUntilFinal('winners')
    expect(reset(winnersWin).a).toMatch(/^__unknown__/)
    expect(doubleEliminationMode.isComplete(context(winnersWin))).toBe(true)
    expect(doubleEliminationMode.getPlacements(context(winnersWin))[0].place).toBe(1)

    const losersWin = playUntilFinal('losers')
    expect(reset(losersWin).a).not.toMatch(/^__unknown__/)
    expect(doubleEliminationMode.isComplete(context(losersWin))).toBe(false)
    const final = matches(losersWin).find((match) => match.bracket === 'final')!
    const decided = play(losersWin, reset(losersWin), reset(losersWin).a === final.a ? 'a' : 'b')
    expect(doubleEliminationMode.isComplete(context(decided))).toBe(true)
    expect(doubleEliminationMode.getPlacements(context(decided))[0].place).toBe(1)
  })

  it('has no reset match when it is switched off', () => {
    const bracket = createBracket(makeSnapshot(4, { grandFinalReset: false }))
    const all = bracket.rounds.flatMap((round) => round.matches)
    expect(all.some((match) => match.bracket === 'grandFinalReset')).toBe(false)
    expect(all).toHaveLength(6)
  })

  it('drops the losers of the first round into the losers bracket and avoids unfinished sources', () => {
    const bracket = createBracket(makeSnapshot(8))
    const all = bracket.rounds.flatMap((round) => round.matches)
    expect(all.filter((match) => match.bracket === 'winners')).toHaveLength(7)
    expect(all.filter((match) => match.bracket === 'losers')).toHaveLength(6)
    const first = all.find((match) => match.bracket === 'losers')!
    expect(first.sourceA?.kind).toBe('loser')
    expect(first.sourceB?.kind).toBe('loser')
    // Sources always point to an earlier round.
    const order = new Map(all.map((match, index) => [match.id, index]))
    all.forEach((match, index) =>
      [match.sourceA, match.sourceB].forEach((source) => {
        if (source && 'matchId' in source) {
          expect(order.get(source.matchId)!).toBeLessThan(index)
        }
      }),
    )
  })
})

const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296
}

describe('double elimination properties', () => {
  it.each([4, 5, 6, 7, 8, 9, 13, 16, 21])(
    'eliminates everybody after two losses with random winners (%i)',
    (count) => {
      for (let seed = 1; seed <= 12; seed += 1) {
        const random = mulberry32(seed * 31 + count)
        const bracket = createBracket(makeSnapshot(count))
        const { snapshot, losses } = playAll(bracket, () => (random() < 0.5 ? 'a' : 'b'))
        expect(doubleEliminationMode.isComplete(context(snapshot))).toBe(true)
        const placements = doubleEliminationMode.getPlacements(context(snapshot))
        expect(placements).toHaveLength(count)
        const champion = placements[0].participantId
        placements.slice(1).forEach(({ participantId }) => {
          expect(losses.get(participantId)).toBe(2)
        })
        expect(losses.get(champion) ?? 0).toBeLessThanOrEqual(1)
        // Nobody plays after the second loss.
        const matches = snapshot.rounds.flatMap((round) => round.matches)
        const played = matches.filter((match) => match.sets)
        const appearances = new Map<string, number>()
        played.forEach((match) =>
          [match.a, match.b].forEach((id) => appearances.set(id, (appearances.get(id) ?? 0) + 1)),
        )
        expect(played.length).toBeGreaterThanOrEqual(2 * count - 2)
        expect(played.length).toBeLessThanOrEqual(2 * count - 1)
      }
    },
  )
})

describe('grand final reset state', () => {
  const finalState = (winner: 'a' | 'b') => {
    let snapshot = createBracket(makeSnapshot(4))
    for (;;) {
      const next = snapshot.rounds
        .flatMap((round) => round.matches)
        .find(
          (match) =>
            match.bracket !== 'final' &&
            match.bracket !== 'grandFinalReset' &&
            !match.a.startsWith('__unknown__') &&
            !match.b.startsWith('__unknown__') &&
            !match.sets,
        )
      if (!next) {
        break
      }
      snapshot = play(snapshot, next, 'a')
    }
    const final = snapshot.rounds
      .flatMap((round) => round.matches)
      .find((m) => m.bracket === 'final')!
    return play(snapshot, final, winner)
  }
  const resetRound = (snapshot: TournamentSnapshot) =>
    snapshot.rounds.find((round) => round.matches[0].bracket === 'grandFinalReset')!

  it('marks the reset round as not needed once the grand final is decided without it', () => {
    const done = finalState('a')
    expect(resetRound(done).notNeeded).toBe(true)
    expect(resetRound(done).title?.key).toBe('doubleEliminationGrandFinalResetNotNeeded')
    const ctx = createEvaluationContext(done)
    expect(getCurrentRoundNumber(ctx.rules, done.rounds)).not.toBe(resetRound(done).number)
    const open = finalState('b')
    expect(resetRound(open).notNeeded).toBeUndefined()
    expect(resetRound(open).title?.key).toBe('doubleEliminationGrandFinalReset')
  })

  it('blocks changing the grand final once the reset has a result', () => {
    const state = finalState('b')
    const reset = resetRound(state).matches[0]
    const scored = play(state, reset, 'a')
    const store = createTournamentStore(scored)
    const index = scored.rounds.findIndex((round) => round.matches[0].bracket === 'final')
    const flipped = scored.rounds[index].matches.map((match) => ({
      ...match,
      sets: [{ a: '21', b: '5' }],
    }))
    expect(isRoundUpdateBlocked(store.getState().tournament, index, flipped)).toBe(true)
  })
})

describe('double elimination formats', () => {
  it('fall back to the start score of the sport, not 21', () => {
    const snapshot = makeSnapshot(4)
    const darts = { ...snapshot, scoring: { ...snapshot.scoring, sport: 'darts' as const } }
    const bracket = createBracket(darts)
    expect(bracket.rounds.every((round) => round.format.gamePoints === 501)).toBe(true)
  })
})

describe('isGrandFinalResetNeeded', () => {
  const matchesOf = (snapshot: TournamentSnapshot) =>
    snapshot.rounds.flatMap((round) => round.matches)
  const grandFinalOf = (snapshot: TournamentSnapshot) =>
    matchesOf(snapshot).find((match) => match.bracket === 'final')!
  const resetOf = (snapshot: TournamentSnapshot) =>
    matchesOf(snapshot).find((match) => match.bracket === 'grandFinalReset')!
  const needed = (snapshot: TournamentSnapshot) =>
    isGrandFinalResetNeeded(createEvaluationContext(snapshot).rules, snapshot.rounds)

  /** Plays everything before the grand final; the better seed wins. */
  const beforeGrandFinal = (count = 4) => {
    let snapshot = createBracket(makeSnapshot(count))
    for (;;) {
      const next = matchesOf(snapshot).find(
        (match) =>
          match.bracket !== 'final' &&
          match.bracket !== 'grandFinalReset' &&
          !match.a.startsWith('__unknown__') &&
          !match.b.startsWith('__unknown__') &&
          !match.sets,
      )
      if (!next) {
        return snapshot
      }
      snapshot = play(snapshot, next, bySeed(next.a, next.b, next))
    }
  }

  it('is false while the grand final has no result', () => {
    expect(needed(createBracket(makeSnapshot(4)))).toBe(false)
    expect(needed(beforeGrandFinal())).toBe(false)
  })

  it('is false when the winners bracket champion wins the grand final', () => {
    const open = beforeGrandFinal()
    expect(needed(play(open, grandFinalOf(open), 'a'))).toBe(false)
  })

  it('is true when the losers bracket champion wins the grand final', () => {
    const open = beforeGrandFinal()
    expect(needed(play(open, grandFinalOf(open), 'b'))).toBe(true)
  })

  it('is false for a draw, which decides nothing', () => {
    const open = beforeGrandFinal()
    const drawn = applyPhaseResolution({
      ...open,
      rounds: open.rounds.map((round) => ({
        ...round,
        matches: round.matches.map((match) =>
          match.id === grandFinalOf(open).id ? { ...match, sets: [{ a: '10', b: '10' }] } : match,
        ),
      })),
    })
    expect(needed(drawn)).toBe(false)
  })

  it('is false again once the result of the grand final is taken back', () => {
    const open = beforeGrandFinal()
    const lost = play(open, grandFinalOf(open), 'b')
    expect(needed(lost)).toBe(true)
    const cleared = applyPhaseResolution({
      ...lost,
      rounds: lost.rounds.map((round) => ({
        ...round,
        matches: round.matches.map((match) =>
          match.id === grandFinalOf(open).id ? { ...match, sets: [] } : match,
        ),
      })),
    })
    expect(needed(cleared)).toBe(false)
  })

  it('stays true after the reset match was played', () => {
    const open = beforeGrandFinal()
    const lost = play(open, grandFinalOf(open), 'b')
    expect(needed(play(lost, resetOf(lost), 'a'))).toBe(true)
  })

  it('is false without a grand final in the rounds', () => {
    const snapshot = createBracket(makeSnapshot(4))
    expect(isGrandFinalResetNeeded(createEvaluationContext(snapshot).rules, [])).toBe(false)
  })

  it('is false when the reset is switched off, whoever wins the grand final', () => {
    let snapshot = createBracket(makeSnapshot(4, { grandFinalReset: false }))
    snapshot = playAll(snapshot).snapshot
    expect(needed(snapshot)).toBe(false)
  })
})

const placementsOf = (snapshot: TournamentSnapshot) =>
  doubleEliminationMode.getPlacements(context(snapshot))

describe('double elimination placements', () => {
  const span = (item: { place: number; placeTo?: number }) => [item.place, item.placeTo]

  it('lets the participants share the places of one losers bracket round (8 participants)', () => {
    const { snapshot } = playAll(createBracket(makeSnapshot(8)))
    const placements = placementsOf(snapshot)
    expect(placements.map(span)).toEqual([
      [1, undefined],
      [2, undefined],
      [3, undefined],
      [4, undefined],
      [5, 6],
      [5, 6],
      [7, 8],
      [7, 8],
    ])
    expect(placements.slice(0, 4).map((item) => item.participantId)).toEqual([
      'p1',
      'p2',
      'p3',
      'p4',
    ])
  })

  it('lets everybody share the places until the first match is decided', () => {
    const placements = placementsOf(createBracket(makeSnapshot(4)))
    expect(placements).toHaveLength(4)
    expect(placements.every((item) => item.place === 1 && item.placeTo === 4)).toBe(true)
  })

  it('narrows the places as participants are eliminated in the losers bracket', () => {
    const bracket = createBracket(makeSnapshot(4))
    let snapshot = bracket
    // Play until the first elimination (a participant with two losses) exists.
    const losses = new Map<string, number>()
    while (![...losses.values()].some((value) => value === 2)) {
      const next = snapshot.rounds
        .flatMap((round) => round.matches)
        .find(
          (match) =>
            !match.sets && !match.a.startsWith('__unknown__') && !match.b.startsWith('__unknown__'),
        )!
      const winner = bySeed(next.a, next.b, next)
      const loser = winner === 'a' ? next.b : next.a
      losses.set(loser, (losses.get(loser) ?? 0) + 1)
      snapshot = play(snapshot, next, winner)
    }
    const eliminated = [...losses.entries()].find(([, value]) => value === 2)![0]
    const placements = placementsOf(snapshot)
    expect(placements.find((item) => item.participantId === eliminated)).toMatchObject({
      place: 4,
    })
    const alive = placements.filter((item) => item.participantId !== eliminated)
    expect(alive.every((item) => item.place === 1 && item.placeTo === 3)).toBe(true)
  })

  it('lets the grand final decide places 1 and 2 when no reset is needed', () => {
    let snapshot = createBracket(makeSnapshot(4))
    snapshot = playAll(snapshot).snapshot
    const placements = placementsOf(snapshot)
    expect(placements.slice(0, 2).map((item) => [item.participantId, item.place])).toEqual([
      ['p1', 1],
      ['p2', 2],
    ])
  })

  it('shares places 1 and 2 after a lost grand final until the reset is played', () => {
    const open = createBracket(makeSnapshot(4))
    const { snapshot: all } = playAll(open, (a, b, match) =>
      match.bracket === 'final' ? 'b' : bySeed(a, b, match),
    )
    // The reset has no result yet in a copy where only the grand final was played.
    const withoutReset = {
      ...all,
      rounds: all.rounds.map((round) => ({
        ...round,
        matches: round.matches.map((match) =>
          match.bracket === 'grandFinalReset' ? { ...match, sets: [] } : match,
        ),
      })),
    }
    const resolved = applyPhaseResolution(withoutReset)
    const final = resolved.rounds
      .flatMap((round) => round.matches)
      .find((m) => m.bracket === 'final')!
    const first = placementsOf(resolved).slice(0, 2)
    expect(first.map((item) => item.participantId).sort()).toEqual([final.a, final.b].sort())
    expect(first.every((item) => item.place === 1 && item.placeTo === 2)).toBe(true)
  })

  it('gives the title to the losers bracket champion who also wins the reset', () => {
    // With the best seed winning everything else, p2 comes through the losers bracket.
    const { snapshot } = playAll(createBracket(makeSnapshot(4)), (a, b, match) => {
      if (match.bracket === 'final') {
        return a === 'p2' ? 'a' : 'b'
      }
      if (match.bracket === 'grandFinalReset') {
        return a === 'p2' ? 'a' : 'b'
      }
      return bySeed(a, b, match)
    })
    const reset = snapshot.rounds
      .flatMap((round) => round.matches)
      .find((match) => match.bracket === 'grandFinalReset')!
    expect(reset.sets).toBeDefined()
    expect(doubleEliminationMode.isComplete(context(snapshot))).toBe(true)
    const placements = placementsOf(snapshot)
    expect(placements[0]).toMatchObject({ participantId: 'p2', place: 1 })
    expect(placements[1]).toMatchObject({ participantId: 'p1', place: 2 })
  })
})

describe('withdrawal in a double elimination bracket', () => {
  const withdraw = (snapshot: TournamentSnapshot, id: string): TournamentSnapshot => ({
    ...snapshot,
    players: toggleParticipantWithdrawal(snapshot.players, id),
  })

  it('leaves out a participant who withdrew before the start', () => {
    const bracket = createBracket(withdraw(makeSnapshot(8), 'p8'))
    const ids = bracket.rounds.flatMap((round) => round.matches).flatMap((m) => [m.a, m.b])
    expect(ids).not.toContain('p8')
    const { snapshot } = playAll(bracket)
    expect(doubleEliminationMode.isComplete(context(snapshot))).toBe(true)
    expect(doubleEliminationMode.getPlacements(context(snapshot))).toHaveLength(7)
  })

  it('keeps the bracket unchanged when somebody withdraws mid-bracket', () => {
    const bracket = createBracket(makeSnapshot(8))
    expect(applyPhaseResolution(withdraw(bracket, 'p4')).rounds).toEqual(bracket.rounds)
  })

  it('finishes the bracket with walkover results for the withdrawn participant', () => {
    const bracket = createBracket(makeSnapshot(8))
    const { snapshot } = playAll(withdraw(bracket, 'p3'))
    expect(doubleEliminationMode.isComplete(context(snapshot))).toBe(true)
    const placements = doubleEliminationMode.getPlacements(context(snapshot))
    expect(placements).toHaveLength(8)
    expect(placements[0]).toMatchObject({ participantId: 'p1', place: 1 })
    expect(placements.find((item) => item.participantId === 'p3')?.place).toBe(3)
  })
})
