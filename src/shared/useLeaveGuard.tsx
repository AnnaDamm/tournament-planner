import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useBlocker } from 'react-router-dom'
import { LeaveConfirmDialog } from './LeaveConfirmDialog'

type Options = {
  /** Called when the user chooses to keep editing, after the dialog has closed. */
  onKeepEditing?: () => void
}

/**
 * Asks before unsaved changes are dropped. Leaving to another page (links, the header, the
 * browser's Back button) and closing or reloading the tab are covered; `askBeforeDiscarding`
 * covers leaving the editor itself, for example with Escape.
 */
export function useLeaveGuard(isDirty: boolean, { onKeepEditing }: Options = {}) {
  const isDirtyRef = useRef(isDirty)
  const isAllowedRef = useRef(false)
  const [isAskingToDiscard, setIsAskingToDiscard] = useState(false)
  const pendingDiscardRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    isDirtyRef.current = isDirty
  }, [isDirty])

  // Only another page counts: a changed query (display modes) keeps the editor open.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirtyRef.current &&
      !isAllowedRef.current &&
      currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!isDirty) {
      return
    }
    const warnBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [isDirty])

  /** Call right before leaving on purpose (Save, Cancel): nothing is asked then. */
  const allowLeaving = useCallback(() => {
    isAllowedRef.current = true
  }, [])

  /** Runs `discard` at once when nothing changed, otherwise after the user agreed. */
  const askBeforeDiscarding = (discard: () => void) => {
    if (!isDirty) {
      discard()
      return
    }
    pendingDiscardRef.current = discard
    setIsAskingToDiscard(true)
  }

  const handleDiscard = useCallback(() => {
    if (blocker.state === 'blocked') {
      blocker.proceed()
    }
    const discard = pendingDiscardRef.current
    pendingDiscardRef.current = null
    setIsAskingToDiscard(false)
    discard?.()
  }, [blocker])

  const handleKeep = useCallback(() => {
    if (blocker.state === 'blocked') {
      blocker.reset()
    }
    pendingDiscardRef.current = null
    setIsAskingToDiscard(false)
    onKeepEditing?.()
  }, [blocker, onKeepEditing])

  const isAsking = blocker.state === 'blocked' || isAskingToDiscard
  const confirmDialog: ReactNode = isAsking && (
    <LeaveConfirmDialog onDiscard={handleDiscard} onKeep={handleKeep} />
  )

  return { confirmDialog, allowLeaving, askBeforeDiscarding }
}
