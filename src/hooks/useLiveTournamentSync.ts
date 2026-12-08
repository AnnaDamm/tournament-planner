import { useEffect, useRef, useState } from 'react'
import { createTrailingDebouncer } from '../debounce'
import { publicSnapshot } from '../domain/selfReport/publicSnapshot'
import type { LocalSession } from '../liveSharing'
import { parseTournamentSnapshot } from '../tournamentSnapshot'
import type { TournamentSnapshot } from '../tournamentTypes'

type Props = {
  session: LocalSession | null
  snapshot: TournamentSnapshot
  onSnapshot: (snapshot: TournamentSnapshot) => void
}

const snapshotRefreshInterval = 5_000
const firstRetryDelay = 2_000
const maxRetryDelay = 30_000
// After a restart of the host the token changes. The page may come from the service worker
// cache, so the host is asked directly (the service worker never caches /api/).
const fetchRelayToken = async () => {
  const response = await fetch('/api/master-config', { cache: 'no-store' })
  if (!response.ok) {
    return undefined
  }
  const config: unknown = await response.json()
  const token = (config as { relayToken?: unknown }).relayToken
  return typeof token === 'string' ? token : undefined
}

/** Typing scores changes the snapshot on every keystroke; it is published after a short pause. */
export const publishDelayMs = 400
/** A long typing burst is still published at least this often. */
export const publishMaxWaitMs = 1000
/** Browsers refuse keepalive requests with bodies above 64 KB. */
const keepaliveLimitBytes = 60_000

export function useLiveTournamentSync({ session, snapshot, onSnapshot }: Props) {
  const onSnapshotRef = useRef(onSnapshot)
  const snapshotRef = useRef(snapshot)
  // The last snapshot a request was started for (avoids a second publication of the same one).
  const sentRef = useRef<TournamentSnapshot | null>(null)
  // The last snapshot the server confirmed; a failed final send can therefore be retried.
  const publishedRef = useRef<TournamentSnapshot | null>(null)
  const publicationId = useRef(0)
  const scheduleRef = useRef<(() => void) | null>(null)
  const [isLive, setIsLive] = useState(false)
  const masterSession = session?.role === 'master' ? session : null

  useEffect(() => {
    onSnapshotRef.current = onSnapshot
    snapshotRef.current = snapshot
  }, [onSnapshot, snapshot])

  useEffect(() => {
    if (!masterSession) {
      return
    }

    const controller = new AbortController()
    let closed = false
    let relayToken = masterSession.relayToken
    const refreshRelayToken = () => {
      fetchRelayToken()
        .then((token) => {
          if (token) {
            relayToken = token
          }
        })
        .catch(() => {
          // The next refused publication tries again.
        })
    }
    const publishSnapshot = (leavingPage = false) => {
      const currentPublicationId = ++publicationId.current
      const publishedSnapshot = snapshotRef.current
      const body = JSON.stringify(publishedSnapshot)
      // A final publication has to outlive the page, which only works for small bodies.
      const keepalive = leavingPage && new TextEncoder().encode(body).length < keepaliveLimitBytes
      sentRef.current = publishedSnapshot
      void fetch('/api/snapshot', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(relayToken ? { 'x-tourny-master': relayToken } : {}),
        },
        body,
        ...(keepalive ? { keepalive: true } : { signal: controller.signal }),
      })
        .then((response) => {
          if (response.status === 401) {
            // The periodic publication retries with the refreshed token.
            refreshRelayToken()
          }
          if (!response.ok) {
            throw new Error('Snapshot publication failed')
          }
          publishedRef.current = publishedSnapshot
          if (!closed && currentPublicationId === publicationId.current) {
            setIsLive(true)
          }
        })
        .catch(() => {
          if (!closed && currentPublicationId === publicationId.current) {
            setIsLive(false)
          }
        })
    }
    const debouncer = createTrailingDebouncer(
      () => publishSnapshot(),
      publishDelayMs,
      publishMaxWaitMs,
    )
    // Only leaving the page sends a final publication; switching tournaments must not let an
    // old snapshot overtake the one of the new tournament.
    const publishOnPageExit = () => {
      if (publishedRef.current !== snapshotRef.current) {
        debouncer.cancel()
        publishSnapshot(true)
      }
    }
    const publishWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        publishOnPageExit()
      }
    }

    publishSnapshot()
    const refresh = window.setInterval(() => publishSnapshot(), snapshotRefreshInterval)
    scheduleRef.current = () => debouncer.schedule()
    window.addEventListener('pagehide', publishOnPageExit)
    document.addEventListener('visibilitychange', publishWhenHidden)

    return () => {
      scheduleRef.current = null
      debouncer.cancel()
      window.clearInterval(refresh)
      window.removeEventListener('pagehide', publishOnPageExit)
      document.removeEventListener('visibilitychange', publishWhenHidden)
      closed = true
      controller.abort()
    }
  }, [masterSession])

  useEffect(() => {
    if (!masterSession || sentRef.current === snapshot) {
      return
    }
    scheduleRef.current?.()
  }, [masterSession, snapshot])

  useEffect(() => {
    if (session?.role !== 'viewer') {
      return
    }

    let events: EventSource | null = null
    let retryTimer: number | undefined
    let retryDelay = firstRetryDelay
    let closed = false

    const connect = () => {
      const source = new EventSource('/api/events')
      events = source
      source.onopen = () => {
        retryDelay = firstRetryDelay
      }
      source.onmessage = (event) => {
        try {
          const incoming = parseTournamentSnapshot(JSON.parse(event.data))
          if (incoming) {
            // Viewers drop the private section. The host still broadcasts it unchanged; stripping it
            // there, the main protection, comes with the server part of self-reporting (#145b).
            onSnapshotRef.current(publicSnapshot(incoming))
          }
        } catch {
          // Invalid broadcasts are ignored; the next complete snapshot will replace them.
        }
      }
      // The browser reconnects by itself after a dropped stream, but gives up after a non-200
      // answer such as 503 (host full). Then try again later with a growing delay.
      source.onerror = () => {
        if (closed || source.readyState !== EventSource.CLOSED) {
          return
        }
        retryTimer = window.setTimeout(connect, retryDelay)
        retryDelay = Math.min(retryDelay * 2, maxRetryDelay)
      }
    }
    connect()

    return () => {
      closed = true
      window.clearTimeout(retryTimer)
      events?.close()
    }
  }, [session?.role])

  return isLive
}
