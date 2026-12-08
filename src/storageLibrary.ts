import { createId } from './domain/ids'
import { withoutDeviceData } from './domain/selfReport/section'
import { createEmptyTournamentSnapshot } from './domain/snapshot'
import type { TournamentSnapshot } from './domain/types'
import {
  createFreshState,
  createNextRevision,
  indexStorageKey,
  libraryListeners,
  notifyLibraryChanged,
  readIndex,
  readJson,
  readStoredState,
  snapshotStorageKey,
  tabId,
  withStartedRounds,
  writeEnvelope,
  writeIndex,
  type PersistedTournamentState,
  type TournamentIndex,
} from './storageCore'
import {
  flushPendingPersist,
  forgetUnsavedState,
  settleStorageStatusAfterLibraryWrite,
} from './storagePersist'

/** Reads name and revision of a stored tournament without parsing or migrating it. */
const readStoredHeader = (id: string) => {
  const envelope = readJson<{
    snapshot?: { tournamentName?: unknown }
    revision?: { updatedAt?: unknown }
  } | null>(snapshotStorageKey(id), null)
  const name = envelope?.snapshot?.tournamentName
  const updatedAt = envelope?.revision?.updatedAt
  return typeof name === 'string' && name.trim() && typeof updatedAt === 'number'
    ? { name: name.trim(), updatedAt }
    : null
}

/** Lists the library. Entries whose name differs from the stored snapshot are repaired (self-healing). */
export const listTournaments = (): TournamentIndex => {
  const index = readIndex()
  if (!index) {
    return { storageVersion: 2, activeId: '', items: [] }
  }
  let repaired = false
  const items = index.items.map((item) => {
    const header = readStoredHeader(item.id)
    if (!header || header.name === item.name) {
      return item
    }
    repaired = true
    return { ...item, name: header.name, updatedAt: Math.max(item.updatedAt, header.updatedAt) }
  })
  if (!repaired) {
    return index
  }
  const healed = { ...index, items }
  writeIndex(healed)
  return healed
}

/** Creates an empty tournament and makes it the active one; returns its id. */
export const createTournament = (name: string) => {
  flushPendingPersist()
  const tournamentName = name.trim() || createEmptyTournamentSnapshot().tournamentName
  const { state, indexWritten } = createFreshState(
    { ...createEmptyTournamentSnapshot(), tournamentName },
    'library',
  )
  if (!indexWritten) {
    // Never leave a snapshot behind that the library does not know about.
    localStorage.removeItem(snapshotStorageKey(state.snapshot.id))
    const index = readIndex()
    if (index) {
      // Adding the entry may have worked although activating it did not: drop the entry again.
      writeIndex({ ...index, items: index.items.filter((item) => item.id !== state.snapshot.id) })
    }
    return null
  }
  settleStorageStatusAfterLibraryWrite()
  notifyLibraryChanged()
  return state.snapshot.id
}

/** Stores a snapshot as a new, inactive tournament (import); returns its id. */
export const addTournament = (snapshot: TournamentSnapshot) => {
  flushPendingPersist()
  const state: PersistedTournamentState = {
    storageVersion: 2,
    // A copy under a new id: devices paired with the original must not gain access to it.
    snapshot: withStartedRounds({ ...withoutDeviceData(snapshot), id: createId() }),
    revision: { updatedAt: Date.now(), source: tabId },
  }
  const id = state.snapshot.id
  const stored = writeEnvelope(state, false)
  // The import only counts once the index entry is persisted too; otherwise remove the orphan.
  if (!stored || !readIndex()?.items.some((item) => item.id === id)) {
    localStorage.removeItem(snapshotStorageKey(id))
    return null
  }
  settleStorageStatusAfterLibraryWrite()
  notifyLibraryChanged()
  return id
}

/** Makes a stored tournament the active one in every tab. */
export const switchTournament = (id: string) => {
  flushPendingPersist()
  const index = readIndex()
  if (!index || !index.items.some((item) => item.id === id) || !readStoredState(id)) {
    return false
  }
  if (index.activeId !== id && !writeIndex({ ...index, activeId: id })) {
    return false
  }
  settleStorageStatusAfterLibraryWrite()
  notifyLibraryChanged()
  return true
}

/**
 * Replaces a stored tournament, for example after changing its settings. The revision is bumped
 * and other tabs are told, so a tab that has it open picks the change up. Returns false (and keeps
 * the previous copy) when the snapshot and its index entry could not both be stored.
 */
export const updateStoredTournament = (id: string, snapshot: TournamentSnapshot) => {
  flushPendingPersist()
  const stored = readStoredState(id)
  const tournamentName = snapshot.tournamentName.trim()
  if (!tournamentName || !stored) {
    return false
  }
  const updated = writeEnvelope(
    {
      ...stored,
      snapshot: { ...snapshot, id, tournamentName },
      revision: createNextRevision(stored.revision),
    },
    true,
    'update',
  )
  // Only an update that reached the index as well counts; otherwise restore the previous copy.
  const indexed = readIndex()?.items.some((item) => item.id === id && item.name === tournamentName)
  if (!updated || !indexed) {
    try {
      localStorage.setItem(snapshotStorageKey(id), JSON.stringify(stored))
    } catch {
      // Nothing more can be done when storage is unavailable.
    }
    return false
  }
  settleStorageStatusAfterLibraryWrite()
  notifyLibraryChanged()
  return true
}

/** Renames a stored tournament. The active tournament is renamed through the store instead. */
export const renameTournament = (id: string, name: string) => {
  flushPendingPersist()
  const stored = readStoredState(id)
  return stored ? updateStoredTournament(id, { ...stored.snapshot, tournamentName: name }) : false
}

/** Deletes a tournament; deleting the active one activates another or a new empty tournament. */
export const deleteTournament = (id: string) => {
  flushPendingPersist()
  const index = readIndex()
  if (!index || !index.items.some((item) => item.id === id)) {
    return false
  }
  const items = index.items.filter((item) => item.id !== id)
  const next = items.toSorted((a, b) => b.updatedAt - a.updatedAt)[0]
  const activeId = index.activeId === id ? (next?.id ?? '') : index.activeId
  if (!writeIndex({ storageVersion: 2, activeId, items })) {
    return false
  }
  localStorage.removeItem(snapshotStorageKey(id))
  forgetUnsavedState(id)
  if (!activeId) {
    const { indexWritten } = createFreshState(createEmptyTournamentSnapshot(), 'library')
    if (!indexWritten) {
      // The failed write has raised the warning; a successful delete must not clear it.
      notifyLibraryChanged()
      return true
    }
  }
  settleStorageStatusAfterLibraryWrite()
  notifyLibraryChanged()
  return true
}

export const getStoredSnapshot = (id: string) => {
  flushPendingPersist()
  return readStoredState(id)?.snapshot ?? null
}

/** Notifies with the active id after every library change, in this and in other tabs. */
export const subscribeToLibrary = (listener: (activeId: string) => void) => {
  libraryListeners.add(listener)
  const handleStorage = (event: StorageEvent) => {
    // Another tab changed the index: only this subscriber needs to hear about it.
    if (event.key !== indexStorageKey) {
      return
    }
    const activeId = readIndex()?.activeId
    if (activeId) {
      listener(activeId)
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage)
  }
  return () => {
    libraryListeners.delete(listener)
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage)
    }
  }
}
