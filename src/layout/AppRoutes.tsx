import { useCallback, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { LocalMasterConfig } from '../liveSharing'
import { t } from '../i18n'
import { downloadTournament } from '../tournamentExport'
import { parseTournamentSnapshot } from '../tournamentSnapshot'
import { getRoundMatchResult, isUnknownParticipantId } from '../tournament'
import { getParticipantSide } from '../domain/participants'
import {
  selectCanAddParticipants,
  selectCanChangeSeeding,
  selectCourtCount,
  selectIsSeedingRandom,
  selectActivePhaseId,
  selectPhases,
  selectEvaluationContext,
  selectParticipantNameById,
  selectParticipantOrderByRound,
  selectParticipantsAreTeams,
  selectPlayers,
  selectRounds,
  selectScheduledRounds,
  selectSortedParticipants,
  selectStandingsBeforeRounds,
} from '../tournamentSelectors'
import { replaceTournamentWithImport } from '../tournamentCommands'
import { addTournament, switchTournament } from '../storage'
import type { TournamentSnapshot } from '../tournamentTypes'
import { useAppDispatch, useAppSelector, useAppStore } from '../storeHooks'
import { DocumentationPage } from '../pages/documentation/DocumentationPage'
import { RankingsPage } from '../pages/rankings/RankingsPage'
import { RegistrationPage } from '../pages/registration/RegistrationPage'
import { RoundsPage } from '../pages/rounds/RoundsPage'
import { SettingsPage } from '../pages/settings/SettingsPage'
import { StoredSettingsPage } from '../pages/settings/StoredSettingsPage'
import { SharePage } from '../pages/share/SharePage'
import { TournamentsPage } from '../pages/tournaments/TournamentsPage'

export type AppRoutesProps = {
  localMaster: LocalMasterConfig | null
  readOnly: boolean
  onAdd: () => void
  onDeleteAll: () => void
  onKeyboardMoveActiveChange: (active: boolean) => void
}

export function AppRoutes({
  localMaster,
  readOnly,
  onAdd,
  onDeleteAll,
  onKeyboardMoveActiveChange,
}: AppRoutesProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [sort, setSort] = useState('position')
  // The official order (position 1 first) is ascending by position.
  const [desc, setDesc] = useState(false)
  const players = useAppSelector(selectPlayers)
  const participantNames = useAppSelector(selectParticipantNameById)
  const rounds = useAppSelector(selectRounds)
  const scheduledRounds = useAppSelector(selectScheduledRounds)
  const participantOrderByRound = useAppSelector(selectParticipantOrderByRound)
  const ctx = useAppSelector(selectEvaluationContext)
  const phases = useAppSelector(selectPhases)
  const isSeedingRandom = useAppSelector(selectIsSeedingRandom)
  const canChangeSeeding = useAppSelector(selectCanChangeSeeding)
  const canAddParticipants = useAppSelector(selectCanAddParticipants)
  const activePhaseId = useAppSelector(selectActivePhaseId)
  const [chosenPhaseId, setChosenPhaseId] = useState<string | null>(null)
  const chosenPhase = phases.find((phase) => phase.id === chosenPhaseId)
  const phaseId = chosenPhase?.id ?? activePhaseId
  const courtCount = useAppSelector(selectCourtCount)
  const participantsAreTeams = useAppSelector(selectParticipantsAreTeams)
  const standingsBeforeRounds = useAppSelector(selectStandingsBeforeRounds)
  const sorted = useAppSelector((state) => selectSortedParticipants(state, phaseId, sort, desc))
  const participantLabel = participantsAreTeams ? t('teams') : t('players')

  const name = useCallback(
    (id: string) =>
      isUnknownParticipantId(id) ? t('notYetKnown') : participantNames.get(id) || t('unknown'),
    [participantNames],
  )
  const record = useCallback(
    (roundIndex: number, id: string) => {
      const player = standingsBeforeRounds[roundIndex]?.find((item) => item.id === id)
      if (!player) {
        return '—'
      }

      const round = rounds[roundIndex]
      const match = round?.matches.find((item) => getParticipantSide(item, id))
      const result = match ? getRoundMatchResult(ctx, round, match) : null
      const isBye = round?.bye === id || Boolean(round?.rest?.includes(id))
      const won =
        isBye || Boolean(match && result && result.outcome === getParticipantSide(match, id))
      const nextWins = won ? player.wins + 1 : player.wins
      // A draw is not a win: the number of wins stays, the match still counts as played.
      return result || isBye ? `${player.wins} → ${nextWins}` : String(player.wins)
    },
    [ctx, rounds, standingsBeforeRounds],
  )
  const toggleSort = useCallback(
    (key: string) => {
      if (sort === key) {
        setDesc((value) => !value)
      } else {
        setSort(key)
        // Names and positions start ascending, numbers with the most first.
        setDesc(key !== 'name' && key !== 'position')
      }
    },
    [sort],
  )
  const exportTournament = useCallback(
    () => downloadTournament(store.getState().tournament),
    [store],
  )
  const parseImport = useCallback(async (file: File) => {
    try {
      return parseTournamentSnapshot(JSON.parse(await file.text()))
    } catch (error) {
      console.error('The import file could not be read:', error)
      return null
    }
  }, [])
  const importAsNew = useCallback((snapshot: TournamentSnapshot) => addTournament(snapshot), [])
  const replaceCurrent = useCallback(
    (snapshot: TournamentSnapshot) => dispatch(replaceTournamentWithImport(snapshot)),
    [dispatch],
  )

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/table" replace />} />
      <Route path="/participants" element={<Navigate to="/table" replace />} />
      <Route
        path="/table"
        element={
          <RankingsPage
            sorted={sorted}
            players={players}
            defaultCourtCount={courtCount}
            ctx={ctx}
            participantLabel={participantLabel}
            phases={phases}
            phaseId={phaseId}
            onPhaseChange={setChosenPhaseId}
            rounds={scheduledRounds}
            name={name}
            sort={sort}
            toggleSort={toggleSort}
            desc={desc}
            onAdd={onAdd}
            canSeed={!readOnly && phaseId === phases[0]?.id && canChangeSeeding && !isSeedingRandom}
            canAdd={canAddParticipants}
            readOnly={readOnly}
          />
        }
      />
      <Route
        path="/share"
        element={
          localMaster ? (
            <SharePage viewerUrl={localMaster.viewerUrl} />
          ) : (
            <Navigate to="/table" replace />
          )
        }
      />
      <Route
        path="/registration"
        element={
          localMaster && !readOnly ? (
            <RegistrationPage session={localMaster} />
          ) : (
            <Navigate to="/table" replace />
          )
        }
      />
      {/* The players' page only exists for phones on the viewer address. */}
      <Route path="/player" element={<Navigate to="/table" replace />} />
      <Route
        path="/rounds"
        element={
          <RoundsPage
            rounds={scheduledRounds}
            players={players}
            participantOrderByRound={participantOrderByRound}
            name={name}
            record={record}
            defaultCourtCount={courtCount}
            ctx={ctx}
            onKeyboardMoveActiveChange={onKeyboardMoveActiveChange}
            readOnly={readOnly}
          />
        }
      />
      <Route
        path="/settings"
        element={
          readOnly ? (
            <Navigate to="/table" replace />
          ) : (
            <SettingsPage
              onExport={exportTournament}
              openActions={{
                parseImport,
                importAsNew,
                openTournament: switchTournament,
                replaceCurrent,
                onDeleteAll,
              }}
            />
          )
        }
      />
      <Route
        path="/tournaments/:id/settings"
        element={readOnly ? <Navigate to="/table" replace /> : <StoredSettingsPage />}
      />
      <Route
        path="/tournaments"
        element={readOnly ? <Navigate to="/table" replace /> : <TournamentsPage />}
      />
      <Route path="/docs" element={<DocumentationPage />} />
      <Route path="/docs/:slug" element={<DocumentationPage />} />
    </Routes>
  )
}
