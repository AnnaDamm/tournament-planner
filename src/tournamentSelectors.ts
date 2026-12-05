import { createSelector } from '@reduxjs/toolkit'
import type { RootState } from './store'
import {
  calculateExpectedMatchStarts,
  calculateStandingsBeforeRounds,
  createEvaluationContext,
  getCurrentRoundNumber,
  getRankingParticipants,
  getRoundMatchResult,
  getRunningMatchIdsByRound,
  isUnknownParticipantId,
} from './tournament'
import { canCreateRound, getActivePhase, getStartablePhase } from './domain/phases/phaseState'
import {
  canAddParticipants,
  canChangeFirstPhaseSeeding,
  canDeleteParticipantNow,
  hasRandomSeeding,
} from './domain/phases/firstPhaseSeeding'
import { getCheckInCounts, isCheckInOpen } from './domain/checkIn'
import { getSportLock } from './domain/sports/lock'
import { getMatchParticipantIds } from './domain/participants'
import { getMatchesPerRound } from './domain/teams/draw'
import { getPhaseScope } from './domain/phases/scope'
import {
  createParticipantOrderCache,
  getParticipantOrdersByRound,
} from './domain/ranking/participantOrder'
import { rankingColumns } from './pages/rankings/columns'
import { sortStats, type SortValue } from './tournamentStats'
import type { TournamentSettings } from './tournamentTypes'
import { areSettingsEqual, pickTournamentSettings } from './domain/settings'

/** Sort values of the ranking columns that are not fields of the ranking row. */
const columnSortValues: Record<string, SortValue> = Object.fromEntries(
  rankingColumns.flatMap((column) => (column.sortValue ? [[column.id, column.sortValue]] : [])),
)

export const selectTournamentSnapshot = (state: RootState) => state.tournament
export const selectCanChangeSeeding = (state: RootState) =>
  canChangeFirstPhaseSeeding(state.tournament)
export const selectCanAddParticipants = (state: RootState) => canAddParticipants(state.tournament)
export const selectIsSeedingRandom = (state: RootState) => hasRandomSeeding(state.tournament)
export const selectCanDeleteParticipant = (state: RootState, id: string) =>
  canDeleteParticipantNow(state.tournament, id)
export const selectIsCheckInOpen = (state: RootState) => isCheckInOpen(state.tournament)
export const selectCheckedInCount = (state: RootState) =>
  getCheckInCounts(state.tournament.players).checkedIn
export const selectCheckInTotal = (state: RootState) =>
  getCheckInCounts(state.tournament.players).total
export const selectSportLock = (state: RootState) => getSportLock(state.tournament)
export const selectPlayers = (state: RootState) => state.tournament.players
export const selectRounds = (state: RootState) => state.tournament.rounds
export const selectTournamentName = (state: RootState) => state.tournament.tournamentName
export const selectParticipantType = (state: RootState) => state.tournament.participantType
export const selectCourtCount = (state: RootState) => state.tournament.courtCount
export const selectScoring = (state: RootState) => state.tournament.scoring
export const selectTieBreakers = (state: RootState) => state.tournament.tieBreakers
export const selectTeams = (state: RootState) => state.tournament.teams
/** Participants are teams; with new teams every round they are people ranked individually. */
export const selectParticipantsAreTeams = (state: RootState) =>
  state.tournament.participantType === 'teams' && state.tournament.teams.mode !== 'drawEachRound'
export const selectPhases = (state: RootState) => state.tournament.phases
export const selectDefaultWinningGames = (state: RootState) =>
  state.tournament.scoring.format.winningGames
export const selectDefaultSetPoints = (state: RootState) =>
  state.tournament.scoring.format.gamePoints ?? 21

export const selectEvaluationContext = createSelector(
  [selectScoring, selectTieBreakers, selectPhases],
  (scoring, tieBreakers, phases) => createEvaluationContext({ scoring, tieBreakers, phases }),
)
export const selectExpectedDurationMinutes = (state: RootState) =>
  state.tournament.expectedDurationMinutes
export const selectBreakBetweenMatchesMinutes = (state: RootState) =>
  state.tournament.breakBetweenMatchesMinutes
export const selectScheduledStart = (state: RootState) => state.tournament.scheduledStart

// Stays the same object while the settings are unchanged, although other parts of the tournament
// (results) change all the time.
export const selectTournamentSettings = createSelector(
  [(state: RootState) => state.tournament],
  (tournament): TournamentSettings => pickTournamentSettings(tournament),
  { memoizeOptions: { resultEqualityCheck: areSettingsEqual } },
)

export const selectActivePhaseId = createSelector(
  [selectPlayers, selectRounds, selectScoring, selectTieBreakers, selectPhases],
  (players, rounds, scoring, tieBreakers, phases) =>
    getActivePhase({ players, rounds, scoring, tieBreakers, phases }).id,
)

/** The tournament parts the phase computations work on. */
const selectSnapshotParts = createSelector(
  [selectPlayers, selectRounds, selectScoring, selectTieBreakers, selectPhases],
  (players, rounds, scoring, tieBreakers, phases) => ({
    players,
    rounds,
    scoring,
    tieBreakers,
    phases,
  }),
)

/** Entrants, rounds and evaluation context of one phase (the first phase covers everybody). */
export const selectPhaseScope = createSelector(
  [selectSnapshotParts, (_state: RootState, phaseId: string) => phaseId],
  (parts, phaseId) => getPhaseScope(parts, phaseId),
)

/** False when the active phase has planned all its rounds. */
export const selectCanCreateRound = createSelector(
  [selectPlayers, selectRounds, selectScoring, selectTieBreakers, selectPhases],
  (players, rounds, scoring, tieBreakers, phases) =>
    canCreateRound({ players, rounds, scoring, tieBreakers, phases }),
)

/** The next phase when "Start next phase" is possible right now. */
export const selectStartablePhase = createSelector(
  [selectPlayers, selectRounds, selectScoring, selectTieBreakers, selectPhases],
  (players, rounds, scoring, tieBreakers, phases) =>
    getStartablePhase({ players, rounds, scoring, tieBreakers, phases }),
)

type PhaseSnapshotParts = Parameters<typeof getPhaseScope>[0]

/** Runs a per-phase computation and returns its results in the order of the flat round list. */
const mapRoundsByPhase = <T>(
  parts: PhaseSnapshotParts,
  compute: (scope: ReturnType<typeof getPhaseScope>) => T[],
): T[] => {
  const byNumber = new Map<number, T>()
  parts.phases.forEach((phase) => {
    const scope = getPhaseScope(parts, phase.id)
    const values = compute(scope)
    scope.rounds.forEach((round, index) => byNumber.set(round.number, values[index]))
  })
  // Rounds of an unknown phase are evaluated like rounds of the first phase.
  const known = new Set(parts.phases.map((phase) => phase.id))
  const orphans = parts.rounds.filter((round) => !known.has(round.phaseId))
  if (orphans.length > 0 && parts.phases[0]) {
    const scope = { ...getPhaseScope(parts, parts.phases[0].id), rounds: orphans }
    const values = compute(scope)
    orphans.forEach((round, index) => byNumber.set(round.number, values[index]))
  }
  return parts.rounds.map((round) => byNumber.get(round.number) as T)
}

export const selectStandingsBeforeRounds = createSelector(
  [selectPlayers, selectRounds, selectScoring, selectTieBreakers, selectPhases],
  (players, rounds, scoring, tieBreakers, phases) =>
    mapRoundsByPhase({ players, rounds, scoring, tieBreakers, phases }, (scope) =>
      calculateStandingsBeforeRounds(scope.entrants, scope.rounds, scope.ctx),
    ),
)

export const selectRankingStats = createSelector([selectPhaseScope], (scope) =>
  getRankingParticipants(scope.entrants, scope.rounds, scope.ctx).map((player) => ({
    ...player,
    played: player.wins + player.draws + player.losses,
    diff: player.scored - player.conceded,
    points: player.scored,
    tieBreakerValues: Object.fromEntries(
      scope.ctx.tieBreakers.map((id, index) => [id, player.tieBreakValues[index]]),
    ),
  })),
)

const participantOrderCache = createParticipantOrderCache()

export const selectParticipantOrderByRound = createSelector(
  [selectPlayers, selectRounds, selectScoring, selectTieBreakers, selectPhases],
  (players, rounds, scoring, tieBreakers, phases) =>
    mapRoundsByPhase({ players, rounds, scoring, tieBreakers, phases }, (scope) =>
      getParticipantOrdersByRound(scope, participantOrderCache, scope.phase?.id ?? ''),
    ),
)

export const selectSortedParticipants = createSelector(
  [
    selectRankingStats,
    selectPhaseScope,
    (_state: RootState, _phaseId: string, sort: string) => sort,
    (_state: RootState, _phaseId: string, _sort: string, desc: boolean) => desc,
  ],
  (stats, scope, sort, desc) => {
    const started = scope.rounds.some((round) => round.startedAt)
    const positions = new Map(
      (started ? sortStats(stats, 'position', true) : stats).map((player, index) => [
        player.id,
        index + 1,
      ]),
    )

    return (started ? sortStats(stats, sort, desc, columnSortValues) : stats).map((player) => ({
      ...player,
      position: positions.get(player.id) ?? 0,
    }))
  },
)

const selectScheduleTiming = createSelector(
  [selectExpectedDurationMinutes, selectBreakBetweenMatchesMinutes, selectScheduledStart],
  (durationMinutes, breakMinutes, scheduledStart) => ({
    durationMinutes,
    breakMinutes,
    scheduledStart,
  }),
)

const selectMatchesPerRound = createSelector(
  [selectPlayers, selectParticipantType, selectTeams],
  (players, participantType, teams) => getMatchesPerRound({ players, participantType, teams }),
)

export const selectScheduledRounds = createSelector(
  [selectRounds, selectCourtCount, selectScheduleTiming, selectMatchesPerRound],
  (rounds, courtCount, timing, matchesPerRound) => {
    const scheduledRounds = calculateExpectedMatchStarts(
      rounds,
      courtCount,
      timing.durationMinutes,
      timing.breakMinutes,
      timing.scheduledStart,
      matchesPerRound,
    )

    return scheduledRounds.map((scheduledRound, roundIndex) => {
      const currentRound = rounds[roundIndex]
      if (!currentRound || currentRound === scheduledRound) {
        return scheduledRound
      }

      const matches = scheduledRound.matches.map((scheduledMatch, matchIndex) => {
        const currentMatch = currentRound.matches[matchIndex]
        return currentMatch?.predictedStart === scheduledMatch.predictedStart
          ? currentMatch
          : scheduledMatch
      })
      const matchesUnchanged = matches.every(
        (match, matchIndex) => match === currentRound.matches[matchIndex],
      )
      return matchesUnchanged && currentRound.predictedStart === scheduledRound.predictedStart
        ? currentRound
        : { ...scheduledRound, matches }
    })
  },
)

export const selectParticipantNames = createSelector([selectPlayers], (players) =>
  players.map((player) => player.name),
)

export const selectParticipantTargets = createSelector([selectPlayers], (players) =>
  players.map((player) => ({
    participantName: player.name,
    participantId: player.id,
  })),
)

export const selectNextMatchTargets = createSelector(
  [selectPlayers, selectRounds, selectCourtCount, selectEvaluationContext],
  (players, rounds, courtCount, ctx) => {
    const runningMatchIds = new Set(
      [...getRunningMatchIdsByRound(ctx.rules, rounds, courtCount).values()].flatMap((ids) => [
        ...ids,
      ]),
    )
    const targetsByParticipant = new Map(players.map((player) => [player.id, [] as string[]]))

    const openMatches = rounds.flatMap((round) =>
      round.matches.filter(
        (match) => !getRoundMatchResult(ctx, round, match) && !runningMatchIds.has(match.id),
      ),
    )
    openMatches.forEach((match) => {
      getMatchParticipantIds(match).forEach((id) => targetsByParticipant.get(id)?.push(match.id))
    })

    return players.flatMap((player) =>
      (targetsByParticipant.get(player.id) ?? []).map((matchId) => ({
        participantName: player.name,
        matchId,
      })),
    )
  },
)

export const selectCurrentRoundNumber = createSelector(
  [selectRounds, selectCourtCount, selectEvaluationContext],
  (rounds, courtCount, ctx) => getCurrentRoundNumber(ctx.rules, rounds, courtCount),
)

export const selectRoundCount = createSelector([selectRounds], (rounds) => rounds.length)

/** Participant names by id; rebuilt only when the players change. */
export const selectParticipantNameById = createSelector(
  [selectPlayers],
  (players) => new Map(players.map((player) => [player.id, player.name])),
)

export const selectParticipantName = (state: RootState, id: string) => {
  if (isUnknownParticipantId(id)) {
    return undefined
  }
  return selectParticipantNameById(state).get(id)
}
