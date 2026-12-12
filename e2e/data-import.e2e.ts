import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import {
  exportFromSettings,
  importIntoLibrary,
  importIntoSettings,
  toJsonFile,
  type Export,
} from './support/backup'
import {
  createTournament,
  openLibrary,
  readHeaderName,
  readLibrary,
  readLibraryNames,
  waitForHeaderName,
  waitForLibraryNames,
} from './support/library'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  clickButton,
  defaultWaitMs,
  expectText,
  findByName,
  getFocusedName,
} from './support/queries'
import { typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings } from './support/settings'
import { readTable } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'

const session = useE2eSession()

const players = ['Anna', 'Bernd', 'Clara', 'Dieter']

/** A tournament named "Quelle" with four participants and a played first round, exported. */
const exportPlayedTournament = async (page: Page): Promise<Export> => {
  await changeSettings(page, () => typeIntoField(page, '#tournament-name', 'Quelle'))
  await addParticipants(page, players)
  await createRound(page)
  await startRound(page)
  for (const match of await getMatches(page)) {
    await fillScores(page, { ...match, sets: [[11, 5]] })
  }
  return exportFromSettings(page)
}

const readStandings = async (page: Page) => {
  await openSection(page, 'Tabelle')
  const rows = await readTable(page)
  return rows.map((row) => [row['spieler'], row['siege'], row['punkte']])
}

const versionOneFile = {
  version: 1,
  tournamentName: 'Altes Turnier',
  participantType: 'players',
  courtCount: 2,
  defaultWinningGames: 2,
  defaultSetPoints: 11,
  expectedDurationMinutes: 20,
  breakBetweenMatchesMinutes: 5,
  scheduledStart: '',
  players: [
    { id: 'p1', name: 'Alt A', wins: 0, losses: 0, scored: 0, conceded: 0 },
    { id: 'p2', name: 'Alt B', wins: 0, losses: 0, scored: 0, conceded: 0 },
  ],
  rounds: [],
}

describe('importing as a new tournament from the list', () => {
  it('restores an export as an additional tournament with the same standings', async () => {
    const page = await openOrganiser(session.context, session.host)
    const exported = await exportPlayedTournament(page)
    const standings = await readStandings(page)
    await openLibrary(page)
    await createTournament(page, 'Ziel')
    await expectText(page, '„Ziel“ angelegt.')

    await importIntoLibrary(page, { name: exported.fileName, content: exported.text })

    await expectText(page, '„Quelle“ angelegt.')
    // The import does not change the open tournament.
    expect(await readLibrary(page)).toEqual([
      { name: 'Quelle', active: false },
      { name: 'Ziel', active: true },
      { name: 'Quelle', active: false },
    ])
    expect(await readHeaderName(page)).toBe('Ziel')
    // Remove the original (first in the list) and open the copy.
    await clickButton(page, 'Quelle löschen')
    await clickButton(page, 'Turnier löschen')
    await waitForLibraryNames(page, ['Ziel', 'Quelle'])
    await clickButton(page, 'Quelle öffnen')
    await expectText(page, '„Quelle“ geöffnet.')
    expect(await readStandings(page)).toEqual(standings)
    const copy = await exportFromSettings(page)
    // A copy under a new id: only the identity differs.
    expect(copy.snapshot.id).not.toBe(exported.snapshot.id)
    expect({ ...copy.snapshot, id: '' }).toEqual({ ...exported.snapshot, id: '' })
  })

  it('imports the same file twice as two independent tournaments', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    const file = toJsonFile('doppelt.json', { ...versionOneFile, tournamentName: 'Doppelt' })

    await importIntoLibrary(page, file)
    await expectText(page, '„Doppelt“ angelegt.')
    await importIntoLibrary(page, file)

    await waitForLibraryNames(page, ['Tourny', 'Doppelt', 'Doppelt'])
    await clickButton(page, 'Doppelt umbenennen')
    await page.keyboard.type('Erste Kopie')
    await page.keyboard.press('Enter')
    await waitForLibraryNames(page, ['Tourny', 'Erste Kopie', 'Doppelt'])
  })

  it('accepts an export of the older format version 1', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)

    await importIntoLibrary(page, toJsonFile('alt.json', versionOneFile))

    await expectText(page, '„Altes Turnier“ angelegt.')
    await clickButton(page, 'Altes Turnier öffnen')
    await expectText(page, '„Altes Turnier“ geöffnet.')
    await openSection(page, 'Tabelle')
    await expectText(page, 'Alt A')
    await expectText(page, 'Alt B')
  })

  it('imports the same file again after an invalid one', async () => {
    const page = await openOrganiser(session.context, session.host, {
      knownErrors: ['The import file could not be read'],
    })
    await openLibrary(page)
    const valid = toJsonFile('gut.json', { ...versionOneFile, tournamentName: 'Gut' })

    await importIntoLibrary(page, { name: 'kaputt.json', content: 'nicht json' })
    await expectText(page, 'Diese JSON-Datei konnte nicht importiert werden.')
    await importIntoLibrary(page, valid)

    await expectText(page, '„Gut“ angelegt.')
    // The error is gone once an import works.
    expect(await page.$('[role="alert"]:not(:empty)')).toBeNull()
    expect(await readLibraryNames(page)).toEqual(['Tourny', 'Gut'])
  })
})

describe('importing from the settings', () => {
  const importFile = toJsonFile('import.json', { ...versionOneFile, tournamentName: 'Import' })

  it('asks how to import and leaves everything unchanged on cancel', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna'])

    await importIntoSettings(page, importFile)

    const dialog = await findByName(page, '„Import“ importieren', 'dialog')
    await expectText(
      page,
      'Soll „Import“ als neues Turnier angelegt werden oder das aktuelle Turnier „Tourny“ ersetzen? Beim Ersetzen gehen die Daten von „Tourny“ verloren.',
    )
    // The safe choice has the focus.
    expect(await getFocusedName(page)).toBe('Als neues Turnier importieren')
    expect(await dialog.evaluate((element) => (element as HTMLDialogElement).open)).toBe(true)
    await clickButton(page, 'Abbrechen')
    await page.waitForSelector('#import-confirm-title', { hidden: true, timeout: defaultWaitMs })
    await clickButton(page, 'Abbrechen')
    await openLibrary(page)
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
  })

  it('closes the question with Escape without importing', async () => {
    const page = await openOrganiser(session.context, session.host)
    await importIntoSettings(page, importFile)
    await findByName(page, '„Import“ importieren', 'dialog')

    await page.keyboard.press('Escape')

    await page.waitForSelector('#import-confirm-title', { hidden: true, timeout: defaultWaitMs })
    await clickButton(page, 'Abbrechen')
    await openLibrary(page)
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
  })

  it('adds the file as a new tournament and offers to open it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await importIntoSettings(page, importFile)

    await clickButton(page, 'Als neues Turnier importieren')

    await expectText(page, '„Import“ angelegt.')
    expect(await readHeaderName(page)).toBe('Tourny')
    await clickButton(page, 'Öffnen')
    await waitForHeaderName(page, 'Import')
    await clickButton(page, 'Abbrechen')
    await openLibrary(page)
    expect(await readLibrary(page)).toEqual([
      { name: 'Tourny', active: false },
      { name: 'Import', active: true },
    ])
  })

  it('replaces the open tournament and can undo it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna'])
    await importIntoSettings(page, importFile)

    await clickButton(page, 'Ersetzen')

    await expectText(page, 'Aktuelles Turnier durch „Import“ ersetzt.')
    await waitForHeaderName(page, 'Import')
    await clickButton(page, 'Abbrechen')
    await openSection(page, 'Tabelle')
    await expectText(page, 'Alt A')
    await expectText(page, 'Turnier durch den Import ersetzt')
    await clickButton(page, 'Rückgängig')
    await waitForHeaderName(page, 'Tourny')
    await expectText(page, 'Anna')
    await openLibrary(page)
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
  })
})
