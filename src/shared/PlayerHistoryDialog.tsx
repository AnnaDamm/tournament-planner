import styles from './PlayerHistoryDialog.module.css'
import sharedStyles from '../styles/shared.module.css'
import { getByeHistory } from './byeCredit'
import { classNames } from '../styles/classNames'
import { useEffect, useMemo, useRef } from 'react'
import { X } from 'lucide-react'
import { t } from '../i18n'
import { useTerm } from '../i18n/useTerm'
import { usePhaseScopes } from '../hooks/usePhaseScopes'
import {
  compareRankingParticipants,
  getMatchSets,
  getRoundMatchResult,
  type EvaluationContext,
  getRankingParticipants,
  getRunningMatchIdsByRound,
  isRoundByeCounted,
} from '../tournament'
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

/** The opponent side: a drawn lineup ("Anna & Ben") or the participant. */
const getOpponentName = (
  match: Round['matches'][number],
  side: 'a' | 'b',
  name: (id: string) => string,
) => {
  const lineup = side === 'a' ? match.lineupA : match.lineupB
  return lineup?.length ? lineup.map(name).join(' & ') : name(side === 'a' ? match.a : match.b)
}

/** The games of the result (up to the deciding one); the raw entries while there is no result. */
const getPlayerScores = (
  playerId: string,
  match: Round['matches'][number],
  result: { games: Array<{ a: string; b: string }> } | null,
) =>
  (result?.games ?? getMatchSets(match)).map((set) =>
    getParticipantSide(match, playerId) === 'a'
      ? { own: set.a || '–', opponent: set.b || '–' }
      : { own: set.b || '–', opponent: set.a || '–' },
  )

const getSetScore = (playerId: string, match: Round['matches'][number]) =>
  getPlayerScores(playerId, match, null).reduce(
    (score, set) => {
      const own = Number(set.own)
      const opponent = Number(set.opponent)
      if (!Number.isFinite(own) || !Number.isFinite(opponent) || own === opponent) {
        return score
      }
      if (own > opponent) {
        score.own += 1
      }
      if (opponent > own) {
        score.opponent += 1
      }
      return score
    },
    { own: 0, opponent: 0 },
  )

const getResultGames = (
  playerId: string,
  match: Round['matches'][number],
  result: { gamesA: number; gamesB: number },
) =>
  getParticipantSide(match, playerId) === 'a'
    ? { own: result.gamesA, opponent: result.gamesB }
    : { own: result.gamesB, opponent: result.gamesA }

// oxlint-disable-next-line eslint/max-lines-per-function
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
        const match = round.matches.find((candidate) => getParticipantSide(candidate, player.id))
        const result = match ? getRoundMatchResult(ctx, round, match) : null
        const side = match ? getParticipantSide(match, player.id) : null
        const won = Boolean(side) && result?.outcome === side
        const opponentName = match ? getOpponentName(match, side === 'a' ? 'b' : 'a', name) : null
        const creditKind = getCreditKind(round, roundIndex, player.id)
        const isBye = creditKind !== null
        const isWithdrawal = !match && !isBye && roundIndex === withdrawalRoundIndex
        if (!match && !isBye && !isWithdrawal) {
          return []
        }
        const isRunning = match
          ? (runningMatchIdsByRound.get(round.number)?.has(match.id) ?? false)
          : false
        const getSets = () => {
          if (isBye) {
            return getByeHistory(round, ctx).sets
          }
          if (!match) {
            return null
          }
          return result ? getResultGames(player.id, match, result) : getSetScore(player.id, match)
        }
        const getScore = () => {
          if (isBye) {
            return getByeHistory(round, ctx).score
          }
          return match ? getPlayerScores(player.id, match, result) : []
        }
        const getOutcomeLabel = () => {
          if (isWithdrawal) {
            return t('withdrawn')
          }
          if (isRunning) {
            return t('running')
          }
          if (isBye) {
            return t('win')
          }
          if (!result) {
            return t('pending')
          }
          if (result.outcome === 'draw') {
            return t('draw')
          }
          return won ? t('win') : t('loss')
        }
        const getOutcomeClass = () => {
          if (isWithdrawal) {
            return 'negative'
          }
          if (isRunning) {
            return 'running'
          }
          if (result?.outcome === 'draw') {
            return ''
          }
          if (!isBye && !result) {
            return ''
          }
          return won || isBye ? 'positive' : 'negative'
        }
        return [
          {
            key: `${round.number}-${match?.id ?? (isBye ? 'bye' : 'pending')}`,
            round: round.number,
            positionAfter:
              isWithdrawal || (!isBye && !result)
                ? '—'
                : (positionsAfterRounds[roundIndex].get(player.id) ?? '—'),
            opponent: isBye
              ? t(creditKind === 'rest' ? 'teamsResting' : 'bye')
              : (opponentName ?? '—'),
            sets: getSets(),
            score: getScore(),
            outcome: getOutcomeLabel(),
            outcomeClass: getOutcomeClass(),
            rowClass: isRunning ? 'running' : '',
          },
        ]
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
