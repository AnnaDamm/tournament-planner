import type { Page } from 'puppeteer'
import { defaultWaitMs, findByName } from './queries'

/**
 * Waits until the organiser's header reports "Live-Verbindung aktiv": the page has published its
 * tournament to the host, so a viewer that connects now receives it.
 */
export const waitForLiveConnection = async (organiser: Page) => {
  await findByName(organiser, 'Live-Verbindung aktiv', 'status')
}

/**
 * Clicks the lock in the header ("Read-only-Ansicht aktivieren"), which reopens the tab as
 * read-only, and waits until the reloaded page shows its navigation.
 */
export const openReadOnly = async (page: Page) => {
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'load', timeout: defaultWaitMs }),
    page.locator('a[aria-label="Read-only-Ansicht aktivieren"]').setTimeout(defaultWaitMs).click(),
  ])
  await page.waitForSelector('main nav a', { visible: true, timeout: defaultWaitMs })
}
