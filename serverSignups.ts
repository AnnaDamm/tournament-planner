import { randomBytes } from 'node:crypto'
import type { DeviceTable } from './serverDevices.js'
import type { Inbox } from './serverInbox.js'
import type { SignupAnswerInput, SignupRequest } from './serverSignupInput.js'

/** How long the organiser's browser has to answer before the phone is told it did not. */
export const signupTimeoutMs = 45_000
/**
 * How long a sign-up may wait when a person has to decide (approval, late sign-up). The browser of
 * the organiser answers a plain sign-up by itself, so 45 s are enough there; a person may be busy.
 */
export const approvalTimeoutMs = 60 * 60_000
/** Sign-ups waiting for a person at the same time; the organiser has to look at each of them. */
export const maxAwaitingApproval = 100
/** How long a phone can still fetch its answer, in case the first one got lost on the way. */
const answerLifetimeMs = 5 * 60_000
/**
 * Sign-ups of one phone per tournament. A phone may sign up a few people (a parent with their
 * children), but not flood the table; the organiser can always add more by hand.
 */
export const maxSignupsPerDevice = 3
/**
 * Sign-ups from one network address per tournament. The identifier of a phone is chosen by the
 * phone, so this is what limits a flood of names from one device; a Wi-Fi has one address per
 * phone, so honest groups stay far below it.
 */
export const maxSignupsPerAddress = 10
// Bounds the memory and the inbox, whatever the phones do. It counts every record that is still
// kept, so answered ones too, for the few minutes the phone may still fetch the answer.
const maxRecords = 500
/** Sign-ups nobody answered are taken back by a timer, not only when some phone asks. */
const sweepIntervalMs = 5000
const timeoutReason = 'timeout'

export type PlayerRegistration = {
  tournamentId: string
  participantId: string
  deviceId: string
  deviceKey: string
  tournamentName: string
  participantName: string
}

export type SignupState =
  /** `awaitsApproval`: a person decides, so the phone waits without the usual time limit. */
  | { status: 'pending'; awaitsApproval: boolean }
  | { status: 'registered'; registration: PlayerRegistration }
  | { status: 'refused'; reason: string }

type SignupRecord = {
  signupId: string
  tournamentId: string
  deviceKey: string
  addressKey: string
  /** Only sign-ups nobody has answered count against the limit of their address. */
  holdsAddress: boolean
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

export type SignupStart = SignupRequest & {
  label: string | undefined
  /** The network address of the phone. */
  address: string
  /** The organiser has to decide: approval is on, or the tournament has started. */
  needsApproval: boolean
}

/** What became of the answer of the organiser; see `answer`. */
export type AnswerResult = 'applied' | 'late' | 'ignored' | 'unknown'

export type StartResult =
  { kind: 'started'; signupId: string } | { kind: 'refused'; reason: string }

const submissionKeyOf = ({
  tournamentId,
  clientId,
}: Pick<SignupRequest, 'tournamentId' | 'clientId'>) => `${tournamentId}\n${clientId}`

const deviceKeyOf = (start: SignupStart) => `device\n${submissionKeyOf(start)}`
const addressKeyOf = ({ tournamentId, address }: SignupStart) =>
  `address\n${tournamentId}\n${address}`

/** Counts per key; a count that falls back to zero is forgotten, so the map stays small. */
const createCounter = (counts: Map<string, number>) => ({
  countOf: (key: string) => counts.get(key) ?? 0,
  changeCount: (key: string, change: number) => {
    const next = Math.max(0, (counts.get(key) ?? 0) + change)
    if (next === 0) {
      counts.delete(key)
    } else {
      counts.set(key, next)
    }
  },
})

/** Sign-ups that wait for the organiser's browser, and what became of them. In memory only. */
export const createSignups = ({ inbox, devices, now }: SignupOptions) => {
  const records = new Map<string, SignupRecord>()
  const bySubmission = new Map<string, string>()
  // How many sign-ups each phone and each address has per tournament.
  const counts = new Map<string, number>()

  const { countOf, changeCount } = createCounter(counts)

  // Behind Docker or Podman every phone may share the address of the gateway, so an answered
  // sign-up must not use up the limit of the address for good.
  const releaseAddress = (record: SignupRecord) => {
    if (record.holdsAddress) {
      record.holdsAddress = false
      changeCount(record.addressKey, -1)
    }
  }

  // The organiser has dealt with the request; the host must not send it again.
  const acknowledge = (record: SignupRecord) => {
    if (record.eventId) {
      inbox.acknowledge([record.eventId])
      record.eventId = undefined
    }
  }

  const refuse = (record: SignupRecord, reason: string) => {
    changeCount(record.deviceKey, -1)
    releaseAddress(record)
    acknowledge(record)
    record.state = { status: 'refused', reason }
    record.expiresAt = now() + answerLifetimeMs
  }

  const countAwaitingApproval = () =>
    [...records.values()].filter(({ state }) => state.status === 'pending' && state.awaitsApproval)
      .length

  const isTimedOut = (record: SignupRecord) =>
    record.state.status === 'refused' && record.state.reason === timeoutReason

  const sweep = () => {
    for (const [signupId, record] of records) {
      if (record.expiresAt > now()) {
        continue
      }
      if (record.state.status === 'pending') {
        // A sign-up nobody answered must not be added later without its phone knowing.
        refuse(record, timeoutReason)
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
    releaseAddress(record)
    acknowledge(record)
    record.state = { status: 'registered', registration }
    record.expiresAt = now() + answerLifetimeMs
  }

  // Nobody has to ask for the sweep: the organiser's inbox must be cleaned even when the phone is gone.
  const timer = setInterval(sweep, sweepIntervalMs)
  timer.unref()

  return {
    /** Stops the timer that takes back sign-ups nobody answered. */
    stop: () => clearInterval(timer),

    /** Starts a sign-up, or returns the one the same request already started. */
    start: (start: SignupStart): StartResult => {
      sweep()
      const submission = `${submissionKeyOf(start)}\n${start.requestId}`
      const known = bySubmission.get(submission)
      const knownRecord = known ? records.get(known) : undefined
      if (known && knownRecord && !isTimedOut(knownRecord)) {
        return { kind: 'started', signupId: known }
      }
      // A new try after a timeout is a new sign-up; the old record stays for a late answer.
      bySubmission.delete(submission)
      if (records.size >= maxRecords) {
        return { kind: 'refused', reason: 'busy' }
      }
      if (start.needsApproval && countAwaitingApproval() >= maxAwaitingApproval) {
        return { kind: 'refused', reason: 'busy' }
      }
      const deviceKey = deviceKeyOf(start)
      const addressKey = addressKeyOf(start)
      if (countOf(deviceKey) >= maxSignupsPerDevice) {
        return { kind: 'refused', reason: 'device-limit' }
      }
      if (countOf(addressKey) >= maxSignupsPerAddress) {
        return { kind: 'refused', reason: 'address-limit' }
      }
      const signupId = randomBytes(16).toString('base64url')
      const { tournamentId, clientId, name, members, label, needsApproval } = start
      const expiresAt = now() + (needsApproval ? approvalTimeoutMs : signupTimeoutMs)
      const eventId = inbox.push({
        kind: 'signup',
        tournamentId,
        participantId: '',
        deviceId: `signup:${clientId}`,
        signupId,
        name,
        members,
        // So the organiser's browser can hide a sign-up whose phone has been told "no answer".
        expiresAt,
      })
      const state: SignupState = { status: 'pending', awaitsApproval: needsApproval }
      const record: SignupRecord = {
        signupId,
        tournamentId,
        deviceKey,
        addressKey,
        holdsAddress: true,
        eventId,
        label,
        expiresAt,
        state,
      }
      records.set(signupId, record)
      bySubmission.set(submission, signupId)
      changeCount(deviceKey, 1)
      changeCount(addressKey, 1)
      return { kind: 'started', signupId }
    },

    /** What became of a sign-up; undefined when it is unknown or long forgotten. */
    find: (signupId: string): SignupState | undefined => {
      sweep()
      return records.get(signupId)?.state
    },

    /**
     * Takes the organiser's answer. Only the first one counts. A participant that was added just
     * before the time ran out is still paired afterwards (`late`, for five minutes). The result
     * tells the organiser's browser whether the phone can still be reached: `unknown` means the
     * host has forgotten the sign-up, so nobody is waiting for the answer any more.
     */
    answer: (answer: SignupAnswerInput, tournamentName: string): AnswerResult => {
      const record = records.get(answer.signupId)
      if (!record) {
        return 'unknown'
      }
      // `in` narrows also without strict mode.
      if ('reason' in answer) {
        if (record.state.status !== 'pending') {
          return 'ignored'
        }
        refuse(record, answer.reason)
        return 'applied'
      }
      const isLate = isTimedOut(record)
      if (isLate) {
        changeCount(record.deviceKey, 1)
      } else if (record.state.status !== 'pending') {
        return 'ignored'
      }
      register(record, answer, tournamentName)
      return isLate ? 'late' : 'applied'
    },
  }
}

export type Signups = ReturnType<typeof createSignups>
