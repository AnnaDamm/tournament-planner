import type { CsvCell, CsvRow } from '../../domain/csv/csv'
import { t } from '../../i18n'
import type { TermKey } from '../../domain/sports/types'
import type { RankingColumn, RankingRow } from './columns'

type TableCsvInput = {
  sorted: RankingRow[]
  columns: RankingColumn[]
  participantLabel: string
  term: (key: TermKey) => string
}

type ValueContext = { mostPlayed: number }

const getCellValue = (column: RankingColumn, row: RankingRow, context: ValueContext): CsvCell => {
  if (column.exportValue) {
    return column.exportValue(row)
  }
  const value = column.value(row, context)
  return typeof value === 'string' || typeof value === 'number' ? value : ''
}

/** The ranking table as rows: the header, then one row per participant in the order shown. */
export const getTableCsvRows = ({
  sorted,
  columns,
  participantLabel,
  term,
}: TableCsvInput): CsvRow[] => {
  const context = { mostPlayed: Math.max(0, ...sorted.map((player) => player.played)) }
  const header: CsvRow = [
    t('position'),
    participantLabel,
    ...columns.map((column) => column.header(term)),
  ]
  const rows = sorted.map((row): CsvRow => [
    row.position,
    row.name,
    ...columns.map((column) => getCellValue(column, row, context)),
  ])
  return [header, ...rows]
}
