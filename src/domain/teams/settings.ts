import type { Phase, TeamSettings } from '../types'

export const DEFAULT_TEAM_SETTINGS: TeamSettings = { mode: 'fixed', teamSize: 2 }

export const MIN_TEAM_SIZE = 2
export const MAX_TEAM_SIZE = 16

export const parseTeamSettings = (raw: unknown): TeamSettings => {
  if (typeof raw !== 'object' || raw === null) {
    return { ...DEFAULT_TEAM_SETTINGS }
  }
  const { mode, teamSize } = raw as Record<string, unknown>
  return {
    mode: mode === 'drawOnce' || mode === 'drawEachRound' ? mode : 'fixed',
    teamSize:
      typeof teamSize === 'number' && Number.isFinite(teamSize)
        ? Math.min(MAX_TEAM_SIZE, Math.max(MIN_TEAM_SIZE, Math.floor(teamSize)))
        : DEFAULT_TEAM_SETTINGS.teamSize,
  }
}

/** Redrawing the teams every round only works with Swiss rounds (individual ranking). */
export const canRedrawEachRound = (phases: Pick<Phase, 'mode'>[]) =>
  phases.every((phase) => phase.mode === 'swiss')

/** Falls back to "draw once" when "draw every round" is not allowed for the phases. */
export const normalizeTeamSettings = (
  teams: TeamSettings,
  phases: Pick<Phase, 'mode'>[],
): TeamSettings =>
  teams.mode === 'drawEachRound' && !canRedrawEachRound(phases)
    ? { ...teams, mode: 'drawOnce' }
    : teams
