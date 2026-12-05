import { createEvaluationContext } from './domain/evaluation'
import { startReadyRounds } from './domain/schedule/courts'
import { parseTournamentSnapshot } from './domain/snapshot'
import type { TournamentSnapshot } from './domain/types'
import { reportStorageFailure, reportStorageSuccess } from './storageStatus'

export type StateRevision = {
  updatedAt: number
  source: string
}

export type PersistedTournamentState = {
  storageVersion: 2
  snapshot: TournamentSnapshot
  revision: StateRevision
}

/** The library index: one entry per stored tournament, one of them active. */
export type TournamentIndex = {
  storageVersion: 2
  activeId: string
  items: Array<{ id: string; name: string; updatedAt: number }>
}

export const tabId = Math.random().toString(36).slice(2)
export const storagePrefix = `${import.meta.env.BASE_URL}:`
// v1 key: kept untouched as a backup after the migration (an old cached app still reads it).
export const legacySnapshotStorageKey = `${storagePrefix}tournament`
export const indexStorageKey = `${storagePrefix}tournaments`
export const snapshotStorageKey = (id: string) => `${storagePrefix}tournament:${id}`
export const channel =
  typeof BroadcastChannel === 'function'
    ? new BroadcastChannel(`tourny-storage:${import.meta.env.BASE_URL}`)
    : null

export const readJson = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback
  } catch {
    return fallback
  }
}

export const withStartedRounds = (snapshot: TournamentSnapshot): TournamentSnapshot => ({
  ...snapshot,
  rounds: startReadyRounds(
    createEvaluationContext(snapshot).rules,
    snapshot.rounds,
    snapshot.courtCount,
  ),
})

/** Accepts v2 envelopes and (for the backup key) v1 envelopes; the snapshot is migrated. */
export const parseEnvelope = (value: unknown, version: 1 | 2): PersistedTournamentState | null => {
  if (!value || typeof value !== 'object') {
    return null
  }
  const envelope = value as Partial<PersistedTournamentState> & { storageVersion?: number }
  const snapshot = parseTournamentSnapshot(envelope.snapshot)
  const revision = envelope.revision
  if (
    envelope.storageVersion !== version ||
    !snapshot ||
    !revision ||
    !Number.isFinite(revision.updatedAt) ||
    typeof revision.source !== 'string'
  ) {
    return null
  }
  return { storageVersion: 2, snapshot: withStartedRounds(snapshot), revision }
}

export const readIndex = (): TournamentIndex | null => {
  const value = readJson<Partial<TournamentIndex> | null>(indexStorageKey, null)
  if (!value || value.storageVersion !== 2 || typeof value.activeId !== 'string') {
    return null
  }
  if (!Array.isArray(value.items)) {
    return null
  }
  // Drop malformed entries instead of failing later when the index is updated.
  const items = value.items.filter(
    (item): item is TournamentIndex['items'][number] =>
      typeof item === 'object' &&
      item !== null &&
      typeof item.id === 'string' &&
      typeof item.name === 'string' &&
      typeof item.updatedAt === 'number',
  )
  return { storageVersion: 2, activeId: value.activeId, items }
}

/** Returns whether the index was actually written. */
export const writeIndex = (index: TournamentIndex) => {
  try {
    localStorage.setItem(indexStorageKey, JSON.stringify(index))
    return true
  } catch {
    // Storage may be full or unavailable; the in-memory state keeps working.
    reportStorageFailure()
    return false
  }
}

export const upsertIndexItem = (
  index: TournamentIndex | null,
  snapshot: TournamentSnapshot,
): TournamentIndex => {
  const item = { id: snapshot.id, name: snapshot.tournamentName, updatedAt: Date.now() }
  const items = index?.items ?? []
  return {
    storageVersion: 2,
    activeId: index?.activeId ?? snapshot.id,
    items: items.some((entry) => entry.id === snapshot.id)
      ? items.map((entry) => (entry.id === snapshot.id ? item : entry))
      : [...items, item],
  }
}

/** True only when the snapshot and its index entry were both stored; the index follows the snapshot. */
export const writeEnvelope = (
  value: PersistedTournamentState,
  broadcast: boolean,
  // "update" never adds an entry: a normal persist must not resurrect a deleted tournament.
  mode: 'upsert' | 'update' = 'upsert',
) => {
  const id = value.snapshot.id
  try {
    localStorage.setItem(snapshotStorageKey(id), JSON.stringify(value))
  } catch {
    reportStorageFailure()
    return false
  }
  const index = readIndex()
  if (mode === 'update' && index && !index.items.some((item) => item.id === id)) {
    localStorage.removeItem(snapshotStorageKey(id))
    return false
  }
  // Only a fully stored tournament counts, and only that is announced to other tabs.
  if (!writeIndex(upsertIndexItem(index, value.snapshot))) {
    return false
  }
  if (broadcast) {
    channel?.postMessage({ tournamentId: id, ...value })
  }
  reportStorageSuccess()
  return true
}

export const activate = (state: PersistedTournamentState) => {
  const index = upsertIndexItem(readIndex(), state.snapshot)
  return writeIndex({ ...index, activeId: state.snapshot.id })
}

export const readStoredState = (id: string) =>
  parseEnvelope(readJson<unknown>(snapshotStorageKey(id), null), 2)

/** Small stable hash, so every tab derives the same id from the same v1 data. */
export const stableId = (text: string) => {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0
  }
  return `m${hash.toString(36)}`
}

export const createFreshState = (snapshot: TournamentSnapshot, source: string) => {
  const state: PersistedTournamentState = {
    storageVersion: 2,
    snapshot: withStartedRounds(snapshot),
    revision: { updatedAt: Date.now(), source },
  }
  // Only point the index at the tournament once its snapshot is stored; otherwise the next load
  // would find a dangling active id instead of retrying the preserved v1 backup.
  const stored = writeEnvelope(state, false)
  return { state, indexWritten: stored && activate(state) }
}

/** Rebuilds a lost or unreadable index from the per-tournament keys; the newest valid one is active. */
export const rebuildIndex = (): PersistedTournamentState | null => {
  const ids: string[] = []
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (key?.startsWith(`${storagePrefix}tournament:`)) {
      ids.push(key.slice(`${storagePrefix}tournament:`.length))
    }
  }
  const states = ids.flatMap((id) => {
    const state = readStoredState(id)
    return state && state.snapshot.id === id ? [state] : []
  })
  if (states.length === 0) {
    return null
  }
  const newest = states.reduce((best, state) =>
    state.revision.updatedAt > best.revision.updatedAt ? state : best,
  )
  writeIndex({
    storageVersion: 2,
    activeId: newest.snapshot.id,
    items: states.map(({ snapshot, revision }) => ({
      id: snapshot.id,
      name: snapshot.tournamentName,
      updatedAt: revision.updatedAt,
    })),
  })
  return newest
}

export const libraryListeners = new Set<(activeId: string) => void>()

export const notifyLibraryChanged = () => {
  const activeId = readIndex()?.activeId
  if (activeId) {
    for (const listener of [...libraryListeners]) {
      listener(activeId)
    }
  }
}

export const createNextRevision = (previous: StateRevision): StateRevision => ({
  updatedAt: Math.max(Date.now(), previous.updatedAt + 1),
  source: tabId,
})

export const isNewerRevision = (candidate: StateRevision, current: StateRevision) =>
  candidate.updatedAt > current.updatedAt ||
  (candidate.updatedAt === current.updatedAt && candidate.source > current.source)
