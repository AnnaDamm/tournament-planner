import type { TournamentSettings } from '../../domain/types'

type MergeResult = {
  draft: TournamentSettings
  // True when the user's unsaved edits differ from the changed stored settings.
  keptUserEdits: boolean
}

type MergeOptions = {
  // The stored sport and rules can no longer change, so an edited sport cannot be saved.
  sportLocked: boolean
}

// Settings are plain JSON data, so serialising is a simple and reliable comparison.
function isSame(first: unknown, second: unknown): boolean {
  return JSON.stringify(first) === JSON.stringify(second)
}

function hasEditedSport(draft: TournamentSettings, incoming: TournamentSettings): boolean {
  const { format: _draftFormat, matchPoints: _draftPoints, ...draftSport } = draft.scoring
  const { format: _storedFormat, matchPoints: _storedPoints, ...storedSport } = incoming.scoring
  return !isSame(draftSport, storedSport)
}

function mergeTouchedFields(
  draft: TournamentSettings,
  baseline: TournamentSettings,
  incoming: TournamentSettings,
): TournamentSettings {
  const merged: Record<string, unknown> = { ...incoming }
  // Every key of the draft is either taken from the draft or from incoming, so the shape holds.
  const draftFields: Record<string, unknown> = draft
  const baselineFields: Record<string, unknown> = baseline
  for (const key of Object.keys(draftFields)) {
    const touched = !isSame(draftFields[key], baselineFields[key])
    if (touched) {
      merged[key] = draftFields[key]
    }
  }
  return merged as TournamentSettings
}

/**
 * Once the stored sport is locked, an edited sport or rules cannot be saved without mixing
 * the sport with the stored formats, so the stored scoring replaces the draft's. The lock can
 * change without the settings changing (another tab creates a round), so this also runs on
 * render and on save.
 */
export function lockSportToStored(
  draft: TournamentSettings,
  stored: TournamentSettings,
  sportLocked: boolean,
): TournamentSettings {
  if (sportLocked && hasEditedSport(draft, stored)) {
    return { ...draft, scoring: stored.scoring }
  }
  return draft
}

/**
 * Merges settings that changed outside the form into the draft being edited.
 * Fields the user did not touch (equal to the baseline) follow the stored settings,
 * fields the user edited keep the draft value. A sport edit is dropped once the stored
 * sport is locked, because saving it would mix the sport with the stored formats.
 */
export function mergeSettingsDraft(
  draft: TournamentSettings,
  baseline: TournamentSettings,
  incoming: TournamentSettings,
  { sportLocked }: MergeOptions,
): MergeResult {
  // Live sync replaces objects even when the settings themselves did not change.
  if (isSame(incoming, baseline)) {
    return { draft, keptUserEdits: false }
  }
  if (isSame(draft, baseline)) {
    return { draft: incoming, keptUserEdits: false }
  }
  const merged = mergeTouchedFields(draft, baseline, incoming)
  const locked = lockSportToStored(merged, incoming, sportLocked)
  const droppedSport = locked !== merged
  return { draft: locked, keptUserEdits: droppedSport || !isSame(locked, incoming) }
}

/** The phases are edited on the rounds page, so saving the settings never changes them. */
export function keepStoredPhases(
  draft: TournamentSettings,
  stored: TournamentSettings,
): TournamentSettings {
  return { ...draft, phases: stored.phases }
}
