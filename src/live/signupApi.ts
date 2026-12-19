import { isPlayerRegistration, type PlayerRegistration } from './playerSession'
import { retryAfterOf } from './retryDelay'

/** What the sign-up page learns before anything is typed. */
export type SignupInfo = {
  tournamentId: string
  tournamentName: string
  status: string
  /** Fixed teams: the page asks for a team name and its members. */
  asksForTeams: boolean
  /** Players can report results here; if not, signing up does not make the phone report. */
  reportsEnabled: boolean
  /** The organiser has to confirm a sign-up before the person is added. */
  needsApproval: boolean
  /** The first round has started, so signing up means joining a running tournament. */
  hasStarted: boolean
}

export type SignupInfoAnswer =
  { kind: 'info'; info: SignupInfo } | { kind: 'notReady' | 'unreachable' }

/** Why a sign-up did not work out: the reasons of the host and the organiser, and of the network. */
export type SignupFailure =
  | 'empty-name'
  | 'name-too-long'
  | 'too-many-members'
  | 'duplicate'
  | 'started'
  | 'closed'
  | 'disabled'
  | 'other-tournament'
  | 'device-limit'
  | 'address-limit'
  | 'declined'
  | 'timeout'
  | 'busy'
  | 'tooMany'
  | 'notReady'
  | 'unreachable'

export type SignupRequestBody = {
  tournamentId: string
  clientId: string
  requestId: string
  name: string
  members: string[]
}

export type SignupStartAnswer =
  | { kind: 'started'; signupId: string }
  | { kind: 'refused'; reason: SignupFailure; retryAfterMs?: number }

export type SignupStatusAnswer =
  /** `awaitsApproval`: the organiser has to decide, which may take a while. */
  | { kind: 'pending'; awaitsApproval: boolean }
  | { kind: 'registered'; registration: PlayerRegistration }
  | { kind: 'refused'; reason: SignupFailure }
  | { kind: 'unknown' | 'unreachable' }

const failures: SignupFailure[] = [
  'empty-name',
  'name-too-long',
  'too-many-members',
  'duplicate',
  'started',
  'closed',
  'disabled',
  'other-tournament',
  'device-limit',
  'address-limit',
  'declined',
  'timeout',
  'busy',
]

const statusFailures: Record<number, SignupFailure> = { 429: 'tooMany', 503: 'notReady' }

const sendTimeoutMs = 10_000

const isFailure = (value: unknown): value is SignupFailure =>
  failures.some((failure) => failure === value)

const readReason = async (response: Response): Promise<SignupFailure> => {
  const body: unknown = await response.json().catch(() => null)
  const { reason } = (body ?? {}) as { reason?: unknown }
  return isFailure(reason) ? reason : (statusFailures[response.status] ?? 'unreachable')
}

const isSignupInfo = (value: unknown): value is SignupInfo => {
  const info = value as Partial<SignupInfo> | null
  return (
    typeof info?.tournamentId === 'string' &&
    typeof info.tournamentName === 'string' &&
    typeof info.status === 'string' &&
    typeof info.asksForTeams === 'boolean' &&
    typeof info.reportsEnabled === 'boolean' &&
    typeof info.needsApproval === 'boolean' &&
    typeof info.hasStarted === 'boolean'
  )
}

/** The sign-up endpoints of the local network host; none of them needs a registration. */
export const createSignupApi = (send: typeof fetch) => ({
  signupInfo: async (): Promise<SignupInfoAnswer> => {
    try {
      const response = await send('/api/player/signup', {
        cache: 'no-store',
        signal: AbortSignal.timeout(sendTimeoutMs),
      })
      if (!response.ok) {
        return { kind: response.status === 503 ? 'notReady' : 'unreachable' }
      }
      const info: unknown = await response.json()
      return isSignupInfo(info) ? { kind: 'info', info } : { kind: 'unreachable' }
    } catch {
      return { kind: 'unreachable' }
    }
  },

  startSignup: async (body: SignupRequestBody): Promise<SignupStartAnswer> => {
    try {
      const response = await send('/api/player/signups', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(sendTimeoutMs),
      })
      if (response.status !== 202) {
        const reason = await readReason(response)
        return { kind: 'refused', reason, retryAfterMs: retryAfterOf(response) }
      }
      const { signupId } = (await response.json()) as { signupId?: unknown }
      return typeof signupId === 'string'
        ? { kind: 'started', signupId }
        : { kind: 'refused', reason: 'unreachable' }
    } catch {
      return { kind: 'refused', reason: 'unreachable' }
    }
  },

  signupStatus: async (signupId: string): Promise<SignupStatusAnswer> => {
    try {
      const response = await send(`/api/player/signups/${encodeURIComponent(signupId)}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(sendTimeoutMs),
      })
      if (response.status === 404) {
        return { kind: 'unknown' }
      }
      if (!response.ok) {
        return { kind: 'unreachable' }
      }
      return readStatus(await response.json())
    } catch {
      return { kind: 'unreachable' }
    }
  },
})

const readStatus = (body: unknown): SignupStatusAnswer => {
  const state = (body ?? {}) as {
    status?: unknown
    awaitsApproval?: unknown
    registration?: unknown
    reason?: unknown
  }
  if (state.status === 'pending') {
    return { kind: 'pending', awaitsApproval: state.awaitsApproval === true }
  }
  if (state.status === 'registered' && isPlayerRegistration(state.registration)) {
    return { kind: 'registered', registration: state.registration }
  }
  if (state.status === 'refused' && isFailure(state.reason)) {
    return { kind: 'refused', reason: state.reason }
  }
  return { kind: 'unreachable' }
}
