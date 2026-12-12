import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { importIntoLibrary, toJsonFile } from './support/backup'
import { createTournament, openLibrary, readHeaderName, readLibraryNames } from './support/library'
import { captureDownload } from './support/downloads'
import { openOrganiser } from './support/pages'
import { byRole, clickButton, expectNoText, expectText, findByName } from './support/queries'
import { getAlerts } from './support/rounds'
import { useE2eSession } from './support/session'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

// The browser logs a failed write itself; the app reports it as a console error as well.
const storageErrors = ['Quota', 'quota', 'storage', 'Storage']

const openOrganiserWithFullStorage = async () => {
  const page = await openOrganiser(session.context, session.host, { knownErrors: storageErrors })
  return page
}

/** Makes every write to the storage of the page fail, as a full browser storage does. */
const fillStorage = (page: Page) =>
  page.evaluate(() => {
    const original = Storage.prototype.setItem
    Object.assign(window, { restoreStorage: () => (Storage.prototype.setItem = original) })
    Storage.prototype.setItem = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    }
  })

const emptyStorage = (page: Page) =>
  page.evaluate(() => (window as unknown as { restoreStorage: () => void }).restoreStorage())

const warning = 'Deine Änderungen werden nicht gespeichert'

describe('a browser storage that is full', () => {
  it('warns persistently when changes cannot be saved', async () => {
    const page = await openOrganiserWithFullStorage()
    await fillStorage(page)

    await addParticipants(page, ['Anna'])

    await expectText(page, warning)
    await expectText(page, 'Der Browser-Speicher ist voll oder nicht verfügbar.')
    await findByName(page, 'Turnier exportieren (JSON)', 'button')
    await findByName(page, 'Alte Turniere löschen', 'link')
    expect((await getAlerts(page)).join(' ')).toContain(warning)
  })

  it('still exports the tournament with the changes that could not be saved', async () => {
    const page = await openOrganiserWithFullStorage()
    await fillStorage(page)
    await addParticipants(page, ['Anna', 'Bernd'])
    await expectText(page, warning)

    const download = await captureDownload(page, () =>
      clickButton(page, 'Turnier exportieren (JSON)'),
    )

    const names = (JSON.parse(download.text) as { players: { name: string }[] }).players.map(
      (player) => player.name,
    )
    expect(names).toEqual(['Anna', 'Bernd'])
  })

  it('leads to the list to delete old tournaments', async () => {
    const page = await openOrganiserWithFullStorage()
    await fillStorage(page)
    await addParticipants(page, ['Anna'])
    await expectText(page, warning)

    await page.locator(byRole('link', 'Alte Turniere löschen')).click()

    await page.waitForFunction(() => location.pathname === '/tournaments')
    await expectText(page, 'Gespeicherte Turniere')
  })

  it('clears the warning when saving works again', async () => {
    const page = await openOrganiserWithFullStorage()
    await fillStorage(page)
    await addParticipants(page, ['Anna'])
    await expectText(page, warning)

    await emptyStorage(page)
    await addParticipants(page, ['Bernd'])

    await page.waitForFunction(
      (text: string) => !document.body.innerText.includes(text),
      { timeout: 10_000 },
      warning,
    )
    await expectNoText(page, warning)
  })

  it('asks before another tournament is opened and the unsaved changes are lost', async () => {
    const page = await openOrganiserWithFullStorage()
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')
    await clickButton(page, 'Tourny öffnen')
    await expectText(page, '„Tourny“ geöffnet.')
    await fillStorage(page)
    await addParticipants(page, ['Anna'])
    await expectText(page, warning)
    await openLibrary(page)
    const questions: string[] = []
    page.on('dialog', async (dialog) => {
      questions.push(dialog.message())
      await dialog.dismiss()
    })

    await clickButton(page, 'Zweites öffnen')

    await expect
      .poll(() => questions)
      .toEqual([
        'Deine letzten Änderungen konnten nicht gespeichert werden und gehen verloren, wenn du fortfährst. Exportiere das Turnier vorher, wenn du sie brauchst. Trotzdem fortfahren?',
      ])
    expect(await readHeaderName(page)).toBe('Tourny')
  })

  it('reports that a new tournament could not be saved', async () => {
    const page = await openOrganiserWithFullStorage()
    await openLibrary(page)
    await fillStorage(page)

    await createTournament(page, 'Passt nicht')

    await expectText(
      page,
      'Das Turnier konnte nicht gespeichert werden. Möglicherweise ist der Browser-Speicher voll.',
    )
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
    expect(await readHeaderName(page)).toBe('Tourny')
  })

  it('reports that an imported file could not be saved', async () => {
    const page = await openOrganiserWithFullStorage()
    await openLibrary(page)
    await fillStorage(page)
    const file = toJsonFile('gut.json', {
      version: 2,
      id: 'abc',
      tournamentName: 'Gültig',
      players: [],
      rounds: [],
      participantType: 'players',
      courtCount: 1,
    })

    await importIntoLibrary(page, file)

    await expectText(
      page,
      'Die Turnierdatei ist gültig, konnte aber nicht gespeichert werden. Möglicherweise ist der Browser-Speicher voll: Lösche alte Turniere und versuche es erneut.',
    )
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
  })
})
