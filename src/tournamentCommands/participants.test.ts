import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import { createTournamentStore } from '../store'
import { createRound, deleteParticipant, reroll } from '.'

const create = () =>
  createTournamentStore({
    ...createEmptyTournamentSnapshot(),
    players: ['p1', 'p2', 'p3', 'p4'].map((id) => ({ id, name: id })),
  })

describe('deleteParticipant', () => {
  it('deletes a participant before any round exists', () => {
    const store = create()
    store.dispatch(deleteParticipant('p1'))
    expect(store.getState().tournament.players.map((player) => player.id)).toEqual([
      'p2',
      'p3',
      'p4',
    ])
  })

  it('refuses to delete a participant who is in a generated round', () => {
    const store = create()
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    const { rounds } = store.getState().tournament
    const inRound = rounds.flatMap((round) => round.matches)[0].a
    store.dispatch(deleteParticipant(inRound))
    expect(store.getState().tournament.players).toHaveLength(4)
  })
})
