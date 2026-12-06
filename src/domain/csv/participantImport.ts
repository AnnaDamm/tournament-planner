import { detectDelimiter, parseCsv, type CsvDelimiter } from './csv'

export type ImportedParticipant = {
  name: string
  /** Names of the members of a fixed team; empty for single players. */
  members: string[]
}

export type ParticipantCsvPreview = {
  entries: ImportedParticipant[]
  delimiter: CsvDelimiter
  hasHeader: boolean
  /** The headings of the detected header row, shown so that a wrong guess is noticed. */
  headerLabels: string[]
  /** The header row names no column for the participant name, so nothing can be imported. */
  missingNameColumn: boolean
  /** Lines without a name (blank lines included) that were skipped. */
  skippedLineCount: number
  /** Headings (or column numbers without a header) of columns that are not stored. */
  ignoredColumns: string[]
  hasMembers: boolean
}

const nameHeaders = [
  'name',
  'names',
  'player',
  'participant',
  'spieler',
  'spielerin',
  'teilnehmer',
  'teilnehmerin',
  'teilnehmende',
]
// A team column names the participant only when no other column does.
const teamHeaders = ['team', 'team name', 'teamname', 'mannschaft']
const memberHeaders = ['members', 'member', 'mitglieder', 'mitglied', 'teammitglieder']
const ignoredHeaders = [
  'club',
  'verein',
  'organisation',
  'organization',
  'rating',
  'elo',
  'dwz',
  'wertung',
]
const knownHeaders = [...nameHeaders, ...teamHeaders, ...memberHeaders, ...ignoredHeaders]

const normalizeHeader = (cell: string) => cell.trim().toLocaleLowerCase()

const isBlankRecord = (record: string[]) => record.every((cell) => cell.trim() === '')

const findColumn = (headers: string[], candidates: string[]) =>
  headers.findIndex((header) => candidates.includes(header))

const lookupCell = (record: string[], column: number) =>
  column >= 0 ? (record[column] ?? '').trim() : ''

/** Line breaks and runs of spaces inside a name become a single space. */
const cleanName = (value: string) => value.replace(/\s+/g, ' ').trim()

/** Member names inside one cell are separated by a vertical bar or by line breaks. */
export const splitMembers = (cell: string) =>
  cell
    .split(/[|\r\n]+/)
    .map(cleanName)
    .filter(Boolean)

type Layout = { nameColumn: number; membersColumn: number; ignoredColumns: string[] }

const getHeaderLayout = (headerRecord: string[]): Layout => {
  const headers = headerRecord.map(normalizeHeader)
  const nameColumn = findColumn(headers, nameHeaders)
  const usedNameColumn = nameColumn >= 0 ? nameColumn : findColumn(headers, teamHeaders)
  const membersColumn = findColumn(headers, memberHeaders)
  const ignoredColumns = headerRecord
    .map((label, column) => ({ label: label.trim(), column }))
    .filter(({ label }) => label !== '')
    .filter(({ column }) => column !== usedNameColumn && column !== membersColumn)
    .map(({ label }) => label)
  return { nameColumn: usedNameColumn, membersColumn, ignoredColumns }
}

const getHeaderlessLayout = (records: string[][]): Layout => {
  const width = Math.max(0, ...records.map((record) => record.length))
  const ignoredColumns: string[] = []
  for (let column = 1; column < width; column += 1) {
    if (records.some((record) => lookupCell(record, column) !== '')) {
      ignoredColumns.push(String(column + 1))
    }
  }
  return { nameColumn: 0, membersColumn: -1, ignoredColumns }
}

/**
 * A first line is a header only when every filled cell is a known heading. A single cell must
 * be a name heading, so a list that starts with a club or a rating is no header.
 */
const isHeaderRecord = (record: string[] | undefined) => {
  const cells = (record ?? []).map(normalizeHeader).filter(Boolean)
  if (cells.length === 0 || !cells.every((cell) => knownHeaders.includes(cell))) {
    return false
  }
  return cells.length > 1 || [...nameHeaders, ...teamHeaders].includes(cells[0])
}

/** Participants from plain text with one name per line. */
export const parseNameLines = (text: string): ImportedParticipant[] =>
  text
    .split('\n')
    .map(cleanName)
    .filter(Boolean)
    .map((name) => ({ name, members: [] }))

/**
 * Reads participants from CSV text. The delimiter (; , or tab) and an optional header row are
 * detected; without a header the first column is the name. Columns for club or rating are
 * reported as ignored because the tournament stores neither.
 */
export const parseParticipantCsv = (text: string): ParticipantCsvPreview => {
  const delimiter = detectDelimiter(text)
  const parsed = parseCsv(text, delimiter)
  const firstIndex = parsed.findIndex((record) => !isBlankRecord(record))
  const hasHeader = firstIndex >= 0 && isHeaderRecord(parsed[firstIndex])
  const headerIndex = hasHeader ? firstIndex : -1
  const dataRecords = parsed.filter((_record, index) => index !== headerIndex)
  const layout = hasHeader
    ? getHeaderLayout(parsed[headerIndex])
    : getHeaderlessLayout(dataRecords.filter((record) => !isBlankRecord(record)))
  const missingNameColumn = hasHeader && layout.nameColumn < 0
  const entries: ImportedParticipant[] = []
  let skippedLineCount = 0
  for (const record of dataRecords) {
    const name = cleanName(lookupCell(record, layout.nameColumn))
    if (name === '') {
      skippedLineCount += 1
    } else {
      entries.push({ name, members: splitMembers(lookupCell(record, layout.membersColumn)) })
    }
  }
  return {
    entries: missingNameColumn ? [] : entries,
    delimiter,
    hasHeader,
    headerLabels: hasHeader ? parsed[headerIndex].map((cell) => cell.trim()).filter(Boolean) : [],
    missingNameColumn,
    skippedLineCount: missingNameColumn ? 0 : skippedLineCount,
    ignoredColumns: layout.ignoredColumns,
    hasMembers: entries.some((entry) => entry.members.length > 0),
  }
}

const nameKey = (name: string) => name.trim().toLocaleLowerCase()

/** Names (first spelling) that occur more than once in the list, ignoring case. */
export const findDuplicateNames = (names: string[]) => {
  const seen = new Set<string>()
  const duplicates = new Map<string, string>()
  for (const name of names) {
    const key = nameKey(name)
    if (seen.has(key) && !duplicates.has(key)) {
      duplicates.set(key, name)
    }
    seen.add(key)
  }
  return [...duplicates.values()]
}

/** The imported names that a participant of the tournament already has (ignoring case). */
export const findExistingNames = (names: string[], existingNames: string[]) => {
  const existing = new Set(existingNames.map(nameKey))
  return [...new Set(names.filter((name) => existing.has(nameKey(name))))]
}
