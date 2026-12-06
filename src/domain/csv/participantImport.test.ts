import { describe, expect, it } from 'vitest'
import { CSV_BOM } from './csv'
import {
  findDuplicateNames,
  findExistingNames,
  parseNameLines,
  parseParticipantCsv,
  splitMembers,
} from './participantImport'

const names = (text: string) => parseParticipantCsv(text).entries.map((entry) => entry.name)

describe('parseParticipantCsv ratings', () => {
  it.each(['rating', 'Elo', 'DWZ', 'LK', 'Wertung'])(
    'maps the %s heading to the rating',
    (heading) => {
      const preview = parseParticipantCsv(`Name;${heading}\nAnna;18,5`)
      expect(preview.entries[0].rating).toBe(18.5)
      expect(preview.ignoredColumns).toEqual([])
    },
  )

  it('imports without a rating for empty cells and counts invalid ones', () => {
    const preview = parseParticipantCsv('Name;Elo\nAnna;\nBen;abc\nCleo;1e3\nDora;99999')
    expect(preview.entries.map((entry) => entry.rating)).toEqual([
      undefined,
      undefined,
      undefined,
      10000,
    ])
    expect(preview.invalidRatingCount).toBe(2)
  })

  it('counts ratings that are clamped to the sane range', () => {
    const preview = parseParticipantCsv('Name;Elo\nAnna;99999\nBen;1500')
    expect(preview.clampedRatingCount).toBe(1)
  })

  it('has no ratings without a rating column', () => {
    const preview = parseParticipantCsv('Name;Club\nAnna;TV')
    expect(preview.hasRatings).toBe(false)
    expect(preview.invalidRatingCount).toBe(0)
  })
})

describe('parseParticipantCsv', () => {
  it('reads a header with name, club and rating and ignores only the club', () => {
    const preview = parseParticipantCsv('Name;Club;Rating\nAnna;TV Nord;1800\nBen;SC Süd;1650')
    expect(preview.hasHeader).toBe(true)
    expect(preview.entries.map((entry) => entry.name)).toEqual(['Anna', 'Ben'])
    expect(preview.entries.map((entry) => entry.rating)).toEqual([1800, 1650])
    expect(preview.hasRatings).toBe(true)
    expect(preview.ignoredColumns).toEqual(['Club'])
    expect(preview.delimiter).toBe(';')
  })

  it('understands German headers and any column order', () => {
    const preview = parseParticipantCsv('Verein,Wertung,Spieler\nTV,1500,Anna')
    expect(names('Verein,Wertung,Spieler\nTV,1500,Anna')).toEqual(['Anna'])
    expect(preview.entries[0].rating).toBe(1500)
    expect(preview.ignoredColumns).toEqual(['Verein'])
  })

  it('works without a header: the first column is the name', () => {
    const preview = parseParticipantCsv('Anna;TV Nord\nBen;')
    expect(preview.hasHeader).toBe(false)
    expect(preview.entries.map((entry) => entry.name)).toEqual(['Anna', 'Ben'])
    expect(preview.ignoredColumns).toEqual(['2'])
  })

  it('reads a single column without delimiter', () => {
    expect(names('Anna\nBen\nCleo')).toEqual(['Anna', 'Ben', 'Cleo'])
  })

  it('detects tab and comma delimiters', () => {
    expect(names('name\tclub\nAnna\tX')).toEqual(['Anna'])
    expect(names('name,club\nAnna,X')).toEqual(['Anna'])
  })

  it('handles quoted names with delimiters, quotes and line breaks', () => {
    const text = 'name;club\n"Smith; John";X\n"The ""Aces""";Y\n"Two\nLines";Z'
    expect(names(text)).toEqual(['Smith; John', 'The "Aces"', 'Two Lines'])
  })

  it('ignores a byte order mark before the header', () => {
    const preview = parseParticipantCsv(`${CSV_BOM}name;team\nAnna;A`)
    expect(preview.hasHeader).toBe(true)
    expect(preview.entries).toHaveLength(1)
  })

  it('keeps unicode names', () => {
    expect(names('name\nZoë Müller\n李雷\nŁukasz 😀')).toEqual(['Zoë Müller', '李雷', 'Łukasz 😀'])
  })

  it('reads members of fixed teams', () => {
    const preview = parseParticipantCsv('team;members\nNorth Stars;Anna | Ben\nRiver;Cleo')
    expect(preview.entries).toEqual([
      { name: 'North Stars', members: ['Anna', 'Ben'] },
      { name: 'River', members: ['Cleo'] },
    ])
    expect(preview.hasMembers).toBe(true)
    expect(preview.ignoredColumns).toEqual([])
  })

  it('splits members at line breaks in a quoted cell', () => {
    const preview = parseParticipantCsv('Name;Mitglieder\nTeam A;"Anna\nBen"')
    expect(preview.entries[0].members).toEqual(['Anna', 'Ben'])
  })

  it('prefers a name column over a team column', () => {
    const preview = parseParticipantCsv('name;team\nAnna;Reds')
    expect(preview.entries[0].name).toBe('Anna')
    expect(preview.ignoredColumns).toEqual(['team'])
  })

  it('counts blank lines and lines without a name as skipped', () => {
    const preview = parseParticipantCsv('name;club\nAnna;X\n\n;Y\nBen;Z\n')
    expect(preview.entries.map((entry) => entry.name)).toEqual(['Anna', 'Ben'])
    expect(preview.skippedLineCount).toBe(2)
  })

  it('treats a first line without a name heading as data', () => {
    const preview = parseParticipantCsv('club;rating\nTV;1500')
    expect(preview.hasHeader).toBe(false)
    expect(preview.entries.map((entry) => entry.name)).toEqual(['club', 'TV'])
  })

  it('returns nothing for empty text', () => {
    const preview = parseParticipantCsv('')
    expect(preview.entries).toEqual([])
    expect(preview.missingNameColumn).toBe(false)
  })

  it('trims whitespace and handles CRLF files', () => {
    expect(names('name;club\r\n  Anna  ;X\r\nBen;Y\r\n')).toEqual(['Anna', 'Ben'])
  })
})

describe('header detection', () => {
  it('does not treat a first entry such as a club or rating word as a header', () => {
    expect(names('Elo\nAnna')).toEqual(['Elo', 'Anna'])
    expect(names('Verein\nAnna')).toEqual(['Verein', 'Anna'])
    expect(parseParticipantCsv('Elo\nAnna').hasHeader).toBe(false)
  })

  it('recognises a club export header with unknown columns', () => {
    const preview = parseParticipantCsv('Nr;Name;Verein\n1;Anna;TV\n2;Ben;SC')
    expect(preview.hasHeader).toBe(true)
    expect(preview.entries.map((entry) => entry.name)).toEqual(['Anna', 'Ben'])
    expect(preview.ignoredColumns).toEqual(['Nr', 'Verein'])
    expect(names('Name;Verein;E-Mail\nAnna;TV;a@x.de')).toEqual(['Anna'])
    expect(names('Name;Jahrgang\nAnna;1990')).toEqual(['Anna'])
  })

  it('reads a ragged file whose header has one cell', () => {
    const preview = parseParticipantCsv('Name\nAnna;TSV\nBen;SC')
    expect(preview.hasHeader).toBe(true)
    expect(preview.entries.map((entry) => entry.name)).toEqual(['Anna', 'Ben'])
  })

  it('accepts a single name heading and reports the headings', () => {
    const single = parseParticipantCsv('Name\nAnna')
    expect(single.hasHeader).toBe(true)
    expect(single.headerLabels).toEqual(['Name'])
    expect(parseParticipantCsv('Name;Verein;Elo\nAnna;TV;1').headerLabels).toEqual([
      'Name',
      'Verein',
      'Elo',
    ])
  })

  it('keeps comma names in a single column list', () => {
    expect(names('Name\nMüller, Max\nSchmidt, Anna')).toEqual(['Müller, Max', 'Schmidt, Anna'])
  })
})

describe('name cleanup', () => {
  it('collapses spaces and line breaks inside names and members', () => {
    const preview = parseParticipantCsv('name;members\n"Anna\n  Maria   Müller";"Ben   X|Cleo"')
    expect(preview.entries).toEqual([{ name: 'Anna Maria Müller', members: ['Ben X', 'Cleo'] }])
    expect(parseNameLines('A    B')).toEqual([{ name: 'A B', members: [] }])
  })

  it('reads a quoted name that follows a space', () => {
    expect(names('name;club\n "Smith; John";X')).toEqual(['Smith; John'])
  })
})

describe('parseNameLines', () => {
  it('trims and skips blank lines', () => {
    expect(parseNameLines(' Anna \n\n Ben ')).toEqual([
      { name: 'Anna', members: [] },
      { name: 'Ben', members: [] },
    ])
  })
})

describe('splitMembers', () => {
  it('splits at bars and line breaks and drops empty names', () => {
    expect(splitMembers('Anna|| Ben \r\nCleo|')).toEqual(['Anna', 'Ben', 'Cleo'])
  })
})

describe('duplicates', () => {
  it('finds names that occur more than once, ignoring case', () => {
    expect(findDuplicateNames(['Anna', 'Ben', 'anna', 'ANNA'])).toEqual(['anna'])
  })

  it('finds names that already exist', () => {
    expect(findExistingNames(['Anna', 'Cleo', 'anna'], ['ANNA', 'Dora'])).toEqual(['Anna', 'anna'])
  })
})
