import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { getPressed, waitForDialogClosed } from './support/participants'
import { byRole, clickButton, expectNoText, expectText, getPageText } from './support/queries'
import { changeSettings, setSettingChecked } from './support/settings'
import { useE2eSession } from './support/session'
import { addParticipants, createRound } from './support/tournament'

const session = useE2eSession()

const players = ['Anna', 'Bernd', 'Clara']

const enableCheckIn = async (page: Page) => {
  await changeSettings(page, () => setSettingChecked(page, '#check-in-before-start', true))
}

/** An organiser page with the players added and check-in switched on, on the table page. */
const openWithCheckIn = async () => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, players)
  await enableCheckIn(page)
  await openSection(page, 'Tabelle')
  return page
}

const checkIn = async (page: Page, name: string) => {
  await clickButton(page, `Anwesend: ${name}`)
  await page.waitForSelector(`${byRole('button', `Anwesend: ${name}`)}[aria-pressed="true"]`)
}

/** Creates round 1 with pairings and clicks "Runde starten", which may ask about check-in. */
const requestRoundStart = async (page: Page) => {
  await createRound(page)
  await clickButton(page, 'Runde starten')
}

const getOpenDialogText = (page: Page) =>
  page.$eval('dialog[open]', (dialog) => (dialog as HTMLElement).innerText)

describe('check-in before the start', () => {
  it('is switched off by default', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)

    await expectNoText(page, 'eingecheckt')
    expect(await page.$(byRole('button', 'Anwesend: Anna'))).toBeNull()
    expect(await page.$(byRole('button', 'Alle einchecken'))).toBeNull()
  })

  it('counts check-ins and toggles them per participant', async () => {
    const page = await openWithCheckIn()

    await expectText(page, '0 von 3 eingecheckt')
    expect(await getPressed(page, 'Anwesend: Bernd')).toBe('false')

    await checkIn(page, 'Bernd')
    await expectText(page, '1 von 3 eingecheckt')

    await clickButton(page, 'Anwesend: Bernd')
    await expectText(page, '0 von 3 eingecheckt')
    expect(await getPressed(page, 'Anwesend: Bernd')).toBe('false')
  })

  it('checks in everyone and resets the check-in', async () => {
    const page = await openWithCheckIn()

    await clickButton(page, 'Alle einchecken')
    await expectText(page, '3 von 3 eingecheckt')
    for (const name of players) {
      expect(await getPressed(page, `Anwesend: ${name}`)).toBe('true')
    }

    await clickButton(page, 'Check-in zurücksetzen')
    await expectText(page, '0 von 3 eingecheckt')
    for (const name of players) {
      expect(await getPressed(page, `Anwesend: ${name}`)).toBe('false')
    }
  })

  it('leaves withdrawn participants out of the count and offers them no toggle', async () => {
    const page = await openWithCheckIn()

    await clickButton(page, 'Teilnahme aufgeben: Clara')

    await expectText(page, '0 von 2 eingecheckt')
    await page.waitForSelector(byRole('button', 'Anwesend: Clara'), { hidden: true })
  })

  it('starts at once when everyone is checked in and then closes the check-in', async () => {
    const page = await openWithCheckIn()
    await clickButton(page, 'Alle einchecken')

    await requestRoundStart(page)

    await page.waitForSelector(byRole('button', 'Runde starten'), { hidden: true })
    expect(await page.$('dialog[open]')).toBeNull()
    await openSection(page, 'Tabelle')
    await expectNoText(page, 'eingecheckt')
    expect(await page.$(byRole('button', 'Anwesend: Anna'))).toBeNull()
  })

  it('asks before the start and withdraws who is not checked in', async () => {
    const page = await openWithCheckIn()
    await checkIn(page, 'Anna')
    await checkIn(page, 'Bernd')

    await requestRoundStart(page)

    await expectText(page, 'Nicht alle sind eingecheckt')
    const question = await getOpenDialogText(page)
    expect(question).toContain('1 Person ist nicht eingecheckt: Clara.')
    expect(question).toContain('Zurückziehen und starten?')
    const focused = await page.evaluate(() => document.activeElement?.textContent?.trim())
    expect(focused).toBe('Abbrechen')

    await clickButton(page, 'Zurückziehen und starten')
    await waitForDialogClosed(page)
    await page.waitForSelector(byRole('button', 'Runde starten'), { hidden: true })
    await openSection(page, 'Tabelle')
    await page.waitForSelector(byRole('button', 'Aufgabe rückgängig machen: Clara'))
    await expectText(page, 'aufgegeben')
  })

  it('starts nothing and withdraws nobody when the question is cancelled', async () => {
    const page = await openWithCheckIn()
    await checkIn(page, 'Anna')
    await checkIn(page, 'Clara')

    await requestRoundStart(page)
    await expectText(page, 'Nicht alle sind eingecheckt')
    expect(await getOpenDialogText(page)).toContain('1 Person ist nicht eingecheckt: Bernd.')
    await clickButton(page, 'Abbrechen')
    await waitForDialogClosed(page)

    await page.waitForSelector(byRole('button', 'Runde starten'))
    await openSection(page, 'Tabelle')
    await expectText(page, '2 von 3 eingecheckt')
    await expectNoText(page, 'aufgegeben')
  })

  it('names everyone missing and closes with Escape without starting', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    await enableCheckIn(page)
    await openSection(page, 'Tabelle')
    await checkIn(page, 'Anna')
    await checkIn(page, 'Bernd')

    await requestRoundStart(page)
    await expectText(page, 'Nicht alle sind eingecheckt')
    expect(await getOpenDialogText(page)).toContain(
      '2 Teilnehmende sind nicht eingecheckt: Clara, Dieter.',
    )
    await page.keyboard.press('Escape')
    await waitForDialogClosed(page)

    await page.waitForSelector(byRole('button', 'Runde starten'))
  })

  it('offers to start with everyone when fewer than two would stay', async () => {
    const page = await openWithCheckIn()
    await checkIn(page, 'Anna')

    await requestRoundStart(page)

    await expectText(page, 'Mindestens zwei Teilnehmende müssen im Turnier bleiben')
    expect(await page.$(byRole('button', 'Zurückziehen und starten'))).toBeNull()
    await clickButton(page, 'Mit allen starten')
    await waitForDialogClosed(page)
    await page.waitForSelector(byRole('button', 'Runde starten'), { hidden: true })
    await openSection(page, 'Tabelle')
    expect(await getPageText(page)).not.toContain('aufgegeben')
  })
})
