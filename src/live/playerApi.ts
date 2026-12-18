import type { PlayerAction } from '../domain/selfReport/machineTypes'
import type { ReportEntry } from '../domain/types'
import { isPlayerRegistration, type PlayerRegistration } from './playerSession'
import { retryAfterOf } from './retryDelay'
import { createSignupApi } from './signupApi'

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

/** Problems that may pass, so the same submission is sent again. */
export type SendProblem =
  'offline' | 'tooMany' | 'notReady' | 'unknownDevice' | 'otherTournament' | 'disabled'

/** Answers after which sending the submission again is pointless. */
export type SendRefusal = 'hasResult' | 'locked' | 'rejected'

export type ReportAnswer = {
  kind: 'accepted' | SendProblem | SendRefusal
  retryAfterMs?: number
}

export type ReportBody = {
  matchId: string
  submissionId: string
  kind: PlayerAction
  entry?: ReportEntry
}

export type MessageReceipt = { messageId: string; kind: 'delivered' | 'read' }

const sendTimeoutMs = 10_000

const reportAnswers: Record<number, ReportAnswer['kind']> = {
  202: 'accepted',
  400: 'rejected',
  401: 'unknownDevice',
  404: 'rejected',
  423: 'locked',
  429: 'tooMany',
  503: 'notReady',
}

const reportAnswerOf = async (response: Response): Promise<ReportAnswer['kind']> => {
  if (response.status !== 403 && response.status !== 409) {
    return reportAnswers[response.status] ?? 'offline'
  }
  const body: unknown = await response.json().catch(() => null)
  const { reason } = (body ?? {}) as { reason?: unknown }
  if (response.status === 403) {
    return reason === 'disabled' ? 'disabled' : 'rejected'
  }
  return reason === 'has-result' ? 'hasResult' : 'otherTournament'
}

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
  ...createSignupApi(send),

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

  sendReport: async (
    registration: PlayerRegistration,
    report: ReportBody,
  ): Promise<ReportAnswer> => {
    try {
      const response = await send('/api/player/reports', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'content-type': 'application/json', ...authorisation(registration) },
        body: JSON.stringify(report),
        signal: AbortSignal.timeout(sendTimeoutMs),
      })
      const kind = await reportAnswerOf(response)
      return { kind, retryAfterMs: retryAfterOf(response) }
    } catch {
      return { kind: 'offline' }
    }
  },

  /** Confirms that a message arrived or was read; false when it has to be sent again. */
  sendReceipt: async (registration: PlayerRegistration, { messageId, kind }: MessageReceipt) => {
    try {
      const path = `/api/player/messages/${encodeURIComponent(messageId)}/${kind}`
      const response = await send(path, {
        method: 'POST',
        cache: 'no-store',
        headers: authorisation(registration),
        signal: AbortSignal.timeout(sendTimeoutMs),
      })
      return response.ok
    } catch {
      return false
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
