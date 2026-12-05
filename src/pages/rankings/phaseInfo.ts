import { getPhaseCapabilities } from '../../domain/phases/registry'
import { t } from '../../i18n'
import type { Phase } from '../../tournamentTypes'
import { phaseViews } from '../phaseViews/registry'

/** The shown phase and what depends on it: delete hint, standings view and panel attributes. */
export const getPhaseInfo = (phases: Phase[], phaseId: string) => {
  const phase = phases.find((item) => item.id === phaseId)
  const manualRounds = phase ? getPhaseCapabilities(phase)?.manualRounds : false
  return {
    phase,
    blockedHint: t(manualRounds ? 'deleteBlockedManualHint' : 'deleteBlockedHint'),
    standingsView: phase && phaseViews[phase.mode]?.StandingsView,
    phaseNotStarted: Boolean(phase) && phase !== phases[0] && !phase?.startedAt,
    panelRole: phases.length >= 2 ? ('tabpanel' as const) : undefined,
    panelLabelledBy: phase ? `ranking-phase-tab-${phase.id}` : undefined,
  }
}

export type PhaseInfo = ReturnType<typeof getPhaseInfo>
