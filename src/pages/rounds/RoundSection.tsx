import styles from './RoundSection.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { CalendarClock, Clock } from 'lucide-react'
import { memo, useCallback, useMemo } from 'react'
import { MatchRow } from './MatchRow'
import { RoundBye } from './RoundBye'
import { RoundMatchesHeader } from './RoundMatchesHeader'
import { RoundActions } from './RoundActions'
import { t, tf } from '../../i18n'
import { isUnknownParticipantId } from '../../domain/ids'
import type { PhaseCapabilities, RoundRest } from '../../domain/phases/types'
import { getMatchFormat, isRoundComplete, sortMatchesByParticipantOrder } from '../../tournament'
import { selectEvaluationContext } from '../../tournamentSelectors'
import { useAppSelector } from '../../storeHooks'
import type { Match, Round } from '../../tournamentTypes'

type Props = {
  round: Round
  roundIndex: number
  nextRoundStarted: boolean
  canCalculatePairings: boolean
  capabilities: PhaseCapabilities
  /** Participants without a match that are no bye (for example in odd groups). */
  rests?: RoundRest[]
  matchLabels: ReadonlyMap<string, string>
  participantOrder: string[]
  currentRoundNumber: number | undefined
  runningMatchIds: Set<string>
  name: (id: string) => string
  record: (roundIndex: number, id: string) => string
  onPlayerClick: (id: string) => void
  onCompare: (firstId: string, secondId: string, roundIndex: number) => void
  onUpdate: (roundIndex: number, match: Match) => void
  onSettings: (roundNumber: number) => void
  onStart: (roundNumber: number) => void
  onFillUnknown: (roundNumber: number) => void
  onReroll: (roundNumber: number) => void
  onRerollBye: (roundNumber: number) => void
  onDelete: (roundNumber: number) => void
  onSwapPlayers: (roundIndex: number, draggedId: string, targetId: string) => void
  onMatchSettings: (roundNumber: number, matchId: string) => void
  keyboardMove: { roundIndex: number; participantId: string } | null
  onKeyboardSwap: (roundIndex: number, participantId: string) => void
  readOnly: boolean
  /** Bumped to rebuild the score inputs of a match from the stored result. */
  matchResetKeys?: Record<string, number>
  /** 2 for a single phase; 3 below a phase heading. */
  headingLevel: 2 | 3
}

// oxlint-disable-next-line eslint/max-lines-per-function
export const RoundSection = memo(function RoundSection({
  round,
  roundIndex,
  nextRoundStarted,
  canCalculatePairings,
  capabilities,
  rests,
  matchLabels,
  participantOrder,
  currentRoundNumber,
  runningMatchIds,
  name,
  record,
  onPlayerClick,
  onCompare,
  onUpdate,
  onSettings,
  onStart,
  onFillUnknown,
  onReroll,
  onRerollBye,
  onDelete,
  onSwapPlayers,
  onMatchSettings,
  keyboardMove,
  onKeyboardSwap,
  readOnly,
  matchResetKeys,
  headingLevel,
}: Props) {
  const Heading = `h${headingLevel}` as 'h2' | 'h3'
  const { rules } = useAppSelector(selectEvaluationContext)
  const canReorderBye =
    capabilities.swapParticipants &&
    !readOnly &&
    !nextRoundStarted &&
    !isRoundComplete(rules, round)
  const isCurrentRound = runningMatchIds.size > 0
  const keyboardMoveActive = keyboardMove !== null
  const isKeyboardMoveRound = keyboardMove?.roundIndex === roundIndex
  const selectedParticipantId = isKeyboardMoveRound ? keyboardMove.participantId : null
  const orderedMatches = useMemo(
    () => sortMatchesByParticipantOrder(round.matches, participantOrder),
    [participantOrder, round.matches],
  )
  const maxSetCount = Math.max(
    rules.getMaxGameCount(round.format),
    ...round.matches.map((match) => rules.getMaxGameCount(getMatchFormat(round, match))),
  )
  const setCount = readOnly
    ? Math.max(
        1,
        ...orderedMatches.map((match) =>
          rules.getVisibleGameCount(match, getMatchFormat(round, match)),
        ),
      )
    : maxSetCount
  const getRecord = useCallback((id: string) => record(roundIndex, id), [record, roundIndex])
  const handleCompare = useCallback(
    (firstId: string, secondId: string) => onCompare(firstId, secondId, roundIndex),
    [onCompare, roundIndex],
  )
  const handleUpdate = useCallback(
    (match: Match) => onUpdate(roundIndex, match),
    [onUpdate, roundIndex],
  )
  const handleSettings = useCallback(() => onSettings(round.number), [onSettings, round.number])
  const handleStart = useCallback(() => onStart(round.number), [onStart, round.number])
  const handleFillUnknown = useCallback(
    () => onFillUnknown(round.number),
    [onFillUnknown, round.number],
  )
  const handleReroll = useCallback(() => onReroll(round.number), [onReroll, round.number])
  const handleRerollBye = useCallback(() => onRerollBye(round.number), [onRerollBye, round.number])
  const handleDelete = useCallback(() => onDelete(round.number), [onDelete, round.number])
  const handleSwapPlayers = useCallback(
    (draggedId: string, targetId: string) => onSwapPlayers(roundIndex, draggedId, targetId),
    [onSwapPlayers, roundIndex],
  )
  const handleMatchSettings = useCallback(
    (matchId: string) => onMatchSettings(round.number, matchId),
    [onMatchSettings, round.number],
  )
  const handleKeyboardSwap = useCallback(
    (participantId: string) => onKeyboardSwap(roundIndex, participantId),
    [onKeyboardSwap, roundIndex],
  )

  return (
    <section
      className={classNames(
        sharedStyles,
        styles,
        `round-card ${isCurrentRound ? 'current-round' : ''}`,
      )}
      aria-labelledby={`round-${round.number}-title`}
      inert={keyboardMoveActive && !isKeyboardMoveRound}
    >
      <div className={classNames(sharedStyles, styles, 'round-head')}>
        <div className={classNames(sharedStyles, styles, 'round-head-main')}>
          <div className={classNames(sharedStyles, styles, 'round-head-copy')}>
            {round.number === currentRoundNumber && (
              <div className={classNames(sharedStyles, styles, 'current-round-label')}>
                {t('currentRound')}
              </div>
            )}
            <div className={classNames(sharedStyles, styles, 'round-title-line')}>
              <Heading id={`round-${round.number}-title`}>
                <span className={classNames(sharedStyles, styles, 'sr-only')}>
                  {t('round')} {round.number} –
                </span>
                {round.title && (
                  <span className={classNames(sharedStyles, styles, 'round-title')}>
                    {tf(round.title.key, round.title.params)}
                  </span>
                )}
              </Heading>
              <span className={classNames(sharedStyles, styles, 'round-kicker')}>
                <span aria-hidden="true">
                  {t('round')} {String(round.number).padStart(2, '0')}
                </span>
                {!round.notNeeded && (round.startedAt || round.predictedStart) && (
                  <time
                    className={classNames(sharedStyles, styles, 'round-started')}
                    dateTime={round.startedAt ?? round.predictedStart}
                    title={t(round.startedAt ? 'startedAt' : 'expectedStart')}
                  >
                    {round.startedAt ? (
                      <Clock size={12} aria-hidden="true" />
                    ) : (
                      <CalendarClock size={12} aria-hidden="true" />
                    )}{' '}
                    {formatStartTime(round.startedAt ?? round.predictedStart!)}
                  </time>
                )}
              </span>
            </div>
          </div>
          {round.rest?.length ? (
            <span className={classNames(sharedStyles, styles, 'bye-pill locked')}>
              {t('teamsResting')}: {round.rest.map(name).join(' & ')}
            </span>
          ) : null}
          {round.bye && (
            <RoundBye
              bye={round.bye}
              canReorder={canReorderBye}
              roundIndex={roundIndex}
              isSelected={selectedParticipantId === round.bye}
              selectedParticipantId={selectedParticipantId}
              keyboardMoveActive={keyboardMoveActive}
              name={name}
              record={getRecord(round.bye)}
              onPlayerClick={onPlayerClick}
              onKeyboardSwap={handleKeyboardSwap}
              onSwap={handleSwapPlayers}
            />
          )}
          {rests?.map((rest) => (
            <span
              key={rest.participantIds.join()}
              className={classNames(sharedStyles, styles, 'bye-pill')}
            >
              {tf(rest.labelKey, {
                ...rest.params,
                names: rest.participantIds.map(name).join(', '),
              })}
            </span>
          ))}
        </div>
        {!readOnly && !round.notNeeded && (
          <RoundActions
            round={round}
            canCalculatePairings={canCalculatePairings}
            capabilities={capabilities}
            onSettings={handleSettings}
            onStart={handleStart}
            onFillUnknown={handleFillUnknown}
            onReroll={handleReroll}
            onRerollBye={handleRerollBye}
            onDelete={handleDelete}
            keyboardMoveActive={keyboardMoveActive}
          />
        )}
      </div>
      {round.notNeeded ? (
        <div className={classNames(sharedStyles, styles, 'round-pairings-pending')}>
          <p>{t('doubleEliminationResetNotNeeded')}</p>
        </div>
      ) : round.matches.length === 0 ? (
        <div className={classNames(sharedStyles, styles, 'round-pairings-pending')}>
          <p>{t('pairingsPending')}</p>
        </div>
      ) : (
        <div className={classNames(sharedStyles, styles, 'matches')}>
          <RoundMatchesHeader setCount={setCount} />
          {orderedMatches.map((match, matchIndex) => (
            <MatchRow
              key={`${match.id}-${matchResetKeys?.[match.id] ?? 0}`}
              match={match}
              matchIndex={matchIndex}
              roundIndex={roundIndex}
              name={name}
              recordA={getRecord(match.a)}
              recordB={getRecord(match.b)}
              onPlayerClick={onPlayerClick}
              onCompare={handleCompare}
              onUpdate={handleUpdate}
              rules={rules}
              format={getMatchFormat(round, match)}
              setCount={setCount}
              isRunning={runningMatchIds.has(match.id)}
              onSwap={handleSwapPlayers}
              onMatchSettings={handleMatchSettings}
              matchLabels={matchLabels}
              canSwap={capabilities.swapParticipants}
              selectedParticipantId={selectedParticipantId}
              onKeyboardSwap={handleKeyboardSwap}
              keyboardMoveActive={keyboardMoveActive}
              readOnly={readOnly}
              scoresLocked={
                Boolean(capabilities.resolvesRounds) &&
                (isUnknownParticipantId(match.a) || isUnknownParticipantId(match.b))
              }
            />
          ))}
        </div>
      )}
    </section>
  )
})

const formatStartTime = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(date)
}
