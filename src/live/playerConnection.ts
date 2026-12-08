import type { PlayerApi, StreamRefusal } from './playerApi'
import type { PlayerRegistration, RegistrationStore } from './playerSession'
import { readSseStream, type SseEvent } from './sseReader'

export type LinkStatus = 'connecting' | 'connected' | Exclude<StreamRefusal, 'revoked'>

export type ConnectionState = {
  /** The registration the status is about; null when this browser has none. */
  registration: PlayerRegistration | null
  status: LinkStatus
  /** A registration the organiser ended, which was therefore removed from this browser. */
  ended: PlayerRegistration | null
}

export type ConnectionOptions = {
  api: Pick<PlayerApi, 'openStream'>
  store: RegistrationStore
  signal: AbortSignal
  onChange: (state: ConnectionState) => void
  /** Resolves after the delay, or earlier when trying again makes sense. */
  wait: (delayMs: number, signal: AbortSignal) => Promise<void>
}

const reconnectDelayMs = 1_000
const firstRetryDelayMs = 2_000
const maxRetryDelayMs = 15_000
/** The host sends a keep-alive every 25 seconds; a phone may lose a connection without notice. */
export const silenceLimitMs = 60_000

type Attempt =
  | { kind: 'streamEnded' }
  | { kind: 'refused'; status: Exclude<LinkStatus, 'connecting' | 'connected'> }
  | { kind: 'revoked' }

type Run = ConnectionOptions & {
  lastDeviceId: string | null
  ended: PlayerRegistration | null
}

const emit = (run: Run, registration: PlayerRegistration | null, status: LinkStatus) => {
  if (!run.signal.aborted) {
    run.onChange({ registration, status, ended: run.ended })
  }
}

const namesOf = ({ data }: SseEvent) => {
  try {
    const { tournamentName, participantName } = JSON.parse(data)
    if (typeof tournamentName === 'string' && typeof participantName === 'string') {
      return { tournamentName, participantName }
    }
  } catch {
    // The next state replaces a damaged one.
  }
  return null
}

const createStateHandler = (run: Run, registration: PlayerRegistration) => {
  let current = registration
  return (events: SseEvent[]) => {
    const latest = events.findLast((event) => event.event === 'state')
    const names = latest && namesOf(latest)
    if (!names || run.signal.aborted) {
      return
    }
    current = { ...current, ...names }
    run.store.update(current)
    emit(run, current, 'connected')
  }
}

/** Aborts when the whole connection stops or the stream stays silent for too long. */
const createWatchdog = (signal: AbortSignal) => {
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal.addEventListener('abort', abort)
  let timer = setTimeout(abort, silenceLimitMs)
  return {
    signal: controller.signal,
    keepAlive: () => {
      clearTimeout(timer)
      timer = setTimeout(abort, silenceLimitMs)
    },
    stop: () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
    },
  }
}

const tryRegistration = async (run: Run, registration: PlayerRegistration): Promise<Attempt> => {
  const watchdog = createWatchdog(run.signal)
  try {
    const answer = await run.api.openStream(registration, watchdog.signal)
    if (answer.kind === 'refused') {
      const { refusal } = answer
      return refusal === 'revoked' ? { kind: 'revoked' } : { kind: 'refused', status: refusal }
    }
    run.lastDeviceId = registration.deviceId
    // Access is restored even when no event follows.
    emit(run, registration, 'connected')
    const handle = createStateHandler(run, registration)
    await readSseStream(answer.body, handle, watchdog.keepAlive).catch(() => undefined)
    return { kind: 'streamEnded' }
  } finally {
    watchdog.stop()
  }
}

/** The registrations to try, starting with the one that worked last. */
const candidatesOf = (run: Run) => {
  const registrations = run.store.list()
  const last = registrations.filter((item) => item.deviceId === run.lastDeviceId)
  const others = registrations.filter((item) => item.deviceId !== run.lastDeviceId)
  return [...last, ...others]
}

type Refused = { registration: PlayerRegistration; status: LinkStatus }
type PassResult = { kind: 'streamEnded' } | { kind: 'failed'; refused: Refused | null }

// The keys of other tournaments are refused as "other tournament", or as unknown after a restart,
// so the next one may still work. The other refusals concern the host or the open tournament.
const isWorthTryingNext = (status: LinkStatus) =>
  status === 'otherTournament' || status === 'unknownDevice'

const runPass = async (run: Run): Promise<PassResult> => {
  const refusals: Refused[] = []
  for (const registration of candidatesOf(run)) {
    const attempt = await tryRegistration(run, registration)
    if (run.signal.aborted || attempt.kind === 'streamEnded') {
      return { kind: 'streamEnded' }
    }
    if (attempt.kind === 'revoked') {
      run.store.remove(registration.deviceId)
      run.ended = registration
      continue
    }
    const refused = { registration, status: attempt.status }
    if (!isWorthTryingNext(attempt.status)) {
      return { kind: 'failed', refused }
    }
    refusals.push(refused)
  }
  const unknown = refusals.find((item) => item.status === 'unknownDevice')
  return { kind: 'failed', refused: unknown ?? refusals[0] ?? null }
}

const retryDelay = (status: LinkStatus, failures: number) => {
  // The organiser's next upload follows within seconds.
  if (status === 'notReady') {
    return 5_000
  }
  return Math.min(firstRetryDelayMs * 2 ** (failures - 1), maxRetryDelayMs)
}

/** Keeps the phone connected to the host until aborted or no registration is left. */
export const runPlayerConnection = async (options: ConnectionOptions) => {
  const run: Run = { ...options, lastDeviceId: null, ended: null }
  let failures = 0
  while (!run.signal.aborted) {
    const result = await runPass(run)
    if (run.signal.aborted) {
      return
    }
    if (result.kind === 'streamEnded') {
      failures = 0
      emit(run, candidatesOf(run)[0] ?? null, 'connecting')
      await run.wait(reconnectDelayMs, run.signal)
      continue
    }
    if (!result.refused) {
      emit(run, null, 'connecting')
      return
    }
    failures += 1
    const { registration, status } = result.refused
    emit(run, registration, status)
    await run.wait(retryDelay(status, failures), run.signal)
  }
}
