import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { hasHorizontalOverflow } from './support/appearance'
import {
  findHeaderCollisions,
  layoutWidths,
  readVisibleHeaderControls,
  setWidth,
} from './support/layout'
import { openOrganiser } from './support/pages'
import { organiserPages, scenarios, type Scenario } from './support/scenarios'
import { useE2eSession } from './support/session'
import { waitForDialogClosed } from './support/participants'
import { clickButton } from './support/queries'
import { changeSettings, openSettings } from './support/settings'
import { typeIntoField } from './support/rounds'

const session = useE2eSession()

const longTournamentName =
  'Die große Frühjahrsmeisterschaft der Tischtennisfreunde ' + 'W'.repeat(40)

const emptyTournament: Scenario = { name: 'an empty tournament', setUp: async () => {} }

/** The problems at every width on the page that is open now. */
const checkWidths = async (page: Page, pageName: string) => {
  const problems: string[] = []
  for (const width of layoutWidths) {
    await setWidth(page, width)
    if (await hasHorizontalOverflow(page)) {
      problems.push(`${pageName} scrolls sideways at ${width}px`)
    }
    for (const collision of await findHeaderCollisions(page)) {
      problems.push(`${pageName} at ${width}px: ${collision}`)
    }
  }
  await setWidth(page, 1280)
  return problems
}

describe('layout at phone, tablet and desktop widths', () => {
  it.each([emptyTournament, ...scenarios])(
    'does not scroll sideways and keeps the header tidy for $name',
    async ({ setUp }) => {
      const page = await openOrganiser(session.context, session.host)
      await changeSettings(page, () => typeIntoField(page, '#tournament-name', longTournamentName))
      await setUp(page)
      const problems: string[] = []
      for (const { name, open } of organiserPages) {
        await open(page)
        problems.push(...(await checkWidths(page, name)))
      }

      expect(problems).toEqual([])
    },
  )

  it('does not scroll sideways in the settings and the add dialog', async () => {
    const page = await openOrganiser(session.context, session.host)
    const problems: string[] = []
    await openSettings(page)
    problems.push(...(await checkWidths(page, 'settings')))
    await page.keyboard.press('Escape')
    await waitForDialogClosed(page)
    await clickButton(page, 'Spieler hinzufügen')
    await page.waitForSelector('dialog[open] textarea', { visible: true })
    problems.push(...(await checkWidths(page, 'add dialog')))

    expect(problems).toEqual([])
  })
})

describe('the compact header', () => {
  it('moves the documentation into the menu and shrinks the name to the logo as the window narrows', async () => {
    const page = await openOrganiser(session.context, session.host)
    await changeSettings(page, () => typeIntoField(page, '#tournament-name', longTournamentName))

    await setWidth(page, 1280)
    const desktop = await readVisibleHeaderControls(page)
    // The name (cut to 80 characters by the app) is text of the home link; below 380px it is clipped to one pixel.
    const readBrandWidth = () =>
      page.evaluate(
        (name: string) => {
          const title = [...document.querySelectorAll('header a span')].find((element) =>
            (element.textContent ?? '').trim().startsWith(name),
          )
          return title?.getBoundingClientRect().width ?? -1
        },
        longTournamentName.slice(0, 30),
      )
    await setWidth(page, 500)
    const narrow = await readVisibleHeaderControls(page)
    const narrowBrandWidth = await readBrandWidth()
    await setWidth(page, 360)
    const tiny = await readVisibleHeaderControls(page)
    const tinyBrandWidth = await readBrandWidth()

    expect(desktop).toContain('Dokumentation')
    expect(narrow).not.toContain('Dokumentation')
    expect(narrow).toContain('Menü')
    expect(narrow.some((name) => name.includes('Frühjahrsmeisterschaft'))).toBe(true)
    expect(tiny.some((name) => name.includes('Frühjahrsmeisterschaft'))).toBe(true)
    // The link shows the name only while there is room; below 380px just its logo.
    expect(tinyBrandWidth).toBeGreaterThanOrEqual(0)
    expect(tinyBrandWidth).toBeLessThanOrEqual(1)
    expect(narrowBrandWidth).toBeGreaterThan(50)
  })
})
