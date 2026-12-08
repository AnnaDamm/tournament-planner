import { useEffect } from 'react'
import type { LocalMasterConfig } from '../liveSharing'
import { flushPendingCommits } from '../pendingCommits'
import { flushPendingPersist, subscribeToLibrary } from '../storage'
import { readIndex } from '../storageCore'
import { isOpenStateStored } from '../storagePersist'
import { useAppStore } from '../storeHooks'
import { applyInboxEvent } from './applyInboxEvent'
import { createInboxOwnership } from './inboxOwnership'
import { readInbox } from './inboxReader'
import { createOrganiserApi } from './organiserApi'
import { runWhileShared } from './runWhileShared'
import type { SseEvent } from './sseReader'

// An acknowledged event is gone from the host, so the change has to be stored first.
const save = () => {
  flushPendingPersist()
  return isOpenStateStored()
}

// Before another tab takes over the inbox and writes, what was typed here has to be stored.
const storeTypedInput = () => {
  flushPendingCommits()
  flushPendingPersist()
}

/** Reads in the tab the organiser uses; the others receive its changes through the storage. */
const readInUsedTab = (signal: AbortSignal, read: (signal: AbortSignal) => Promise<void>) => {
  if (!navigator.locks) {
    void read(signal)
    return
  }
  const ownership = createInboxOwnership({ locks: navigator.locks, signal, read })
  window.addEventListener('focus', ownership.takeOver, { signal })
  window.addEventListener('blur', storeTypedInput, { signal })
  if (document.hasFocus()) {
    ownership.takeOver()
  } else {
    ownership.waitForTurn()
  }
}

/** Applies what players' phones did to the open tournament of the organiser. */
export const useSelfReportInbox = (session: LocalMasterConfig) => {
  const store = useAppStore()
  useEffect(() => {
    const api = createOrganiserApi(session)
    const handle = (event: SseEvent) => applyInboxEvent(store, event)
    const shared = {
      tournamentId: store.getState().tournament.id,
      getSharedId: () => readIndex()?.activeId,
      subscribe: subscribeToLibrary,
    }
    return runWhileShared(shared, (signal) => {
      readInUsedTab(signal, (readSignal) => readInbox({ api, signal: readSignal, handle, save }))
    })
  }, [session, store])
}
