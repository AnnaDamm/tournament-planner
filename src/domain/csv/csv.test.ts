import { describe, expect, it } from 'vitest'
import {
  CSV_BOM,
  decodeCsvBytes,
  detectDelimiter,
  escapeFormula,
  parseCsv,
  serializeCsv,
} from './csv'

describe('parseCsv', () => {
  it('splits records and cells', () => {
    expect(parseCsv('a;b\nc;d', ';')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })

  it('accepts CRLF, CR and a missing final line break', () => {
    expect(parseCsv('a\r\nb\rc', ';')).toEqual([['a'], ['b'], ['c']])
    expect(parseCsv('a\r\nb\r\n', ';')).toEqual([['a'], ['b']])
  })

  it('keeps delimiters, line breaks and doubled quotes inside quoted cells', () => {
    const text = '"Smith; John";"say ""hi""";"two\nlines"'
    expect(parseCsv(text, ';')).toEqual([['Smith; John', 'say "hi"', 'two\nlines']])
  })

  it('keeps empty cells and a quoted empty cell at the end', () => {
    expect(parseCsv('a;;c', ';')).toEqual([['a', '', 'c']])
    expect(parseCsv('a;""', ';')).toEqual([['a', '']])
  })

  it('reports a blank line as a record with one empty cell', () => {
    expect(parseCsv('a\n\nb', ';')).toEqual([['a'], [''], ['b']])
  })

  it('ignores a byte order mark', () => {
    expect(parseCsv(`${CSV_BOM}name;team`, ';')).toEqual([['name', 'team']])
  })

  it('treats a quote inside an unquoted cell literally', () => {
    expect(parseCsv('5" pipe;x', ';')).toEqual([['5" pipe', 'x']])
  })

  it('ignores spaces before an opening quote', () => {
    expect(parseCsv('a;  "b;c"', ';')).toEqual([['a', 'b;c']])
  })

  it('reads an unterminated quote up to the end', () => {
    expect(parseCsv('"open;cell', ';')).toEqual([['open;cell']])
  })

  it('keeps unicode names', () => {
    expect(parseCsv('Zoë Müller;李雷;😀', ';')).toEqual([['Zoë Müller', '李雷', '😀']])
  })

  it('returns no records for empty text', () => {
    expect(parseCsv('', ';')).toEqual([])
  })
})

describe('detectDelimiter', () => {
  it('detects semicolon, comma and tab', () => {
    expect(detectDelimiter('a;b\nc;d')).toBe(';')
    expect(detectDelimiter('a,b\nc,d')).toBe(',')
    expect(detectDelimiter('a\tb\nc\td')).toBe('\t')
  })

  it('ignores delimiters inside quotes', () => {
    expect(detectDelimiter('"a,b";c\n"d,e";f')).toBe(';')
  })

  it('prefers the delimiter that splits more lines', () => {
    expect(detectDelimiter('a;b\nc;d\ne;f,g')).toBe(';')
  })

  it('does not split a single column at commas inside names', () => {
    const text = 'Name\nMüller, Max\nSchmidt, Anna'
    expect(parseCsv(text, detectDelimiter(text))).toEqual([
      ['Name'],
      ['Müller, Max'],
      ['Schmidt, Anna'],
    ])
  })

  it('accepts a delimiter whose first line splits and later lines have fewer cells', () => {
    expect(detectDelimiter('name;club\nAnna;TV\nBen')).toBe(';')
  })

  it('rejects a delimiter that gives a later line more cells than the first', () => {
    expect(detectDelimiter('Anna\nBen, Jr, Sr')).not.toBe(',')
  })

  it('uses one column when nothing splits', () => {
    const text = 'Anna\nBen'
    expect(parseCsv(text, detectDelimiter(text))).toEqual([['Anna'], ['Ben']])
  })

  it('works with a byte order mark', () => {
    expect(detectDelimiter(`${CSV_BOM}a,b\nc,d`)).toBe(',')
  })
})

describe('escapeFormula', () => {
  it.each(['=1+1', '+49', '-5', '@SUM(A1)', '\tcmd', '\rcmd'])('prefixes %j', (value) => {
    expect(escapeFormula(value)).toBe(`'${value}`)
  })

  it('leaves other text alone', () => {
    expect(escapeFormula('Anna = best')).toBe('Anna = best')
    expect(escapeFormula("'quoted")).toBe("'quoted")
  })
})

describe('serializeCsv', () => {
  it('joins with CRLF and the chosen delimiter', () => {
    expect(
      serializeCsv([
        ['a', 'b'],
        ['c', 'd'],
      ]),
    ).toBe('a;b\r\nc;d\r\n')
    expect(serializeCsv([['a', 'b']], { delimiter: ',' })).toBe('a,b\r\n')
  })

  it('quotes delimiters, quotes and line breaks', () => {
    const text = serializeCsv([['a;b', 'say "hi"', 'x\ny']])
    expect(text).toBe('"a;b";"say ""hi""";"x\ny"\r\n')
  })

  it('does not quote a comma when the delimiter is a semicolon', () => {
    expect(serializeCsv([['Smith, John']])).toBe('Smith, John\r\n')
  })

  it('neutralises formulas in text but not in numbers', () => {
    expect(serializeCsv([['=HYPERLINK("x")', -3, '+5']])).toBe('"\'=HYPERLINK(""x"")";-3;\'+5\r\n')
  })

  it('writes numbers with the chosen decimal separator', () => {
    expect(serializeCsv([['Anna', 1.5, 2, -0.25]])).toBe('Anna;1.5;2;-0.25\r\n')
    expect(serializeCsv([['Anna', 1.5, 2, -0.25]], { decimalSeparator: ',' })).toBe(
      'Anna;1,5;2;-0,25\r\n',
    )
  })

  it('does not change a decimal point inside text', () => {
    expect(serializeCsv([['1.5']], { decimalSeparator: ',' })).toBe('1.5\r\n')
  })

  it('adds the byte order mark on request', () => {
    expect(serializeCsv([['ä']], { bom: true })).toBe(`${CSV_BOM}ä\r\n`)
    expect(serializeCsv([['ä']]).startsWith(CSV_BOM)).toBe(false)
  })

  it('round-trips awkward cells', () => {
    const rows = [['Zoë "Z" Müller', 'a;b', 'line\nbreak', 'plain']]
    expect(parseCsv(serializeCsv(rows), ';')).toEqual(rows)
  })
})

describe('decodeCsvBytes', () => {
  it('decodes UTF-8', () => {
    const bytes = new TextEncoder().encode('Müller')
    expect(decodeCsvBytes(bytes.buffer as ArrayBuffer)).toBe('Müller')
  })

  it('decodes UTF-16 with a byte order mark in both byte orders', () => {
    const text = 'Name;Müller'
    const little = new Uint8Array([0xff, 0xfe, ...[...text].flatMap((c) => [c.charCodeAt(0), 0])])
    const big = new Uint8Array([0xfe, 0xff, ...[...text].flatMap((c) => [0, c.charCodeAt(0)])])
    expect(decodeCsvBytes(little.buffer)).toBe(text)
    expect(decodeCsvBytes(big.buffer)).toBe(text)
  })

  it('decodes UTF-8 with a byte order mark', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x41])
    expect(parseCsv(decodeCsvBytes(bytes.buffer), ';')).toEqual([['A']])
  })

  it('falls back to Windows-1252', () => {
    const bytes = new Uint8Array([0x4d, 0xfc, 0x6c, 0x6c, 0x65, 0x72])
    expect(decodeCsvBytes(bytes.buffer)).toBe('Müller')
  })
})
