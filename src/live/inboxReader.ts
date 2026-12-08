import type { OrganiserApi } from './organiserApi'
import { readSseStream, type SseEvent } from './sseReader'

const retryDelayMs = 3_000

export type InboxReaderOptions = {
  api: Pick<OrganiserApi, 'openInbox' | 'acknowledgeEvents'>
  signal: AbortSignal
  /** Processes one event; false keeps it in the host's inbox. */
  handle: (event: SseEvent) => boolean
  /** Stores what the events changed; false when that failed, so nothing is acknowledged. */
  save: () => boolean
}

/**
 * Processes the events of one connection in order. Acknowledging forgets everything up to an id,
 * so nothing after the first unhandled event is acknowledged; the host sends those again.
 */
export const createInboxConsumer = ({ api, handle, save }: Omit<InboxReaderOptions, 'signal'>) => {
  let isHeldBack = false
  return (events: SseEvent[]) => {
    let upTo: string | undefined
    for (const event of events) {
      const isHandled = handle(event)
      isHeldBack ||= !isHandled
      if (!isHeldBack) {
        upTo = event.id ?? upTo
      }
    }
    if (save() && upTo) {
      // A lost acknowledgement only means the events arrive again.
      api.acknowledgeEvents(upTo).catch(() => undefined)
    }
  }
}

const pause = (signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, retryDelayMs)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      resolve()
    })
  })

const readOnce = async (options: InboxReaderOptions) => {
  const response = await options.api.openInbox(options.signal)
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
