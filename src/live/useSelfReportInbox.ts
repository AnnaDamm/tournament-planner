import { useEffect } from 'react'
import { processInboxEvent } from '../domain/selfReport/inboxEvents'
import type { LocalMasterConfig } from '../liveSharing'
import { flushPendingPersist, hasUnsavedState } from '../storage'
import type { AppStore } from '../store'
import { useAppStore } from '../storeHooks'
import { selfReportUpdated } from '../tournamentSlice'
import { readInbox } from './inboxReader'
import { createOrganiserApi } from './organiserApi'
import type { SseEvent } from './sseReader'

const lockName = 'tourny-inbox'

const parseData = (data: string): unknown => {
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

const applyEvent = (store: AppStore, { event, data }: SseEvent) => {
  const incoming = { kind: event, data: parseData(data) }
  const now = new Date().toISOString()
  const outcome = processInboxEvent(store.getState().tournament, incoming, now)
  if (outcome.selfReport) {
    store.dispatch(selfReportUpdated(outcome.selfReport))
  }
  return outcome.isHandled
}

// An acknowledged event is gone from the host, so the change has to be stored first.
const save = () => {
  flushPendingPersist()
  return !hasUnsavedState()
}

/** Only one tab reads the inbox; the others receive its changes through the storage. */
const runInOneTab = async (signal: AbortSignal, task: () => Promise<void>) => {
  if (!navigator.locks) {
    await task()
    return
  }
  try {
    await navigator.locks.request(lockName, { signal }, task)
  } catch (error) {
    // Leaving while still waiting for the lock rejects the request.
    if (!signal.aborted) {
      throw error
    }
  }
}

/** Applies what players' phones did to the open tournament of the organiser. */
export const useSelfReportInbox = (session: LocalMasterConfig) => {
  const store = useAppStore()
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const api = createOrganiserApi(session)
    const handle = (event: SseEvent) => applyEvent(store, event)
    void runInOneTab(signal, () => readInbox({ api, signal, handle, save }))
    return () => controller.abort()
  }, [session, store])
}
