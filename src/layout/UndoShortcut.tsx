import { useUndoHistory } from '../hooks/useUndoHistory'
import { useUndoShortcut } from '../hooks/useUndoShortcut'

/** Registers Ctrl+Z / Cmd+Z for the open tournament; renders nothing. */
export function UndoShortcut() {
  const { undo } = useUndoHistory()
  useUndoShortcut(undo)
  return null
}
