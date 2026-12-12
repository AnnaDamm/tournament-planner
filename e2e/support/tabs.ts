import type { BrowserContext, Page } from 'puppeteer'
import type { TestHost } from './host'
import { openOrganiser } from './pages'

/**
 * Brings the tab to the front and returns it. Chrome pauses the animation frames of tabs that
 * are not in front, which the waits and clicks of the helpers rely on, so call this before
 * using a tab after another tab of the same context was used. Its scripts and storage events
 * keep running in the background, so it already shows the changes made meanwhile.
 */
export const showTab = async (page: Page) => {
  await page.bringToFront()
  return page
}

/**
 * Opens another tab of the organiser's app in the same context, so it shares the storage of
 * the first tab like a second tab of one browser profile, and brings it to the front. It leaves
 * the tournament as it is (no `disableAutoStart`), so it does not change what the first tab set up.
 */
export const openAnotherTab = async (context: BrowserContext, host: TestHost) => {
  const page = await openOrganiser(context, host, { keepAutoStart: true })
  return showTab(page)
}
