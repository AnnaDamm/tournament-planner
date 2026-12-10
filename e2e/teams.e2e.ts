import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  expectParticipantNames,
  getParticipantNames,
  isBlocked,
  openAddDialog,
  waitForDialogClosed,
} from './support/participants'
import {
  byName,
  byRole,
  clickButton,
  expectNoText,
  expectText,
  fillLabelled,
  findByName,
} from './support/queries'
import { changeSettings, chooseSetting } from './support/settings'
import { useE2eSession } from './support/session'
import { getTableColumn } from './support/tables'

const session = useE2eSession()

type TeamMode = 'fixed' | 'drawOnce' | 'drawEachRound'

/** Switches the tournament to teams in this mode and opens the table page. */
const useTeams = async (page: Page, mode: TeamMode = 'fixed') => {
  await changeSettings(page, async () => {
    await chooseSetting(page, '#participant-type', 'teams')
    await chooseSetting(page, '#teams-mode', mode)
  })
  await openSection(page, 'Tabelle')
}

/** Adds the lines through the add dialog of a team tournament ("Teams hinzufügen"). */
const addTeamEntries = async (page: Page, lines: string[]) => {
  await openAddDialog(page, 'Teams hinzufügen')
  await fillLabelled(page, 'Teamnamen', lines.join('\n'))
  await clickButton(page, 'Hinzufügen')
  await waitForDialogClosed(page)
}

/** Adds people (before a team draw the page asks for players). */
const addPeople = async (page: Page, names: string[]) => {
  await openAddDialog(page, 'Spieler hinzufügen')
  await fillLabelled(page, 'Spielernamen', names.join('\n'))
  await clickButton(page, 'Hinzufügen')
  await waitForDialogClosed(page)
}

/** Expects five people drawn into teams of 2, 2 and 1, each person exactly once. */
const expectDrawnTeams = async (page: Page, people: string[]) => {
  const members = await getTableColumn(page, 'Mitglieder')
  const sizes = members.map((list) => list.split(', ').length).toSorted()
  expect(sizes).toEqual([1, 2, 2])
  expect(members.flatMap((list) => list.split(', ')).toSorted()).toEqual(people)
}

const memberField = (number: number) => byRole('textbox', `Mitglied ${number}`)

describe('participant type', () => {
  it('names the table, the dialog and the column after teams', async () => {
    const page = await openOrganiser(session.context, session.host)

    await useTeams(page)

    await expectText(page, 'Alle Teams')
    await openAddDialog(page, 'Teams hinzufügen')
    await findByName(page, 'Teamnamen', 'textbox')
    await page.keyboard.press('Escape')
    await waitForDialogClosed(page)
    await addTeamEntries(page, ['Nordlichter', 'Südwind'])
    expect(await getTableColumn(page, 'Teams')).toEqual(['Nordlichter', 'Südwind'])
  })

  it('names everything after players again when switched back', async () => {
    const page = await openOrganiser(session.context, session.host)
    await useTeams(page)

    await changeSettings(page, () => chooseSetting(page, '#participant-type', 'players'))
    await openSection(page, 'Tabelle')

    await expectText(page, 'Alle Spieler')
    await findByName(page, 'Spieler hinzufügen', 'button')
    expect(await page.$(byRole('button', 'Teams hinzufügen'))).toBeNull()
  })
})

describe('fixed teams', () => {
  it('edits the members of a team and shows them in a members column', async () => {
    const page = await openOrganiser(session.context, session.host)
    await useTeams(page)
    await addTeamEntries(page, ['Nordlichter', 'Südwind'])
    await expect(getTableColumn(page, 'Mitglieder')).rejects.toThrow('No column')

    await clickButton(page, 'Mitglieder bearbeiten: Nordlichter')
    await expectText(page, 'Leere Felder werden übersprungen. Der Teamname bleibt unverändert.')
    await page.locator(memberField(1)).fill('Anna')
    await page.locator(memberField(2)).fill('Bernd')
    await clickButton(page, 'Mitglied hinzufügen')
    await page.waitForFunction(() =>
      document.activeElement?.closest('label')?.textContent?.startsWith('Mitglied 3'),
    )
    await page.keyboard.type('Clara')
    await clickButton(page, 'Speichern')
    await waitForDialogClosed(page)

    expect(await getTableColumn(page, 'Mitglieder')).toEqual(['Anna, Bernd, Clara', ''])
    expect(await getTableColumn(page, 'Teams')).toEqual(['Nordlichter', 'Südwind'])
  })

  it('removes members, skips empty fields and discards changes on cancel', async () => {
    const page = await openOrganiser(session.context, session.host)
    await useTeams(page)
    await addTeamEntries(page, ['Nordlichter'])
    await clickButton(page, 'Mitglieder bearbeiten: Nordlichter')
    await page.locator(memberField(1)).fill('Anna')
    await page.locator(memberField(2)).fill('Bernd')
    await clickButton(page, 'Speichern')
    await waitForDialogClosed(page)

    await clickButton(page, 'Mitglieder bearbeiten: Nordlichter')
    await clickButton(page, 'Mitglied entfernen: Mitglied 1')
    await clickButton(page, 'Mitglied hinzufügen')
    await clickButton(page, 'Abbrechen')
    await waitForDialogClosed(page)
    expect(await getTableColumn(page, 'Mitglieder')).toEqual(['Anna, Bernd'])

    await clickButton(page, 'Mitglieder bearbeiten: Nordlichter')
    await clickButton(page, 'Mitglied entfernen: Mitglied 1')
    await clickButton(page, 'Mitglied hinzufügen')
    await clickButton(page, 'Speichern')
    await waitForDialogClosed(page)
    expect(await getTableColumn(page, 'Mitglieder')).toEqual(['Bernd'])
  })

  it('imports teams with their members from CSV', async () => {
    const page = await openOrganiser(session.context, session.host)
    await useTeams(page)
    await openAddDialog(page, 'Teams hinzufügen')

    await fillLabelled(page, 'Teamnamen', 'Team;Mitglieder\nNordlichter;Anna|Bernd\nSüdwind;Clara')
    await page.locator(byName('Text als CSV lesen')).click()
    await expectText(page, '2 Einträge werden hinzugefügt.')
    await expectNoText(page, 'Mitglieder werden ignoriert')
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)

    expect(await getTableColumn(page, 'Teams')).toEqual(['Nordlichter', 'Südwind'])
    expect(await getTableColumn(page, 'Mitglieder')).toEqual(['Anna, Bernd', 'Clara'])
  })
})

describe('teams drawn once', () => {
  it('needs two people before teams can be drawn', async () => {
    const page = await openOrganiser(session.context, session.host)
    await useTeams(page, 'drawOnce')

    expect(await isBlocked(page, 'Teams auslosen')).toBe(true)
    await expectText(page, 'Trage zuerst mindestens 2 Personen ein.')
  })

  it('draws teams named after their members, draws again and undoes the draw', async () => {
    const page = await openOrganiser(session.context, session.host)
    await useTeams(page, 'drawOnce')
    const people = ['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil']
    await addPeople(page, people)
    await expectNoText(page, 'Trage zuerst mindestens 2 Personen ein.')

    await clickButton(page, 'Teams auslosen')

    await findByName(page, 'Neu auslosen', 'button')
    await expectText(page, '3 Teams ausgelost')
    await expectDrawnTeams(page, people)

    await clickButton(page, 'Neu auslosen')
    await expectDrawnTeams(page, people)

    await clickButton(page, 'Auslosung rückgängig')
    // The people come back one per row; the draw does not keep their earlier order.
    await findByName(page, 'Teams auslosen', 'button')
    expect((await getParticipantNames(page)).toSorted()).toEqual(people)
    expect(await page.$(byRole('button', 'Auslosung rückgängig'))).toBeNull()
  })

  it('asks for people before the draw and shows teams after it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await useTeams(page, 'drawOnce')

    await expectText(page, 'Alle Spieler')
    await expectNoText(page, 'Alle Teams')
    expect(await page.$(byRole('button', 'Teams hinzufügen'))).toBeNull()
    await addPeople(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    expect(await page.$(byRole('button', 'Mitglieder bearbeiten: Anna'))).toBeNull()

    await clickButton(page, 'Teams auslosen')
    await expectText(page, 'Alle Teams')
    await findByName(page, 'Teams hinzufügen', 'button')
    expect(await getTableColumn(page, 'Teams')).toHaveLength(2)

    await clickButton(page, 'Auslosung rückgängig')
    await expectText(page, 'Alle Spieler')
    await findByName(page, 'Spieler hinzufügen', 'button')
    expect((await getParticipantNames(page)).toSorted()).toEqual([
      'Anna',
      'Bernd',
      'Clara',
      'Dieter',
    ])
  })
})

describe('CSV import before a team draw', () => {
  it('adds people and ignores members while the teams are not drawn yet', async () => {
    const page = await openOrganiser(session.context, session.host)
    await useTeams(page, 'drawOnce')
    await openAddDialog(page, 'Spieler hinzufügen')

    await fillLabelled(page, 'Spielernamen', 'Name;Mitglieder\nX;A|B')
    await page.locator(byName('Text als CSV lesen')).click()
    await expectText(page, '1 Eintrag wird hinzugefügt.')
    await expectText(
      page,
      'Mitglieder werden ignoriert, weil die Personen erst später in Teams ausgelost werden.',
    )
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)

    await expectParticipantNames(page, ['X'])
    await expect(getTableColumn(page, 'Mitglieder')).rejects.toThrow('No column')
  })
})

describe('new teams every round', () => {
  it('lists people without team members or a members button', async () => {
    const page = await openOrganiser(session.context, session.host)
    await useTeams(page, 'drawEachRound')

    await expectText(page, 'Alle Spieler')
    await openAddDialog(page, 'Spieler hinzufügen')
    await fillLabelled(page, 'Spielernamen', 'Anna\nBernd')
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)

    await expectParticipantNames(page, ['Anna', 'Bernd'])
    expect(await page.$(byRole('button', 'Mitglieder bearbeiten: Anna'))).toBeNull()
    expect(await page.$(byRole('button', 'Teams auslosen'))).toBeNull()
  })
})
