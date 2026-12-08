import {
  applyRoundPlan,
  buildPhaseContext,
  getActivePhase,
  startFirstPhase,
} from '../domain/phases/phaseState'
import { selfReportAfterImport, withSelfReport } from '../domain/selfReport/section'
import { getMatchesPerRound } from '../domain/teams/draw'
import { getAutoDrawnPlayers } from '../domain/teams/drawPermissions'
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
import { runInLatestUndoStep, undoCheckpointed } from '../undoHistory'
import { withdrawNotCheckedIn } from './checkIn'
import type { RoundPlan } from '../domain/phases/types'
import { revokeRemovedParticipantDevices } from './selfReport'
import type { TournamentCommand } from './types'

export const deleteAllTournamentData = (): TournamentCommand => (dispatch) => {
  dispatch(undoCheckpointed({ kind: 'tournamentCleared' }))
  dispatch(tournamentCleared())
}

export const importTournamentSnapshot =
  (snapshot: TournamentSnapshot): TournamentCommand =>
  (dispatch, getState) => {
    const current = getState().tournament
    const imported = {
      ...snapshot,
      // An import replaces the content of the active tournament, not its identity.
      id: current.id,
      rounds: startReadyRounds(
        createEvaluationContext(snapshot).rules,
        snapshot.rounds,
        snapshot.courtCount,
      ),
    }
    const selfReport = selfReportAfterImport(current, snapshot)
    dispatch(snapshotImported(withSelfReport(imported, selfReport)))
    // The file of this tournament may no longer have a participant with a phone.
    dispatch(revokeRemovedParticipantDevices())
  }

/** The import of a file by the user; live sync uses importTournamentSnapshot without undo. */
export const replaceTournamentWithImport =
  (snapshot: TournamentSnapshot): TournamentCommand =>
  (dispatch) => {
    dispatch(undoCheckpointed({ kind: 'snapshotImported' }))
    dispatch(importTournamentSnapshot(snapshot))
  }

/** A round that has matches keeps them with its bye and people sitting out; only the
 * standings come from the new plan. */
const planFirstRound = (existing: Round | undefined, base: Round, plan: RoundPlan): Round => {
  if (!existing) {
    return applyRoundPlan(base, plan)
  }
  if (existing.matches.length) {
    return { ...existing, standings: plan.standings }
  }
  return applyRoundPlan(existing, plan)
}

/** Whether the scheduled start has anything to start: two active participants, nothing started. */
const canStartScheduledRound = (state: TournamentSnapshot) =>
  state.players.filter((player) => !player.withdrawn).length >= 2 &&
  !state.rounds.some((round) => round.startedAt)

export const startScheduledRound =
  (startAt: number): TournamentCommand =>
  (dispatch, getState) => {
    if (!canStartScheduledRound(getState().tournament)) {
      return
    }
    // Not checked-in participants leave before teams are drawn or a bracket is built; the start
    // then belongs to the same undo step. Nobody leaves when fewer than two would stay.
    if (withdrawNotCheckedIn(dispatch, getState)) {
      runInLatestUndoStep(dispatch, () => dispatch(startPlannedRound(startAt)))
      return
    }
    dispatch(startPlannedRound(startAt))
  }

const startPlannedRound =
  (startAt: number): TournamentCommand =>
  (dispatch, getState) => {
    // "Draw once" teams are drawn before the first round or a bracket is built.
    const drawn = getAutoDrawnPlayers(getState().tournament)
    if (drawn) {
      dispatch(teamsDrawn({ players: drawn, rounds: getState().tournament.rounds }))
      dispatch(revokeRemovedParticipantDevices())
    }
    const state = getState().tournament
    if (
      state.players.filter((player) => !player.withdrawn).length < 2 ||
      state.rounds.some((round) => round.startedAt)
    ) {
      return
    }

    // A bracket is created completely when the tournament starts.
    const bracket = startFirstPhase(state)
    const phase = getActivePhase(bracket)
    const mode = getPhaseMode(phase.mode)
    const p = buildPhaseContext(bracket, phase.id)
    if (!mode || !p) {
      return
    }
    const existing = bracket.rounds[0]
    const base: Round = existing ?? {
      number: 1,
      phaseId: phase.id,
      bye: null,
      format: phase.format ?? state.scoring.format,
      courtCount: state.courtCount,
      matches: [],
    }
    const plan = mode.planRound(p, base)
    const firstRound = planFirstRound(existing, base, plan)
    const rounds = existing ? [firstRound, ...bracket.rounds.slice(1)] : [firstRound]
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
      if (!scheduledRound) {
        return round
      }
      const matchesChanged = round.matches.some(
        (match, matchIndex) =>
          match.predictedStart !== scheduledRound.matches[matchIndex]?.predictedStart,
      )
      if (!matchesChanged && round.predictedStart === scheduledRound.predictedStart) {
        return round
      }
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
    if (changed) {
      dispatch(predictedStartsUpdated(rounds))
    }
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
