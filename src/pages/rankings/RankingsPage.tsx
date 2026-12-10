import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useState } from 'react'
import { PageTitle } from '../../shared/PageTitle'
import { PlayerHistoryDialog } from '../../shared/PlayerHistoryDialog'
import { PhaseTabs } from './PhaseTabs'
import { RankingsActions } from './RankingsActions'
import { RankingsTable } from './RankingsTable'
import { useSeedMove } from './useSeedMove'
import { TeamMembersEditor } from './TeamMembersEditor'
import { t } from '../../i18n'
import type { Participant, Phase, Round } from '../../tournamentTypes'
import type { EvaluationContext } from '../../tournament'
import { canHaveDraws } from '../../domain/scoring/draws'
import { rankingColumns, type RankingRow } from './columns'
import { getPhaseInfo } from './phaseInfo'
import { PhasePanel } from './PhasePanel'
import { ParticipantsHeader } from './ParticipantsHeader'
import { AutoStartNotice } from '../../shared/AutoStartNotice'
import { getTableCsvRows } from './tableCsv'
import { downloadCsv } from '../../csvDownload'
import { useTerm } from '../../i18n/useTerm'
import { useAppSelector } from '../../storeHooks'
import { selectHasPhaseStarted, selectTournamentName } from '../../tournamentSelectors'

export type Stat = RankingRow

type Props = {
  sorted: Stat[]
  players: Participant[]
  defaultCourtCount: number
  ctx: EvaluationContext
  participantLabel: string
  phases: Phase[]
  phaseId: string
  onPhaseChange: (phaseId: string) => void
  rounds: Round[]
  name: (id: string) => string
  sort: string
  desc: boolean
  toggleSort: (key: string) => void
  onAdd: () => void
  canSeed: boolean
  /** False while a generated bracket or groups are running: new participants would not play. */
  canAdd: boolean
  readOnly?: boolean
}

type ColumnInput = {
  ctx: EvaluationContext
  phase: Phase | undefined
  phases: Phase[]
  rounds: Round[]
  sorted: Stat[]
  editing: boolean
}

/** The ranking columns that apply to the shown phase and the scoring rules. */
const getVisibleColumns = ({ ctx, phase, phases, rounds, sorted, editing }: ColumnInput) => {
  const drawsPossible =
    canHaveDraws(ctx.rules, { scoring: ctx.scoring, phases }, rounds) ||
    sorted.some((player) => player.draws > 0)
  const hasMembers = sorted.some((player) => player.members?.length)
  const hasRatings = sorted.some((player) => player.rating !== undefined)
  return rankingColumns.filter(
    (column) =>
      !column.visible ||
      (phase &&
        column.visible({
          rules: ctx.rules,
          tieBreakers: ctx.tieBreakers,
          phaseMode: phase.mode,
          drawsPossible,
          hasMembers,
          hasRatings,
          editing,
        })),
  )
}

const hasDuplicateParticipantNames = (participants: Participant[]) =>
  new Set(participants.map((participant) => participant.name.trim().toLocaleLowerCase())).size !==
  participants.length

export function RankingsPage({
  sorted,
  players,
  defaultCourtCount,
  ctx,
  participantLabel,
  phases,
  phaseId,
  onPhaseChange,
  rounds,
  name,
  sort,
  desc,
  toggleSort,
  onAdd,
  canSeed,
  canAdd,
  readOnly = false,
}: Props) {
  const [editing, setEditing] = useState(false)
  const term = useTerm()
  const tournamentName = useAppSelector(selectTournamentName)
  const sortable = useAppSelector((state) => selectHasPhaseStarted(state, phaseId))
  const [historyPlayer, setHistoryPlayer] = useState<Participant | null>(null)
  const [membersTeam, setMembersTeam] = useState<Participant | null>(null)
  const seedMove = useSeedMove(players, canSeed && !readOnly)
  const pickedName = players.find((item) => item.id === seedMove.pickedId)?.name ?? ''
  const phaseInfo = getPhaseInfo(phases, phaseId)
  const { phase, blockedHint, phaseNotStarted } = phaseInfo
  const columns = getVisibleColumns({
    ctx,
    phase,
    phases,
    rounds,
    sorted,
    editing: editing && !readOnly,
  })
  const hasStandings = Boolean(phaseInfo.standingsView && phase)
  const hasDuplicateNames = hasDuplicateParticipantNames(sorted)
  const onExport = () =>
    downloadCsv(
      tournamentName,
      'table',
      getTableCsvRows({ sorted, columns, participantLabel, term }),
    )
  const participantTable = (
    <RankingsTable
      sorted={sorted}
      columns={columns}
      participantLabel={participantLabel}
      sort={sort}
      desc={desc}
      toggleSort={toggleSort}
      sortable={sortable}
      canSeed={canSeed}
      seedMove={seedMove}
      pickedName={pickedName}
      editing={editing}
      readOnly={readOnly}
      blockedHint={blockedHint}
      onShowHistory={setHistoryPlayer}
      onOpenMembers={setMembersTeam}
    />
  )
  const participantsHeader = (
    <ParticipantsHeader
      participantLabel={participantLabel}
      count={sorted.length}
      showLockedNote={!readOnly}
      showCheckIn={!readOnly}
      hasDuplicateNames={hasDuplicateNames}
    />
  )
  return (
    <>
      <PageTitle title={t('table')}>
        {!readOnly && (
          <RankingsActions
            canSeed={canSeed}
            hasRatings={players.some((player) => player.rating !== undefined)}
            canAdd={canAdd}
            participantLabel={participantLabel}
            editing={editing}
            onEditingChange={setEditing}
            onAdd={onAdd}
            onExport={onExport}
          />
        )}
      </PageTitle>
      {!readOnly && <AutoStartNotice />}
      {!hasStandings && participantsHeader}
      {phases.length >= 2 && (
        <PhaseTabs phases={phases} phaseId={phaseId} onPhaseChange={onPhaseChange} />
      )}
      {phaseNotStarted && (
        <p className={classNames(sharedStyles, styles, 'setting-status')}>
          {t('phasesNotStarted')}
        </p>
      )}
      <PhasePanel
        phaseInfo={phaseInfo}
        participantsHeader={hasStandings ? participantsHeader : null}
        participantTable={participantTable}
      />
      <p className={classNames(sharedStyles, styles, 'sr-only')} aria-live="polite">
        {seedMove.announcement}
      </p>
      <TeamMembersEditor
        key={membersTeam?.id ?? 'none'}
        team={membersTeam}
        onClose={() => setMembersTeam(null)}
      />
      <PlayerHistoryDialog
        player={historyPlayer}
        players={players}
        rounds={rounds}
        defaultCourtCount={defaultCourtCount}
        ctx={ctx}
        name={name}
        onClose={() => setHistoryPlayer(null)}
      />
    </>
  )
}
