import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { createTournament, openLibrary } from './support/library'
import { openAddress, openOrganiser } from './support/pages'
import { addPhase, openPhaseEditor, phaseField } from './support/phases'
import {
  byRole,
  clickButton,
  defaultWaitMs,
  expectNoText,
  expectText,
  getFocusedName,
  waitUntilEqual,
} from './support/queries'
import { useE2eSession } from './support/session'
import { openSettings, waitForSettingsClosed } from './support/settings'

const session = useE2eSession()

const askTitle = 'Änderungen verwerfen?'
const nameField = '#tournament-name'
const headerBack = 'header button[aria-label="Zurück"]'

/** Clicks an entry of the tournament navigation by the start of its name ("Runden 0 / 0"). */
const clickNavigation = async (page: Page, name: string) => {
  const link = page.locator(`nav[aria-label="Turniernavigation"] a::-p-text(${name})`)
  await link.setTimeout(defaultWaitMs).click()
}

const readPath = (page: Page) => page.evaluate(() => location.pathname)

const waitForPath = async (page: Page, path: string) => {
  await page.waitForFunction(
    (wanted: string) => location.pathname === wanted,
    {
      timeout: defaultWaitMs,
    },
    path,
  )
}

const countOpenDialogs = (page: Page) =>
  page.evaluate(() => document.querySelectorAll('dialog[open]').length)

const changeName = async (page: Page) => {
  await page.type(nameField, ' neu')
}

const expectAsked = async (page: Page) => {
  await expectText(page, askTitle)
  expect(await countOpenDialogs(page)).toBe(1)
  expect(await getFocusedName(page)).toBe('Weiter bearbeiten')
}

const openSettingsByAddress = async (path: string) => {
  const page = await openAddress(session.context, new URL(path, session.host.organiserUrl).href)
  await page.waitForSelector(nameField, { visible: true, timeout: defaultWaitMs })
  return page
}

describe('settings opened by their address', () => {
  it('leave to the table with the header and the page Back button', async () => {
    const viaHeader = await openSettingsByAddress('settings')
    await viaHeader.locator(headerBack).setTimeout(defaultWaitMs).click()
    await waitForPath(viaHeader, '/table')

    const viaPage = await openSettingsByAddress('settings')
    await viaPage
      .locator('main ' + byRole('button', 'Zurück'))
      .setTimeout(defaultWaitMs)
      .click()
    await waitForPath(viaPage, '/table')
  })

  it('leave to the library from the settings of a stored tournament', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await openLibrary(organiser)
    await createTournament(organiser, 'Zweites')
    await expectText(organiser, '„Zweites“ angelegt.')
    await clickButton(organiser, 'Tourny öffnen')
    await clickButton(organiser, 'Einstellungen von Zweites öffnen')
    await organiser.waitForSelector(nameField, { visible: true, timeout: defaultWaitMs })
    const path = await readPath(organiser)

    const viaHeader = await openSettingsByAddress(path)
    await viaHeader.locator(headerBack).setTimeout(defaultWaitMs).click()
    await waitForPath(viaHeader, '/tournaments')

    const viaPage = await openSettingsByAddress(path)
    await viaPage
      .locator('main ' + byRole('button', 'Zurück'))
      .setTimeout(defaultWaitMs)
      .click()
    await waitForPath(viaPage, '/tournaments')
  })
})

describe('the phases panel', () => {
  it('is not shown in the read-only tab', async () => {
    const readOnlyUrl = new URL('rounds?readonly=1', session.host.organiserUrl).href
    const page = await openAddress(session.context, readOnlyUrl)
    await page.waitForSelector('h1', { visible: true, timeout: defaultWaitMs })
    await expectText(page, 'Noch keine Runden')

    expect(await page.$(byRole('button', 'Phasen bearbeiten'))).toBeNull()
    expect(await page.$('#phases-title')).toBeNull()
  })
})

describe('leaving the settings with unsaved changes', () => {
  it('asks when leaving with the header Back button and keeps the edits on "Weiter bearbeiten"', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    await changeName(page)

    await page.locator(headerBack).setTimeout(defaultWaitMs).click()
    await expectAsked(page)
    await clickButton(page, 'Weiter bearbeiten')

    expect(await countOpenDialogs(page)).toBe(0)
    // The focus returns to the control that was used, not to the page heading.
    expect(await waitUntilEqual(() => getFocusedName(page), 'Zurück')).toBe('Zurück')
    expect(await readPath(page)).toBe('/settings')
    expect(await page.$eval(nameField, (input) => (input as HTMLInputElement).value)).toMatch(
      / neu$/,
    )
  })

  it('treats Escape in the question as keeping the edits', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    await changeName(page)
    await page
      .locator('main ' + byRole('button', 'Zurück'))
      .setTimeout(defaultWaitMs)
      .click()
    await expectAsked(page)

    await page.keyboard.press('Escape')

    await page.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 0)
    expect(await readPath(page)).toBe('/settings')
  })

  it('leaves with "Verwerfen" after a click on a navigation link', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    await changeName(page)

    await clickNavigation(page, 'Runden')
    await expectAsked(page)
    await clickButton(page, 'Verwerfen')

    await waitForPath(page, '/rounds')
  })

  it('asks for the browser Back button and then returns the focus to the settings button', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    await changeName(page)

    await page.goBack()
    await expectAsked(page)
    expect(await readPath(page)).toBe('/settings')
    await clickButton(page, 'Verwerfen')

    await waitForSettingsClosed(page)
    expect(await readPath(page)).toBe('/table')
    expect(await waitUntilEqual(() => getFocusedName(page), 'Turniereinstellungen')).toBe(
      'Turniereinstellungen',
    )
  })

  it('returns the focus after the browser Back button without edits too', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    // The page gives its heading the focus when it has set itself up.
    await page.waitForFunction(() => document.activeElement?.tagName === 'H1')

    await page.goBack()

    await waitForSettingsClosed(page)
    expect(await countOpenDialogs(page)).toBe(0)
    expect(await waitUntilEqual(() => getFocusedName(page), 'Turniereinstellungen')).toBe(
      'Turniereinstellungen',
    )
  })

  it('asks nothing right after opening, after Cancel and after Save', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    await clickNavigation(page, 'Runden')
    await waitForPath(page, '/rounds')
    expect(await countOpenDialogs(page)).toBe(0)

    await openSettings(page)
    await changeName(page)
    await clickButton(page, 'Abbrechen')
    await waitForSettingsClosed(page)
    expect(await countOpenDialogs(page)).toBe(0)

    await openSettings(page)
    await changeName(page)
    await clickButton(page, 'Speichern')
    await waitForSettingsClosed(page)
    expect(await countOpenDialogs(page)).toBe(0)

    await openSettings(page)
    await clickNavigation(page, 'Runden')
    await waitForPath(page, '/rounds')
    expect(await countOpenDialogs(page)).toBe(0)
  })
})

describe('the phase editor with unsaved changes', () => {
  it('closes with Escape when nothing was changed', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openPhaseEditor(page)

    await page.keyboard.press('Escape')

    await page.waitForSelector(byRole('button', 'Phasen bearbeiten'), { timeout: defaultWaitMs })
    expect(await countOpenDialogs(page)).toBe(0)
  })

  it('asks before Escape drops edits and keeps them on "Weiter bearbeiten"', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openPhaseEditor(page)
    await addPhase(page)
    await page.focus(phaseField(2, '-mode'))

    await page.keyboard.press('Escape')
    await expectAsked(page)
    await clickButton(page, 'Weiter bearbeiten')
    await page.waitForFunction(() => document.querySelector('dialog[open]') === null)
    // The focus returns to the field that had it when Escape was pressed.
    await page.waitForFunction(
      (selector: string) => document.activeElement === document.querySelector(selector),
      { timeout: defaultWaitMs },
      phaseField(2, '-mode'),
    )

    expect(await page.$(phaseField(2, '-mode'))).not.toBeNull()
    await page.keyboard.press('Escape')
    await expectAsked(page)
    await clickButton(page, 'Verwerfen')
    await page.waitForSelector(byRole('button', 'Phasen bearbeiten'), { timeout: defaultWaitMs })
  })

  it('drops the edits with Cancel without asking', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openPhaseEditor(page)
    await addPhase(page)

    await clickButton(page, 'Abbrechen')

    await page.waitForSelector(byRole('button', 'Phasen bearbeiten'), { timeout: defaultWaitMs })
    expect(await countOpenDialogs(page)).toBe(0)
  })

  it('asks when a navigation link would leave the rounds page', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openPhaseEditor(page)
    await addPhase(page)

    await clickNavigation(page, 'Tabelle')
    await expectAsked(page)
    await clickButton(page, 'Weiter bearbeiten')
    expect(await readPath(page)).toBe('/rounds')
    // The focus returns to the link that was used.
    expect(await waitUntilEqual(() => getFocusedName(page), 'Tabelle')).toBe('Tabelle')

    await clickNavigation(page, 'Tabelle')
    await expectAsked(page)
    await clickButton(page, 'Verwerfen')
    await waitForPath(page, '/table')
    await expectNoText(page, askTitle)
  })
})
