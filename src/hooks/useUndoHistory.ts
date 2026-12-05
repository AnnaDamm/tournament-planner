import { useCallback, useSyncExternalStore } from 'react'
import { useAppDispatch, useAppStore } from '../storeHooks'
import { undoLastChange, type UndoEntry } from '../undoHistory'

type UndoState = {
  entries: readonly UndoEntry[]
  undo: () => UndoEntry | undefined
  undoneCount: number
}

/** The undo stack of the open tournament and the action that restores its latest snapshot. */
export function useUndoHistory(): UndoState {
  const store = useAppStore()
  const { undoHistory } = store
  const dispatch = useAppDispatch()
  const entries = useSyncExternalStore(undoHistory.subscribe, undoHistory.getEntries)
  const undoneCount = useSyncExternalStore(undoHistory.subscribe, undoHistory.getUndoneCount)
  const undo = useCallback(
    () => undoLastChange(undoHistory, dispatch, () => store.getState().tournament),
    [dispatch, store, undoHistory],
  )
  return { entries, undo, undoneCount }
}
