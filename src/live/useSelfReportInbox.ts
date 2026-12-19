import { useEffect } from 'react'
import type { LocalMasterConfig } from '../liveSharing'
import { flushPendingCommits } from '../pendingCommits'
import { flushPendingPersist, subscribeToLibrary } from '../storage'
import { readIndex } from '../storageCore'
import { isOpenStateStored } from '../storagePersist'
import { useAppStore } from '../storeHooks'
import { checkOverdueReports } from '../tournamentCommands'
import { applyInboxEvent, type AnswerSignup } from './applyInboxEvent'
import type { SignupAnswer } from '../domain/selfReport/signupAnswer'
import type { SignupEvent } from '../domain/selfReport/signupRequest'
import { createInboxOwnership } from './inboxOwnership'
import { readInbox } from './inboxReader'
import { createOrganiserApi } from './organiserApi'
import { acceptedSignups } from './acceptedSignups'
import { defaultPendingLifetimeMs, pendingSignups } from './pendingSignups'
import { runWhileShared } from './runWhileShared'
import { deliverSignupAnswer } from './signupAnswers'
import type { SseEvent } from './sseReader'
import { watchOverdueReports } from './watchOverdueReports'

// An acknowledged event is gone from the host, so the change has to be stored first.
const save = () => {
  flushPendingPersist()
  return isOpenStateStored()
}

// Before another tab takes over the inbox and writes, what was typed here has to be stored.
const storeTypedInput = () => {
  flushPendingCommits()
  flushPendingPersist()
}

/** Reads in the tab the organiser uses; the others receive its changes through the storage. */
const readInUsedTab = (signal: AbortSignal, read: (signal: AbortSignal) => Promise<void>) => {
  if (!navigator.locks) {
    void read(signal)
    return
  }
  const ownership = createInboxOwnership({ locks: navigator.locks, signal, read })
  window.addEventListener('focus', ownership.takeOver, { signal })
  window.addEventListener('blur', storeTypedInput, { signal })
  if (document.hasFocus()) {
    ownership.takeOver()
  } else {
    ownership.waitForTurn()
  }
}

const pruneIntervalMs = 10_000

/** Sign-ups that wait for the organiser's decision are shown on the registration page. */
const holdSignup = (signup: SignupEvent, tournamentId: string, answer: AnswerSignup) => {
  // Accepted before (the answer was lost, or the page was reloaded): answer again, add nobody.
  const accepted = acceptedSignups.find(signup.signupId)
  if (accepted) {
    answer(accepted)
    return
  }
  const expiresAt = signup.expiresAt ?? Date.now() + defaultPendingLifetimeMs
  if (expiresAt > Date.now()) {
    pendingSignups.add({ ...signup, tournamentId, expiresAt })
  }
}

/**
 * Applies what players' phones did to the open tournament of the organiser, and watches the time
 * limit for their answers. Both write, so only the tab that holds the inbox does either.
 */
export const useSelfReportInbox = (session: LocalMasterConfig) => {
  const store = useAppStore()
  useEffect(() => {
    const api = createOrganiserApi(session)
    const answerSignup = (answer: SignupAnswer) => void deliverSignupAnswer(api, answer)
    const hold = (signup: SignupEvent, tournamentId: string) =>
      holdSignup(signup, tournamentId, answerSignup)
    const handle = (event: SseEvent) => applyInboxEvent(store, event, answerSignup, hold)
    const checkOverdue = () => {
      store.dispatch(checkOverdueReports())
      // Another tab that takes over must already see who was notified.
      flushPendingPersist()
    }
    const read = (signal: AbortSignal) => {
      watchOverdueReports(checkOverdue, signal)
      // Another tab takes over: its list is the one that counts, and it receives the events again.
      signal.addEventListener('abort', pendingSignups.clear, { once: true })
      // The host sends what it still keeps on every connection, so the list starts again.
      return readInbox({ api, signal, handle, save, onOpen: pendingSignups.clear })
    }
    const shared = {
      tournamentId: store.getState().tournament.id,
      getSharedId: () => readIndex()?.activeId,
      subscribe: subscribeToLibrary,
    }
    const pruning = window.setInterval(() => pendingSignups.prune(Date.now()), pruneIntervalMs)
    const stopSharing = runWhileShared(shared, (signal) => readInUsedTab(signal, read))
    return () => {
      window.clearInterval(pruning)
      stopSharing()
      pendingSignups.clear()
    }
  }, [session, store])
}
