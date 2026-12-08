import { useEffect, useRef, useState } from 'react'
import { createLatestOnly } from '../../live/latestOnly'
import { takePairingToken } from '../../live/pairingFragment'
import { redeemPairingCode, type PairingResult } from '../../live/playerPairing'
import { spreadDelay } from '../../live/retryDelay'
import type { PhoneServices } from './phoneServices'

const notReadyRetryMs = 5_000

/** Redeems the code of the scanned link, and of any link opened later in the same tab. */
export const usePhonePairing = (services: PhoneServices, initialToken: string | null) => {
  const [token, setToken] = useState(initialToken)
  const [attempt, setAttempt] = useState(0)
  const [answer, setAnswer] = useState<{ request: string; result: PairingResult } | null>(null)
  const request = token === null ? null : `${token} ${attempt}`
  const startedRef = useRef<string | null>(null)
  const [passOnLatest] = useState(createLatestOnly)
  const isPairing = request !== null && answer?.request !== request
  const result = isPairing ? null : (answer?.result ?? null)

  useEffect(() => {
    // A code works only once, so it must never be sent twice for the same attempt.
    if (token === null || request === null || startedRef.current === request) {
      return
    }
    startedRef.current = request
    void passOnLatest(redeemPairingCode(services, token), (next) =>
      setAnswer({ request, result: next }),
    )
  }, [services, token, request, passOnLatest])

  useEffect(() => {
    // Only the fragment differs between two pairing links, so opening one does not reload.
    const takeNewToken = () => {
      const next = takePairingToken(window.location, window.history)
      if (next !== null) {
        setToken(next)
      }
    }
    window.addEventListener('hashchange', takeNewToken)
    return () => window.removeEventListener('hashchange', takeNewToken)
  }, [])

  useEffect(() => {
    if (result?.kind !== 'notReady') {
      return
    }
    const delayMs = spreadDelay(result.retryAfterMs ?? notReadyRetryMs)
    const timer = window.setTimeout(() => setAttempt((current) => current + 1), delayMs)
    return () => window.clearTimeout(timer)
  }, [result])

  return {
    isPairing,
    result,
    request,
    retry: () => setAttempt((current) => current + 1),
  }
}
