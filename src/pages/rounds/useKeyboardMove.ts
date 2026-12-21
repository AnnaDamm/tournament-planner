import { useCallback, useEffect, useRef, useState } from 'react'
import { swapPlayers } from '../../tournamentCommands'
import { useAppDispatch } from '../../storeHooks'

export type KeyboardMove = { roundIndex: number; participantId: string }

/** Keyboard alternative to drag and drop: pick a participant, then pick the one to swap with. */
export const useKeyboardMove = (onKeyboardMoveActiveChange: (active: boolean) => void) => {
  const dispatch = useAppDispatch()
  const [keyboardMove, setKeyboardMove] = useState<KeyboardMove | null>(null)
  // The handler reads the move through a ref so that its identity stays stable.
  const keyboardMoveRef = useRef(keyboardMove)
  useEffect(() => {
    keyboardMoveRef.current = keyboardMove
  }, [keyboardMove])
  useEffect(() => {
    onKeyboardMoveActiveChange(keyboardMove !== null)
  }, [keyboardMove, onKeyboardMoveActiveChange])
  useEffect(() => () => onKeyboardMoveActiveChange(false), [onKeyboardMoveActiveChange])
  useEffect(() => {
    if (!keyboardMove) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) {
        return
      }
      // Escape then belongs to the open dialog or popover, and the move stays.
      if (document.querySelector('dialog[open], :popover-open')) {
        return
      }
      event.preventDefault()
      // Escape belongs to the move alone: other Escape handlers (the phase editor) must not
      // also react to this key press.
      event.stopPropagation()
      setKeyboardMove(null)
    }

    // The capture phase runs before every bubbling listener, whatever the order of registration.
    document.addEventListener('keydown', handleKeyDown, true)
    document
      .querySelector<HTMLButtonElement>(`[data-keyboard-drop-target="${keyboardMove.roundIndex}"]`)
      ?.focus()

    return () => document.removeEventListener('keydown', handleKeyDown, true)
  }, [keyboardMove])

  const handleKeyboardSwap = useCallback(
    (roundIndex: number, participantId: string) => {
      const current = keyboardMoveRef.current
      if (!current || current.roundIndex !== roundIndex) {
        setKeyboardMove({ roundIndex, participantId })
        return
      }
      if (current.participantId !== participantId) {
        dispatch(swapPlayers(roundIndex, current.participantId, participantId))
      }
      setKeyboardMove(null)
    },
    [dispatch],
  )
  return { keyboardMove, handleKeyboardSwap }
}
