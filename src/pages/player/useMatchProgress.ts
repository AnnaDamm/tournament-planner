import { useEffect, useSyncExternalStore } from 'react'
import type { ConnectionState } from '../../live/playerConnection'
import { outboxStorageKey } from '../../live/reportOutbox'
import type { MatchProgress } from './matchTexts'
import type { PhoneServices } from './phoneServices'

/** What is on its way to the tournament, by match. Also keeps the sender up to date. */
export const useMatchProgress = ({ sender }: PhoneServices, connection: ConnectionState) => {
  const { registration, view, isViewFresh } = connection
  const state = useSyncExternalStore(sender.subscribe, sender.getState)

  useEffect(() => {
    sender.setView(registration, isViewFresh ? view : null)
  }, [sender, registration, view, isViewFresh])

  useEffect(() => {
    const refreshAfterOtherTab = (event: StorageEvent) => {
      if (event.key === outboxStorageKey) {
        sender.refresh()
      }
    }
    window.addEventListener('storage', refreshAfterOtherTab)
    return () => window.removeEventListener('storage', refreshAfterOtherTab)
  }, [sender])

  return (matchId: string): MatchProgress => {
    const submission = state.submissions.find(
      (item) =>
        item.matchId === matchId &&
        item.tournamentId === registration?.tournamentId &&
        item.participantId === registration.participantId,
    )
    return { submission, dropped: state.drops[matchId] }
  }
}
