import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  enterRating,
  expectParticipantNames,
  expectRegisteredCount,
  getParticipantNames,
  getRatingField,
  isBlocked,
  renameParticipant,
  startEditing,
  stopEditing,
} from './support/participants'
import {
  byName,
  byRole,
  clickButton,
  expectNoText,
  expectText,
  findByName,
} from './support/queries'
import { useE2eSession } from './support/session'
import { getTableColumn } from './support/tables'
import { addParticipants, createRound, getMatches } from './support/tournament'

const session = useE2eSession()

/** Replaces the text of the text field with this accessible name (the table cell shares it). */
const typeInto = async (page: Page, name: string, text: string) => {
  await page.locator(byRole('textbox', name)).fill(text)
}

describe('renaming participants', () => {
  it('renames in edit mode with Enter and keeps the name after leaving edit mode', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])

    await startEditing(page)
    await renameParticipant(page, 'Anna', 'Annika')
    await stopEditing(page)

    await expectParticipantNames(page, ['Annika', 'Bernd'])
  })

  it('commits a new name when the field loses the focus', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])

    await startEditing(page)
    await typeInto(page, 'Name bearbeiten: Bernd', 'Bert')
    await page.keyboard.press('Tab')

    await findByName(page, 'Name bearbeiten: Bert', 'textbox')
    await stopEditing(page)
    await expectParticipantNames(page, ['Anna', 'Bert'])
  })

  it('discards a typed name with Escape', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])

    await startEditing(page)
    await typeInto(page, 'Name bearbeiten: Anna', 'Something else')
    await page.keyboard.press('Escape')
    await stopEditing(page)

    await expectParticipantNames(page, ['Anna', 'Bernd'])
  })

  it('keeps the old name when the field is cleared', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])

    await startEditing(page)
    await typeInto(page, 'Name bearbeiten: Anna', '   ')
    await page.keyboard.press('Enter')
    await stopEditing(page)

    await expectParticipantNames(page, ['Anna', 'Bernd'])
  })

  it('trims spaces around a new name', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])

    await startEditing(page)
    await typeInto(page, 'Name bearbeiten: Anna', '  Annika  ')
    await page.keyboard.press('Enter')
    await stopEditing(page)

    await expectParticipantNames(page, ['Annika', 'Bernd'])
  })
})

describe('edit mode', () => {
  it('keeps the accessible name of a text button while its tooltip shows', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])

    await page.hover(byRole('button', 'Bearbeiten'))
    await page.waitForFunction(() => {
      const editButton = document.querySelector('main button[title="Bearbeiten"]')
      return editButton && getComputedStyle(editButton, '::after').visibility === 'visible'
    })

    // The tooltip repeats the title; a screen reader must not hear "Bearbeiten Bearbeiten".
    expect(await page.$(byRole('button', 'Bearbeiten'))).not.toBeNull()
    expect(await page.$(byRole('button', 'Bearbeiten Bearbeiten'))).toBeNull()
  })
})

describe('ratings', () => {
  it('shows the rating column in edit mode and only keeps it when someone has a rating', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await expect(getTableColumn(page, 'Rating')).rejects.toThrow('No column')

    await startEditing(page)
    expect(await getRatingField(page, 'Anna')).toBe('')
    await stopEditing(page)
    await expect(getTableColumn(page, 'Rating')).rejects.toThrow('No column')

    await startEditing(page)
    await enterRating(page, 'Anna', '1850,5')
    await stopEditing(page)
    expect(await getTableColumn(page, 'Rating')).toEqual(['1850,5', ''])
  })

  it('keeps the stored rating for text that is no number and clears it for an empty field', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await startEditing(page)
    await enterRating(page, 'Anna', '1500')
    expect(await getRatingField(page, 'Anna')).toBe('1500')

    await enterRating(page, 'Anna', 'stark')
    expect(await getRatingField(page, 'Anna')).toBe('1500')

    await typeInto(page, 'Rating: Anna', '1600')
    await page.keyboard.press('Escape')
    expect(await getRatingField(page, 'Anna')).toBe('1500')

    await enterRating(page, 'Anna', '')
    await stopEditing(page)
    await expect(getTableColumn(page, 'Rating')).rejects.toThrow('No column')
  })

  it('seeds by rating, best first, and keeps unrated participants last', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    expect(await page.$(byRole('button', 'Nach Rating setzen'))).toBeNull()

    await startEditing(page)
    await enterRating(page, 'Bernd', '1200')
    await enterRating(page, 'Dieter', '1900')
    await stopEditing(page)
    await clickButton(page, 'Nach Rating setzen')

    await expectParticipantNames(page, ['Dieter', 'Bernd', 'Anna', 'Clara'])
    expect(await getTableColumn(page, 'Rating')).toEqual(['1900', '1200', '', ''])
  })
})

describe('deleting participants', () => {
  it('deletes a participant who is in no round and can undo it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara'])

    await clickButton(page, 'Löschen: Bernd')

    await expectParticipantNames(page, ['Anna', 'Clara'])
    await expectRegisteredCount(page, 2)
    await clickButton(page, 'Rückgängig')
    await expectParticipantNames(page, ['Anna', 'Bernd', 'Clara'])
  })

  it('blocks deleting a participant who is already part of a round', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await createRound(page)
    await openSection(page, 'Tabelle')

    const hint =
      'Kann nicht gelöscht werden: schon in einer Runde. Stattdessen zurückziehen oder die geplante Runde ohne Ergebnisse löschen.'
    const name = `Löschen: Anna. ${hint}`
    expect(await isBlocked(page, name)).toBe(true)
    await page.locator(byRole('button', name)).click()

    await expectParticipantNames(page, ['Anna', 'Bernd'])
    const title = await page.$eval(byRole('button', name), (node) => node.getAttribute('title'))
    expect(title).toBe(hint)
  })
})

describe('withdrawing participants', () => {
  it('marks a withdrawn participant, keeps them in the table and can reinstate them', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara'])

    await clickButton(page, 'Teilnahme aufgeben: Bernd')

    await expectText(page, 'aufgegeben')
    await findByName(page, 'Aufgabe rückgängig machen: Bernd', 'button')
    expect(await getParticipantNames(page)).toEqual(['Anna', 'Bernd', 'Clara'])
    await expectRegisteredCount(page, 3)

    await clickButton(page, 'Aufgabe rückgängig machen: Bernd')
    await findByName(page, 'Teilnahme aufgeben: Bernd', 'button')
    await expectNoText(page, 'aufgegeben')
  })

  it('leaves withdrawn participants out of the next pairings', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara'])
    await clickButton(page, 'Teilnahme aufgeben: Clara')
    await page.waitForSelector(byName('Aufgabe rückgängig machen: Clara'))

    await createRound(page)

    const matches = await getMatches(page)
    expect(matches).toHaveLength(1)
    expect([matches[0]?.first, matches[0]?.second].toSorted()).toEqual(['Anna', 'Bernd'])
    await expectNoText(page, 'Freilos')
  })
})
