import type { PlayerApi, StreamRefusal } from './playerApi'
import type { PlayerRegistration, RegistrationStore } from './playerSession'
import { growingDelay, spreadDelay } from './retryDelay'
import { parsePlayerView, type PlayerView } from './playerView'
import { readSseStream, type SseEvent } from './sseReader'

export type LinkStatus = 'connecting' | 'connected' | Exclude<StreamRefusal, 'revoked'>

export type ConnectionState = {
  /** The registration the status is about; null when this browser has none. */
  registration: PlayerRegistration | null
  status: LinkStatus
  /** A registration the organiser ended, which was therefore removed from this browser. */
  ended: PlayerRegistration | null
  /** The latest matches of this registration; kept while the connection is interrupted. */
  view: PlayerView | null
  /** Whether the view came from the stream that is open now. */
  isViewFresh: boolean
}

export type ConnectionOptions = {
  api: Pick<PlayerApi, 'openStream'>
  store: RegistrationStore
  signal: AbortSignal
  onChange: (state: ConnectionState) => void
  /** Resolves after the delay, or earlier when trying again makes sense. */
  wait: (delayMs: number, signal: AbortSignal) => Promise<void>
  random?: () => number
  now?: () => number
  /** The organiser ended the last registration of this browser for a tournament. */
  onRevoked?: (registration: PlayerRegistration) => void
}

const firstReconnectDelayMs = 1_000
// Longer than for refusals: tabs beyond the host's limit per device keep ending each other.
const maxReconnectDelayMs = 60_000
/** A stream that ends sooner than this counts as a failure. */
export const stableStreamMs = 30_000
const firstRetryDelayMs = 2_000
const maxRetryDelayMs = 15_000
const notReadyDelayMs = 5_000
/** How often a phone without a registration looks whether another tab has stored one. */
const unregisteredCheckMs = 5_000
/** The host sends a keep-alive every 25 seconds; a phone may lose a connection without notice. */
export const silenceLimitMs = 60_000

type RefusedStatus = Exclude<LinkStatus, 'connecting' | 'connected'>

type Attempt =
  | { kind: 'streamEnded'; lastedMs: number }
  | { kind: 'refused'; status: RefusedStatus; retryAfterMs?: number }
  | { kind: 'revoked' }

type Run = ConnectionOptions & {
  lastDeviceId: string | null
  ended: PlayerRegistration | null
  lastView: { deviceId: string; view: PlayerView } | null
}

const emit = (
  run: Run,
  registration: PlayerRegistration | null,
  status: LinkStatus,
  isViewFresh = false,
) => {
  if (run.signal.aborted) {
    return
  }
  const isViewOfDevice = run.lastView?.deviceId === registration?.deviceId
  const view = run.lastView && isViewOfDevice ? run.lastView.view : null
  run.onChange({ registration, status, ended: run.ended, view, isViewFresh })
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
    const view = parsePlayerView(latest.data)
    if (view) {
      run.lastView = { deviceId: current.deviceId, view }
    }
    emit(run, current, 'connected', view !== null)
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

/** Reads the stream to its end; true when the host said in it that the device is revoked. */
const readDeviceStream = async (
  run: Run,
  registration: PlayerRegistration,
  { body, keepAlive }: { body: ReadableStream<Uint8Array>; keepAlive: () => void },
) => {
  let isRevoked = false
  const showState = createStateHandler(run, registration)
  const handle = (events: SseEvent[]) => {
    isRevoked ||= events.some((event) => event.event === 'revoked')
    if (!isRevoked) {
      showState(events)
    }
  }
  await readSseStream(body, handle, keepAlive).catch(() => undefined)
  return isRevoked
}

const tryRegistration = async (run: Run, registration: PlayerRegistration): Promise<Attempt> => {
  const watchdog = createWatchdog(run.signal)
  try {
    const answer = await run.api.openStream(registration, watchdog.signal)
    if (answer.kind === 'refused') {
      const { refusal, retryAfterMs } = answer
      if (refusal === 'revoked') {
        return { kind: 'revoked' }
      }
      return { kind: 'refused', status: refusal, retryAfterMs }
    }
    run.lastDeviceId = registration.deviceId
    // The phone works again, so an earlier ended registration is no longer news.
    run.ended = null
    // Access is restored even when no event follows.
    emit(run, registration, 'connected')
    const now = run.now ?? Date.now
    const openedAt = now()
    const stream = { body: answer.body, keepAlive: watchdog.keepAlive }
    const isRevoked = await readDeviceStream(run, registration, stream)
    return isRevoked ? { kind: 'revoked' } : { kind: 'streamEnded', lastedMs: now() - openedAt }
  } finally {
    watchdog.stop()
  }
}

const removeRevoked = (run: Run, registration: PlayerRegistration) => {
  run.store.remove(registration.deviceId)
  run.ended = registration
  // Another tab may have registered anew already; what waits is then still wanted.
  const isReplaced = run.store
    .list()
    .some((item) => item.tournamentId === registration.tournamentId)
  if (!isReplaced) {
    run.onRevoked?.(registration)
  }
}

/** The registrations to try, starting with the one that worked last. */
const candidatesOf = (run: Run) => {
  const registrations = run.store.list()
  const last = registrations.filter((item) => item.deviceId === run.lastDeviceId)
  const others = registrations.filter((item) => item.deviceId !== run.lastDeviceId)
  return [...last, ...others]
}

type Refused = { registration: PlayerRegistration; status: RefusedStatus; retryAfterMs?: number }
type PassResult =
  { kind: 'streamEnded'; lastedMs: number } | { kind: 'failed'; refused: Refused | null }

// The keys of other tournaments are refused as "other tournament", or as unknown after a restart,
// so the next one may still work. The other refusals concern the host or the open tournament.
const isWorthTryingNext = (status: LinkStatus) =>
  status === 'otherTournament' || status === 'unknownDevice'

const runPass = async (run: Run): Promise<PassResult> => {
  const refusals: Refused[] = []
  for (const registration of candidatesOf(run)) {
    const attempt = await tryRegistration(run, registration)
    if (attempt.kind === 'streamEnded') {
      return attempt
    }
    if (run.signal.aborted) {
      break
    }
    if (attempt.kind === 'revoked') {
      removeRevoked(run, registration)
      continue
    }
    const { status, retryAfterMs } = attempt
    const refused = { registration, status, retryAfterMs }
    if (!isWorthTryingNext(attempt.status)) {
      return { kind: 'failed', refused }
    }
    refusals.push(refused)
  }
  const unknown = refusals.find((item) => item.status === 'unknownDevice')
  return { kind: 'failed', refused: unknown ?? refusals[0] ?? null }
}

const retryDelay = ({ status, retryAfterMs = 0 }: Refused, failures: number) => {
  // The organiser's next upload follows within seconds.
  if (status === 'notReady') {
    return retryAfterMs || notReadyDelayMs
  }
  const delayMs = growingDelay(failures, firstRetryDelayMs, maxRetryDelayMs)
  return Math.max(delayMs, retryAfterMs)
}

/** Keeps the phone connected to the host until aborted. */
export const runPlayerConnection = async (options: ConnectionOptions) => {
  const run: Run = { ...options, lastDeviceId: null, ended: null, lastView: null }
  let failures = 0
  let shortStreams = 0
  const pause = (delayMs: number) => run.wait(spreadDelay(delayMs, run.random), run.signal)
  while (!run.signal.aborted) {
    const result = await runPass(run)
    if (run.signal.aborted) {
      return
    }
    if (result.kind === 'streamEnded') {
      failures = 0
      shortStreams = result.lastedMs < stableStreamMs ? shortStreams + 1 : 0
      emit(run, candidatesOf(run)[0] ?? null, 'connecting')
      const attempts = Math.max(shortStreams, 1)
      await pause(growingDelay(attempts, firstReconnectDelayMs, maxReconnectDelayMs))
      continue
    }
    // Not the end: a tab that pairs again revokes the old key before it has stored the new one.
    if (!result.refused) {
      emit(run, candidatesOf(run)[0] ?? null, 'connecting')
      await pause(unregisteredCheckMs)
      continue
    }
    failures += 1
    const { registration, status } = result.refused
    emit(run, registration, status)
    await pause(retryDelay(result.refused, failures))
  }
}
