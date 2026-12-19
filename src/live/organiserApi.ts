import type { SignupAnswer } from '../domain/selfReport/signupAnswer'
import type { LocalMasterConfig } from '../liveSharing'

/**
 * What the host did with an answer: `applied`, `late` (the phone had given up, but still gets the
 * registration if it looks again), `ignored` (answered before) or `unknown` (forgotten: nobody
 * waits for it any more).
 */
export type SignupAnswerResult = 'applied' | 'late' | 'ignored' | 'unknown'

export type PairingTarget = { tournamentId: string; participantId: string }
export type PairingCode = { token: string; expiresAt: string }

// After a restart of the host the token changes. The page may come from the service worker
// cache, so the host is asked directly (the service worker never caches /api/).
export const fetchRelayToken = async () => {
  const response = await fetch('/api/master-config', { cache: 'no-store' })
  if (!response.ok) {
    return undefined
  }
  const config: unknown = await response.json()
  const token = (config as { relayToken?: unknown }).relayToken
  return typeof token === 'string' ? token : undefined
}

/** The organiser endpoints of the local network host. */
export const createOrganiserApi = (session: LocalMasterConfig) => {
  let relayToken = session.relayToken

  const send = (path: string, init: RequestInit) =>
    fetch(path, {
      ...init,
      cache: 'no-store',
      headers: {
        'content-type': 'application/json',
        ...(relayToken ? { 'x-tourny-master': relayToken } : {}),
      },
    })

  const request = async (path: string, init: RequestInit = {}) => {
    let response = await send(path, init)
    if (response.status === 401) {
      relayToken = (await fetchRelayToken()) ?? relayToken
      response = await send(path, init)
    }
    if (!response.ok) {
      throw new Error(`The host answered ${response.status}`)
    }
    return response
  }

  return {
    createPairingCode: async (target: PairingTarget) => {
      const init = { method: 'POST', body: JSON.stringify(target) }
      const response = await request('/api/master/pairing-codes', init)
      return (await response.json()) as PairingCode
    },
    cancelPairingCode: async (token: string) => {
      const init = { method: 'POST', body: JSON.stringify({ token }) }
      await request('/api/master/pairing-codes/cancel', init)
    },
    /** The ids of the phones that are connected right now. */
    getOnlineDeviceIds: async () => {
      const response = await request('/api/master/presence')
      const { onlineDeviceIds } = (await response.json()) as { onlineDeviceIds?: unknown }
      return Array.isArray(onlineDeviceIds) ? (onlineDeviceIds as string[]) : []
    },
    /** Tells the host whether a sign-up was accepted, so it can answer the waiting phone. */
    answerSignup: async (answer: SignupAnswer): Promise<SignupAnswerResult> => {
      const init = { method: 'POST', body: JSON.stringify(answer) }
      const response = await request('/api/master/signups/answer', init)
      const { result } = (await response.json()) as { result?: unknown }
      return result === 'late' || result === 'ignored' || result === 'unknown' ? result : 'applied'
    },
    openInbox: (signal: AbortSignal) => request('/api/master/events', { signal }),
    acknowledgeEvents: async (ids: string[]) => {
      const init = { method: 'POST', body: JSON.stringify({ ids }) }
      await request('/api/master/events/ack', init)
    },
  }
}

export type OrganiserApi = ReturnType<typeof createOrganiserApi>
