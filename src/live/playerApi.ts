import { isPlayerRegistration, type PlayerRegistration } from './playerSession'
import { retryAfterOf } from './retryDelay'

export type PairingFailure =
  'badCode' | 'tooMany' | 'notReady' | 'otherTournament' | 'disabled' | 'unreachable'

export type PairingAnswer =
  | { kind: 'paired'; registration: PlayerRegistration }
  | { kind: PairingFailure; retryAfterMs?: number }

export type StreamRefusal =
  'revoked' | 'unknownDevice' | 'otherTournament' | 'disabled' | 'notReady' | 'unreachable'

export type StreamAnswer =
  | { kind: 'open'; body: ReadableStream<Uint8Array> }
  | { kind: 'refused'; refusal: StreamRefusal; retryAfterMs?: number }

const pairingFailures: Record<number, PairingFailure> = {
  401: 'badCode',
  403: 'disabled',
  409: 'otherTournament',
  429: 'tooMany',
  503: 'notReady',
}

const streamRefusals: Record<number, StreamRefusal> = {
  403: 'disabled',
  409: 'otherTournament',
  503: 'notReady',
}

const authorisation = ({ deviceId, deviceKey }: PlayerRegistration) => ({
  authorization: `Bearer ${deviceId}.${deviceKey}`,
})

// Only the host's explicit "revoked" ends a registration. After a restart it does not know any
// device until the organiser uploads again.
const refusalOf = async (response: Response): Promise<StreamRefusal> => {
  if (response.status !== 401) {
    return streamRefusals[response.status] ?? 'unreachable'
  }
  const body: unknown = await response.json().catch(() => null)
  const { reason } = (body ?? {}) as { reason?: unknown }
  return reason === 'revoked' ? 'revoked' : 'unknownDevice'
}

/** The player endpoints of the local network host. */
export const createPlayerApi = (send: typeof fetch) => ({
  pair: async (token: string): Promise<PairingAnswer> => {
    try {
      const response = await send('/api/player/pair', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      if (!response.ok) {
        const kind = pairingFailures[response.status] ?? 'unreachable'
        return { kind, retryAfterMs: retryAfterOf(response) }
      }
      const registration: unknown = await response.json()
      if (!isPlayerRegistration(registration)) {
        return { kind: 'unreachable' }
      }
      return { kind: 'paired', registration }
    } catch {
      return { kind: 'unreachable' }
    }
  },

  openStream: async (
    registration: PlayerRegistration,
    signal: AbortSignal,
  ): Promise<StreamAnswer> => {
    try {
      const response = await send('/api/player/events', {
        cache: 'no-store',
        headers: authorisation(registration),
        signal,
      })
      if (response.ok && response.body) {
        return { kind: 'open', body: response.body }
      }
      const refusal = await refusalOf(response)
      return { kind: 'refused', refusal, retryAfterMs: retryAfterOf(response) }
    } catch {
      return { kind: 'refused', refusal: 'unreachable' }
    }
  },

  /** True once the host no longer accepts this device. */
  unpair: async (registration: PlayerRegistration) => {
    try {
      const response = await send('/api/player/device', {
        method: 'DELETE',
        headers: authorisation(registration),
      })
      return response.ok || (await refusalOf(response)) === 'revoked'
    } catch {
      return false
    }
  },
})

export type PlayerApi = ReturnType<typeof createPlayerApi>
