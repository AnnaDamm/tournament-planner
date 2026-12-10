import { createAction, type Dispatch, type Middleware, type UnknownAction } from '@reduxjs/toolkit'
import type { TournamentSnapshot } from './tournamentTypes'
import { revokeDevicesOfRemovedParticipants } from './domain/selfReport/devices'
import { mergeAfterUndo } from './domain/selfReport/merge'
import { getNoticeIds } from './domain/selfReport/organiserNotices'
import { withSelfReport } from './domain/selfReport/section'
import { reportsAfterUndo } from './domain/selfReport/syncReports'
import { flushPendingCommits } from './pendingCommits'
import {
  contentRestored,
  predictedStartsUpdated,
  selfReportUpdated,
  snapshotHydrated,
} from './tournamentSlice'

export const UNDO_LIMIT = 20

export type UndoKind =
  | 'participantDeleted'
  | 'participantWithdrawn'
  | 'participantsReseeded'
  | 'participantsSeededByRating'
  | 'checkInWithdrawn'
  | 'roundDeleted'
  | 'roundPaired'
  | 'roundRerolled'
  | 'settingsSaved'
  | 'teamsDrawn'
  | 'tournamentCleared'
  | 'snapshotImported'

/** What the user did; `subject` is the participant name or round number shown in the message. */
export type UndoLabel = {
  kind: UndoKind
  subject?: string | number
}

/**
 * The snapshot from before a destructive action. Snapshots are immutable and structurally
 * shared. `post` is the state right after the action: the entry can only be undone while the
 * tournament still is in that state, otherwise the undo would discard later edits. It is set
 * in place (not a new entry) so the toast does not mistake it for a new action.
 */
export type UndoEntry = {
  label: UndoLabel
  snapshot: TournamentSnapshot
  post?: TournamentSnapshot
  /** Like `post`, but without the automatic follow-ups that were folded in later. */
  applied?: TournamentSnapshot
}

export type UndoHistory = {
  /** The same array until the history changes, so it works with useSyncExternalStore. */
  getEntries: () => readonly UndoEntry[]
  push: (entry: UndoEntry) => void
  pop: () => UndoEntry | undefined
  clear: () => void
  /** Drops the latest entry when its action turned out not to change anything. */
  discardPending: () => void
  /** The next change belongs to the latest entry as well. */
  continueStep: () => void
  /** Ends a continuation that did not get its change. */
  endContinuation: () => void
  /** Every following change belongs to the latest entry until releaseStep. */
  holdStep: () => void
  releaseStep: () => void
  /** Counts the undos done, so every one can be announced. */
  getUndoneCount: () => number
  /** Runs an undo without it counting as a foreign change. */
  runUndo: (run: () => void) => void
  /**
   * Reports a state change made by an action: the one right after a checkpoint belongs to its
   * entry, an automatic follow-up (adopt) is folded into the latest entry, anything else makes
   * the entries stale and drops them.
   */
  observeChange: (before: TournamentSnapshot, after: TournamentSnapshot, adopt: boolean) => void
  subscribe: (listener: () => void) => () => void
}

/** Dispatched before a second action of the same command, so both form one undo step. */
export const undoStepContinued = createAction('undo/stepContinued')

/** Dispatched around a command with several actions, so all of them form one undo step. */
export const undoStepHeld = createAction('undo/stepHeld')
export const undoStepReleased = createAction('undo/stepReleased')

/** Runs a command whose actions all belong to the latest undo entry, however many there are. */
export const runInLatestUndoStep = (dispatch: Dispatch<UnknownAction>, run: () => void) => {
  dispatch(undoStepHeld())
  try {
    run()
  } finally {
    dispatch(undoStepReleased())
  }
}

/** Dispatched by commands right before a destructive change; the middleware stores the state. */
export const undoCheckpointed = createAction<UndoLabel>('undo/checkpointed')

export const createUndoHistory = (limit = UNDO_LIMIT): UndoHistory => {
  let entries: readonly UndoEntry[] = []
  let undoing = false
  let continuing = false
  let holding = false
  let undoneCount = 0
  const listeners = new Set<() => void>()
  const replaceEntries = (next: readonly UndoEntry[]) => {
    entries = next
    listeners.forEach((listener) => listener())
  }

  return {
    getEntries: () => entries,
    push: (entry) => {
      if (entries.at(-1)?.snapshot === entry.snapshot) {
        return
      }
      replaceEntries([...entries, entry].slice(-limit))
    },
    pop: () => {
      const last = entries.at(-1)
      if (last) {
        replaceEntries(entries.slice(0, -1))
      }
      return last
    },
    clear: () => {
      if (entries.length > 0) {
        replaceEntries([])
      }
    },
    discardPending: () => {
      const last = entries.at(-1)
      if (last && last.post === undefined) {
        replaceEntries(entries.slice(0, -1))
      }
    },
    continueStep: () => {
      continuing = entries.length > 0
    },
    endContinuation: () => {
      continuing = holding
    },
    holdStep: () => {
      holding = entries.length > 0
      continuing = holding
    },
    releaseStep: () => {
      holding = false
      continuing = false
    },
    getUndoneCount: () => undoneCount,
    runUndo: (run) => {
      undoing = true
      try {
        run()
      } finally {
        undoing = false
      }
      undoneCount += 1
      listeners.forEach((listener) => listener())
    },
    observeChange: (before, after, adopt) => {
      const last = entries.at(-1)
      if (undoing || !last) {
        return
      }
      const startsEntry = last.post === undefined && last.snapshot === before
      const extendsEntry = (adopt || continuing) && last.post === before
      if (!startsEntry && !extendsEntry) {
        replaceEntries([])
        return
      }
      last.post = after
      if (!adopt) {
        last.applied = after
      }
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

type StateWithTournament = { tournament: TournamentSnapshot }

/** Changes the app makes on its own; they join the latest entry instead of ending the history. */
const isAutomaticChange = (action: unknown) =>
  predictedStartsUpdated.match(action) || selfReportUpdated.match(action)

export const createUndoMiddleware =
  (history: UndoHistory): Middleware<object, StateWithTournament> =>
  (api) =>
  (next) =>
  (action) => {
    if (undoCheckpointed.match(action)) {
      history.push({ label: action.payload, snapshot: api.getState().tournament })
      return action
    }
    if (undoStepHeld.match(action)) {
      history.holdStep()
      return action
    }
    if (undoStepReleased.match(action)) {
      history.releaseStep()
      return action
    }
    if (undoStepContinued.match(action)) {
      history.continueStep()
      return action
    }
    const before = api.getState().tournament
    const result = next(action)
    const after = api.getState().tournament
    if (after === before) {
      history.discardPending()
    } else {
      history.observeChange(before, after, isAutomaticChange(action))
    }
    history.endContinuation()
    return result
  }

/** Actions that replace or empty the self-reporting section, so undoing them brings it back. */
const kindsReplacingSelfReport: UndoKind[] = ['snapshotImported', 'tournamentCleared']

const selfReportToRestore = (entry: UndoEntry, current: TournamentSnapshot, at: string) => {
  const { label, snapshot, applied } = entry
  if (!kindsReplacingSelfReport.includes(label.kind)) {
    // The undo changes matches too, e.g. it takes automatic walkovers back.
    return reportsAfterUndo({ current, restored: snapshot, at })
  }
  return mergeAfterUndo({
    restored: snapshot.selfReport,
    applied: applied?.selfReport,
    current: current.selfReport,
    at,
  })
}

/**
 * The snapshot an undo returns to. Otherwise the current self-reporting section stays: undoing
 * must neither lose a received report nor make a revoked device valid again. Phones of
 * participants the restored state does not have lose access.
 */
const snapshotToRestore = (entry: UndoEntry, current: TournamentSnapshot) => {
  const { snapshot } = entry
  const at = new Date().toISOString()
  const kept = selfReportToRestore(entry, current, at)
  const participantIds = snapshot.players.map((player) => player.id)
  const selfReport = kept && revokeDevicesOfRemovedParticipants(kept, participantIds, at)
  return selfReport === snapshot.selfReport ? snapshot : withSelfReport(snapshot, selfReport)
}

/**
 * Restores the latest snapshot, but only while nothing else changed since its action. Through the normal hydrate path, so persistence and live sync
 * pick it up like any other change. Returns the undone entry.
 */
export const undoLastChange = (
  history: UndoHistory,
  dispatch: Dispatch<UnknownAction>,
  getCurrent: () => TournamentSnapshot,
) => {
  // A commit that is still waiting would change the state; then the undo is refused below.
  flushPendingCommits()
  const entry = history.pop()
  if (!entry) {
    return undefined
  }
  if (getCurrent() !== (entry.post ?? entry.snapshot)) {
    history.clear()
    return undefined
  }
  const restored = snapshotToRestore(entry, getCurrent())
  const noticeIdsBefore = getNoticeIds(getCurrent().selfReport)
  history.runUndo(() => dispatch(snapshotHydrated(restored)))
  if (kindsReplacingSelfReport.includes(entry.label.kind)) {
    dispatch(contentRestored(noticeIdsBefore))
  }
  // The entry before must recognise the restored state, or it could not be undone next.
  const previous = history.getEntries().at(-1)
  if (previous?.post === entry.snapshot) {
    previous.post = restored
  }
  return entry
}
