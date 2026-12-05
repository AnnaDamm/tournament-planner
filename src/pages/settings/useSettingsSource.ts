import { useMemo } from 'react'
import { getSportLock } from '../../domain/sports/lock'
import type { TournamentSettings, TournamentSnapshot } from '../../tournamentTypes'
import {
  selectPlayers,
  selectRounds,
  selectSportLock,
  selectTournamentSettings,
} from '../../tournamentSelectors'
import { useAppSelector } from '../../storeHooks'

/** A tournament that is only stored in the library, not open in the store. */
export type StoredSettingsTarget = {
  snapshot: TournamentSnapshot
  /** Stores the saved settings; returns false when they could not be stored. */
  onSave: (settings: TournamentSettings) => boolean
}

export const pickTournamentSettings = (snapshot: TournamentSnapshot): TournamentSettings => ({
  tournamentName: snapshot.tournamentName,
  participantType: snapshot.participantType,
  courtCount: snapshot.courtCount,
  expectedDurationMinutes: snapshot.expectedDurationMinutes,
  breakBetweenMatchesMinutes: snapshot.breakBetweenMatchesMinutes,
  scheduledStart: snapshot.scheduledStart,
  scoring: snapshot.scoring,
  tieBreakers: snapshot.tieBreakers,
  teams: snapshot.teams,
  phases: snapshot.phases,
})

/** The settings and what locks them: from the stored tournament, or else from the open one. */
export function useSettingsSource(stored: StoredSettingsTarget | undefined) {
  const openSettings = useAppSelector(selectTournamentSettings)
  const openPlayers = useAppSelector(selectPlayers)
  const openRounds = useAppSelector(selectRounds)
  const openSportLock = useAppSelector(selectSportLock)
  const snapshot = stored?.snapshot
  // Stable between renders, so an unchanged tournament is not mistaken for changed settings.
  const storedSource = useMemo(
    () =>
      snapshot && {
        settings: pickTournamentSettings(snapshot),
        players: snapshot.players,
        rounds: snapshot.rounds,
        sportLock: getSportLock(snapshot),
      },
    [snapshot],
  )
  return (
    storedSource ?? {
      settings: openSettings,
      players: openPlayers,
      rounds: openRounds,
      sportLock: openSportLock,
    }
  )
}
