import styles from './MatchRow.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { Match, MatchFormat, SetScore } from '../../tournamentTypes'
import type { ScoringRules } from '../../domain/scoring/types'
import { t, tf } from '../../i18n'
import type { MatchOutcome } from '../../domain/types'
import { getMatchPermissions } from './matchPermissions'
import { MatchMeta } from './MatchMeta'
import { MatchScore } from './MatchScore'
import { MatchPlayerSide } from './MatchPlayerSide'
import { MatchTools } from './MatchTools'
import { GameWinnerEntry } from './GameWinnerEntry'
import { OutcomeEntry } from './OutcomeEntry'
import { WalkoverEntry } from './WalkoverEntry'
import { clearWalkover, setWalkover } from '../../domain/walkover'
import { SetScores } from './SetScores'
import { getSideLabel } from './sideLabel'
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
  const {
    entryLocked,
    canReorder,
    canEditFormat,
    canAwardWalkover,
    canKeyboardDropA,
    canKeyboardDropB,
  } = getMatchPermissions({
    match,
    readOnly,
    scoresLocked,
    canSwap,
    keyboardMoveActive,
    selectedParticipantId,
  })
  const matchLabel = (id: string) => matchLabels.get(id) ?? id
  const nameA = getSideLabel(match, 'a', { name, matchLabel })
  const nameB = getSideLabel(match, 'b', { name, matchLabel })
  const draftResult = useMemo(() => {
    if (match.walkover) {
      return rules.getResult(match, format)
    }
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
  const awardWalkover = (side: 'a' | 'b') => onUpdate(setWalkover(match, side))
  const renderEntry = () => {
    if (match.walkover) {
      return (
        <WalkoverEntry
          winnerName={match.walkover === 'a' ? nameA : nameB}
          readOnly={readOnly}
          keyboardMoveActive={keyboardMoveActive}
          onClear={() => onUpdate(clearWalkover(match))}
        />
      )
    }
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
      <MatchMeta match={match} />
      <MatchTools
        match={match}
        nameA={nameA}
        nameB={nameB}
        canEditFormat={canEditFormat}
        canAwardWalkover={canAwardWalkover}
        keyboardMoveActive={keyboardMoveActive}
        onCompare={onCompare}
        onMatchSettings={onMatchSettings}
        onAwardWalkover={awardWalkover}
      />
      <MatchPlayerSide
        match={match}
        side="a"
        label={nameA}
        record={recordA}
        winner={matchResult?.winner === match.a}
        canReorder={canReorder}
        canKeyboardDrop={canKeyboardDropA}
        roundIndex={roundIndex}
        selectedParticipantId={selectedParticipantId}
        keyboardMoveActive={keyboardMoveActive}
        name={name}
        onSwap={onSwap}
        onKeyboardSwap={onKeyboardSwap}
        onPlayerClick={onPlayerClick}
      />
      <MatchScore result={draftResult} />
      <MatchPlayerSide
        match={match}
        side="b"
        label={nameB}
        record={recordB}
        winner={matchResult?.winner === match.b}
        canReorder={canReorder}
        canKeyboardDrop={canKeyboardDropB}
        roundIndex={roundIndex}
        selectedParticipantId={selectedParticipantId}
        keyboardMoveActive={keyboardMoveActive}
        name={name}
        onSwap={onSwap}
        onKeyboardSwap={onKeyboardSwap}
        onPlayerClick={onPlayerClick}
      />
      {renderEntry()}
    </fieldset>
  )
})
