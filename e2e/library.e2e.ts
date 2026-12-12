import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import {
  createTournament,
  openLibrary,
  readHeaderName,
  readLibrary,
  readLibraryNames,
  waitForLibraryNames,
} from './support/library'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  byRole,
  clickButton,
  defaultWaitMs,
  expectNoText,
  expectText,
  fillLabelled,
  getMainText,
} from './support/queries'
import { useE2eSession } from './support/session'
import { getTableColumn } from './support/tables'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

const readParticipantNames = async (page: Page) => {
  await openSection(page, 'Tabelle')
  return (await getTableColumn(page, 'Spieler')).toSorted()
}

describe('the tournament list', () => {
  it('lists the first tournament as the active one', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openLibrary(page)

    expect(await readLibrary(page)).toEqual([{ name: 'Tourny', active: true }])
    await expectText(page, 'Alle in diesem Browser gespeicherten Turniere.')
    await expectText(page, 'Letzte Änderung:')
    // The open tournament cannot be opened again; every tournament can be renamed, set up,
    // exported and deleted.
    expect(await page.$(byRole('button', 'Tourny öffnen'))).toBeNull()
    for (const name of [
      'Tourny umbenennen',
      'Einstellungen von Tourny öffnen',
      'Tourny als JSON exportieren',
      'Tourny löschen',
    ]) {
      expect(await page.$(byRole('button', name)), name).not.toBeNull()
    }
  })

  it('creates a named tournament, opens it and keeps the other one', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await openLibrary(page)

    await createTournament(page, 'Frühjahrsturnier')

    await expectText(page, '„Frühjahrsturnier“ angelegt.')
    expect(await readLibrary(page)).toEqual([
      { name: 'Tourny', active: false },
      { name: 'Frühjahrsturnier', active: true },
    ])
    expect(await readHeaderName(page)).toBe('Frühjahrsturnier')
    expect(await readParticipantNames(page)).toEqual([])
  })

  it('creates a tournament with the Enter key and clears the field', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)

    await fillLabelled(page, 'Name des neuen Turniers', 'Vereinsmeisterschaft')
    await page.keyboard.press('Enter')

    await expectText(page, '„Vereinsmeisterschaft“ angelegt.')
    const field = await page.$eval(
      '#library-new-name',
      (input) => (input as HTMLInputElement).value,
    )
    expect(field).toBe('')
  })

  it('names a tournament without a name Tourny and trims the name', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)

    await createTournament(page, '   ')
    await expectText(page, '„Tourny“ angelegt.')
    await createTournament(page, '  Stadtcup  ')
    await expectText(page, '„Stadtcup“ angelegt.')

    expect(await readLibraryNames(page)).toEqual(['Tourny', 'Tourny', 'Stadtcup'])
  })

  it('takes at most 80 characters for a new name', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)

    await createTournament(page, 'x'.repeat(90))

    await waitForLibraryNames(page, ['Tourny', 'x'.repeat(80)])
  })

  it('opens another tournament with its own participants', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await openLibrary(page)
    await createTournament(page, 'Zweites Turnier')
    await expectText(page, '„Zweites Turnier“ angelegt.')
    await openSection(page, 'Tabelle')
    await addParticipants(page, ['Clara'])

    await openLibrary(page)
    await clickButton(page, 'Tourny öffnen')

    await expectText(page, '„Tourny“ geöffnet.')
    expect(await readLibrary(page)).toEqual([
      { name: 'Tourny', active: true },
      { name: 'Zweites Turnier', active: false },
    ])
    expect(await readHeaderName(page)).toBe('Tourny')
    expect(await readParticipantNames(page)).toEqual(['Anna', 'Bernd'])
  })

  it('keeps tournaments and the active one after a reload', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Bleibt')
    await expectText(page, '„Bleibt“ angelegt.')

    await page.reload({ waitUntil: 'load' })

    await page.waitForSelector('ul[aria-labelledby="library-list-title"] > li', {
      visible: true,
      timeout: defaultWaitMs,
    })
    expect(await readHeaderName(page)).toBe('Bleibt')
    expect(await readLibrary(page)).toEqual([
      { name: 'Tourny', active: false },
      { name: 'Bleibt', active: true },
    ])
  })

  it('shows nothing of the list on the page of a tournament without it', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openSection(page, 'Tabelle')

    expect(await getMainText(page)).not.toContain('Gespeicherte Turniere')
    await expectNoText(page, 'Als neu importieren')
  })
})
