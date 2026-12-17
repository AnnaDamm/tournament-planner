import type { BrowserContext, Page } from 'puppeteer'
import type { TestHost } from './host'
import { watchPageErrors, type KnownErrors } from './pageErrors'
import { defaultWaitMs } from './queries'
import { disableAutoStart } from './settings'

/** Languages the app is translated into. German is the default of the tests. */
export type Language = 'de' | 'en'

export type OpenPageOptions = {
  /** The language the app sees in `navigator.language`. Default German. */
  language?: Language
  /**
   * The exact `navigator.language` of the browser, for example `de-AT` or `fr-FR`, which takes
   * the place of `language`. The app picks German for every language that starts with `de` and
   * English for all others.
   */
  locale?: string
  /** Error messages that do not fail the test on this page. */
  knownErrors?: KnownErrors
}

export type OpenOrganiserOptions = OpenPageOptions & {
  /**
   * Keeps the automatic start of round 1 at the next full hour. By default it is switched off
   * (see `disableAutoStart`), so tests do not depend on the time of day.
   */
  keepAutoStart?: boolean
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
const applyLanguage = async (page: Page, options: OpenPageOptions) => {
  const locale = options.locale ?? browserLocales[options.language ?? 'de']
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
  await applyLanguage(page, options)
  openedPages.push(page)
  return page
}

/**
 * Opens the organiser's app (master listener) in a desktop-sized page of `context`, waits
 * until the tournament table is shown and switches off the automatic round start (unless
 * `keepAutoStart` is set).
 */
export const openOrganiser = async (
  context: BrowserContext,
  host: TestHost,
  options: OpenOrganiserOptions = {},
): Promise<Page> => {
  const page = await preparePage(context, 'organiser', options)
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto(host.organiserUrl, { waitUntil: 'load' })
  await page.waitForSelector('main table', { visible: true, timeout: defaultWaitMs })
  if (!options.keepAutoStart) {
    await disableAutoStart(page)
  }
  return page
}

/**
 * Opens an address as a display: a desktop-sized page for the viewer address of the host
 * (`host.viewerUrl`, optionally with a path and the display modes in the query) or for a
 * read-only address of the organiser's app (`host.organiserUrl` + `?readonly=1`). Waits until the
 * header of the app is shown. Use a separate context for a viewer, like a separate device.
 */
export const openDisplay = async (
  context: BrowserContext,
  url: string,
  options: OpenPageOptions = {},
): Promise<Page> => {
  const page = await preparePage(context, 'display', options)
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto(url, { waitUntil: 'load' })
  // The header's link to the table is there at every width; the navigation hides in a menu.
  await page.waitForSelector('header a[href]', { visible: true, timeout: defaultWaitMs })
  return page
}

/**
 * Opens any address of the app in a desktop-sized page of `context` and returns without waiting
 * for the app. Use one page per address and close it afterwards: with several full navigations in
 * the same page, the next navigation to the same host hung after about five of them. The cause
 * is suspected to be that Chrome keeps the live connections of the page that navigated away;
 * the app itself closes its connections when it is left. `window.print` does nothing, so print
 * views open no dialog.
 */
export const openAddress = async (
  context: BrowserContext,
  url: string,
  options: OpenPageOptions = {},
): Promise<Page> => {
  const page = await preparePage(context, 'address', options)
  await page.evaluateOnNewDocument(() => {
    window.print = () => {}
  })
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto(url, { waitUntil: 'load' })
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
