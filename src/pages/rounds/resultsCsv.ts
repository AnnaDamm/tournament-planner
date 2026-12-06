import type { CsvCell, CsvRow } from '../../domain/csv/csv'
import { t } from '../../i18n'
import type { MessageKey } from '../../i18n'
import { getMatchGames } from '../../domain/scoring/games'
import { getRoundMatchResult, type EvaluationContext } from '../../domain/evaluation'
import type { Match, Phase, Round } from '../../domain/types'
import { getPhaseName } from '../phaseViews/phaseName'
import { getSideLabel, type SideLabelContext } from './sideLabel'

type ResultsCsvInput = {
  rounds: Round[]
  phases: Phase[]
  ctx: EvaluationContext
  labels: SideLabelContext
  /** The sport's word for one game, such as "Set" or "Frame". */
  gameLabel: string
}

type ExportedRow = {
  start: CsvRow
  /** Points of every game as number pairs; "21:15" would become a time in a spreadsheet. */
  games: CsvCell[][]
  end: CsvRow
}

type MatchContext = Pick<ResultsCsvInput, 'ctx' | 'labels'> & { phaseName: string }

const bracketKeys: Record<NonNullable<Match['bracket']>, MessageKey> = {
  winners: 'csvBracketWinners',
  losers: 'csvBracketLosers',
  final: 'csvBracketFinal',
  grandFinalReset: 'csvBracketGrandFinalReset',
  thirdPlace: 'csvBracketThirdPlace',
  placement: 'csvBracketPlacement',
}

/** A number when the entry is one, so the spreadsheet does not treat it as text. */
const toCell = (value: string): CsvCell => {
  const trimmed = value.trim()
  const number = Number(trimmed)
  return trimmed !== '' && Number.isFinite(number) ? number : trimmed
}

/** The entered games; a walkover has the generated winning score. */
const getGamePairs = (round: Round, match: Match, ctx: EvaluationContext) => {
  const result = getRoundMatchResult(ctx, round, match)
  const games = result?.walkover ? result.games : getMatchGames(match)
  return games
    .filter((game) => game.a.trim() !== '' || game.b.trim() !== '')
    .map((game) => [toCell(game.a), toCell(game.b)])
}

const getEnd = (round: Round, match: Match, context: MatchContext): CsvRow => {
  const result = getRoundMatchResult(context.ctx, round, match)
  const walkoverWinner = match.walkover ? getSideLabel(match, match.walkover, context.labels) : ''
  return [
    result ? result.gamesA : '',
    result ? result.gamesB : '',
    match.walkover ? t('csvYes') : '',
    walkoverWinner,
  ]
}

const getMatchRow = (round: Round, match: Match, context: MatchContext): ExportedRow => ({
  start: [
    round.number,
    context.phaseName,
    match.group ?? '',
    match.bracket ? t(bracketKeys[match.bracket]) : '',
    match.label ?? '',
    match.court ?? '',
    getSideLabel(match, 'a', context.labels),
    getSideLabel(match, 'b', context.labels),
  ],
  games: getGamePairs(round, match, context.ctx),
  end: getEnd(round, match, context),
})

const getByeRow = (round: Round, byeId: string, context: MatchContext): ExportedRow => ({
  start: [round.number, context.phaseName, '', '', '', '', context.labels.name(byeId), t('csvBye')],
  games: [],
  end: ['', '', '', ''],
})

const getRoundRows = (round: Round, context: MatchContext) => {
  const rows = round.matches.map((match) => getMatchRow(round, match, context))
  return round.bye ? [...rows, getByeRow(round, round.bye, context)] : rows
}

const getHeader = (gameLabel: string, gameCount: number): CsvRow => {
  const gameHeaders = Array.from({ length: gameCount }, (_, index) => [
    `${gameLabel} ${index + 1} A`,
    `${gameLabel} ${index + 1} B`,
  ])
  return [
    t('csvColumnRound'),
    t('csvColumnPhase'),
    t('csvColumnGroup'),
    t('csvColumnBracket'),
    t('csvColumnMatch'),
    t('csvColumnCourt'),
    t('csvColumnSideA'),
    t('csvColumnSideB'),
    ...gameHeaders.flat(),
    t('csvColumnResultA'),
    t('csvColumnResultB'),
    t('csvColumnWalkover'),
    t('csvColumnWalkoverWinner'),
  ]
}

/**
 * All matches and byes of all rounds. Scores and results are numbers in their own columns
 * (points of A and B per game, then the games won by A and B).
 */
export const getResultsCsvRows = ({
  rounds,
  phases,
  ctx,
  labels,
  gameLabel,
}: ResultsCsvInput): CsvRow[] => {
  const phaseNames = new Map(phases.map((phase) => [phase.id, getPhaseName(phase)]))
  const exported = rounds.flatMap((round) =>
    getRoundRows(round, { ctx, labels, phaseName: phaseNames.get(round.phaseId) ?? '' }),
  )
  const gameCount = Math.max(0, ...exported.map((row) => row.games.length))
  const rows = exported.map((row): CsvRow => {
    const games = Array.from({ length: gameCount }, (_, index) => row.games[index] ?? ['', ''])
    return [...row.start, ...games.flat(), ...row.end]
  })
  return [getHeader(gameLabel, gameCount), ...rows]
}
