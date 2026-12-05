import type { TournamentSettings } from '../../domain/types'

type MergeResult = {
  draft: TournamentSettings
  // True when the user has unsaved edits that were kept next to the external change.
  keptUserEdits: boolean
}

// Settings are plain JSON data, so serialising is a simple and reliable comparison.
function isSame(first: unknown, second: unknown): boolean {
  return JSON.stringify(first) === JSON.stringify(second)
}

/**
 * Merges settings that changed outside the form into the draft being edited.
 * Fields the user did not touch (equal to the baseline) follow the stored settings,
 * fields the user edited keep the draft value.
 */
export function mergeSettingsDraft(
  draft: TournamentSettings,
  baseline: TournamentSettings,
  incoming: TournamentSettings,
): MergeResult {
  if (isSame(draft, baseline)) {
    return { draft: incoming, keptUserEdits: false }
  }
  const merged: TournamentSettings = { ...incoming }
  const mergedFields: Record<string, unknown> = merged
  const draftFields: Record<string, unknown> = draft
  const baselineFields: Record<string, unknown> = baseline
  for (const key of Object.keys(draftFields)) {
    const touched = !isSame(draftFields[key], baselineFields[key])
    if (touched) {
      mergedFields[key] = draftFields[key]
    }
  }
  return { draft: merged, keptUserEdits: true }
}
