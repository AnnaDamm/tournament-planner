import { applyRoundPlan, buildPhaseContext, getActivePhase } from '../domain/phases/phaseState'
import { getAutoDrawnPlayers, getMatchesPerRound } from '../domain/teams/draw'
import { getPhaseMode } from '../domain/phases/registry'
import {
  assignCourtsToMatches,
  calculateExpectedMatchStarts,
  createEvaluationContext,
  startRoundInRounds,
  startReadyRounds,
} from '../tournament'
import {
  predictedStartsUpdated,
  scheduledRoundStarted,
  snapshotImported,
  teamsDrawn,
  tournamentCleared,
} from '../tournamentSlice'
import type { Round, TournamentSnapshot } from '../tournamentTypes'
import type { TournamentCommand } from './types'

export const deleteAllTournamentData = (): TournamentCommand => (dispatch) => {
  dispatch(tournamentCleared())
}

export const importTournamentSnapshot =
  (snapshot: TournamentSnapshot): TournamentCommand =>
  (dispatch, getState) => {
    dispatch(
      snapshotImported({
        ...snapshot,
        // An import replaces the content of the active tournament, not its identity.
        id: getState().tournament.id,
        rounds: startReadyRounds(
          createEvaluationContext(snapshot).rules,
          snapshot.rounds,
          snapshot.courtCount,
        ),
      }),
    )
  }

export const startScheduledRound =
  (startAt: number): TournamentCommand =>
  (dispatch, getState) => {
    // "Draw once" teams are drawn when the first round starts.
    const drawn = getAutoDrawnPlayers(getState().tournament)
    if (drawn) dispatch(teamsDrawn({ players: drawn, rounds: getState().tournament.rounds }))
    const state = getState().tournament
    if (
      state.players.filter((player) => !player.withdrawn).length < 2 ||
      state.rounds.some((round) => round.startedAt)
    )
      return

    const phase = getActivePhase(state)
    const mode = getPhaseMode(phase.mode)
    const p = buildPhaseContext(state, phase.id)
    if (!mode || !p) return
    const existing = state.rounds[0]
    const base: Round = existing ?? {
      number: 1,
      phaseId: phase.id,
      bye: null,
      format: phase.format ?? state.scoring.format,
      courtCount: state.courtCount,
      matches: [],
    }
    const plan = mode.planRound(p, base)
    const firstRound: Round = existing
      ? {
          ...applyRoundPlan(existing, plan),
          matches: existing.matches.length ? existing.matches : plan.matches,
        }
      : applyRoundPlan(base, plan)
    const rounds = existing ? [firstRound, ...state.rounds.slice(1)] : [firstRound]
    const { rules } = p.ctx
    const startedAt = new Date(startAt).toISOString()
    dispatch(
      scheduledRoundStarted({
        rounds: assignCourtsToMatches(
          rules,
          startRoundInRounds(rounds, 1, startedAt),
          state.courtCount,
          startedAt,
        ),
        scheduledStart: '',
      }),
    )
  }

export const updatePredictedStarts =
  (scheduledRounds: Round[]): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    let changed = false
    const rounds = state.rounds.map((round, index) => {
      const scheduledRound = scheduledRounds[index]
      if (!scheduledRound) return round
      const matchesChanged = round.matches.some(
        (match, matchIndex) =>
          match.predictedStart !== scheduledRound.matches[matchIndex]?.predictedStart,
      )
      if (!matchesChanged && round.predictedStart === scheduledRound.predictedStart) return round
      changed = true
      return {
        ...round,
        predictedStart: scheduledRound.predictedStart,
        matches: round.matches.map((match, matchIndex) => ({
          ...match,
          predictedStart: scheduledRound.matches[matchIndex]?.predictedStart,
        })),
      }
    })
    if (changed) dispatch(predictedStartsUpdated(rounds))
  }

export const getScheduledRounds = (snapshot: TournamentSnapshot, scheduledStart: string): Round[] =>
  calculateExpectedMatchStarts(
    snapshot.rounds,
    snapshot.courtCount,
    snapshot.expectedDurationMinutes,
    snapshot.breakBetweenMatchesMinutes,
    scheduledStart,
    getMatchesPerRound(snapshot),
  )
