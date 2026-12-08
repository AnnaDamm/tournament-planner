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
  hasUnsavedState,
  loadTournamentState,
  persistTournamentState,
  persistTournamentStateSoon,
} from './storage'
import { isOpenStateStored } from './storagePersist'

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

  it('retries a remembered failed write when flushing with nothing pending', () => {
    const state = setup()
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(throwQuotaError)
    const snapshot = { ...state.snapshot, tournamentName: 'Unsaved' }
    persistTournamentState(snapshot, createNextRevision(state.revision))
    expect(hasUnsavedState()).toBe(true)
    flushPendingPersist()
    expect(hasStorageFailed()).toBe(true)

    setItem.mockRestore()
    flushPendingPersist()
    expect(hasStorageFailed()).toBe(false)
    expect(hasUnsavedState()).toBe(false)
    expect(getStoredName(state.snapshot.id)).toBe('Unsaved')
  })

  it('does not count a change as stored when a newer copy supersedes the failed write', () => {
    const state = setup()
    const otherTabRevision = createNextRevision(createNextRevision(state.revision))
    persistTournamentState(state.snapshot, otherTabRevision)
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(throwQuotaError)
    persistTournamentState({ ...state.snapshot, tournamentName: 'Unsaved' }, state.revision)
    setItem.mockRestore()
    expect(isOpenStateStored()).toBe(false)

    flushPendingPersist()

    expect(hasUnsavedState()).toBe(false)
    expect(isOpenStateStored()).toBe(false)
    persistTournamentState(state.snapshot, createNextRevision(otherTabRevision))
    expect(isOpenStateStored()).toBe(true)
  })

  it('does not overwrite a newer stored revision when retrying', () => {
    const state = setup()
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(throwQuotaError)
    const failedRevision = createNextRevision(state.revision)
    persistTournamentState({ ...state.snapshot, tournamentName: 'Old' }, failedRevision)
    setItem.mockRestore()

    const newerRevision = { updatedAt: failedRevision.updatedAt + 10, source: 'other-tab' }
    persistTournamentState({ ...state.snapshot, tournamentName: 'Newer' }, newerRevision)
    // The newer write cleared the flag; remember the old failure again by failing once more.
    vi.spyOn(localStorage, 'setItem').mockImplementation(throwQuotaError)
    persistTournamentState({ ...state.snapshot, tournamentName: 'Old' }, failedRevision)
    vi.mocked(localStorage.setItem).mockRestore()

    flushPendingPersist()
    expect(getStoredName(state.snapshot.id)).toBe('Newer')
    expect(hasStorageFailed()).toBe(false)
  })

  it('keeps the warning when the fresh tournament after deleting the last one fails', () => {
    const state = setup()
    const realSetItem = localStorage.setItem.bind(localStorage)
    let indexWrites = 0
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key.includes('tournament:') && indexWrites > 0) {
        throwQuotaError()
      }
      if (key.endsWith(':tournaments')) {
        indexWrites += 1
      }
      realSetItem(key, value)
    })
    expect(deleteTournament(state.snapshot.id)).toBe(true)
    expect(hasStorageFailed()).toBe(true)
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
