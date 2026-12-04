import styles from './RoundsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Plus, Trophy } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { memo, useMemo } from 'react'
import { PageTitle } from '../../shared/PageTitle'
import { RoundSection } from './RoundSection'
import { RoundList } from './RoundList'
import { RoundListActions } from './RoundListActions'
import { RoundDialogs } from './RoundDialogs'
import { RoundActionsContext, type RoundActions } from './RoundActionsContext'
import { buildRoundListItems } from './roundListItems'
import { useBlockedMatchUpdates } from './useBlockedMatchUpdates'
import { useKeyboardMove } from './useKeyboardMove'
import { usePresenterLayout } from './usePresenterLayout'
import { useRoundDialogs } from './useRoundDialogs'
import { useRunningRounds } from './useRunningRounds'
import { t } from '../../i18n'
import { getPhaseCapabilities, getPhaseMode } from '../../domain/phases/registry'
import { buildPhaseContext } from '../../domain/phases/phaseState'
import type { RoundRest } from '../../domain/phases/types'
import { noCapabilities } from '../../domain/phases/types'
import { getRoundCapabilities } from '../../domain/teams/lineups'
import { phaseViews } from '../phaseViews/registry'
import type { Participant, Phase, Round, TournamentSnapshot } from '../../tournamentTypes'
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

const getRestsByRound = (phases: Phase[], snapshot: TournamentSnapshot) => {
  const result = new Map<number, RoundRest[]>()
  phases.forEach((phase) => {
    const mode = getPhaseMode(phase.mode)
    if (!mode?.getRoundRests) {
      return
    }
    const p = buildPhaseContext(snapshot, phase.id)
    if (!p) {
      return
    }
    for (const round of p.rounds) {
      result.set(round.number, mode.getRoundRests(p, round))
    }
  })
  return result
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
  const activeCapabilities = capabilitiesByPhase.get(activePhaseId) ?? noCapabilities
  const matchLabels = useMemo(
    () =>
      new Map(
        rounds.flatMap((round) =>
          round.matches.map((match) => [match.id, match.label ?? match.id]),
        ),
      ),
    [rounds],
  )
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
      onStart: (number) => dispatch(startRound(number)),
      onFillUnknown: (number) => dispatch(fillUnknown(number)),
      onReroll: (number) => dispatch(reroll(number)),
      onRerollBye: (number) => dispatch(rerollByeCommand(number)),
      onDelete: (number) => dispatch(deleteRound(number)),
      onSwapPlayers: (roundIndex, draggedId, targetId) =>
        dispatch(swapPlayers(roundIndex, draggedId, targetId)),
      onMatchSettings: dialogs.handleMatchSettings,
      onKeyboardSwap: handleKeyboardSwap,
    }),
    [
      dialogs.handleCompare,
      dialogs.handleMatchSettings,
      dialogs.handlePlayerClick,
      dialogs.handleSettings,
      dispatch,
      handleKeyboardSwap,
      handleUpdate,
      name,
      record,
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
          matchResetKeys={matchResetKeys}
          headingLevel={phases.length >= 2 ? 3 : 2}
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
      <PageTitle title={t('rounds')} />
      <output className={classNames(sharedStyles, styles, 'setting-status')} aria-live="polite">
        {notice}
      </output>
      {rounds.length === 0 ? (
        <div className={classNames(sharedStyles, styles, 'empty')}>
          <Trophy size={30} aria-hidden="true" />
          <h2>{t('noRounds')}</h2>
          <p>{startView ? t(startView.helpKey) : t('firstRound')}</p>
          {canStartFirstPhase && (
            <button
              className={classNames(sharedStyles, styles, 'button primary')}
              onClick={() => dispatch(startFirstPhase())}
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
