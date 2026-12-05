import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { createElement, useState } from 'react'
import { PageTitle } from '../../shared/PageTitle'
import { PlayerHistoryDialog } from '../../shared/PlayerHistoryDialog'
import { PhaseTabs } from './PhaseTabs'
import { SeedingLockedNote } from './SeedingLockedNote'
import { RankingsActions } from './RankingsActions'
import { RankingsTable } from './RankingsTable'
import { useSeedMove } from './useSeedMove'
import { TeamMembersEditor } from './TeamMembersEditor'
import { getPhaseCapabilities } from '../../domain/phases/registry'
import { t } from '../../i18n'
import type { Participant, Phase, Round } from '../../tournamentTypes'
import type { EvaluationContext } from '../../tournament'
import { canHaveDraws } from '../../domain/scoring/draws'
import { rankingColumns, type RankingRow } from './columns'
import { phaseViews } from '../phaseViews/registry'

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
}

/** The ranking columns that apply to the shown phase and the scoring rules. */
const getVisibleColumns = ({ ctx, phase, phases, rounds, sorted }: ColumnInput) => {
  const drawsPossible =
    canHaveDraws(ctx.rules, { scoring: ctx.scoring, phases }, rounds) ||
    sorted.some((player) => player.draws > 0)
  const hasMembers = sorted.some((player) => player.members?.length)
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
        })),
  )
}

/** The shown phase and what depends on it: delete hint, standings view and panel attributes. */
const getPhaseInfo = (phases: Phase[], phaseId: string) => {
  const phase = phases.find((item) => item.id === phaseId)
  const manualRounds = phase ? getPhaseCapabilities(phase)?.manualRounds : false
  return {
    phase,
    blockedHint: t(manualRounds ? 'deleteBlockedManualHint' : 'deleteBlockedHint'),
    standingsView: phase && phaseViews[phase.mode]?.StandingsView,
    phaseNotStarted: Boolean(phase) && phase !== phases[0] && !phase?.startedAt,
    panelRole: phases.length >= 2 ? ('tabpanel' as const) : undefined,
    panelLabelledBy: phase ? `ranking-phase-tab-${phase.id}` : undefined,
  }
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
  const [historyPlayer, setHistoryPlayer] = useState<Participant | null>(null)
  const [membersTeam, setMembersTeam] = useState<Participant | null>(null)
  const seedMove = useSeedMove(players, canSeed && !readOnly)
  const pickedName = players.find((item) => item.id === seedMove.pickedId)?.name ?? ''
  const { phase, blockedHint, standingsView, phaseNotStarted, panelRole, panelLabelledBy } =
    getPhaseInfo(phases, phaseId)
  const columns = getVisibleColumns({ ctx, phase, phases, rounds, sorted })
  const hasDuplicateNames = hasDuplicateParticipantNames(sorted)
  return (
    <>
      <PageTitle title={t('table')}>
        {!readOnly && (
          <RankingsActions
            canSeed={canSeed}
            canAdd={canAdd}
            participantLabel={participantLabel}
            editing={editing}
            onEditingChange={setEditing}
            onAdd={onAdd}
          />
        )}
      </PageTitle>
      <div className={classNames(sharedStyles, styles, 'section-head ranking-participants-head')}>
        <h2>{participantLabel === t('teams') ? t('allTeams') : t('all')}</h2>
        <span>
          {sorted.length} {t('registered')}
        </span>
      </div>
      <SeedingLockedNote visible={!canAdd && !readOnly} />
      {hasDuplicateNames && (
        <p className={classNames(sharedStyles, styles, 'duplicate-warning')} role="alert">
          {t('duplicateWarning')}
        </p>
      )}
      {phases.length >= 2 && (
        <PhaseTabs phases={phases} phaseId={phaseId} onPhaseChange={onPhaseChange} />
      )}
      {phaseNotStarted && (
        <p className={classNames(sharedStyles, styles, 'setting-status')}>
          {t('phasesNotStarted')}
        </p>
      )}
      <div
        className={classNames(sharedStyles, styles, 'table-wrap')}
        role={panelRole}
        id="ranking-phase-panel"
        aria-labelledby={panelLabelledBy}
      >
        {standingsView && phase ? (
          createElement(standingsView, { phaseId: phase.id })
        ) : (
          <RankingsTable
            sorted={sorted}
            columns={columns}
            rounds={rounds}
            participantLabel={participantLabel}
            sort={sort}
            desc={desc}
            toggleSort={toggleSort}
            canSeed={canSeed}
            seedMove={seedMove}
            pickedName={pickedName}
            editing={editing}
            readOnly={readOnly}
            blockedHint={blockedHint}
            onShowHistory={setHistoryPlayer}
            onOpenMembers={setMembersTeam}
          />
        )}
      </div>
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
