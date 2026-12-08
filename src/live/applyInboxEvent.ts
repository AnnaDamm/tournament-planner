import { processInboxEvent } from '../domain/selfReport/inboxEvents'
import { flushPendingCommits } from '../pendingCommits'
import type { AppStore } from '../store'
import { applyInboxOutcome } from '../tournamentCommands'
import type { SseEvent } from './sseReader'

const parseData = (data: string): unknown => {
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

/** Applies one event of the inbox to the open tournament; true when it may be acknowledged. */
export const applyInboxEvent = (store: AppStore, { event, data }: SseEvent) => {
  // A score the organiser is still typing counts: it is stored first, and the report loses.
  if (event === 'report') {
    flushPendingCommits()
  }
  const incoming = { kind: event, data: parseData(data) }
  const now = new Date().toISOString()
  const outcome = processInboxEvent(store.getState().tournament, incoming, now)
  store.dispatch(applyInboxOutcome(outcome))
  return outcome.isHandled
}
