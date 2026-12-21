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
  expectText,
  fillLabelled,
  findByName,
  getFocusedName,
  getMainText,
} from './support/queries'
import { typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { addParticipants } from './support/tournament'
import { getParticipantNames } from './support/participants'

const session = useE2eSession()

const closedDialog = { hidden: true, timeout: defaultWaitMs }

describe('renaming a tournament', () => {
  it('renames an inactive tournament from the list', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')

    await clickButton(page, 'Tourny umbenennen')
    await fillLabelled(page, 'Turniername', 'Altes Turnier')
    await clickButton(page, 'Umbenennen')

    await expectText(page, '„Tourny“ in „Altes Turnier“ umbenannt.')
    expect(await readLibrary(page)).toEqual([
      { name: 'Altes Turnier', active: false },
      { name: 'Zweites', active: true },
    ])
    expect(await readHeaderName(page)).toBe('Zweites')
  })

  it('renames the open tournament everywhere, also in the header and the title', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)

    await clickButton(page, 'Tourny umbenennen')
    await fillLabelled(page, 'Turniername', 'Herbstpokal')
    await page.keyboard.press('Enter')

    await expectText(page, '„Tourny“ in „Herbstpokal“ umbenannt.')
    expect(await readHeaderName(page)).toBe('Herbstpokal')
    await page.waitForFunction(() => document.title.startsWith('Herbstpokal'), {
      timeout: defaultWaitMs,
    })
    expect(await readLibraryNames(page)).toEqual(['Herbstpokal'])
  })

  it('starts the dialog with the current name selected and keeps the old one on cancel', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)

    await clickButton(page, 'Tourny umbenennen')

    await findByName(page, 'Turnier umbenennen', 'dialog')
    const selection = await page.evaluate(() => {
      const field = document.querySelector<HTMLInputElement>('#rename-tournament-name')
      const selected = field?.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0)
      return { value: field?.value, selected }
    })
    expect(selection).toEqual({ value: 'Tourny', selected: 'Tourny' })
    await fillLabelled(page, 'Turniername', 'Verworfen')
    await clickButton(page, 'Abbrechen')
    await page.waitForSelector('dialog[open]', closedDialog)
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
    expect(await getFocusedName(page)).toBe('Tourny umbenennen')
  })

  it('closes the dialog with Escape and returns the focus to the rename button', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await clickButton(page, 'Tourny umbenennen')
    await findByName(page, 'Turnier umbenennen', 'dialog')

    await page.keyboard.press('Escape')

    await page.waitForSelector('dialog[open]', closedDialog)
    expect(await getFocusedName(page)).toBe('Tourny umbenennen')
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
  })

  it('does not accept a blank name', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await clickButton(page, 'Tourny umbenennen')

    await fillLabelled(page, 'Turniername', '   ')

    const submit = await findByName(page, 'Umbenennen', 'button')
    expect(await submit.evaluate((button) => (button as HTMLButtonElement).disabled)).toBe(true)
    await page.keyboard.press('Enter')
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
    await findByName(page, 'Turnier umbenennen', 'dialog')
  })

  it('takes at most 80 characters and trims the new name', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await clickButton(page, 'Tourny umbenennen')

    await fillLabelled(page, 'Turniername', `  ${'y'.repeat(90)}`)
    await clickButton(page, 'Umbenennen')

    // The field keeps 80 characters including the two leading blanks.
    await waitForLibraryNames(page, ['y'.repeat(78)])
  })
})

describe('deleting a tournament', () => {
  it('asks first and keeps the tournament when the dialog is cancelled', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')

    await clickButton(page, 'Tourny löschen')

    await findByName(page, 'Turnier löschen?', 'dialog')
    await expectText(
      page,
      '„Tourny“ wird mit allen Teilnehmenden, Runden und Ergebnissen aus diesem Browser entfernt. Das kann nicht rückgängig gemacht werden.',
    )
    // The safe action has the focus, so Enter cannot delete by accident.
    expect(await getFocusedName(page)).toBe('Abbrechen')
    await page.keyboard.press('Enter')
    await page.waitForSelector('dialog[open]', closedDialog)
    expect(await readLibraryNames(page)).toEqual(['Tourny', 'Zweites'])
    expect(await getFocusedName(page)).toBe('Tourny löschen')
  })

  it('deletes an inactive tournament and announces it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')

    await clickButton(page, 'Tourny löschen')
    await clickButton(page, 'Turnier löschen')

    await expectText(page, '„Tourny“ gelöscht.')
    expect(await readLibrary(page)).toEqual([{ name: 'Zweites', active: true }])
  })

  it('opens another tournament when the open one is deleted', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')

    await clickButton(page, 'Zweites löschen')
    await clickButton(page, 'Turnier löschen')

    await expectText(page, '„Zweites“ gelöscht.')
    expect(await readLibrary(page)).toEqual([{ name: 'Tourny', active: true }])
    expect(await readHeaderName(page)).toBe('Tourny')
    await openSection(page, 'Tabelle')
    expect(await getParticipantNames(page)).toEqual(['Anna', 'Bernd'])
  })

  it('creates a new empty tournament when the last one is deleted', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await openLibrary(page)

    await clickButton(page, 'Tourny löschen')
    await expectText(
      page,
      'Das ist das letzte Turnier. Es wird ein neues, leeres Turnier angelegt.',
    )
    await clickButton(page, 'Turnier löschen')

    await expectText(page, '„Tourny“ gelöscht.')
    expect(await readLibrary(page)).toEqual([{ name: 'Tourny', active: true }])
    await openSection(page, 'Tabelle')
    expect(await getParticipantNames(page)).toEqual([])
  })

  it('does not show the hint about the last tournament while there are others', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')

    await clickButton(page, 'Tourny löschen')

    await findByName(page, 'Turnier löschen?', 'dialog')
    expect(await getMainText(page)).not.toContain('Das ist das letzte Turnier')
    await clickButton(page, 'Abbrechen')
  })
})

describe('the settings of a tournament in the list', () => {
  it('edits the settings of an inactive tournament without opening it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')

    await clickButton(page, 'Einstellungen von Tourny öffnen')
    await page.waitForSelector('#tournament-name', { visible: true, timeout: defaultWaitMs })
    expect(new URL(page.url()).pathname).toMatch(/^\/tournaments\/.+\/settings$/)
    await expectText(page, 'Tourny')
    await typeIntoField(page, '#tournament-name', 'Umbenannt in den Einstellungen')
    await clickButton(page, 'Speichern')

    await waitForLibraryNames(page, ['Umbenannt in den Einstellungen', 'Zweites'])
    expect(new URL(page.url()).pathname).toBe('/tournaments')
    expect(await readLibrary(page)).toEqual([
      { name: 'Umbenannt in den Einstellungen', active: false },
      { name: 'Zweites', active: true },
    ])
    expect(await readHeaderName(page)).toBe('Zweites')
  })

  it('opens the regular settings for the open tournament', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)

    await clickButton(page, 'Einstellungen von Tourny öffnen')

    await page.waitForSelector('#tournament-name', { visible: true, timeout: defaultWaitMs })
    expect(new URL(page.url()).pathname).toBe('/settings')
    await findByName(page, 'JSON importieren', 'button')
  })

  it('offers neither import nor delete-all for a tournament that is not open', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')

    await clickButton(page, 'Einstellungen von Tourny öffnen')

    await page.waitForSelector('#tournament-name', { visible: true, timeout: defaultWaitMs })
    await findByName(page, 'JSON exportieren', 'button')
    expect(await page.$(byRole('button', 'JSON importieren'))).toBeNull()
    expect(await page.$(byRole('button', 'Alles löschen'))).toBeNull()
  })

  it('leads back to the list with the back button', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')
    await clickButton(page, 'Einstellungen von Tourny öffnen')
    await page.waitForSelector('#tournament-name', { visible: true, timeout: defaultWaitMs })

    await page
      .locator('main ' + byRole('button', 'Zurück'))
      .setTimeout(defaultWaitMs)
      .click()

    await page.waitForSelector('#tournament-name', { hidden: true, timeout: defaultWaitMs })
    expect(new URL(page.url()).pathname).toBe('/tournaments')
  })
})
