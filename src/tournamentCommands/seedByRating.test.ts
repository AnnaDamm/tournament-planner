import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { Participant, Round } from '../domain/types'
import { createTournamentStore } from '../store'
import { undoLastChange } from '../undoHistory'
import { addParticipantEntries, seedByRating, setParticipantRating } from '.'

const players: Participant[] = [
  { id: 'p1', name: 'A', rating: 1500 },
  { id: 'p2', name: 'B' },
  { id: 'p3', name: 'C', rating: 1900 },
  { id: 'p4', name: 'D', rating: 1700 },
  { id: 'p5', name: 'E' },
]

const createStore = (extra: object = {}) =>
  createTournamentStore({ ...createEmptyTournamentSnapshot(), players, ...extra })

const order = (store: ReturnType<typeof createStore>) =>
  store.getState().tournament.players.map((player) => player.id)

const scoredRound: Round = {
  number: 1,
  phaseId: createEmptyTournamentSnapshot().phases[0].id,
  format: { winningGames: 1 },
  matches: [{ id: 'm1', a: 'p1', b: 'p2', scoreA: '1', scoreB: '0' }],
}

describe('seedByRating', () => {
  it('seeds the highest rating first and keeps unrated participants in order at the end', () => {
    const store = createStore()
    store.dispatch(seedByRating())
    expect(order(store)).toEqual(['p3', 'p4', 'p1', 'p2', 'p5'])
  })

  it('seeds the lowest rating first when lower is better', () => {
    const store = createStore({ ratingDirection: 'lowerBetter' })
    store.dispatch(seedByRating())
    expect(order(store)).toEqual(['p1', 'p4', 'p3', 'p2', 'p5'])
  })

  it('does nothing without ratings', () => {
    const unrated = players.map(({ id, name }) => ({ id, name }))
    const store = createStore({ players: unrated })
    store.dispatch(seedByRating())
    expect(order(store)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])
    expect(store.undoHistory.getEntries()).toHaveLength(0)
  })

  it('is refused while the seeding is locked by an entered result', () => {
    const store = createStore({ rounds: [scoredRound] })
    store.dispatch(seedByRating())
    expect(order(store)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])
  })

  it('can be undone as one step', () => {
    const store = createStore()
    const before = store.getState().tournament
    store.dispatch(seedByRating())
    expect(store.undoHistory.getEntries()).toHaveLength(1)
    expect(store.undoHistory.getEntries()[0].label.kind).toBe('participantsSeededByRating')
    undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)
    expect(store.getState().tournament).toBe(before)
  })
})

describe('setParticipantRating', () => {
  it('sets, clamps and clears a rating without touching the order', () => {
    const store = createStore()
    store.dispatch(setParticipantRating('p2', 1234.5))
    expect(store.getState().tournament.players[1].rating).toBe(1234.5)
    store.dispatch(setParticipantRating('p2', 1e9))
    expect(store.getState().tournament.players[1].rating).toBe(10000)
    store.dispatch(setParticipantRating('p2', undefined))
    expect(store.getState().tournament.players[1]).not.toHaveProperty('rating')
    expect(order(store)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])
  })

  it('drops an invalid rating', () => {
    const store = createStore()
    store.dispatch(setParticipantRating('p1', Number.NaN))
    expect(store.getState().tournament.players[0]).not.toHaveProperty('rating')
  })
})

describe('adding participants with a rating', () => {
  it('stores the imported rating', () => {
    const store = createStore({ players: [] })
    store.dispatch(
      addParticipantEntries([
        { name: 'Anna', members: [], rating: 1800 },
        { name: 'Ben', members: [] },
      ]),
    )
    const [anna, ben] = store.getState().tournament.players
    expect(anna.rating).toBe(1800)
    expect(ben).not.toHaveProperty('rating')
  })
})
