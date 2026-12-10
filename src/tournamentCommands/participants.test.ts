import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import { createTournamentStore } from '../store'
import { createRound, deleteParticipant, renameParticipant, reroll } from '.'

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

describe('renameParticipant', () => {
  const nameOf = (store: ReturnType<typeof create>, id: string) =>
    store.getState().tournament.players.find((player) => player.id === id)?.name

  it('stores the trimmed name', () => {
    const store = create()
    store.dispatch(renameParticipant('p1', '  Anna  '))
    expect(nameOf(store, 'p1')).toBe('Anna')
  })

  it('keeps the old name when the new one is empty or only spaces', () => {
    const store = create()
    store.dispatch(renameParticipant('p1', ''))
    store.dispatch(renameParticipant('p1', '   '))
    expect(nameOf(store, 'p1')).toBe('p1')
  })
})
