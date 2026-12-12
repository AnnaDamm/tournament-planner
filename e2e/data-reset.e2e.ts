import { describe, expect, it } from 'vitest'
import { openLibrary, readHeaderName, readLibraryNames, waitForHeaderName } from './support/library'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { byRole, clickButton, defaultWaitMs, expectText, findByName } from './support/queries'
import { getFieldValue, typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, openSettings } from './support/settings'
import { getParticipantNames } from './support/participants'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'

const session = useE2eSession()

const players = ['Anna', 'Bernd', 'Clara', 'Dieter']

// The confirmation dialog repeats the label of the button in the settings, so it is searched
// inside its own dialog.
const confirmDeleteAll = (page: Parameters<typeof clickButton>[0]) =>
  page.locator('dialog[aria-labelledby="delete-all-title"] ::-p-aria(Alles löschen)').click()

const playFirstRound = async (page: Parameters<typeof clickButton>[0]) => {
  await createRound(page)
  await startRound(page)
  for (const match of await getMatches(page)) {
    await fillScores(page, { ...match, sets: [[11, 5]] })
  }
}

describe('delete all', () => {
  it('asks first and keeps everything when it is cancelled', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)
    await openSettings(page)

    await clickButton(page, 'Alles löschen')

    await findByName(page, 'Alles löschen?', 'dialog')
    await expectText(page, 'Alle Teilnehmenden, Runden und Ergebnisse werden entfernt.')
    await page.locator('dialog[aria-labelledby="delete-all-title"] ::-p-aria(Abbrechen)').click()
    await page.waitForSelector('#delete-all-title', { hidden: true, timeout: defaultWaitMs })
    await clickButton(page, 'Abbrechen')
    await openSection(page, 'Tabelle')
    expect((await getParticipantNames(page)).toSorted()).toEqual(players)
  })

  it('removes participants, rounds and results but keeps the general settings', async () => {
    const page = await openOrganiser(session.context, session.host)
    await changeSettings(page, async () => {
      await typeIntoField(page, '#tournament-name', 'Vereinscup')
      await typeIntoField(page, '#court-count', '2')
    })
    await addParticipants(page, players)
    await playFirstRound(page)
    await openSettings(page)

    await clickButton(page, 'Alles löschen')
    await confirmDeleteAll(page)

    await expectText(page, 'Alle Turnierdaten gelöscht')
    await page.waitForSelector('#delete-all-title', { hidden: true, timeout: defaultWaitMs })
    expect(await getFieldValue(page, '#tournament-name')).toBe('Vereinscup')
    expect(await getFieldValue(page, '#court-count')).toBe('2')
    await clickButton(page, 'Abbrechen')
    expect(await readHeaderName(page)).toBe('Vereinscup')
    await openSection(page, 'Tabelle')
    expect(await getParticipantNames(page)).toEqual([])
    await expectText(page, '0 / 0')
  })

  it('can be undone with the button of the message', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)
    await playFirstRound(page)
    await openSettings(page)
    await clickButton(page, 'Alles löschen')
    await confirmDeleteAll(page)
    await expectText(page, 'Alle Turnierdaten gelöscht')
    await clickButton(page, 'Abbrechen')

    await clickButton(page, 'Rückgängig')

    await expectText(page, 'Änderung rückgängig gemacht.')
    await openSection(page, 'Tabelle')
    expect((await getParticipantNames(page)).toSorted()).toEqual(players)
    await expectText(page, '11:5 (+6)')
  })

  it('only empties the open tournament, not the others in the list', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna'])
    await openLibrary(page)
    await page.locator(byRole('button', 'Tourny als JSON exportieren')).wait()
    await page.type('#library-new-name', 'Zweites')
    await clickButton(page, 'Turnier anlegen')
    await waitForHeaderName(page, 'Zweites')
    await addParticipants(page, ['Bernd'])
    await openSettings(page)

    await clickButton(page, 'Alles löschen')
    await confirmDeleteAll(page)
    await expectText(page, 'Alle Turnierdaten gelöscht')
    await clickButton(page, 'Abbrechen')

    await openLibrary(page)
    expect(await readLibraryNames(page)).toEqual(['Tourny', 'Zweites'])
    await clickButton(page, 'Tourny öffnen')
    await waitForHeaderName(page, 'Tourny')
    await openSection(page, 'Tabelle')
    expect(await getParticipantNames(page)).toEqual(['Anna'])
  })
})
