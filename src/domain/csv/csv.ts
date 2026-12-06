export const CSV_BOM = '\u{FEFF}'

export type CsvDelimiter = ';' | ',' | '\t'
export type CsvCell = string | number
export type CsvRow = CsvCell[]

/** In the order they win a tie while detecting: a tab or semicolon is rarely part of a name. */
const candidateDelimiters: CsvDelimiter[] = ['\t', ';', ',']
/** One column: a tab does not occur in names. */
const fallbackDelimiter: CsvDelimiter = '\t'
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
  } else if (char === ' ' && state.atFieldStart) {
    // Spaces before an opening quote are not part of the cell; kept until we know.
    state.field += char
  } else if (char === '"' && state.atFieldStart) {
    state.field = ''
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

const mostLinesSplit = (records: string[][]) =>
  records.filter((record) => record.length > 1).length * 2 > records.length

/**
 * Several columns need a first line that splits and no later line with more cells. A
 * one-cell first line (header "Name" over rows "Anna;TSV") also counts when most other lines
 * split, but not for a comma: that would break "Müller, Max" lists under a "Name" heading.
 */
const hasConsistentSplit = (records: string[][], delimiter: CsvDelimiter) => {
  const firstWidth = records[0]?.length ?? 0
  if (firstWidth > 1) {
    return records.every((record) => record.length <= firstWidth)
  }
  const rest = records.slice(1)
  return delimiter !== ',' && rest.length > 0 && mostLinesSplit(rest)
}

/**
 * The delimiter that splits the first line and no later line into more cells; most split lines
 * win, then the wider first line, then tab, semicolon and comma in this order. A comma inside
 * names of a single-column list therefore never wins (the first line would not split).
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
    if (hasConsistentSplit(records, delimiter) && isBetter) {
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

export const serializeCsvCell = (
  cell: CsvCell,
  delimiter: CsvDelimiter,
  decimalSeparator: '.' | ',' = '.',
) => {
  if (typeof cell === 'number') {
    return String(cell).replace('.', decimalSeparator)
  }
  return quoteCell(escapeFormula(cell), delimiter)
}

type SerializeOptions = {
  delimiter?: CsvDelimiter
  /** German spreadsheets read "1,5" as a number but "1.5" as a date. */
  decimalSeparator?: '.' | ','
  /** Excel opens a UTF-8 file with umlauts correctly only with a byte order mark. */
  bom?: boolean
}

/** The CSV text of the rows: CRLF line breaks, quoted where needed, formulas neutralised. */
export const serializeCsv = (rows: CsvRow[], options: SerializeOptions = {}) => {
  const { delimiter = ';', decimalSeparator = '.', bom = false } = options
  const lines = rows.map((row) =>
    row.map((cell) => serializeCsvCell(cell, delimiter, decimalSeparator)).join(delimiter),
  )
  const body = lines.map((line) => `${line}\r\n`).join('')
  return bom ? CSV_BOM + body : body
}

const hasPrefix = (bytes: Uint8Array, prefix: number[]) =>
  prefix.every((byte, index) => bytes[index] === byte)

/**
 * The text of a CSV file: UTF-16 with a byte order mark (Excel's "Unicode text"), UTF-8, or
 * Windows-1252 as Excel saves it in Germany.
 */
export const decodeCsvBytes = (buffer: ArrayBuffer) => {
  const bytes = new Uint8Array(buffer)
  if (hasPrefix(bytes, [0xff, 0xfe])) {
    return new TextDecoder('utf-16le').decode(buffer)
  }
  if (hasPrefix(bytes, [0xfe, 0xff])) {
    return new TextDecoder('utf-16be').decode(buffer)
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}
