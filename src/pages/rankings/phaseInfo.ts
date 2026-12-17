import { getPhaseCapabilities } from '../../domain/phases/registry'
import { t } from '../../i18n'
import type { Phase } from '../../tournamentTypes'
import { phaseViews } from '../phaseViews/registry'

/** The shown phase and what depends on it: delete hint, standings view and panel attributes. */
export const getPhaseInfo = (phases: Phase[], phaseId: string) => {
  const phase = phases.find((item) => item.id === phaseId)
  // The tabs only exist with several phases; with one phase the panel has no tab to refer to.
  const hasTabs = phases.length >= 2
  const manualRounds = phase ? getPhaseCapabilities(phase)?.manualRounds : false
  return {
    phase,
    blockedHint: t(manualRounds ? 'deleteBlockedManualHint' : 'deleteBlockedHint'),
    standingsView: phase && phaseViews[phase.mode]?.StandingsView,
    phaseNotStarted: Boolean(phase) && phase !== phases[0] && !phase?.startedAt,
    panelRole: hasTabs ? ('tabpanel' as const) : undefined,
    panelLabelledBy: hasTabs && phase ? `ranking-phase-tab-${phase.id}` : undefined,
  }
}

export type PhaseInfo = ReturnType<typeof getPhaseInfo>
