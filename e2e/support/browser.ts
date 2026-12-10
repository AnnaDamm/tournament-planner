import puppeteer, { type Browser, type BrowserContext } from 'puppeteer'

/**
 * Launches the bundled Chrome headless. One browser per test file; each test gets its own
 * incognito context from `newContext`. Never connects to a browser outside the test runner.
 */
export const launchBrowser = (): Promise<Browser> =>
  puppeteer.launch({
    headless: true,
    // The tests only open the local test server. Chrome's sandbox needs kernel features that
    // containers and CI runners often lack, and running as root (the container) requires this.
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=de-DE'],
  })

/** Closes the browser and every page in it. Safe to call when the launch failed. */
export const closeBrowser = async (browser: Browser | undefined) => {
  await browser?.close()
}

/**
 * A fresh incognito context: its own storage, cookies and service workers. Organiser and every
 * phone should each use their own context, like separate devices.
 */
export const newContext = (browser: Browser): Promise<BrowserContext> =>
  browser.createBrowserContext()
