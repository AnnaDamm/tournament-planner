import type { Page } from 'puppeteer'
import { openSection } from './navigation'
import { clickButton, defaultWaitMs, fillLabelled } from './queries'

/** One row of the tournament list. */
export type LibraryEntry = {
  name: string
  /** The row carries the "Aktiv" badge: the tournament the table, rounds and sharing show. */
  active: boolean
}

// The list is named by its heading, so it is found without a class name.
const listSelector = 'ul[aria-labelledby="library-list-title"]'

/** Opens "Turniere" in the navigation and waits until the saved tournaments are listed. */
export const openLibrary = async (page: Page) => {
  await openSection(page, 'Turniere')
  await page.waitForSelector(`${listSelector} > li`, { visible: true, timeout: defaultWaitMs })
}

/**
 * The tournaments of the open list in page order, each with its name and active badge. A row
 * reads as its visible lines: the name first, then the badge "Aktiv" (or "Active") if there is one.
 */
export const readLibrary = (page: Page): Promise<LibraryEntry[]> =>
  page.$$eval(`${listSelector} > li`, (rows) =>
    rows.map((row) => {
      const [name = '', badge = ''] = (row as HTMLElement).innerText.split('\n')
      return { name: name.trim(), active: /^(aktiv|active)$/i.test(badge.trim()) }
    }),
  )

/** The names of the listed tournaments in page order. */
export const readLibraryNames = async (page: Page) =>
  (await readLibrary(page)).map((entry) => entry.name)

/** The tournament name in the header, which is also the link to the table. */
export const readHeaderName = (page: Page) =>
  page.$eval('header a[href]', (link) => (link.textContent ?? '').trim())

/** Waits until the header shows this tournament name, for example after a switch in another tab. */
export const waitForHeaderName = (page: Page, name: string) =>
  page.waitForFunction(
    (wanted: string) =>
      (document.querySelector('header a[href]')?.textContent ?? '').trim() === wanted,
    { timeout: defaultWaitMs },
    name,
  )

/** Types the name into "Name des neuen Turniers" and creates the tournament with its button. */
export const createTournament = async (page: Page, name: string) => {
  await fillLabelled(page, 'Name des neuen Turniers', name)
  await clickButton(page, 'Turnier anlegen')
}

/**
 * Waits until the list shows exactly these tournaments (names in page order), and returns them.
 * Use it after an action that changes the list, instead of reading once.
 */
export const waitForLibraryNames = async (page: Page, names: string[]) => {
  await page.waitForFunction(
    (selector: string, wanted: string[]) => {
      const shown = [...document.querySelectorAll(`${selector} > li b`)].map((item) =>
        (item.textContent ?? '').trim(),
      )
      return JSON.stringify(shown) === JSON.stringify(wanted)
    },
    { timeout: defaultWaitMs },
    listSelector,
    names,
  )
}
