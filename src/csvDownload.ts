import { serializeCsv, type CsvRow } from './domain/csv/csv'
import { fileSlug } from './tournamentExport'

/** Downloads the rows as CSV (semicolon-separated with a byte order mark, as Excel expects). */
export const downloadCsv = (tournamentName: string, kind: string, rows: CsvRow[]) => {
  const blob = new Blob([serializeCsv(rows, { delimiter: ';', bom: true })], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${fileSlug(tournamentName)}-${kind}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
