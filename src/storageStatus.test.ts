import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubLocalStorage } from './test/localStorageStub'
import {
  cancelPendingPersist,
  createNextRevision,
  createTournament,
  deleteTournament,
  renameTournament,
  flushPendingPersist,
  hasStorageFailed,
  loadTournamentState,
  persistTournamentState,
  persistTournamentStateSoon,
} from './storage'

const throwQuotaError = () => {
  throw new DOMException('full', 'QuotaExceededError')
}

const getStoredName = (id: string) =>
  JSON.parse(localStorage.getItem(`${import.meta.env.BASE_URL}:tournament:${id}`) ?? '{}').snapshot
    .tournamentName as string

const setup = () => {
  stubLocalStorage()
  const state = loadTournamentState()
  // Starts every test with a successfully saved tournament and a clear flag.
  persistTournamentState(state.snapshot, createNextRevision(state.revision))
  return state
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cancelPendingPersist()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('storage failure status', () => {
  it('is clear after a successful write', () => {
    const state = setup()
    persistTournamentState(state.snapshot, createNextRevision(state.revision))
    expect(hasStorageFailed()).toBe(false)
  })

  it('is raised by a full storage and cleared by the next successful write', () => {
    const state = setup()
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(throwQuotaError)
    expect(persistTournamentState(state.snapshot, createNextRevision(state.revision))).toBe(false)
    expect(hasStorageFailed()).toBe(true)

    setItem.mockRestore()
    persistTournamentState(state.snapshot, createNextRevision(state.revision))
    expect(hasStorageFailed()).toBe(false)
  })

  it('is raised when only the library index cannot be written', () => {
    const state = setup()
    const realSetItem = localStorage.setItem.bind(localStorage)
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key.endsWith(':tournaments')) {
        throwQuotaError()
      }
      realSetItem(key, value)
    })
    expect(persistTournamentState(state.snapshot, createNextRevision(state.revision))).toBe(false)
    expect(hasStorageFailed()).toBe(true)
  })

  it('is raised by a failing debounced write when it is flushed', () => {
    const state = setup()
    vi.spyOn(localStorage, 'setItem').mockImplementation(throwQuotaError)
    persistTournamentStateSoon(state.snapshot, createNextRevision(state.revision))
    expect(hasStorageFailed()).toBe(false)
    flushPendingPersist()
    expect(hasStorageFailed()).toBe(true)
  })

  it('stays raised after another tournament was changed, and clears once space is freed', () => {
    const state = setup()
    const otherId = createTournament('Other')
    const unsavedState = { ...state, snapshot: { ...state.snapshot, tournamentName: 'Unsaved' } }
    const realSetItem = localStorage.setItem.bind(localStorage)
    let full = true
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (full && key.includes('tournament:' + state.snapshot.id)) {
        throwQuotaError()
      }
      realSetItem(key, value)
    })
    expect(persistTournamentState(unsavedState.snapshot, createNextRevision(state.revision))).toBe(
      false,
    )
    expect(hasStorageFailed()).toBe(true)

    // A successful write of another tournament does not save the open one.
    expect(renameTournament(otherId ?? '', 'Renamed')).toBe(true)
    expect(hasStorageFailed()).toBe(true)

    // Deleting a tournament frees space; the unsaved state is retried.
    full = false
    expect(deleteTournament(otherId ?? '')).toBe(true)
    expect(hasStorageFailed()).toBe(false)
    expect(getStoredName(state.snapshot.id)).toBe('Unsaved')
  })

  it('is raised by a library write that fails', () => {
    setup()
    vi.spyOn(localStorage, 'setItem').mockImplementation(throwQuotaError)
    expect(createTournament('New')).toBeNull()
    expect(hasStorageFailed()).toBe(true)
  })

  it('is raised when localStorage throws on access and the state stays usable', () => {
    vi.stubGlobal('localStorage', {
      getItem: throwQuotaError,
      setItem: throwQuotaError,
      removeItem: throwQuotaError,
      key: () => null,
      length: 0,
    })
    const state = loadTournamentState()
    expect(state.snapshot.id).toBeTruthy()
    expect(hasStorageFailed()).toBe(true)
    expect(persistTournamentState(state.snapshot, createNextRevision(state.revision))).toBe(false)
  })
})
