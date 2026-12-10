import type { Browser, BrowserContext } from 'puppeteer'
import { afterAll, afterEach, beforeAll, beforeEach, type TestContext } from 'vitest'
import { saveScreenshots } from './artifacts'
import { closeBrowser, launchBrowser, newContext } from './browser'
import { startHost, type TestHost } from './host'
import { takePageErrors } from './pageErrors'
import { forgetOpenedPages, getOpenedPages } from './pages'

/** What a test file works with; the fields are filled in by the hooks of `useE2eSession`. */
export type E2eSession = {
  host: TestHost
  browser: Browser
  /** A fresh incognito context for the running test, for the organiser. */
  context: BrowserContext
  /** Another isolated context in the same browser, for a second device such as a phone. */
  newDevice: () => Promise<BrowserContext>
}

const isFailed = ({ task }: TestContext) => task.result?.state === 'fail'

const testName = ({ task }: TestContext) => `${task.file?.name ?? 'e2e'}-${task.name}`

/**
 * Registers the hooks of an end-to-end test file: one host and one browser for the file, a fresh
 * incognito context per test, failure screenshots in `e2e-artifacts/`, and a check that fails
 * the test when a page threw an uncaught error or logged `console.error`. Call it once at the
 * top level of the file and read the returned object inside tests only.
 */
export const useE2eSession = (): E2eSession => {
  const contexts: BrowserContext[] = []
  const session = {} as E2eSession

  beforeAll(async () => {
    session.host = await startHost()
    session.browser = await launchBrowser()
    session.newDevice = async () => {
      const context = await newContext(session.browser)
      contexts.push(context)
      return context
    }
  })

  afterAll(async () => {
    try {
      await closeBrowser(session.browser)
    } finally {
      await session.host?.close()
    }
  })

  beforeEach(async () => {
    session.context = await session.newDevice()
  })

  afterEach(async (testContext) => {
    const pageErrors = takePageErrors()
    try {
      if (isFailed(testContext) || pageErrors.length > 0) {
        await saveScreenshots(getOpenedPages(), testName(testContext))
      }
    } catch (error) {
      // A failed screenshot must not hide the test's own failure or the page errors.
      console.error('Could not save failure screenshots:', error)
    } finally {
      forgetOpenedPages()
      await Promise.all(contexts.splice(0).map((context) => context.close()))
    }
    if (pageErrors.length > 0) {
      throw new Error(`Unexpected browser errors:\n${pageErrors.join('\n')}`)
    }
  })

  return session
}
