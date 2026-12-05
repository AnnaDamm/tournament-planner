/**
 * Whether the last attempt to store data failed (storage full, blocked or unavailable).
 * Writes happen debounced and outside React, so the result reaches the UI through this small
 * subscribable flag instead of a return value.
 */
let failed = false
const listeners = new Set<() => void>()

const setFailed = (next: boolean) => {
  if (failed === next) {
    return
  }
  failed = next
  for (const listener of [...listeners]) {
    listener()
  }
}

/** The in-memory state keeps working after a failure; the warning tells that nothing is saved. */
export const reportStorageFailure = () => setFailed(true)

/** The next successful write clears the warning again. */
export const reportStorageSuccess = () => setFailed(false)

export const hasStorageFailed = () => failed

export const subscribeToStorageStatus = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
