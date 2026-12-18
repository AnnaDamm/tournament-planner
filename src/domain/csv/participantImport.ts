import { isRatingClamped, parseRatingText } from '../rating'
import { detectDelimiter, parseCsv, type CsvDelimiter } from './csv'

export type ImportedParticipant = {
  name: string
  /** Names of the members of a fixed team; empty for single players. */
  members: string[]
  /** Strength from a rating column; missing when the cell is empty or no valid number. */
  rating?: number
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
  /** Some entry carries a rating. */
  hasRatings: boolean
  /** Entries of a rating column whose cell holds no valid number (empty cells are not counted). */
  invalidRatingCount: number
  /** Ratings outside the sane range that are imported clamped to it. */
  clampedRatingCount: number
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
const ratingHeaders = ['rating', 'elo', 'dwz', 'lk', 'wertung', 'wertungszahl', 'ewz']
const normalizeHeader = (cell: string) => cell.trim().toLocaleLowerCase()

const isBlankRecord = (record: string[]) => record.every((cell) => cell.trim() === '')

const findColumn = (headers: string[], candidates: string[]) =>
  headers.findIndex((header) => candidates.includes(header))

const lookupCell = (record: string[], column: number) =>
  column >= 0 ? (record[column] ?? '').trim() : ''

/** Line breaks and runs of spaces inside a name become a single space. */
export const cleanName = (value: string) => value.replace(/\s+/g, ' ').trim()

/** Member names inside one cell are separated by a vertical bar or by line breaks. */
export const splitMembers = (cell: string) =>
  cell
    .split(/[|\r\n]+/)
    .map(cleanName)
    .filter(Boolean)

type Layout = {
  nameColumn: number
  membersColumn: number
  ratingColumn: number
  ignoredColumns: string[]
}

const getHeaderLayout = (headerRecord: string[]): Layout => {
  const headers = headerRecord.map(normalizeHeader)
  const nameColumn = findColumn(headers, nameHeaders)
  const usedNameColumn = nameColumn >= 0 ? nameColumn : findColumn(headers, teamHeaders)
  const membersColumn = findColumn(headers, memberHeaders)
  const ratingColumn = findColumn(headers, ratingHeaders)
  const usedColumns = [usedNameColumn, membersColumn, ratingColumn]
  const ignoredColumns = headerRecord
    .map((label, column) => ({ label: label.trim(), column }))
    .filter(({ label }) => label !== '')
    .filter(({ column }) => !usedColumns.includes(column))
    .map(({ label }) => label)
  return { nameColumn: usedNameColumn, membersColumn, ratingColumn, ignoredColumns }
}

const getHeaderlessLayout = (records: string[][]): Layout => {
  const width = Math.max(0, ...records.map((record) => record.length))
  const ignoredColumns: string[] = []
  for (let column = 1; column < width; column += 1) {
    if (records.some((record) => lookupCell(record, column) !== '')) {
      ignoredColumns.push(String(column + 1))
    }
  }
  return { nameColumn: 0, membersColumn: -1, ratingColumn: -1, ignoredColumns }
}

/**
 * A first line is a header when one of its cells is a name or team heading; other cells may be
 * anything (club exports have columns such as "Nr" or "Jahrgang"). A list whose first entry is
 * only a club or a rating word is therefore no header.
 */
const isHeaderRecord = (record: string[] | undefined) =>
  (record ?? []).some((cell) => [...nameHeaders, ...teamHeaders].includes(normalizeHeader(cell)))

/** Participants from plain text with one name per line. */
export const parseNameLines = (text: string): ImportedParticipant[] =>
  text
    .split('\n')
    .map(cleanName)
    .filter(Boolean)
    .map((name) => ({ name, members: [] }))

type ReadRecords = {
  entries: ImportedParticipant[]
  skippedLineCount: number
  invalidRatingCount: number
  clampedRatingCount: number
}

/** The participants of the data rows, with counts of what was skipped or corrected. */
const readRecords = (dataRecords: string[][], layout: Layout): ReadRecords => {
  const result: ReadRecords = {
    entries: [],
    skippedLineCount: 0,
    invalidRatingCount: 0,
    clampedRatingCount: 0,
  }
  for (const record of dataRecords) {
    const name = cleanName(lookupCell(record, layout.nameColumn))
    if (name === '') {
      result.skippedLineCount += 1
      continue
    }
    const ratingCell = lookupCell(record, layout.ratingColumn)
    const rating = parseRatingText(ratingCell)
    if (ratingCell !== '' && rating === undefined) {
      result.invalidRatingCount += 1
    }
    if (isRatingClamped(ratingCell)) {
      result.clampedRatingCount += 1
    }
    const members = splitMembers(lookupCell(record, layout.membersColumn))
    result.entries.push({ name, members, ...(rating === undefined ? {} : { rating }) })
  }
  return result
}

/**
 * Reads participants from CSV text. The delimiter (; , or tab) and an optional header row are
 * detected; without a header the first column is the name. A rating column (Rating, Elo, DWZ,
 * LK, Wertung) is stored; columns for club and the like are reported as ignored.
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
  const read = readRecords(dataRecords, layout)
  const { entries } = read
  return {
    entries: missingNameColumn ? [] : entries,
    delimiter,
    hasHeader,
    headerLabels: hasHeader ? parsed[headerIndex].map((cell) => cell.trim()).filter(Boolean) : [],
    missingNameColumn,
    skippedLineCount: missingNameColumn ? 0 : read.skippedLineCount,
    ignoredColumns: layout.ignoredColumns,
    hasMembers: entries.some((entry) => entry.members.length > 0),
    hasRatings: entries.some((entry) => entry.rating !== undefined),
    invalidRatingCount: missingNameColumn ? 0 : read.invalidRatingCount,
    clampedRatingCount: missingNameColumn ? 0 : read.clampedRatingCount,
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
