import { useState } from 'react'
import type { Phase } from '../../../domain/types'

// Phases are plain JSON data, so serialising is a simple and reliable comparison.
const isSame = (first: Phase[], second: Phase[]) => JSON.stringify(first) === JSON.stringify(second)

/**
 * The phases being edited, apart from the stored ones. When the stored phases change meanwhile
 * (another tab, a phase that starts by itself), untouched edits follow them; edits that were
 * made are kept, and `changedUnderneath` says so. Saving merges them with the locks of the store.
 */
export function usePhasesDraft(stored: Phase[]) {
  const [draft, setDraft] = useState(stored)
  const [baseline, setBaseline] = useState(stored)
  const [changedUnderneath, setChangedUnderneath] = useState(false)

  if (stored !== baseline) {
    // Adjusting state while rendering avoids a flash of stale values.
    const changed = !isSame(stored, baseline)
    const untouched = isSame(draft, baseline)
    setBaseline(stored)
    if (changed && untouched) {
      setDraft(stored)
    } else if (changed) {
      setChangedUnderneath(true)
    }
  }

  const isDirty = !isSame(draft, baseline)
  return { draft, setDraft, changedUnderneath, isDirty }
}
