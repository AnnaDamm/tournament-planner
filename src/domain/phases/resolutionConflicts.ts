import type { Round } from '../types'
import { getResolutionConflicts } from './phaseState'

type Snapshot = Parameters<typeof getResolutionConflicts>[0]

/** The conflicts of a snapshot are computed once per object (snapshots are immutable). */
const conflictCache = new WeakMap<Snapshot, Set<string>>()
const getConflictsOf = (snapshot: Snapshot) => {
  let conflicts = conflictCache.get(snapshot)
  if (!conflicts) {
    conflicts = getResolutionConflicts(snapshot)
    conflictCache.set(snapshot, conflicts)
  }
  return conflicts
}

/** True when the new rounds introduce a score conflict that did not exist before. */
export const introducesConflict = (snapshot: Snapshot, rounds: Round[]) => {
  const before = getConflictsOf(snapshot)
  return [...getResolutionConflicts({ ...snapshot, rounds })].some((id) => !before.has(id))
}
