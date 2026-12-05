import { useCallback, useSyncExternalStore } from 'react'
import { useAppDispatch, useAppStore } from '../storeHooks'
import { undoLastChange, type UndoEntry } from '../undoHistory'

type UndoState = {
  entries: readonly UndoEntry[]
  undo: () => UndoEntry | undefined
}

/** The undo stack of the open tournament and the action that restores its latest snapshot. */
export function useUndoHistory(): UndoState {
  const { undoHistory } = useAppStore()
  const dispatch = useAppDispatch()
  const entries = useSyncExternalStore(undoHistory.subscribe, undoHistory.getEntries)
  const undo = useCallback(() => undoLastChange(undoHistory, dispatch), [dispatch, undoHistory])
  return { entries, undo }
}
