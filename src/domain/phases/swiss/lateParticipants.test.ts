import { describe, expect, it } from 'vitest'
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
