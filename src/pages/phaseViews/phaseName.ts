import { t, tf } from '../../i18n'
import { getPhaseMode } from '../../domain/phases/registry'
import type { Phase } from '../../domain/types'

const getModeLabel = (phase: Phase) => {
  const mode = getPhaseMode(phase.mode)
  return mode ? t(mode.labelKey) : phase.mode
}

const isUnnamed = (phase: Phase) => phase.name.trim() === ''

/**
 * The name of a phase; the label of its mode when it has no name. With `phases`, an unnamed
 * phase that shares its mode with another unnamed phase also gets its number ("Swiss (Phase 2)"),
 * so tabs, buttons and exports tell the two apart.
 */
export const getPhaseName = (phase: Phase, phases?: Phase[]) => {
  if (!isUnnamed(phase)) {
    return phase.name.trim()
  }
  const label = getModeLabel(phase)
  const index = phases?.findIndex((item) => item.id === phase.id) ?? -1
  const hasTwin = (phases ?? []).some(
    (item) => item.id !== phase.id && item.mode === phase.mode && isUnnamed(item),
  )
  if (index < 0 || !hasTwin) {
    return label
  }
  return tf('phasesNameWithNumber', { name: label, number: index + 1 })
}
