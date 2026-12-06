export const CSV_BOM = '\u{FEFF}'

export type CsvDelimiter = ';' | ',' | '\t'
export type CsvCell = string | number
export type CsvRow = CsvCell[]

/** In the order they win a tie while detecting: a tab or semicolon is rarely part of a name. */
const candidateDelimiters: CsvDelimiter[] = ['\t', ';', ',']
const fallbackDelimiter: CsvDelimiter = ';'
const detectionSampleLength = 20_000

const stripBom = (text: string) => (text.startsWith(CSV_BOM) ? text.slice(1) : text)

type ParserState = {
  records: string[][]
  row: string[]
  field: string
  inQuotes: boolean
  /** Only a quote at the very start of a field opens a quoted section (RFC 4180). */
  atFieldStart: boolean
  /** A record has begun, so a final line without line break still counts. */
  recordOpen: boolean
}

const endField = (state: ParserState) => {
  state.row.push(state.field)
  state.field = ''
  state.atFieldStart = true
}

const endRecord = (state: ParserState) => {
  endField(state)
  state.records.push(state.row)
  state.row = []
  state.recordOpen = false
}

/** Handles one character inside quotes and returns how many characters were consumed. */
const readQuotedCharacter = (state: ParserState, input: string, index: number) => {
  const char = input[index]
  if (char !== '"') {
    state.field += char
    return 1
  }
  if (input[index + 1] === '"') {
    state.field += '"'
    return 2
  }
  state.inQuotes = false
  return 1
}

/** Handles one character outside quotes and returns how many characters were consumed. */
const readPlainCharacter = (
  state: ParserState,
  input: string,
  index: number,
  delimiter: CsvDelimiter,
) => {
  const char = input[index]
  if (char === '\r' || char === '\n') {
    endRecord(state)
    return char === '\r' && input[index + 1] === '\n' ? 2 : 1
  }
  state.recordOpen = true
  if (char === delimiter) {
    endField(state)
  } else if (char === '"' && state.atFieldStart) {
    state.inQuotes = true
    state.atFieldStart = false
  } else {
    state.field += char
    state.atFieldStart = false
  }
  return 1
}

/**
 * Splits CSV text into records of cells (RFC 4180): quoted cells may contain the delimiter,
 * line breaks and doubled quotes, and a leading byte order mark is ignored. A blank line is a
 * record with one empty cell, so callers can tell and report it.
 */
export const parseCsv = (text: string, delimiter: CsvDelimiter): string[][] => {
  const input = stripBom(text)
  const state: ParserState = {
    records: [],
    row: [],
    field: '',
    inQuotes: false,
    atFieldStart: true,
    recordOpen: false,
  }
  let index = 0
  while (index < input.length) {
    if (state.inQuotes) {
      index += readQuotedCharacter(state, input, index)
    } else {
      index += readPlainCharacter(state, input, index, delimiter)
    }
  }
  if (state.recordOpen) {
    endRecord(state)
  }
  return state.records
}

const isBlankRecord = (record: string[]) => record.every((cell) => cell.trim() === '')

/**
 * The delimiter that splits most lines of the start of the text into several cells; a tie goes to
 * the wider first line and then to tab, semicolon and comma in this order.
 */
export const detectDelimiter = (text: string): CsvDelimiter => {
  const sample = stripBom(text).slice(0, detectionSampleLength)
  let best: CsvDelimiter = fallbackDelimiter
  let bestSplitLines = 0
  let bestFirstWidth = 0
  for (const delimiter of candidateDelimiters) {
    const records = parseCsv(sample, delimiter).filter((record) => !isBlankRecord(record))
    const splitLines = records.filter((record) => record.length > 1).length
    const firstWidth = records[0]?.length ?? 0
    const isBetter =
      splitLines > bestSplitLines || (splitLines === bestSplitLines && firstWidth > bestFirstWidth)
    if (splitLines > 0 && isBetter) {
      best = delimiter
      bestSplitLines = splitLines
      bestFirstWidth = firstWidth
    }
  }
  return best
}

const formulaStarts = ['=', '+', '-', '@', '\t', '\r']

/**
 * Text that a spreadsheet would run as a formula gets a leading apostrophe (CSV injection).
 * Numbers are written as they are and never escaped.
 */
export const escapeFormula = (value: string) =>
  formulaStarts.some((start) => value.startsWith(start)) ? `'${value}` : value

const quoteCell = (value: string, delimiter: CsvDelimiter) => {
  const needsQuotes = [delimiter, '"', '\r', '\n'].some((special) => value.includes(special))
  return needsQuotes ? `"${value.replaceAll('"', '""')}"` : value
}

export const serializeCsvCell = (cell: CsvCell, delimiter: CsvDelimiter) => {
  if (typeof cell === 'number') {
    return String(cell)
  }
  return quoteCell(escapeFormula(cell), delimiter)
}

type SerializeOptions = {
  delimiter?: CsvDelimiter
  /** Excel opens a UTF-8 file with umlauts correctly only with a byte order mark. */
  bom?: boolean
}

/** The CSV text of the rows: CRLF line breaks, quoted where needed, formulas neutralised. */
export const serializeCsv = (rows: CsvRow[], options: SerializeOptions = {}) => {
  const { delimiter = ';', bom = false } = options
  const lines = rows.map((row) =>
    row.map((cell) => serializeCsvCell(cell, delimiter)).join(delimiter),
  )
  const body = lines.map((line) => `${line}\r\n`).join('')
  return bom ? CSV_BOM + body : body
}

/** The text of a CSV file: UTF-8, or Windows-1252 as Excel saves it in Germany. */
export const decodeCsvBytes = (bytes: ArrayBuffer) => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}
