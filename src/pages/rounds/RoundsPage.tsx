import styles from './RoundsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Plus, Trophy } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { memo, useMemo } from 'react'
import { PageTitle } from '../../shared/PageTitle'
import { AutoStartNotice } from '../../shared/AutoStartNotice'
import { RoundSection } from './RoundSection'
import { RoundList } from './RoundList'
import { RoundListActions } from './RoundListActions'
import { RoundDialogs } from './RoundDialogs'
import { CheckInStartPrompt } from './CheckInStartPrompt'
import { PhasesPanel } from './phases/PhasesPanel'
import { RoundsExportButton } from './RoundsExportButton'
import { RoundsRegistrationButton } from './RoundsRegistrationButton'
import { useCheckInStart } from './useCheckInStart'
import { RoundActionsContext, type RoundActions } from './RoundActionsContext'
import { buildRoundListItems } from './roundListItems'
import { useBlockedMatchUpdates } from './useBlockedMatchUpdates'
import { useKeyboardMove } from './useKeyboardMove'
import { usePresenterLayout } from './usePresenterLayout'
import { useRoundDialogs } from './useRoundDialogs'
import { useRunningRounds } from './useRunningRounds'
import { t } from '../../i18n'
import { getPhaseCapabilities } from '../../domain/phases/registry'
import { getRestsByRound } from '../../domain/phases/phaseState'
import { getRoundProgress } from '../../domain/phases/roundProgress'
import { noCapabilities } from '../../domain/phases/types'
import { getRoundCapabilities } from '../../domain/teams/lineups'
import { phaseViews } from '../phaseViews/registry'
import type { Participant, Round } from '../../tournamentTypes'
import type { EvaluationContext } from '../../tournament'
import { useIdleRunningMatchScroll } from '../../hooks/useIdleRunningMatchScroll'
import {
  deleteRound,
  fillUnknown,
  reroll,
  rerollByeCommand,
  startFirstPhase,
  startRound,
  swapPlayers,
} from '../../tournamentCommands'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import {
  selectActivePhaseId,
  selectPhases,
  selectTournamentSnapshot,
} from '../../tournamentSelectors'

type Props = {
  rounds: Round[]
  players: Participant[]
  participantOrderByRound: string[][]
  name: (id: string) => string
  record: (roundIndex: number, id: string) => string
  defaultCourtCount: number
  ctx: EvaluationContext
  onKeyboardMoveActiveChange: (active: boolean) => void
  readOnly?: boolean
}

const emptyRunningMatchIds = new Set<string>()

/** The label of every match by id (the id itself when a match has no label). */
const getMatchLabels = (rounds: Round[]) => {
  const labels = new Map<string, string>()
  for (const round of rounds) {
    for (const match of round.matches) {
      labels.set(match.id, match.label ?? match.id)
    }
  }
  return labels
}

export const RoundsPage = memo(function RoundsPage({
  rounds,
  players,
  participantOrderByRound,
  name,
  record,
  defaultCourtCount,
  ctx,
  onKeyboardMoveActiveChange,
  readOnly = false,
}: Props) {
  const dispatch = useAppDispatch()
  const [searchParams] = useSearchParams()
  const presenterMode = readOnly && searchParams.get('focus') === '1'
  const { notice, matchResetKeys, handleUpdate, handleMatchBlur } = useBlockedMatchUpdates()
  const dialogs = useRoundDialogs(players, rounds)
  const checkInStart = useCheckInStart()
  const { requestStart } = checkInStart
  const { keyboardMove, handleKeyboardSwap } = useKeyboardMove(onKeyboardMoveActiveChange)
  const phases = useAppSelector(selectPhases)
  const activePhaseId = useAppSelector(selectActivePhaseId)
  const capabilitiesByPhase = useMemo(
    () => new Map(phases.map((phase) => [phase.id, getPhaseCapabilities(phase) ?? noCapabilities])),
    [phases],
  )
  const snapshot = useAppSelector(selectTournamentSnapshot)
  // Resting participants of modes without a bye (odd groups), derived from the rounds.
  const restsByRound = useMemo(() => getRestsByRound(phases, snapshot), [phases, snapshot])
  const progressByRound = useMemo(() => getRoundProgress(phases, rounds), [phases, rounds])
  const activeCapabilities = capabilitiesByPhase.get(activePhaseId) ?? noCapabilities
  const matchLabels = useMemo(() => getMatchLabels(rounds), [rounds])
  const {
    runningMatchIdsByRound,
    currentRoundNumber,
    firstRunningMatchId,
    firstRunningRoundIndex,
    lastRunningRoundIndex,
  } = useRunningRounds(rounds, ctx, defaultCourtCount)
  useIdleRunningMatchScroll(readOnly, firstRunningMatchId, presenterMode && rounds.length > 0)

  // Every callback below is stable (dispatch/setState only), so this value changes only with
  // the name/record lookups and the memoised sections do not re-render while typing.
  const actions = useMemo<RoundActions>(
    () => ({
      name,
      record,
      onPlayerClick: dialogs.handlePlayerClick,
      onCompare: dialogs.handleCompare,
      onUpdate: handleUpdate,
      onSettings: dialogs.handleSettings,
      onStart: (number) => requestStart(startRound(number)),
      onFillUnknown: (number) => dispatch(fillUnknown(number)),
      onReroll: (number) => dispatch(reroll(number)),
      onRerollBye: (number) => dispatch(rerollByeCommand(number)),
      onDelete: (number) => dispatch(deleteRound(number)),
      onSwapPlayers: (roundIndex, draggedId, targetId) =>
        dispatch(swapPlayers(roundIndex, draggedId, targetId)),
      onMatchSettings: dialogs.handleMatchSettings,
      onReport: dialogs.handleReport,
      onKeyboardSwap: handleKeyboardSwap,
    }),
    [
      dialogs.handleCompare,
      dialogs.handleMatchSettings,
      dialogs.handlePlayerClick,
      dialogs.handleReport,
      dialogs.handleSettings,
      dispatch,
      handleKeyboardSwap,
      handleUpdate,
      name,
      record,
      requestStart,
    ],
  )
  const renderedRounds = useMemo(
    () =>
      rounds.map((round, roundIndex) => (
        <RoundSection
          key={round.number}
          round={round}
          roundIndex={roundIndex}
          nextRoundStarted={Boolean(rounds[roundIndex + 1]?.startedAt)}
          canCalculatePairings={roundIndex === 0 || rounds[roundIndex - 1].matches.length > 0}
          capabilities={getRoundCapabilities(
            round,
            capabilitiesByPhase.get(round.phaseId) ??
              capabilitiesByPhase.get(phases[0]?.id ?? '') ??
              noCapabilities,
          )}
          rests={restsByRound.get(round.number)}
          matchLabels={matchLabels}
          participantOrder={participantOrderByRound[roundIndex] ?? []}
          currentRoundNumber={currentRoundNumber}
          runningMatchIds={runningMatchIdsByRound.get(round.number) ?? emptyRunningMatchIds}
          keyboardMove={keyboardMove}
          readOnly={readOnly}
          presenterMode={presenterMode}
          matchResetKeys={matchResetKeys}
          headingLevel={phases.length >= 2 ? 3 : 2}
          progress={progressByRound.get(round.number)}
        />
      )),
    [
      capabilitiesByPhase,
      restsByRound,
      currentRoundNumber,
      keyboardMove,
      matchLabels,
      participantOrderByRound,
      phases,
      presenterMode,
      progressByRound,
      readOnly,
      matchResetKeys,
      rounds,
      runningMatchIdsByRound,
    ],
  )
  const items = useMemo(
    () => buildRoundListItems(phases, rounds, renderedRounds),
    [phases, renderedRounds, rounds],
  )
  const startView = phases[0] && phaseViews[phases[0].mode]?.start
  const canStartFirstPhase =
    !readOnly &&
    startView &&
    rounds.length === 0 &&
    players.filter((player) => !player.withdrawn).length >= 2
  const layout = usePresenterLayout({
    items,
    rounds,
    ctx,
    presenterMode,
    readOnly,
    firstRunningRoundIndex,
    lastRunningRoundIndex,
  })

  return (
    <RoundActionsContext.Provider value={actions}>
      <PageTitle title={t('rounds')}>
        <div className={classNames(sharedStyles, styles, 'page-actions')}>
          <RoundsRegistrationButton readOnly={readOnly} />
          <RoundsExportButton readOnly={readOnly} />
        </div>
      </PageTitle>
      <output className={classNames(sharedStyles, styles, 'setting-status')} aria-live="polite">
        {notice}
      </output>
      {!readOnly && (
        <>
          <AutoStartNotice />
          <PhasesPanel players={players} rounds={rounds} />
        </>
      )}
      {rounds.length === 0 ? (
        <div className={classNames(sharedStyles, styles, 'empty')}>
          <Trophy size={30} aria-hidden="true" />
          <h2>{t('noRounds')}</h2>
          <p>{startView ? t(startView.helpKey) : t('firstRound')}</p>
          {canStartFirstPhase && (
            <button
              className={classNames(sharedStyles, styles, 'button primary')}
              onClick={() => requestStart(startFirstPhase())}
            >
              <Plus size={16} aria-hidden="true" /> {t(startView.labelKey)}
            </button>
          )}
        </div>
      ) : (
        <RoundList
          items={items}
          layout={layout}
          presenterMode={presenterMode}
          onBlur={handleMatchBlur}
        />
      )}
      <RoundListActions
        readOnly={readOnly}
        manualRounds={Boolean(activeCapabilities.manualRounds)}
        keyboardMoveActive={keyboardMove !== null}
      />
      <p className={classNames(sharedStyles, styles, 'sr-only')} aria-live="polite">
        {keyboardMove ? t('moveInstructions') : ''}
      </p>
      <CheckInStartPrompt checkInStart={checkInStart} />
      <RoundDialogs
        dialogs={dialogs}
        players={players}
        rounds={rounds}
        defaultCourtCount={defaultCourtCount}
        ctx={ctx}
        name={name}
        matchLabels={matchLabels}
        readOnly={readOnly}
      />
    </RoundActionsContext.Provider>
  )
})
