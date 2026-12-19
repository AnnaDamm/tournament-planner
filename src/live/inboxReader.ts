import type { OrganiserApi } from './organiserApi'
import { readSseStream, type SseEvent } from './sseReader'

const retryDelayMs = 3_000
/** The host accepts at most this many ids per request. */
const acknowledgementBatchSize = 500

export type InboxReaderOptions = {
  api: Pick<OrganiserApi, 'openInbox' | 'acknowledgeEvents'>
  signal: AbortSignal
  /** Processes one event; false keeps it in the host's inbox. */
  handle: (event: SseEvent) => boolean
  /** Stores what the events changed; false when that failed, so nothing is acknowledged. */
  save: () => boolean
  /** Called when a connection is open, before its events: the host sends the kept ones again. */
  onOpen?: () => void
}

/** Processes events in order and acknowledges the handled ones; the host keeps the others. */
export const createInboxConsumer = ({
  api,
  handle,
  save,
}: Pick<InboxReaderOptions, 'api' | 'handle' | 'save'>) => {
  return (events: SseEvent[]) => {
    const handled = events.filter((event) => handle(event))
    const ids = handled.flatMap((event) => (event.id ? [event.id] : []))
    if (!save()) {
      return
    }
    for (let start = 0; start < ids.length; start += acknowledgementBatchSize) {
      const batch = ids.slice(start, start + acknowledgementBatchSize)
      // A lost acknowledgement only means the events arrive again.
      api.acknowledgeEvents(batch).catch(() => undefined)
    }
  }
}

// A long outage must not add one abort listener per attempt.
const pause = (signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, retryDelayMs)
    signal.addEventListener('abort', finish)
  })

const readOnce = async (options: InboxReaderOptions) => {
  const response = await options.api.openInbox(options.signal)
  options.onOpen?.()
  if (response.body) {
    await readSseStream(response.body, createInboxConsumer(options))
  }
}

/** Reads the inbox until aborted, connecting again whenever the stream ends. */
export const readInbox = async (options: InboxReaderOptions) => {
  while (!options.signal.aborted) {
    try {
      await readOnce(options)
    } catch {
      // The host is not reachable or the page is leaving; try again unless aborted.
    }
    if (!options.signal.aborted) {
      await pause(options.signal)
    }
  }
}
