import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubLocalStorage } from './test/localStorageStub'
import {
  cancelPendingPersist,
  createNextRevision,
  flushPendingPersist,
  flushPendingPersistOnPageExit,
  getStoredSnapshot,
  listTournaments,
  loadTournamentState,
  persistDelayMs,
  persistMaxWaitMs,
  persistTournamentStateSoon,
} from './storage'

const prefix = `${import.meta.env.BASE_URL}:`

const setup = () => {
  const data = stubLocalStorage()
  const state = loadTournamentState()
  const key = `${prefix}tournament:${state.snapshot.id}`
  const storedName = () => JSON.parse(data.get(key)!).snapshot.tournamentName as string
  const write = (name: string, revision = createNextRevision(state.revision)) =>
    persistTournamentStateSoon({ ...state.snapshot, tournamentName: name }, revision)
  return { data, state, storedName, write }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cancelPendingPersist()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('debounced persistence', () => {
  it('writes only the latest snapshot of a burst after the pause', () => {
    const { data, state, storedName, write } = setup()
    const setItem = vi.spyOn(localStorage, 'setItem')
    write('A')
    write('AB')
    write('ABC')
    vi.advanceTimersByTime(persistDelayMs - 1)
    expect(setItem).not.toHaveBeenCalled()
    expect(storedName()).toBe(state.snapshot.tournamentName)
    vi.advanceTimersByTime(1)
    expect(storedName()).toBe('ABC')
    // One snapshot write plus one index write, not three of each.
    expect(setItem.mock.calls.filter(([k]) => k.includes('tournament:'))).toHaveLength(1)
    expect(data.size).toBeGreaterThan(0)
  })

  it('flushes a waiting write immediately', () => {
    const { storedName, write } = setup()
    write('Now')
    flushPendingPersist()
    expect(storedName()).toBe('Now')
  })

  it('flushes on pagehide and when the page becomes hidden', () => {
    const { storedName, write } = setup()
    const listeners = new Map<string, () => void>()
    const target = (state?: { visibilityState: string }) => ({
      ...state,
      addEventListener: (type: string, fn: () => void) => void listeners.set(type, fn),
      removeEventListener: (type: string) => void listeners.delete(type),
    })
    const doc = target({ visibilityState: 'visible' })
    vi.stubGlobal('window', target())
    vi.stubGlobal('document', doc)
    const remove = flushPendingPersistOnPageExit()

    write('Hidden')
    listeners.get('visibilitychange')!()
    expect(storedName()).not.toBe('Hidden')
    doc.visibilityState = 'hidden'
    listeners.get('visibilitychange')!()
    expect(storedName()).toBe('Hidden')

    write('Closed')
    listeners.get('pagehide')!()
    expect(storedName()).toBe('Closed')

    remove()
    expect(listeners.size).toBe(0)
  })

  it('writes a long typing burst after the max wait', () => {
    const { storedName, state, write } = setup()
    for (let elapsed = 0; elapsed < persistMaxWaitMs; elapsed += 100) {
      write(`Typing ${elapsed}`)
      vi.advanceTimersByTime(100)
    }
    expect(storedName()).toBe('Typing 900')
    expect(storedName()).not.toBe(state.snapshot.tournamentName)
  })

  it('flushes before storage is read by the library', () => {
    const { state, write } = setup()
    write('Library')
    flushPendingPersist()
    expect(listTournaments().items[0].name).toBe('Library')
    write('Export')
    expect(getStoredSnapshot(state.snapshot.id)?.tournamentName).toBe('Export')
  })

  it('does not write after a pending write was cancelled', () => {
    const { storedName, state, write } = setup()
    write('Dropped')
    cancelPendingPersist()
    vi.advanceTimersByTime(persistDelayMs * 2)
    expect(storedName()).toBe(state.snapshot.tournamentName)
  })
})
