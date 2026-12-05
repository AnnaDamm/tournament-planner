import styles from './PlayerHistoryDialog.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { useEffect, useMemo, useRef } from 'react'
import { X } from 'lucide-react'
import { t } from '../i18n'
import { useTerm } from '../i18n/useTerm'
import { usePhaseScopes } from '../hooks/usePhaseScopes'
import {
  compareRankingParticipants,
  type EvaluationContext,
  getRankingParticipants,
  getRunningMatchIdsByRound,
  isRoundByeCounted,
} from '../tournament'
import { buildHistoryEntry } from './playerHistory'
import { getCountedRest } from '../domain/participants'
import { getParticipantSide } from '../domain/participants'
import type { Participant, Round } from '../tournamentTypes'

type Props = {
  player: Participant | null
  players: Participant[]
  rounds: Round[]
  defaultCourtCount: number
  ctx: EvaluationContext
  name: (id: string) => string
  onClose: () => void
}

export function PlayerHistoryDialog({
  player,
  players,
  rounds,
  defaultCourtCount,
  ctx,
  name,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const term = useTerm()
  const hasGames = ctx.rules.entry !== 'outcome'
  const scopeFor = usePhaseScopes(players, rounds)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    if (player && !dialog.open) {
      dialog.showModal()
    }
    if (!player && dialog.open) {
      dialog.close()
    }
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target === dialog) {
        onClose()
      }
    }
    dialog.addEventListener('click', handleBackdropClick)
    return () => dialog.removeEventListener('click', handleBackdropClick)
  }, [onClose, player])

  const positionsAfterRounds = useMemo(
    () =>
      rounds.map((round) => {
        // Positions are those of the phase the round belongs to.
        const scope = scopeFor(round.phaseId)
        const index = scope.rounds.findIndex((item) => item.number === round.number)
        const roundsThroughCurrent = scope.rounds.slice(0, index + 1)
        const nextRound = scope.rounds[index + 1]
        const rankingRounds = nextRound?.startedAt
          ? [...roundsThroughCurrent, { ...nextRound, bye: null, matches: [] }]
          : roundsThroughCurrent
        return new Map(
          getRankingParticipants(scope.entrants, rankingRounds, scope.ctx)
            .sort(compareRankingParticipants)
            .map((participant, position) => [participant.id, position + 1]),
        )
      }),
    [rounds, scopeFor],
  )
  const getNextRoundInPhase = (roundIndex: number) =>
    rounds[roundIndex + 1]?.phaseId === rounds[roundIndex].phaseId
      ? rounds[roundIndex + 1]
      : undefined
  const runningMatchIdsByRound = useMemo(
    () => getRunningMatchIdsByRound(ctx.rules, rounds, defaultCourtCount),
    [ctx.rules, defaultCourtCount, rounds],
  )
  const getCreditKind = (round: Round, roundIndex: number, playerId: string) => {
    const next = getNextRoundInPhase(roundIndex)
    const roundCtx = scopeFor(round.phaseId).ctx
    if (isRoundByeCounted(round, next, roundCtx) && round.bye === playerId) {
      return 'bye'
    }
    return getCountedRest(round, next, roundCtx).includes(playerId) ? 'rest' : null
  }
  const playedRoundIndexes = player
    ? rounds.flatMap((round, roundIndex) =>
        getCreditKind(round, roundIndex, player.id) ||
        round.matches.some((match) => getParticipantSide(match, player.id))
          ? [roundIndex]
          : [],
      )
    : []
  const withdrawalRoundIndex = player?.withdrawn
    ? Math.min((playedRoundIndexes.at(-1) ?? -1) + 1, rounds.length - 1)
    : -1
  const entries = player
    ? rounds.flatMap((round, roundIndex) => {
        const entry = buildHistoryEntry({
          player,
          round,
          ctx,
          name,
          creditKind: getCreditKind(round, roundIndex, player.id),
          runningMatchIds: runningMatchIdsByRound.get(round.number),
          positions: positionsAfterRounds[roundIndex],
          isWithdrawalRound: roundIndex === withdrawalRoundIndex,
        })
        return entry ? [entry] : []
      })
    : []

  return (
    <dialog
      ref={dialogRef}
      className={classNames(sharedStyles, styles, 'dialog history-dialog')}
      aria-labelledby="player-history-title"
      aria-describedby="player-history-description"
      onCancel={onClose}
      onClose={onClose}
    >
      <div className={classNames(sharedStyles, styles, 'dialog-head')}>
        <div>
          <h2 id="player-history-title">{player?.name}</h2>
          <p id="player-history-description">{t('history')}</p>
        </div>
        <button
          className={classNames(sharedStyles, styles, 'icon-btn')}
          onClick={onClose}
          aria-label={t('close')}
          title={t('close')}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className={classNames(sharedStyles, styles, 'history-table-wrap')}>
        {entries.length === 0 ? (
          <p className={classNames(sharedStyles, styles, 'history-empty')}>{t('historyEmpty')}</p>
        ) : (
          <table>
            <caption className={classNames(sharedStyles, styles, 'sr-only')}>
              {t('history')}: {player?.name}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('round')}</th>
                <th scope="col">{t('positionAfterRound')}</th>
                <th scope="col">{t('opponent')}</th>
                {hasGames && <th scope="col">{term('gamesHeader')}</th>}
                {hasGames && <th scope="col">{t('score')}</th>}
                <th scope="col">{t('result')}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.key} className={classNames(sharedStyles, styles, entry.rowClass)}>
                  <td>{entry.round}</td>
                  <td>{entry.positionAfter}</td>
                  <td>{entry.opponent}</td>
                  {hasGames && (
                    <>
                      <td>
                        {entry.sets ? (
                          <>
                            <strong>{entry.sets.own}</strong>:{entry.sets.opponent}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {entry.score.length > 0
                          ? entry.score.map((set, index) => (
                              <span key={index}>
                                {index > 0 && ', '}
                                <strong>{set.own}</strong>:{set.opponent}
                              </span>
                            ))
                          : '—'}
                      </td>
                    </>
                  )}
                  <td className={classNames(sharedStyles, styles, entry.outcomeClass)}>
                    {entry.outcome}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </dialog>
  )
}
