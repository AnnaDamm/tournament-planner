import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from './domain/snapshot'
import {
  channel,
  createFreshState,
  indexStorageKey,
  legacySnapshotStorageKey,
  parseEnvelope,
  readIndex,
  readJson,
  readStoredState,
  rebuildIndex,
  snapshotStorageKey,
  stableId,
  tabId,
  type PersistedTournamentState,
} from './storageCore'
import { createLegacySnapshot, removeLegacyKeys } from './storageLegacy'
import { flushPendingPersist } from './storagePersist'
import { reportStorageFailure } from './storageStatus'

export { createEmptyTournamentSnapshot }
export { hasStorageFailed, subscribeToStorageStatus } from './storageStatus'
export { hasUnsavedState } from './storagePersist'
export type { PersistedTournamentState, StateRevision, TournamentIndex } from './storageCore'
export { createNextRevision, isNewerRevision } from './storageCore'
export {
  cancelPendingPersist,
  flushPendingPersist,
  flushPendingPersistOnPageExit,
  persistDelayMs,
  persistMaxWaitMs,
  persistTournamentState,
  persistTournamentStateSoon,
} from './storagePersist'
export {
  addTournament,
  createTournament,
  deleteTournament,
  getStoredSnapshot,
  listTournaments,
  renameTournament,
  subscribeToLibrary,
  switchTournament,
  updateStoredTournament,
} from './storageLibrary'

const readV1Backup = (rawV1: string | null) =>
  rawV1 === null ? null : parseEnvelope(readJson<unknown>(legacySnapshotStorageKey, null), 1)

const stableMigrationId = (rawV1: string | null) =>
  stableId(rawV1 ?? JSON.stringify(createLegacySnapshot()))

/** The already migrated tournament, if another tab (or an earlier load) stored it. */
const findExistingState = (id: string) =>
  readIndex() ? readStoredState(id) : (readStoredState(id) ?? rebuildIndex())

const migrateFromV1 = (): PersistedTournamentState => {
  const rawV1 = localStorage.getItem(legacySnapshotStorageKey)
  const v1State = readV1Backup(rawV1)
  if (rawV1 !== null && !v1State) {
    // The key exists but cannot be read: never overwrite it, continue with a new tournament.
    console.error('The stored tournament could not be read; starting a new tournament.')
    return createFreshState(createEmptyTournamentSnapshot(), 'recovery').state
  }

  const legacy = v1State ? null : parseTournamentSnapshot(createLegacySnapshot())
  const snapshot = v1State?.snapshot ?? legacy ?? createEmptyTournamentSnapshot()
  // A stable id lets concurrent first loads in several tabs converge on one migrated tournament.
  const id = v1State || legacy ? stableMigrationId(rawV1) : snapshot.id
  const existing = findExistingState(id)
  if (existing) {
    return existing
  }

  const { state, indexWritten } = createFreshState({ ...snapshot, id }, 'migration')
  if (indexWritten && !v1State) {
    removeLegacyKeys()
  }
  return state
}

const readActiveState = (): PersistedTournamentState => {
  const index = readIndex()
  if (!index) {
    return rebuildIndex() ?? migrateFromV1()
  }
  const persisted = readStoredState(index.activeId)
  if (persisted) {
    return persisted
  }
  const rebuilt = rebuildIndex()
  if (rebuilt) {
    return rebuilt
  }
  if (localStorage.getItem(snapshotStorageKey(index.activeId)) !== null) {
    console.error('The stored tournament could not be read; starting a new tournament.')
  }
  return createFreshState(createEmptyTournamentSnapshot(), 'recovery').state
}

const isLocalStorageUsable = () => {
  try {
    localStorage.getItem(indexStorageKey)
    return true
  } catch (error) {
    console.error('localStorage is not available; changes cannot be saved.', error)
    return false
  }
}

export const loadTournamentState = (isViewer = false): PersistedTournamentState => {
  flushPendingPersist()
  if (isViewer) {
    return {
      storageVersion: 2,
      snapshot: createEmptyTournamentSnapshot(true),
      revision: { updatedAt: 0, source: '' },
    }
  }

  if (!isLocalStorageUsable()) {
    // localStorage is blocked or missing (private mode, disabled cookies): work in memory only.
    reportStorageFailure()
    return {
      storageVersion: 2,
      snapshot: createEmptyTournamentSnapshot(),
      revision: { updatedAt: Date.now(), source: 'memory' },
    }
  }
  // Other errors (e.g. in a migration) are real bugs and must not be hidden by the fallback.
  return readActiveState()
}

/** Notifies about changes of one stored tournament; other tournaments are ignored. */
export const subscribeToTournamentState = (
  tournamentId: string,
  listener: (state: PersistedTournamentState) => void,
) => {
  const handleMessage = (event: MessageEvent<unknown>) => {
    const data = event.data as { tournamentId?: string } | null
    if (data?.tournamentId !== tournamentId) {
      return
    }
    const state = parseEnvelope(event.data, 2)
    if (state && state.revision.source !== tabId) {
      listener(state)
    }
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== snapshotStorageKey(tournamentId) || !event.newValue) {
      return
    }
    try {
      const state = parseEnvelope(JSON.parse(event.newValue), 2)
      if (state) {
        listener(state)
      }
    } catch {
      // Invalid external storage values are ignored.
    }
  }

  if (channel) {
    channel.addEventListener('message', handleMessage)
  } else {
    window.addEventListener('storage', handleStorage)
  }

  return () => {
    if (channel) {
      channel.removeEventListener('message', handleMessage)
    } else {
      window.removeEventListener('storage', handleStorage)
    }
  }
}
