import { useLocation } from 'react-router-dom'
import { useUndoHistory } from '../hooks/useUndoHistory'
import { useUndoShortcut } from '../hooks/useUndoShortcut'
import { isSettingsPath } from '../shared/leaveSettings'

/** Registers Ctrl+Z / Cmd+Z for the open tournament (not on the settings pages); renders nothing. */
export function UndoShortcut() {
  const { undo } = useUndoHistory()
  const { pathname } = useLocation()
  useUndoShortcut(undo, !isSettingsPath(pathname))
  return null
}
