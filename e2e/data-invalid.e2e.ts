import { describe, expect, it } from 'vitest'
import { importIntoLibrary, importIntoSettings, toJsonFile } from './support/backup'
import { openLibrary, readHeaderName, readLibrary, readLibraryNames } from './support/library'
import { openOrganiser } from './support/pages'
import { clickButton, expectText } from './support/queries'
import { getAlerts } from './support/rounds'
import { useE2eSession } from './support/session'
import { addParticipants } from './support/tournament'
import type { UploadFile } from './support/uploads'

const session = useE2eSession()

const importError =
  'Diese JSON-Datei konnte nicht importiert werden. Sie ist kein gültiges JSON oder keine unterstützte Turnierdatei.'

// A file that could not even be parsed is logged by the app, which is expected here.
const knownErrors = ['The import file could not be read']

const validSnapshot = {
  version: 2,
  id: 'abc',
  tournamentName: 'Gültig',
  players: [{ id: 'p1', name: 'Anna' }],
  rounds: [],
  participantType: 'players',
  courtCount: 1,
}

type InvalidCase = { title: string; file: UploadFile }

const invalidFiles: InvalidCase[] = [
  { title: 'plain text', file: { name: 'text.json', content: 'Das ist kein JSON.' } },
  { title: 'an empty file', file: { name: 'leer.json', content: '' } },
  {
    title: 'JSON that stops in the middle',
    file: { name: 'abgeschnitten.json', content: '{"version": 2, "tournamentName": "Abge' },
  },
  { title: 'an empty object', file: toJsonFile('objekt.json', {}) },
  { title: 'a list', file: toJsonFile('liste.json', []) },
  { title: 'null', file: toJsonFile('null.json', null) },
  { title: 'a number', file: toJsonFile('zahl.json', 42) },
  {
    title: 'an unknown format version',
    file: toJsonFile('version.json', { ...validSnapshot, version: 3 }),
  },
  {
    title: 'participants that are no list',
    file: toJsonFile('teilnehmer.json', { ...validSnapshot, players: 'Anna' }),
  },
  {
    title: 'a participant without a name',
    file: toJsonFile('ohne-name.json', { ...validSnapshot, players: [{ id: 'p1' }] }),
  },
  {
    title: 'a tournament without a name',
    file: toJsonFile('ohne-turniername.json', { ...validSnapshot, tournamentName: '   ' }),
  },
  {
    title: 'rounds that are no list',
    file: toJsonFile('runden.json', { ...validSnapshot, rounds: {} }),
  },
]

describe('importing an invalid file from the list', () => {
  it.each(invalidFiles)('rejects $title and changes nothing', async ({ file }) => {
    const page = await openOrganiser(session.context, session.host, { knownErrors })
    await addParticipants(page, ['Anna'])
    await openLibrary(page)

    await importIntoLibrary(page, file)

    await expectText(page, importError)
    expect(await getAlerts(page)).toEqual([importError])
    expect(await readLibrary(page)).toEqual([{ name: 'Tourny', active: true }])
    expect(await readHeaderName(page)).toBe('Tourny')
  })
})

// The settings use the same parser as the list, so a few typical files are enough here.
const typicalInvalidFiles = invalidFiles.filter(({ title }) =>
  [
    'plain text',
    'an empty object',
    'an unknown format version',
    'participants that are no list',
  ].includes(title),
)

describe('importing an invalid file from the settings', () => {
  it.each(typicalInvalidFiles)('rejects $title without asking', async ({ file }) => {
    const page = await openOrganiser(session.context, session.host, { knownErrors })
    await addParticipants(page, ['Anna'])

    await importIntoSettings(page, file)

    await expectText(page, importError)
    expect(await getAlerts(page)).toEqual([importError])
    // Nothing to choose from: the question about new or replace is not shown.
    expect(await page.$('#import-confirm-title')).toBeNull()
    await clickButton(page, 'Abbrechen')
    await openLibrary(page)
    expect(await readLibrary(page)).toEqual([{ name: 'Tourny', active: true }])
  })
})

describe('importing a file with unusual content', () => {
  it('accepts a file with a byte order mark, as some editors save it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    const byteOrderMark = String.fromCodePoint(0xfeff)
    const content = JSON.stringify({ ...validSnapshot, tournamentName: 'Mit BOM' })

    await importIntoLibrary(page, { name: 'bom.json', content: byteOrderMark + content })

    await expectText(page, '„Mit BOM“ angelegt.')
  })

  it('shows names with markup characters as plain text', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    const name = 'Ünïcödé <i>fett</i> & "Zitat" 🎾'

    await importIntoLibrary(
      page,
      toJsonFile('sonderzeichen.json', { ...validSnapshot, tournamentName: name }),
    )

    await expectText(page, `„${name}“ angelegt.`)
    expect(await readLibraryNames(page)).toEqual(['Tourny', name])
    expect(await page.$('main li i')).toBeNull()
  })

  it('ignores fields it does not know', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    const file = toJsonFile('extra.json', {
      ...validSnapshot,
      tournamentName: 'Mit Extras',
      unknown: { a: 1 },
    })

    await importIntoLibrary(page, file)

    await expectText(page, '„Mit Extras“ angelegt.')
    expect(await readLibraryNames(page)).toEqual(['Tourny', 'Mit Extras'])
  })
})
