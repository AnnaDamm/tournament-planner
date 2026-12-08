import { useCallback, useEffect, useMemo, useState } from 'react'
import type { OrganiserApi, PairingCode, PairingTarget } from '../../live/organiserApi'
import { createPairingCodeSession } from './pairingCodeSession'

export type PairingCodeState =
  { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; code: PairingCode }

/**
 * Requests a code for the participant at once, and again whenever `renew` is called. The code is
 * cancelled when the component using it goes away.
 */
export const usePairingCode = (
  api: OrganiserApi,
  { tournamentId, participantId }: PairingTarget,
) => {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ attempt: number; state: PairingCodeState } | null>(null)

  const session = useMemo(
    () => createPairingCodeSession(api, { tournamentId, participantId }),
    [api, tournamentId, participantId],
  )

  useEffect(() => {
    session.open()
    return () => session.close()
  }, [session])

  useEffect(() => {
    let isOutdated = false
    const finish = (state: PairingCodeState) => {
      if (!isOutdated) {
        setResult({ attempt, state })
      }
    }
    session
      .request()
      .then((code) => finish({ kind: 'ready', code }))
      .catch(() => finish({ kind: 'failed' }))
    return () => {
      isOutdated = true
    }
  }, [session, attempt])

  const renew = useCallback(() => setAttempt((current) => current + 1), [])
  const isCurrent = result?.attempt === attempt
  const state: PairingCodeState = isCurrent ? result.state : { kind: 'loading' }
  return { state, renew }
}
