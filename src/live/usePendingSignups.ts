import { useSyncExternalStore } from 'react'
import { pendingSignups } from './pendingSignups'

/** The sign-ups of the open tournament that wait for the organiser's decision, oldest first. */
export const usePendingSignups = (tournamentId: string) => {
  const all = useSyncExternalStore(pendingSignups.subscribe, pendingSignups.getAll)
  return all.filter((item) => item.tournamentId === tournamentId)
}
