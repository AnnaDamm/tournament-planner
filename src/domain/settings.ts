import type { TournamentSettings } from './types'

/** The settings part of a tournament: the one list of fields that the settings page edits. */
export const pickTournamentSettings = (snapshot: TournamentSettings): TournamentSettings => ({
  tournamentName: snapshot.tournamentName,
  participantType: snapshot.participantType,
  courtCount: snapshot.courtCount,
  expectedDurationMinutes: snapshot.expectedDurationMinutes,
  breakBetweenMatchesMinutes: snapshot.breakBetweenMatchesMinutes,
  scheduledStart: snapshot.scheduledStart,
  autoWalkoverOnWithdrawal: snapshot.autoWalkoverOnWithdrawal,
  checkInBeforeStart: snapshot.checkInBeforeStart,
  ratingDirection: snapshot.ratingDirection,
  roundTimeLimitMinutes: snapshot.roundTimeLimitMinutes,
  selfReportingEnabled: snapshot.selfReportingEnabled,
  selfSignupEnabled: snapshot.selfSignupEnabled,
  selfSignupApproval: snapshot.selfSignupApproval,
  selfSignupAfterStart: snapshot.selfSignupAfterStart,
  reportOverdueMinutes: snapshot.reportOverdueMinutes,
  scoring: snapshot.scoring,
  tieBreakers: snapshot.tieBreakers,
  teams: snapshot.teams,
  phases: snapshot.phases,
})

/** Settings are equal when every field is the same object or value (state shares unchanged parts). */
export const areSettingsEqual = (first: TournamentSettings, second: TournamentSettings) =>
  Object.entries(first).every(([key, value]) =>
    Object.is(value, second[key as keyof TournamentSettings]),
  )
