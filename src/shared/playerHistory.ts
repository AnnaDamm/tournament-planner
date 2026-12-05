import { t } from '../i18n'
import { getByeHistory } from './byeCredit'
import { getParticipantSide } from '../domain/participants'
import { getMatchSets, getRoundMatchResult, type EvaluationContext } from '../tournament'
import type { Participant, Round } from '../tournamentTypes'

type RoundMatch = Round['matches'][number]
type MatchResult = ReturnType<typeof getRoundMatchResult>

/** The opponent side: a drawn lineup ("Anna & Ben") or the participant. */
const getOpponentName = (match: RoundMatch, side: 'a' | 'b', name: (id: string) => string) => {
  const lineup = side === 'a' ? match.lineupA : match.lineupB
  return lineup?.length ? lineup.map(name).join(' & ') : name(side === 'a' ? match.a : match.b)
}

/** The games of the result (up to the deciding one); the raw entries while there is no result. */
const getPlayerScores = (
  playerId: string,
  match: RoundMatch,
  result: { games: Array<{ a: string; b: string }> } | null,
) =>
  (result?.games ?? getMatchSets(match)).map((set) =>
    getParticipantSide(match, playerId) === 'a'
      ? { own: set.a || '–', opponent: set.b || '–' }
      : { own: set.b || '–', opponent: set.a || '–' },
  )

const getSetScore = (playerId: string, match: RoundMatch) =>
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
  match: RoundMatch,
  result: { gamesA: number; gamesB: number },
) =>
  getParticipantSide(match, playerId) === 'a'
    ? { own: result.gamesA, opponent: result.gamesB }
    : { own: result.gamesB, opponent: result.gamesA }

type OutcomeFacts = {
  isWithdrawal: boolean
  isRunning: boolean
  isBye: boolean
  result: MatchResult
  won: boolean
}

const getOutcomeLabel = ({ isWithdrawal, isRunning, isBye, result, won }: OutcomeFacts) => {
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
  const label = won ? t('win') : t('loss')
  return result.walkover ? `${label} (${t('walkoverShort')})` : label
}

const getOutcomeClass = ({ isWithdrawal, isRunning, isBye, result, won }: OutcomeFacts) => {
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

export type HistoryEntry = {
  key: string
  round: number
  positionAfter: number | string
  opponent: string
  sets: { own: number | string; opponent: number | string } | null
  score: Array<{ own: string | number; opponent: string | number }>
  outcome: string
  outcomeClass: string
  rowClass: string
}

type EntryInput = {
  player: Participant
  round: Round
  ctx: EvaluationContext
  name: (id: string) => string
  /** Why the participant has no match in this round: a counted bye or rest. */
  creditKind: 'bye' | 'rest' | null
  /** The match ids that are being played right now in this round. */
  runningMatchIds: Set<string> | undefined
  /** The positions after this round by participant id. */
  positions: Map<string, number> | undefined
  /** The round in which the withdrawal of the participant took effect. */
  isWithdrawalRound: boolean
}

/** The match of the participant in the round with its result and the opponent. */
const findMatchFacts = ({ player, round, ctx, name }: EntryInput) => {
  const match = round.matches.find((candidate) => getParticipantSide(candidate, player.id))
  const result = match ? getRoundMatchResult(ctx, round, match) : null
  const side = match ? getParticipantSide(match, player.id) : null
  const opponentName = match ? getOpponentName(match, side === 'a' ? 'b' : 'a', name) : null
  return { match, result, opponentName, won: Boolean(side) && result?.outcome === side }
}

const getEntryKey = (round: Round, match: RoundMatch | undefined, isBye: boolean) => {
  const fallback = isBye ? 'bye' : 'pending'
  return `${round.number}-${match?.id ?? fallback}`
}

const getOpponentLabel = (opponentName: string | null, creditKind: EntryInput['creditKind']) => {
  if (creditKind === null) {
    return opponentName ?? '—'
  }
  return t(creditKind === 'rest' ? 'teamsResting' : 'bye')
}

/** One line of the history: a match, a counted bye or rest, or the withdrawal. */
export const buildHistoryEntry = (input: EntryInput): HistoryEntry | null => {
  const { player, round, ctx, creditKind, runningMatchIds, positions, isWithdrawalRound } = input
  const { match, result, opponentName, won } = findMatchFacts(input)
  const isBye = creditKind !== null
  if (!match && !isBye && !isWithdrawalRound) {
    return null
  }
  const isWithdrawal = !match && !isBye
  const isRunning = match ? (runningMatchIds?.has(match.id) ?? false) : false
  const facts = { isWithdrawal, isRunning, isBye, result, won }
  const hasPosition = !(isWithdrawal || (!isBye && !result))
  return {
    key: getEntryKey(round, match, isBye),
    round: round.number,
    positionAfter: hasPosition ? (positions?.get(player.id) ?? '—') : '—',
    opponent: getOpponentLabel(opponentName, creditKind),
    sets: getEntrySets({ player, round, ctx, match, result, isBye }),
    score: getEntryScore({ player, round, ctx, match, result, isBye }),
    outcome: getOutcomeLabel(facts),
    outcomeClass: getOutcomeClass(facts),
    rowClass: isRunning ? 'running' : '',
  }
}

type DetailInput = {
  player: Participant
  round: Round
  ctx: EvaluationContext
  match: RoundMatch | undefined
  result: MatchResult
  isBye: boolean
}

const getEntrySets = ({ player, round, ctx, match, result, isBye }: DetailInput) => {
  if (isBye) {
    return getByeHistory(round, ctx).sets
  }
  if (!match) {
    return null
  }
  return result ? getResultGames(player.id, match, result) : getSetScore(player.id, match)
}

const getEntryScore = ({ player, round, ctx, match, result, isBye }: DetailInput) => {
  if (isBye) {
    return getByeHistory(round, ctx).score
  }
  return match ? getPlayerScores(player.id, match, result) : []
}
