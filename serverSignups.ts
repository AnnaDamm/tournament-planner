import { randomBytes } from 'node:crypto'
import type { DeviceTable } from './serverDevices.js'
import type { Inbox } from './serverInbox.js'
import type { SignupAnswerInput, SignupRequest } from './serverSignupInput.js'

/** How long the organiser's browser has to answer before the phone is told it did not. */
export const signupTimeoutMs = 45_000
/** How long a phone can still fetch its answer, in case the first one got lost on the way. */
const answerLifetimeMs = 5 * 60_000
/**
 * Sign-ups of one phone per tournament. A phone may sign up a few people (a parent with their
 * children), but not flood the table; the organiser can always add more by hand.
 */
export const maxSignupsPerDevice = 3
// Bounds the memory and the inbox, whatever the phones do.
const maxRecords = 500

export type PlayerRegistration = {
  tournamentId: string
  participantId: string
  deviceId: string
  deviceKey: string
  tournamentName: string
  participantName: string
}

export type SignupState =
  | { status: 'pending' }
  | { status: 'registered'; registration: PlayerRegistration }
  | { status: 'refused'; reason: string }

type SignupRecord = {
  signupId: string
  tournamentId: string
  limitKey: string
  /** Where the phone's request is in the inbox, so a sign-up nobody answered can be taken back. */
  eventId: string | undefined
  label: string | undefined
  expiresAt: number
  state: SignupState
}

export type SignupOptions = {
  inbox: Inbox
  devices: DeviceTable
  now: () => number
}

export type SignupStart = SignupRequest & { label: string | undefined }

export type StartResult =
  { kind: 'started'; signupId: string } | { kind: 'refused'; reason: string }

/** Sign-ups that wait for the organiser's browser, and what became of them. In memory only. */
export const createSignups = ({ inbox, devices, now }: SignupOptions) => {
  const records = new Map<string, SignupRecord>()
  const bySubmission = new Map<string, string>()
  const countPerDevice = new Map<string, number>()

  const limitKeyOf = ({
    tournamentId,
    clientId,
  }: Pick<SignupRequest, 'tournamentId' | 'clientId'>) => `${tournamentId}\n${clientId}`

  const changeCount = (key: string, change: number) => {
    const next = Math.max(0, (countPerDevice.get(key) ?? 0) + change)
    if (next === 0) {
      countPerDevice.delete(key)
    } else {
      countPerDevice.set(key, next)
    }
  }

  const refuse = (record: SignupRecord, reason: string) => {
    changeCount(record.limitKey, -1)
    record.state = { status: 'refused', reason }
    record.expiresAt = now() + answerLifetimeMs
  }

  // A sign-up nobody answered must not be added later without its phone knowing.
  const giveUp = (record: SignupRecord) => {
    if (record.eventId) {
      inbox.acknowledge([record.eventId])
    }
    refuse(record, 'timeout')
  }

  const sweep = () => {
    for (const [signupId, record] of records) {
      if (record.expiresAt > now()) {
        continue
      }
      if (record.state.status === 'pending') {
        giveUp(record)
        continue
      }
      records.delete(signupId)
      for (const [submission, id] of bySubmission) {
        if (id === signupId) {
          bySubmission.delete(submission)
        }
      }
    }
  }

  const register = (
    record: SignupRecord,
    answer: SignupAnswerInput & { accepted: true },
    tournamentName: string,
  ) => {
    const { tournamentId } = record
    const { participantId, participantName } = answer
    const { device, deviceKey, revokedDeviceIds } = devices.pair({ tournamentId, participantId })
    inbox.push({
      kind: 'paired',
      tournamentId,
      participantId,
      deviceId: device.deviceId,
      keyHash: device.keyHash,
      pairedAt: new Date(now()).toISOString(),
      label: record.label,
      revokedDeviceIds,
    })
    const registration = {
      tournamentId,
      participantId,
      deviceId: device.deviceId,
      deviceKey,
      tournamentName,
      participantName,
    }
    record.state = { status: 'registered', registration }
    record.expiresAt = now() + answerLifetimeMs
  }

  return {
    /** Starts a sign-up, or returns the one the same request already started. */
    start: (start: SignupStart): StartResult => {
      sweep()
      const submission = `${limitKeyOf(start)}\n${start.requestId}`
      const known = bySubmission.get(submission)
      if (known && records.has(known)) {
        return { kind: 'started', signupId: known }
      }
      if (records.size >= maxRecords) {
        return { kind: 'refused', reason: 'busy' }
      }
      const limitKey = limitKeyOf(start)
      if ((countPerDevice.get(limitKey) ?? 0) >= maxSignupsPerDevice) {
        return { kind: 'refused', reason: 'device-limit' }
      }
      const signupId = randomBytes(16).toString('base64url')
      const { tournamentId, clientId, name, members, label } = start
      const eventId = inbox.push({
        kind: 'signup',
        tournamentId,
        participantId: '',
        deviceId: `signup:${clientId}`,
        signupId,
        name,
        members,
      })
      const expiresAt = now() + signupTimeoutMs
      const state: SignupState = { status: 'pending' }
      records.set(signupId, { signupId, tournamentId, limitKey, eventId, label, expiresAt, state })
      bySubmission.set(submission, signupId)
      changeCount(limitKey, 1)
      return { kind: 'started', signupId }
    },

    /** What became of a sign-up; undefined when it is unknown or long forgotten. */
    find: (signupId: string): SignupState | undefined => {
      sweep()
      return records.get(signupId)?.state
    },

    /** Takes the organiser's answer. Only the first one counts, and an unknown one is ignored. */
    answer: (answer: SignupAnswerInput, tournamentName: string) => {
      const record = records.get(answer.signupId)
      if (!record || record.state.status !== 'pending') {
        return
      }
      // `in` narrows also without strict mode.
      if ('reason' in answer) {
        refuse(record, answer.reason)
      } else {
        register(record, answer, tournamentName)
      }
    },
  }
}

export type Signups = ReturnType<typeof createSignups>
