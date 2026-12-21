import { rerollRoundInSnapshot } from '../domain/phases/phaseState'
import { revokeDevicesOfRemovedParticipants } from '../domain/selfReport/devices'
import { mergePhasesOnSave } from '../domain/phases/scope'
import { dissolveTeams, hasDrawnTeams } from '../domain/teams/draw'
import { canRedrawEachRound, normalizeTeamSettings } from '../domain/teams/settings'
import { regenerateFirstPhaseRounds } from '../domain/phases/firstPhaseSeeding'
import { getSportLock } from '../domain/sports/lock'
import { createEvaluationContext } from '../tournament'
import { pickTournamentSettings } from '../domain/settings'
import { settingsSaved } from '../tournamentSlice'
import { undoCheckpointed } from '../undoHistory'
import type { SettingsSavedPayload } from '../tournamentSlice'
import type { Phase, TournamentSettings, TournamentSnapshot } from '../tournamentTypes'
import { updateRoundsForCourtCount } from '../tournamentActions'
import { finishRoundChange } from './rounds'
import { revokeRemovedParticipantDevices } from './selfReport'
import type { TournamentCommand } from './types'

type State = TournamentSnapshot

/** True when the sport or the scoring rules of the new settings differ from the stored ones. */
const changesSport = (settings: TournamentSettings, state: State) =>
  settings.scoring.sport !== state.scoring.sport || settings.scoring.rules !== state.scoring.rules

const withLockedSport = (settings: TournamentSettings, state: State) => {
  const { rules: _rules, ...scoring } = settings.scoring
  const { sport, rules } = state.scoring
  return { ...scoring, sport, ...(rules ? { rules } : {}) }
}

/**
 * The scoring and phases to store. Generated rounds keep formats of the sport they were created
 * with, so a locked sport stays.
 */
const resolveScoring = (settings: TournamentSettings, state: State) => {
  if (getSportLock(state) !== 'unlocked') {
    return { scoring: withLockedSport(settings, state), sportChanged: false }
  }
  return { scoring: settings.scoring, sportChanged: changesSport(settings, state) }
}

/**
 * What saving the settings changes in a tournament. Pure, so it also works on a tournament that
 * is only stored (not open in the store).
 */
export const computeSettingsSave = (
  state: TournamentSnapshot,
  settings: TournamentSettings,
): SettingsSavedPayload => {
  const started = state.rounds.some((round) => round.startedAt)
  const redrawing = state.participantType === 'teams' && state.teams.mode === 'drawEachRound'
  // Started phases stay as they are; the others keep their entrants and start time.
  let phases = mergePhasesOnSave(state.phases, settings.phases, state.rounds)
  // Teams redrawn every round need Swiss phases only; a started tournament keeps them.
  if (started && redrawing && !canRedrawEachRound(phases)) {
    phases = state.phases
  }
  const { scoring, sportChanged } = resolveScoring(settings, state)
  const saved = {
    ...settings,
    scoring,
    phases,
    // The way teams are formed is fixed once a round started; redrawing every round needs
    // Swiss phases only.
    teams: started ? state.teams : normalizeTeamSettings(settings.teams, phases),
  }
  // Teams drawn every round work on individual people: drawn or fixed teams are dissolved
  // (members become the people) while no round has started.
  const dissolve =
    saved.participantType === 'teams' &&
    saved.teams.mode === 'drawEachRound' &&
    hasDrawnTeams(state.players)
  const players = dissolve ? dissolveTeams(state.players) : state.players
  const { rules } = createEvaluationContext(saved)
  // A generated bracket or groups are rebuilt so their formats follow the new sport.
  const baseRounds = sportChanged
    ? regenerateFirstPhaseRounds({ ...state, ...saved, players })
    : state.rounds
  let rounds = updateRoundsForCourtCount(rules, baseRounds, saved.courtCount)
  if (dissolve) {
    const next = { ...state, ...saved, players, rounds }
    const [first] = rounds
    if (first && first.matches.length > 0) {
      rounds = finishRoundChange(next, rerollRoundInSnapshot(next, first.number))
    }
  }
  return { settings: saved, rounds, ...(dissolve ? { players } : {}) }
}

// Saving can dissolve teams, whose phones then belong to nobody.
const withoutOrphanedDevices = (snapshot: TournamentSnapshot): TournamentSnapshot => {
  if (!snapshot.selfReport) {
    return snapshot
  }
  const participantIds = snapshot.players.map((player) => player.id)
  const now = new Date().toISOString()
  const selfReport = revokeDevicesOfRemovedParticipants(snapshot.selfReport, participantIds, now)
  return { ...snapshot, selfReport }
}

/** The tournament as it is after saving the settings. */
export const applySettingsToSnapshot = (
  snapshot: TournamentSnapshot,
  settings: TournamentSettings,
): TournamentSnapshot => {
  const { settings: saved, rounds, players } = computeSettingsSave(snapshot, settings)
  const applied = { ...snapshot, ...saved, rounds, players: players ?? snapshot.players }
  return withoutOrphanedDevices(applied)
}

export const saveTournamentSettings =
  (settings: TournamentSettings): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    const saved = computeSettingsSave(state, settings)
    // Only a save that regenerates rounds or players is worth undoing.
    if (saved.rounds !== state.rounds || (saved.players && saved.players !== state.players)) {
      dispatch(undoCheckpointed({ kind: 'settingsSaved' }))
    }
    dispatch(settingsSaved(saved))
    // Saving can dissolve teams, whose phones then belong to nobody.
    dispatch(revokeRemovedParticipantDevices())
  }

/**
 * Saves the phases edited on the rounds page and nothing else of the settings. It goes through
 * the same save as the settings page, so started phases stay as they are and rounds, teams and
 * undo behave exactly as there.
 */
export const savePhases =
  (phases: Phase[]): TournamentCommand =>
  (dispatch, getState) => {
    const settings = pickTournamentSettings(getState().tournament)
    dispatch(saveTournamentSettings({ ...settings, phases }))
  }
