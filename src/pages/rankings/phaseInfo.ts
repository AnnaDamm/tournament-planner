import { getPhaseCapabilities } from '../../domain/phases/registry'
import { t } from '../../i18n'
import type { Phase } from '../../tournamentTypes'
import { phaseViews } from '../phaseViews/registry'

/** Bracket modes whose standings do not replace the participant table with its controls. */
const modesWithParticipantTable = ['singleElimination', 'doubleElimination', 'placement']

/** The shown phase and what depends on it: delete hint, standings view and panel attributes. */
export const getPhaseInfo = (phases: Phase[], phaseId: string) => {
  const phase = phases.find((item) => item.id === phaseId)
  const manualRounds = phase ? getPhaseCapabilities(phase)?.manualRounds : false
  return {
    phase,
    blockedHint: t(manualRounds ? 'deleteBlockedManualHint' : 'deleteBlockedHint'),
    standingsView: phase && phaseViews[phase.mode]?.StandingsView,
    showsParticipantTable:
      !phase ||
      !phaseViews[phase.mode]?.StandingsView ||
      modesWithParticipantTable.includes(phase.mode),
    phaseNotStarted: Boolean(phase) && phase !== phases[0] && !phase?.startedAt,
    panelRole: phases.length >= 2 ? ('tabpanel' as const) : undefined,
    panelLabelledBy: phase ? `ranking-phase-tab-${phase.id}` : undefined,
  }
}
