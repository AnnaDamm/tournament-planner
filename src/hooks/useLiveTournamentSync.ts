import { useEffect, useRef, useState } from 'react'
import type { LocalSession } from '../liveSharing'
import { parseTournamentSnapshot } from '../tournamentSnapshot'
import type { TournamentSnapshot } from '../tournamentTypes'

type Props = {
  session: LocalSession | null
  snapshot: TournamentSnapshot
  onSnapshot: (snapshot: TournamentSnapshot) => void
}

const snapshotRefreshInterval = 5_000
/** Typing scores changes the snapshot on every keystroke; it is published after a short pause. */
export const publishDelayMs = 400

export function useLiveTournamentSync({ session, snapshot, onSnapshot }: Props) {
  const onSnapshotRef = useRef(onSnapshot)
  const snapshotRef = useRef(snapshot)
  const publishedRef = useRef<TournamentSnapshot | null>(null)
  const publicationId = useRef(0)
  const publishNowRef = useRef<(() => void) | null>(null)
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
    const publishSnapshot = (keepalive = false) => {
      const currentPublicationId = ++publicationId.current
      publishedRef.current = snapshotRef.current
      void fetch('/api/snapshot', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(masterSession.relayToken ? { 'x-tourny-master': masterSession.relayToken } : {}),
        },
        body: JSON.stringify(snapshotRef.current),
        // A final publication must outlive the page, so it is not tied to the controller.
        ...(keepalive ? { keepalive: true } : { signal: controller.signal }),
      })
        .then((response) => {
          if (!response.ok) {
            throw new Error('Snapshot publication failed')
          }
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
    const publishPending = () => {
      if (publishedRef.current !== snapshotRef.current) {
        publishSnapshot(true)
      }
    }
    const publishWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        publishPending()
      }
    }

    publishSnapshot()
    const refresh = window.setInterval(() => publishSnapshot(), snapshotRefreshInterval)
    // The debounce timer of snapshot changes publishes through this handle.
    publishNowRef.current = () => publishSnapshot()
    window.addEventListener('pagehide', publishPending)
    document.addEventListener('visibilitychange', publishWhenHidden)

    return () => {
      publishNowRef.current = null
      window.clearInterval(refresh)
      window.removeEventListener('pagehide', publishPending)
      document.removeEventListener('visibilitychange', publishWhenHidden)
      publishPending()
      closed = true
      controller.abort()
    }
  }, [masterSession])

  useEffect(() => {
    if (!masterSession || publishedRef.current === snapshot) {
      return
    }
    const timer = window.setTimeout(() => publishNowRef.current?.(), publishDelayMs)
    return () => window.clearTimeout(timer)
  }, [masterSession, snapshot])

  useEffect(() => {
    if (session?.role !== 'viewer') {
      return
    }

    const events = new EventSource('/api/events')
    events.onmessage = (event) => {
      try {
        const incoming = parseTournamentSnapshot(JSON.parse(event.data))
        if (incoming) {
          onSnapshotRef.current(incoming)
        }
      } catch {
        // Invalid broadcasts are ignored; the next complete snapshot will replace them.
      }
    }

    return () => events.close()
  }, [session?.role])

  return isLive
}
