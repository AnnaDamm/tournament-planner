import type { BrowserContext, Page } from 'puppeteer'
import type { TestHost } from './host'
import { watchPageErrors, type KnownErrors } from './pageErrors'

/** Languages the app is translated into. German is the default of the tests. */
export type Language = 'de' | 'en'

export type OpenPageOptions = {
  /** The language the app sees in `navigator.language`. Default German. */
  language?: Language
  /** Error messages that do not fail the test on this page. */
  knownErrors?: KnownErrors
}

const browserLocales: Record<Language, string> = { de: 'de-DE', en: 'en-US' }

const openedPages: Page[] = []

/** All pages opened by `openOrganiser` and `openPhone` since the last `forgetOpenedPages`. */
export const getOpenedPages = () => [...openedPages]

/** Called after every test by `useE2eSession`; the pages close with their context. */
export const forgetOpenedPages = () => {
  openedPages.length = 0
}

// The app picks its language from navigator.language once at start, so it is fixed before any
// script runs. The CDP override sets the matching default locale for Intl formatting.
const applyLanguage = async (page: Page, language: Language) => {
  const locale = browserLocales[language]
  await page.evaluateOnNewDocument((value: string) => {
    Object.defineProperty(navigator, 'language', { get: () => value })
    Object.defineProperty(navigator, 'languages', { get: () => [value] })
  }, locale)
  const session = await page.createCDPSession()
  await session.send('Emulation.setLocaleOverride', { locale })
}

const preparePage = async (context: BrowserContext, label: string, options: OpenPageOptions) => {
  const page = await context.newPage()
  watchPageErrors(page, label, options.knownErrors)
  await applyLanguage(page, options.language ?? 'de')
  openedPages.push(page)
  return page
}

/**
 * Opens the organiser's app (master listener) in a desktop-sized page of `context` and waits
 * until the tournament table is shown.
 */
export const openOrganiser = async (
  context: BrowserContext,
  host: TestHost,
  options: OpenPageOptions = {},
): Promise<Page> => {
  const page = await preparePage(context, 'organiser', options)
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto(host.organiserUrl, { waitUntil: 'load' })
  await page.waitForSelector('main')
  return page
}

/**
 * Opens a link (normally a pairing link from `getPairingLink`) on a phone: a 390×844 touch
 * screen. Use a separate context per phone so phones do not share their stored registration.
 */
export const openPhone = async (
  context: BrowserContext,
  link: string,
  options: OpenPageOptions = {},
): Promise<Page> => {
  const page = await preparePage(context, 'phone', options)
  await page.setViewport({
    width: 390,
    height: 844,
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  })
  await page.goto(link, { waitUntil: 'load' })
  return page
}
