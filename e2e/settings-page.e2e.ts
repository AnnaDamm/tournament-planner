import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openLibrary, createTournament } from './support/library'
import { setWidth } from './support/layout'
import { hasHorizontalOverflow } from './support/appearance'
import { openOrganiser } from './support/pages'
import { byRole, clickButton, defaultWaitMs, expectText, getFocusedName } from './support/queries'
import { useE2eSession } from './support/session'
import { openSettings, waitForSettingsClosed } from './support/settings'

const session = useE2eSession()

const countOpenDialogs = (page: Page) =>
  page.evaluate(() => document.querySelectorAll('dialog[open]').length)

const readFocusedHeading = (page: Page) =>
  page.evaluate(() => {
    const focused = document.activeElement
    return focused?.tagName === 'H1' ? (focused.textContent ?? '').trim() : ''
  })

describe('the settings as a page', () => {
  it('is a normal page with the navigation and no open dialog', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openSettings(page)

    expect(await countOpenDialogs(page)).toBe(0)
    expect(await page.$(byRole('navigation', 'Turniernavigation'))).not.toBeNull()
    expect(await page.$(byRole('heading', 'Turniereinstellungen'))).not.toBeNull()
    expect(await page.$(byRole('region', 'Allgemein'))).not.toBeNull()
    expect(await page.$(byRole('region', 'Daten'))).not.toBeNull()
    expect(new URL(page.url()).pathname).toBe('/settings')
  })

  it('puts the focus on the heading and is not left with Escape', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openSettings(page)

    expect(await readFocusedHeading(page)).toBe('Turniereinstellungen')
    await page.keyboard.press('Escape')
    expect(new URL(page.url()).pathname).toBe('/settings')
    expect(await page.$(byRole('region', 'Allgemein'))).not.toBeNull()
  })

  it('is left with Cancel and gives the focus back to the button that opened it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    await clickButton(page, 'Abbrechen')
    await waitForSettingsClosed(page)

    expect(new URL(page.url()).pathname).toBe('/table')
    expect(await getFocusedName(page)).toBe('Turniereinstellungen')
  })

  it('is left with the back button of the page', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    await page
      .locator('main ' + byRole('button', 'Zurück'))
      .setTimeout(defaultWaitMs)
      .click()
    await waitForSettingsClosed(page)

    expect(new URL(page.url()).pathname).toBe('/table')
  })

  it('keeps the save bar in reach while scrolling and jumps to a card from the navigation', async () => {
    const page = await openOrganiser(session.context, session.host)
    await page.setViewport({ width: 1280, height: 500 })
    await openSettings(page)

    const isSaveVisible = () =>
      page.$eval(byRole('button', 'Speichern'), (saveButton) => {
        const { top, bottom } = saveButton.getBoundingClientRect()
        return top >= 0 && bottom <= window.innerHeight
      })
    expect(await isSaveVisible()).toBe(true)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2))
    expect(await isSaveVisible()).toBe(true)

    await page.locator(byRole('link', 'Daten')).setTimeout(defaultWaitMs).click()
    expect(new URL(page.url()).pathname).toBe('/settings')
    await page.waitForFunction(() => document.activeElement?.textContent === 'Daten', {
      timeout: defaultWaitMs,
    })
    expect(await isSaveVisible()).toBe(true)
  })

  it('shows one column without sideways scrolling on a phone', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    await setWidth(page, 360)

    expect(await hasHorizontalOverflow(page)).toBe(false)
    const isStacked = await page.evaluate(() => {
      const navigation = document.querySelector('nav[aria-label="Abschnitte der Einstellungen"]')
      const form = document.querySelector('form')
      if (!navigation || !form) {
        return false
      }
      return navigation.getBoundingClientRect().bottom <= form.getBoundingClientRect().top + 1
    })
    expect(isStacked).toBe(true)
  })

  it('opens the settings of a stored tournament with its name and returns to the list', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')

    await clickButton(page, 'Einstellungen von Tourny öffnen')
    await page.waitForSelector('#participant-type', { visible: true, timeout: defaultWaitMs })
    expect(await countOpenDialogs(page)).toBe(0)
    expect(await readFocusedHeading(page)).toBe('Turniereinstellungen')
    await clickButton(page, 'Abbrechen')
    await waitForSettingsClosed(page)

    expect(new URL(page.url()).pathname).toBe('/tournaments')
    expect(await getFocusedName(page)).toBe('Einstellungen von Tourny öffnen')
  })
})
