import { describe, expect, it } from 'vitest'
import { createDefaultPhase, createDefaultScoring } from '../../defaults'
import { createEvaluationContext } from '../../evaluation'
import { DEFAULT_TIE_BREAKERS } from '../../ranking/registry'
import type { Round } from '../../types'
import { makePlayers } from '../../../test/fixtures'
import { fillUnknownRound } from './pairing'
import { createTournamentStore } from '../../../store'
import { reportSnapshot } from '../../../test/reportMachine'
import { addParticipants, createRound, reroll } from '../../../tournamentCommands'

/** Round 1 of Anna against Bernd is played; then these people are added and round 2 is paired. */
const pairSecondRound = (lateNames: string[]) => {
  const snapshot = reportSnapshot({
    match: { a: 'anna', b: 'bernd', sets: [{ a: '21', b: '10' }] },
    snapshot: {
      players: [
        { id: 'anna', name: 'Anna' },
        { id: 'bernd', name: 'Bernd' },
      ],
    },
  })
  const store = createTournamentStore(snapshot)
  store.dispatch(addParticipants(lateNames))
  store.dispatch(createRound())
  store.dispatch(reroll(2))
  const { players, rounds } = store.getState().tournament
  const nameOf = (id: string | null | undefined) =>
    players.find((player) => player.id === id)?.name ?? id
  const second = rounds[1]
  return {
    pairs: second.matches.map((match) => [nameOf(match.a), nameOf(match.b)].sort()),
    bye: nameOf(second.bye),
  }
}

describe('people who join a running Swiss phase', () => {
  it('get a bye when they make the number odd', () => {
    const { pairs, bye } = pairSecondRound(['Cora'])

    expect([...pairs.flat(), bye].sort()).toEqual(['Anna', 'Bernd', 'Cora'])
    expect(pairs).toHaveLength(1)
  })

  it('are paired in the next round', () => {
    const { pairs, bye } = pairSecondRound(['Cora', 'Dora'])

    expect(pairs.flat().sort()).toEqual(['Anna', 'Bernd', 'Cora', 'Dora'])
    expect(bye).toBeNull()
  })

  it('are paired with each other and with the others, never left out', () => {
    const { pairs, bye } = pairSecondRound(['Cora', 'Dora', 'Emil'])

    expect([...pairs.flat(), bye].sort()).toEqual(['Anna', 'Bernd', 'Cora', 'Dora', 'Emil'])
  })
})

describe('filling the places of a round that is paired in advance', () => {
  const ctx = createEvaluationContext({
    scoring: createDefaultScoring({ winningGames: 1, gamePoints: 21 }),
    tieBreakers: [...DEFAULT_TIE_BREAKERS],
    phases: [createDefaultPhase()],
  })
  const match = (id: string, a: string, b: string, isPlayed: boolean) => ({
    id,
    a,
    b,
    scoreA: '',
    scoreB: '',
    sets: isPlayed ? [{ a: '21', b: '10' }] : [],
  })

  it('puts a person who joined late into an open place', () => {
    const players = [...makePlayers(4), { id: 'late', name: 'Cora' }]
    // Round 1: p1 against p2 is played, p3 against p4 is still open. Cora joined afterwards.
    const rounds: Round[] = [
      {
        number: 1,
        phaseId: 'phase-1',
        format: { winningGames: 1 },
        matches: [match('m1', 'p1', 'p2', true), match('m2', 'p3', 'p4', false)],
      },
    ]
    const draft: Round = {
      number: 2,
      phaseId: 'phase-1',
      format: { winningGames: 1 },
      bye: null,
      matches: [match('n1', 'p1', '__unknown__:2:0', false)],
    }

    const filled = fillUnknownRound(draft, players, rounds, ctx)

    // p2 was met already, p3 and p4 have not finished: Cora is the one who is free.
    expect(filled.matches[0].b).toBe('late')
  })
})
