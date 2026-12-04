import styles from './MatchRow.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarClock, Clock, GitCompareArrows, GripVertical, Settings2 } from 'lucide-react'
import type { Match, MatchFormat, SetScore } from '../../tournamentTypes'
import type { ScoringRules } from '../../domain/scoring/types'
import { t, tf } from '../../i18n'
import type { MatchOutcome } from '../../domain/types'
import { hasEnteredScore, isUnknownParticipantId } from '../../tournament'
import { GameWinnerEntry } from './GameWinnerEntry'
import { OutcomeEntry } from './OutcomeEntry'
import { SetScores } from './SetScores'
import { SideNameButtons } from './SideNameButtons'
import { getSideLabel } from './sideLabel'
import { getDropTabIndex } from './dropTabIndex'
import { createTrailingDebouncer } from '../../debounce'
import { flushPendingPersist } from '../../storage'

/** Pause after the last key or blur before a draft score is stored. */
const commitDelayMs = 200

type Props = {
  match: Match
  matchIndex: number
  roundIndex: number
  name: (id: string) => string
  recordA: string
  recordB: string
  onPlayerClick: (id: string) => void
  onCompare: (firstId: string, secondId: string) => void
  onUpdate: (match: Match) => void
  onSwap: (draggedId: string, targetId: string) => void
  onMatchSettings: (matchId: string) => void
  matchLabels: ReadonlyMap<string, string>
  canSwap: boolean
  selectedParticipantId?: string | null
  onKeyboardSwap: (participantId: string) => void
  keyboardMoveActive?: boolean
  rules: ScoringRules
  format: MatchFormat
  setCount: number
  isRunning?: boolean
  readOnly?: boolean
  /** Scores cannot be entered yet (a side of a knockout match is still unknown). */
  scoresLocked?: boolean
}

/** Drops the games after the deciding one; without a result, only the empty trailing games. */
const trimGames = (games: SetScore[], match: Match, format: MatchFormat, rules: ScoringRules) => {
  for (let count = 1; count <= games.length; count += 1) {
    if (rules.getResult({ ...match, sets: games.slice(0, count) }, format)) {
      return games.slice(0, count)
    }
  }
  let lastEnteredIndex = -1
  games.forEach((game, index) => {
    if (game.a !== '' || game.b !== '') {
      lastEnteredIndex = index
    }
  })
  return lastEnteredIndex >= 0 ? games.slice(0, lastEnteredIndex + 1) : []
}

const formatStartTime = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(date)
}

// oxlint-disable-next-line eslint/max-lines-per-function
export const MatchRow = memo(function MatchRow({
  match,
  matchIndex,
  roundIndex,
  name,
  recordA,
  recordB,
  onPlayerClick,
  onCompare,
  onUpdate,
  onSwap,
  onMatchSettings,
  matchLabels,
  canSwap,
  selectedParticipantId = null,
  onKeyboardSwap,
  keyboardMoveActive = false,
  rules,
  format,
  setCount,
  isRunning = false,
  readOnly = false,
  scoresLocked = false,
}: Props) {
  const initialSets = useMemo<SetScore[]>(
    () => (match.sets?.length ? match.sets : [{ a: match.scoreA ?? '', b: match.scoreB ?? '' }]),
    [match.sets, match.scoreA, match.scoreB],
  )
  const [draftSets, setDraftSets] = useState<SetScore[]>(initialSets)
  // Commits a draft shortly after typing stops; leaving the page runs a waiting commit at once.
  const [commitDebouncer] = useState(() =>
    createTrailingDebouncer((commit: () => void) => commit(), commitDelayMs),
  )
  const draftSetsRef = useRef<SetScore[]>(initialSets)
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setDraftSets(initialSets)
    draftSetsRef.current = initialSets
  }, [initialSets])
  useEffect(() => {
    // The commit has to reach the store before the persistence writes it.
    const commitAndPersist = () => {
      commitDebouncer.flush()
      flushPendingPersist()
    }
    const commitWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        commitAndPersist()
      }
    }
    window.addEventListener('pagehide', commitAndPersist)
    document.addEventListener('visibilitychange', commitWhenHidden)
    return () => {
      window.removeEventListener('pagehide', commitAndPersist)
      document.removeEventListener('visibilitychange', commitWhenHidden)
      commitAndPersist()
    }
  }, [commitDebouncer])
  const matchResult = rules.getResult(match, format)
  const entryLocked = readOnly || scoresLocked
  const canReorder = canSwap && !readOnly && !hasEnteredScore(match)
  const canEditFormat = !readOnly && !hasEnteredScore(match)
  const matchLabel = (id: string) => matchLabels.get(id) ?? id
  const nameA = getSideLabel(match, 'a', { name, matchLabel })
  const nameB = getSideLabel(match, 'b', { name, matchLabel })
  const canKeyboardDropA =
    keyboardMoveActive && selectedParticipantId !== null && selectedParticipantId !== match.a
  const canKeyboardDropB =
    keyboardMoveActive && selectedParticipantId !== null && selectedParticipantId !== match.b
  const draftResult = useMemo(() => {
    if (rules.entry === 'outcome') {
      return null
    }
    const games = trimGames(draftSets, match, format, rules)
    return games.length > 0 ? rules.getResult({ ...match, sets: games }, format) : null
  }, [draftSets, format, match, rules])
  const gameErrors = useMemo(
    () =>
      draftSets.map((game) => {
        const error = rules.getGameError?.(game, format)
        return error ? tf(error.key, error.params) : null
      }),
    [draftSets, format, rules],
  )
  const visibleSetCount = rules.getVisibleGameCount(match, format)
  const updateSet = (setIndex: number, side: 'a' | 'b', value: string) => {
    const safeValue =
      value === '' ? '' : String(Math.max(0, Number.isFinite(Number(value)) ? Number(value) : 0))
    const nextSets = Array.from(
      { length: Math.max(draftSets.length, setIndex + 1) },
      (_, index) => draftSets[index] ?? { a: '', b: '' },
    ).map((set, index) => (index === setIndex ? { ...set, [side]: safeValue } : set))
    setDraftSets(nextSets)
    draftSetsRef.current = nextSets
  }
  const setGame = (gameIndex: number, game: SetScore) => {
    const nextSets = Array.from(
      { length: Math.max(draftSets.length, gameIndex + 1) },
      (_, index) => draftSets[index] ?? { a: '', b: '' },
    ).map((item, index) => (index === gameIndex ? game : item))
    setDraftSets(nextSets)
    draftSetsRef.current = nextSets
  }
  const setOutcome = (outcome: MatchOutcome | undefined) => {
    const { outcome: _previous, ...rest } = match
    onUpdate(outcome ? { ...rest, outcome } : rest)
  }
  const scheduleCommit = () => {
    const commit = () => {
      const nextSets = trimGames(draftSetsRef.current, match, format, rules)
      const firstSet = nextSets[0] ?? { a: '', b: '' }
      onUpdate({ ...match, sets: nextSets, scoreA: firstSet.a, scoreB: firstSet.b })
    }
    commitDebouncer.schedule(commit)
  }
  const renderEntry = () => {
    if (rules.entry === 'outcome') {
      return (
        <OutcomeEntry
          outcome={match.outcome}
          allowsDraw={rules.allowsDraw(format)}
          readOnly={entryLocked}
          playerA={nameA}
          playerB={nameB}
          onChange={setOutcome}
          keyboardMoveActive={keyboardMoveActive}
        />
      )
    }
    if (rules.id === 'gamesOnly' && !entryLocked) {
      return (
        <GameWinnerEntry
          draftGames={draftSets}
          visibleGameCount={visibleSetCount}
          gameCount={setCount}
          playerA={nameA}
          playerB={nameB}
          setGame={setGame}
          scheduleCommit={scheduleCommit}
          keyboardMoveActive={keyboardMoveActive}
        />
      )
    }
    return (
      <SetScores
        draftSets={draftSets}
        visibleSetCount={visibleSetCount}
        setCount={setCount}
        readOnly={entryLocked}
        playerA={nameA}
        playerB={nameB}
        gameErrors={gameErrors}
        updateSet={updateSet}
        scheduleCommit={scheduleCommit}
        keyboardMoveActive={keyboardMoveActive}
      />
    )
  }

  return (
    <fieldset
      id={`match-${match.id}`}
      className={classNames(sharedStyles, styles, `match ${isRunning ? 'running' : ''}`)}
    >
      <legend className={classNames(sharedStyles, styles, 'sr-only')}>
        {t('matchLabel')} {matchIndex + 1}: {nameA} {t('versus')} {nameB}
        {match.court ? `, ${t('court')} ${match.court}` : ''}
        {isRunning ? `, ${t('running')}` : ''}
      </legend>
      <span className={classNames(sharedStyles, styles, 'match-court')} aria-hidden="true">
        {match.court ?? '–'}
      </span>
      {(match.startedAt || match.predictedStart || match.label || match.group) && (
        <span className={classNames(sharedStyles, styles, 'match-meta')}>
          {(match.label || match.group) && (
            <span className={classNames(sharedStyles, styles, 'match-badges')}>
              {match.label && (
                <span className={classNames(sharedStyles, styles, 'match-badge')}>
                  {match.label}
                </span>
              )}
              {match.group && (
                <span className={classNames(sharedStyles, styles, 'match-badge')}>
                  {tf('phasesGroupBadge', { group: match.group })}
                </span>
              )}
            </span>
          )}
          {(match.startedAt || match.predictedStart) && (
            <time
              className={classNames(sharedStyles, styles, 'match-start')}
              dateTime={match.startedAt ?? match.predictedStart}
              title={t(match.startedAt ? 'startedAt' : 'expectedStart')}
            >
              {match.startedAt ? (
                <Clock size={12} aria-hidden="true" />
              ) : (
                <CalendarClock size={12} aria-hidden="true" />
              )}{' '}
              {formatStartTime(match.startedAt ?? match.predictedStart!)}
            </time>
          )}
        </span>
      )}
      <span className={classNames(sharedStyles, styles, 'match-tools')}>
        {!isUnknownParticipantId(match.a) &&
          !isUnknownParticipantId(match.b) &&
          !match.lineupA &&
          !match.lineupB && (
            <button
              className={classNames(sharedStyles, styles, 'compare-button')}
              type="button"
              tabIndex={keyboardMoveActive ? -1 : undefined}
              inert={keyboardMoveActive}
              aria-label={`${t('comparePlayers')}: ${nameA} ${t('versus')} ${nameB}`}
              title={`${t('comparePlayers')}: ${nameA} ${t('versus')} ${nameB}`}
              onClick={() => onCompare(match.a, match.b)}
            >
              <GitCompareArrows size={16} aria-hidden="true" />
            </button>
          )}
        {canEditFormat && (
          <button
            className={classNames(sharedStyles, styles, 'compare-button')}
            type="button"
            tabIndex={keyboardMoveActive ? -1 : undefined}
            inert={keyboardMoveActive}
            aria-label={`${t('phasesMatchSettings')}: ${nameA} ${t('versus')} ${nameB}`}
            title={`${t('phasesMatchSettings')}: ${nameA} ${t('versus')} ${nameB}`}
            onClick={() => onMatchSettings(match.id)}
          >
            <Settings2 size={16} aria-hidden="true" />
          </button>
        )}
      </span>
      <span
        className={classNames(
          styles,
          `drag-hint match-player match-player-a ${matchResult?.winner === match.a ? 'winner' : ''} ${canReorder ? '' : 'locked'}`,
        )}
        draggable={false}
        onDragOver={(event) => canReorder && event.preventDefault()}
        onDrop={(event) => {
          if (
            canReorder &&
            event.dataTransfer.getData('application/x-courtly-round') === String(roundIndex)
          ) {
            onSwap(event.dataTransfer.getData('text/plain'), match.a)
          }
        }}
      >
        {canReorder && (
          <button
            className={classNames(sharedStyles, styles, 'drag-handle-button')}
            type="button"
            draggable={canReorder && !keyboardMoveActive}
            disabled={keyboardMoveActive && !canKeyboardDropA}
            tabIndex={getDropTabIndex(keyboardMoveActive, canKeyboardDropA)}
            data-keyboard-drop-target={canKeyboardDropA ? roundIndex : undefined}
            aria-label={`${t('moveParticipant')}: ${nameA}`}
            title={`${t('moveParticipant')}: ${nameA}`}
            aria-pressed={selectedParticipantId === match.a}
            onClick={() => onKeyboardSwap(match.a)}
            onDragStart={(event) => {
              if (!canReorder || keyboardMoveActive) {
                return
              }
              event.stopPropagation()
              event.dataTransfer.effectAllowed = 'move'
              const dragPreview =
                event.currentTarget.querySelector<HTMLElement>('[data-drag-preview]')
              if (dragPreview) {
                event.dataTransfer.setDragImage(
                  dragPreview,
                  dragPreview.offsetWidth / 2,
                  dragPreview.offsetHeight / 2,
                )
              }
              event.dataTransfer.setData('text/plain', match.a)
              event.dataTransfer.setData('application/x-courtly-round', String(roundIndex))
            }}
          >
            <GripVertical size={16} aria-hidden="true" />
            <span
              className={classNames(sharedStyles, 'drag-preview')}
              data-drag-preview
              aria-hidden="true"
            >
              <GripVertical size={16} aria-hidden="true" />
              <span className={classNames(sharedStyles, 'drag-preview-info')}>
                <span className={classNames(sharedStyles, 'drag-preview-name')}>{nameA}</span>
                <small className={classNames(sharedStyles, styles, 'player-record')}>
                  {recordA}
                </small>
              </span>
            </span>
          </button>
        )}
        <span className={classNames(sharedStyles, styles, 'player-info')}>
          <SideNameButtons
            id={match.a}
            label={nameA}
            lineup={match.lineupA}
            name={name}
            keyboardMoveActive={keyboardMoveActive}
            onPlayerClick={onPlayerClick}
          />
          <small className={classNames(sharedStyles, styles, 'player-record')}>{recordA}</small>
        </span>
      </span>
      {draftResult && rules.entry !== 'outcome' ? (
        <span
          className={classNames(sharedStyles, styles, 'match-score')}
          aria-label={`${draftResult.gamesA}:${draftResult.gamesB}${draftResult.outcome === 'draw' ? `, ${t('draw')}` : ''}`}
        >
          {draftResult.gamesA} : {draftResult.gamesB}
          {draftResult.outcome === 'draw' && (
            <small className={classNames(sharedStyles, styles, 'match-draw')} aria-hidden="true">
              {t('draw')}
            </small>
          )}
        </span>
      ) : (
        <span className={classNames(sharedStyles, styles, 'versus')} aria-hidden="true">
          VS
        </span>
      )}
      <span
        className={classNames(
          styles,
          `drag-hint match-player match-player-b ${matchResult?.winner === match.b ? 'winner' : ''} ${canReorder ? '' : 'locked'}`,
        )}
        draggable={false}
        onDragOver={(event) => canReorder && event.preventDefault()}
        onDrop={(event) => {
          if (
            canReorder &&
            event.dataTransfer.getData('application/x-courtly-round') === String(roundIndex)
          ) {
            onSwap(event.dataTransfer.getData('text/plain'), match.b)
          }
        }}
      >
        {canReorder && (
          <button
            className={classNames(sharedStyles, styles, 'drag-handle-button')}
            type="button"
            draggable={canReorder && !keyboardMoveActive}
            disabled={keyboardMoveActive && !canKeyboardDropB}
            tabIndex={getDropTabIndex(keyboardMoveActive, canKeyboardDropB)}
            data-keyboard-drop-target={canKeyboardDropB ? roundIndex : undefined}
            aria-label={`${t('moveParticipant')}: ${nameB}`}
            title={`${t('moveParticipant')}: ${nameB}`}
            aria-pressed={selectedParticipantId === match.b}
            onClick={() => onKeyboardSwap(match.b)}
            onDragStart={(event) => {
              if (!canReorder || keyboardMoveActive) {
                return
              }
              event.stopPropagation()
              event.dataTransfer.effectAllowed = 'move'
              const dragPreview =
                event.currentTarget.querySelector<HTMLElement>('[data-drag-preview]')
              if (dragPreview) {
                event.dataTransfer.setDragImage(
                  dragPreview,
                  dragPreview.offsetWidth / 2,
                  dragPreview.offsetHeight / 2,
                )
              }
              event.dataTransfer.setData('text/plain', match.b)
              event.dataTransfer.setData('application/x-courtly-round', String(roundIndex))
            }}
          >
            <GripVertical size={16} aria-hidden="true" />
            <span
              className={classNames(sharedStyles, 'drag-preview')}
              data-drag-preview
              aria-hidden="true"
            >
              <GripVertical size={16} aria-hidden="true" />
              <span className={classNames(sharedStyles, 'drag-preview-info')}>
                <span className={classNames(sharedStyles, 'drag-preview-name')}>{nameB}</span>
                <small className={classNames(sharedStyles, styles, 'player-record')}>
                  {recordB}
                </small>
              </span>
            </span>
          </button>
        )}
        <span className={classNames(sharedStyles, styles, 'player-info')}>
          <SideNameButtons
            id={match.b}
            label={nameB}
            lineup={match.lineupB}
            name={name}
            keyboardMoveActive={keyboardMoveActive}
            onPlayerClick={onPlayerClick}
          />
          <small className={classNames(sharedStyles, styles, 'player-record')}>{recordB}</small>
        </span>
      </span>
      {renderEntry()}
    </fieldset>
  )
})
