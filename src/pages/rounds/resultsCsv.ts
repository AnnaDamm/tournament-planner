import type { CsvRow } from '../../domain/csv/csv'
import { t } from '../../i18n'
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

type MatchContext = Pick<ResultsCsvInput, 'ctx' | 'labels'> & { phaseName: string }

/** The entered games as "21:15"; a walkover has the generated winning score. */
const getGameTexts = (round: Round, match: Match, ctx: EvaluationContext) => {
  const result = getRoundMatchResult(ctx, round, match)
  const games = result?.walkover ? result.games : getMatchGames(match)
  return games
    .filter((game) => game.a.trim() !== '' || game.b.trim() !== '')
    .map((game) => `${game.a}:${game.b}`)
}

const getResultText = (round: Round, match: Match, ctx: EvaluationContext) => {
  const result = getRoundMatchResult(ctx, round, match)
  return result ? `${result.gamesA}:${result.gamesB}` : ''
}

const getMatchRow = (round: Round, match: Match, context: MatchContext) => ({
  start: [
    round.number,
    context.phaseName,
    match.label ?? '',
    match.court ?? '',
    getSideLabel(match, 'a', context.labels),
    getSideLabel(match, 'b', context.labels),
  ],
  games: getGameTexts(round, match, context.ctx),
  end: [getResultText(round, match, context.ctx), match.walkover ? t('csvYes') : ''],
})

/** All matches of all rounds: round, phase, match, court, both sides, every game, result, walkover. */
export const getResultsCsvRows = ({
  rounds,
  phases,
  ctx,
  labels,
  gameLabel,
}: ResultsCsvInput): CsvRow[] => {
  const phaseNames = new Map(phases.map((phase) => [phase.id, getPhaseName(phase)]))
  const matchRows = rounds.flatMap((round) =>
    round.matches.map((match) =>
      getMatchRow(round, match, { ctx, labels, phaseName: phaseNames.get(round.phaseId) ?? '' }),
    ),
  )
  const gameCount = Math.max(0, ...matchRows.map((row) => row.games.length))
  const gameHeaders = Array.from({ length: gameCount }, (_, index) => `${gameLabel} ${index + 1}`)
  const header: CsvRow = [
    t('csvColumnRound'),
    t('csvColumnPhase'),
    t('csvColumnMatch'),
    t('csvColumnCourt'),
    t('csvColumnSideA'),
    t('csvColumnSideB'),
    ...gameHeaders,
    t('csvColumnResult'),
    t('csvColumnWalkover'),
  ]
  const rows = matchRows.map((row): CsvRow => {
    const games = Array.from({ length: gameCount }, (_, index) => row.games[index] ?? '')
    return [...row.start, ...games, ...row.end]
  })
  return [header, ...rows]
}
