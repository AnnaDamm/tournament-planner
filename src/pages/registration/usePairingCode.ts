import { useCallback, useEffect, useState } from 'react'
import type { OrganiserApi, PairingCode, PairingTarget } from '../../live/organiserApi'

export type PairingCodeState =
  { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; code: PairingCode }

/** Requests a code for the participant at once, and again whenever `renew` is called. */
export const usePairingCode = (
  api: OrganiserApi,
  { tournamentId, participantId }: PairingTarget,
) => {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ attempt: number; state: PairingCodeState } | null>(null)

  useEffect(() => {
    let isOutdated = false
    const finish = (state: PairingCodeState) => {
      if (!isOutdated) {
        setResult({ attempt, state })
      }
    }
    api
      .createPairingCode({ tournamentId, participantId })
      .then((code) => finish({ kind: 'ready', code }))
      .catch(() => finish({ kind: 'failed' }))
    return () => {
      isOutdated = true
    }
  }, [api, tournamentId, participantId, attempt])

  const renew = useCallback(() => setAttempt((current) => current + 1), [])
  const isCurrent = result?.attempt === attempt
  const state: PairingCodeState = isCurrent ? result.state : { kind: 'loading' }
  return { state, renew }
}
