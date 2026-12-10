import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import type { ReactNode } from 'react'
import { locale, t } from '../../i18n'
import { formatRating } from '../../domain/rating'
import type { ScoringRules } from '../../domain/scoring/types'
import type { TermKey } from '../../domain/sports/types'
import type { TieBreakerId } from '../../domain/ranking/types'
import type { Participant, PhaseModeId } from '../../domain/types'
import type { SortValue } from '../../tournamentStats'
import { formatTableDifference, formatTableNumber } from './formatTableNumber'

export type RankingRow = Participant & {
  wins: number
  draws: number
  matchPoints: number
  losses: number
  scored: number
  conceded: number
  diff: number
  points: number
  setsWon: number
  setsLost: number
  played: number
  position: number
  /** The rating with a higher value for a better one in the rating direction; 0 when unrated. */
  ratingStrength?: number
  /** Value of every configured tie-breaker by id (tie-breakers package). */
  tieBreakerValues?: Record<string, number>
}

export type RankingColumnEnv = {
  rules: ScoringRules
  tieBreakers: TieBreakerId[]
  phaseMode: PhaseModeId
  /** Some configured format of the tournament can end in a draw. */
  drawsPossible: boolean
  /** Some participant is a team with named members. */
  hasMembers: boolean
  /** Some participant has a rating. */
  hasRatings: boolean
  /** The table is being edited: the rating column then also shows for entering the first rating. */
  editing: boolean
}

/** A sortable statistics column of the ranking table; `id` is the sort key of the row field. */
export type RankingColumn = {
  id: string
  header: (term: (key: TermKey) => string) => string
  value: (row: RankingRow, context: { mostPlayed: number }) => ReactNode
  /** The cell for the CSV export when it differs from the shown one: numbers stay numbers. */
  exportValue?: (row: RankingRow) => string | number
  /** Sort key for columns that are not a field of the row; the id is used as field otherwise. */
  sortValue?: SortValue
  strong?: boolean
  visible?: (env: RankingColumnEnv) => boolean
}

const roundDecimal = (value: number) => Math.round(value * 100) / 100
const roundPercent = (value: number) => Math.round(value * 1000) / 10
const formatDecimal = (value: number) => formatTableNumber(roundDecimal(value), locale)
const formatPercent = (value: number) => `${formatTableNumber(roundPercent(value), locale)} %`

const tieBreakerColumn = (
  id: TieBreakerId,
  labelKey: Parameters<typeof t>[0],
  format: (value: number) => string,
  exportRound: (value: number) => number,
): RankingColumn => ({
  id,
  header: () => t(labelKey).toLocaleUpperCase(),
  sortValue: (row) => row.tieBreakerValues?.[id] ?? 0,
  value: (row) => format(row.tieBreakerValues?.[id] ?? 0),
  exportValue: (row) => exportRound(row.tieBreakerValues?.[id] ?? 0),
  visible: (env) => env.tieBreakers.includes(id),
})

const formatDifference = (value: number) => formatTableDifference(value, locale)
const formatNumber = (value: number) => formatTableNumber(value, locale)

// Append-only: one entry line per column (a later package adds Buchholz, ...).
export const rankingColumns: RankingColumn[] = [
  {
    id: 'members',
    header: () => t('teamsMembersHeader'),
    value: (row) => row.members?.map((member) => member.name).join(', ') ?? '',
    sortValue: (row) => row.members?.map((member) => member.name).join(', ') ?? '',
    visible: (env) => env.hasMembers,
  },
  {
    id: 'rating',
    header: () => t('rating'),
    value: (row) => (row.rating === undefined ? '' : formatRating(row.rating, locale)),
    exportValue: (row) => row.rating ?? '',
    // Stronger first for the direction of the settings; unrated rows stay last (see sortStats).
    sortValue: (row) => row.ratingStrength ?? 0,
    visible: (env) => env.hasRatings || env.editing,
  },
  { id: 'wins', header: () => t('wins'), value: (row) => row.wins },
  {
    id: 'draws',
    header: () => t('sportsDrawsHeader'),
    value: (row) => row.draws,
    visible: (env) => env.drawsPossible,
  },
  {
    id: 'played',
    header: () => t('games'),
    exportValue: (row) => row.played,
    value: (row, { mostPlayed }) => (
      <>
        {row.played}
        {mostPlayed - row.played > 0 && (
          <small
            className={classNames(sharedStyles, styles, 'games-behind')}
            title={t('fewerGames')}
          >
            (-{mostPlayed - row.played})
          </small>
        )}
      </>
    ),
  },
  {
    id: 'setsWon',
    header: (term) => term('gamesHeader'),
    // Score-less rules (no sets) have no games to count.
    visible: (env) => env.rules.entry !== 'outcome',
    value: (row) =>
      `${row.setsWon}:${row.setsLost} (${formatDifference(row.setsWon - row.setsLost)})`,
  },
  {
    id: 'matchPoints',
    header: () => t('sportsMatchPointsHeader'),
    value: (row) => formatNumber(row.matchPoints),
    exportValue: (row) => row.matchPoints,
    strong: true,
    visible: (env) => env.drawsPossible,
  },
  {
    id: 'points',
    header: (term) => term('pointsHeader'),
    strong: true,
    // One score line (football): the goals are already shown as the games column.
    visible: (env) => env.rules.entry !== 'single' && env.rules.entry !== 'outcome',
    value: (row) =>
      `${formatNumber(row.scored)}:${formatNumber(row.conceded)} (${formatDifference(row.scored - row.conceded)})`,
  },
  tieBreakerColumn('buchholz', 'tieBreakersBuchholz', formatDecimal, roundDecimal),
  tieBreakerColumn('medianBuchholz', 'tieBreakersMedianBuchholz', formatDecimal, roundDecimal),
  tieBreakerColumn('sonnebornBerger', 'tieBreakersSonnebornBerger', formatDecimal, roundDecimal),
  tieBreakerColumn(
    'opponentPerformance',
    'tieBreakersOpponentPerformance',
    formatPercent,
    roundPercent,
  ),
]
