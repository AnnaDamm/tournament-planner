import { describe, expect, it } from 'vitest'
import { openOrganiser } from './support/pages'
import {
  expectParticipantNames,
  expectRegisteredCount,
  getParticipantNames,
  openAddDialog,
  waitForDialogClosed,
} from './support/participants'
import {
  byName,
  clickButton,
  expectNoText,
  expectText,
  fillLabelled,
  findByName,
  getTableRows,
} from './support/queries'
import { useE2eSession } from './support/session'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

const duplicateWarning = 'Warnung: Zwei oder mehr Teilnehmende haben den gleichen Namen.'

describe('adding participants', () => {
  it('shows an empty table with the add and export actions in a new tournament', async () => {
    const page = await openOrganiser(session.context, session.host)

    await expectText(page, 'Alle Spieler')
    await expectRegisteredCount(page, 0)
    expect(await getTableRows(page)).toEqual([])
    await findByName(page, 'Spieler hinzufügen', 'button')
    await findByName(page, 'CSV exportieren', 'button')
    await findByName(page, 'Bearbeiten', 'button')
  })

  it('adds a single participant and empties the field for the next one', async () => {
    const page = await openOrganiser(session.context, session.host)

    await addParticipants(page, ['Anna'])

    await expectParticipantNames(page, ['Anna'])
    await expectRegisteredCount(page, 1)
    await openAddDialog(page)
    const field = await findByName(page, 'Spielernamen')
    expect(await field.evaluate((input) => (input as HTMLTextAreaElement).value)).toBe('')
  })

  it('adds one participant per line and skips blank lines and surrounding spaces', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openAddDialog(page)
    await expectText(page, 'Ein Name pro Zeile')
    await fillLabelled(page, 'Spielernamen', '  Anna  \n\nBernd\n   \nClara')
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)

    await expectParticipantNames(page, ['Anna', 'Bernd', 'Clara'])
    await expectRegisteredCount(page, 3)
  })

  it('adds with Ctrl+Enter from the name field', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openAddDialog(page)
    await fillLabelled(page, 'Spielernamen', 'Anna\nBernd')
    await page.keyboard.down('Control')
    await page.keyboard.press('Enter')
    await page.keyboard.up('Control')
    await waitForDialogClosed(page)

    await expectParticipantNames(page, ['Anna', 'Bernd'])
  })

  it('adds nobody when the dialog is cancelled or the field is empty', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openAddDialog(page)
    await fillLabelled(page, 'Spielernamen', 'Anna')
    await clickButton(page, 'Abbrechen')
    await waitForDialogClosed(page)
    await openAddDialog(page)
    await clickButton(page, 'Schließen')
    await waitForDialogClosed(page)
    await openAddDialog(page)
    await fillLabelled(page, 'Spielernamen', '   ')
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)

    expect(await getParticipantNames(page)).toEqual([])
    await expectRegisteredCount(page, 0)
  })

  it('closes the add dialog with Escape', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openAddDialog(page)
    await page.keyboard.press('Escape')

    await waitForDialogClosed(page)
  })

  it('warns about duplicate names but still adds them', async () => {
    const page = await openOrganiser(session.context, session.host)

    await addParticipants(page, ['Anna', 'Bernd'])
    await expectNoText(page, duplicateWarning)
    await openAddDialog(page)
    await fillLabelled(page, 'Spielernamen', 'anna ')
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)

    await expectParticipantNames(page, ['Anna', 'Bernd', 'anna'])
    const warning = await page.waitForSelector('::-p-aria([role="alert"])')
    expect(await warning?.evaluate((node) => (node as HTMLElement).innerText)).toBe(
      duplicateWarning,
    )
  })

  it('opens the match history of a participant from the name', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])

    await page.locator(byName('Anna')).click()

    await page.waitForSelector('dialog[open]', { visible: true })
    await expectText(page, 'Spielhistorie')
  })
})
