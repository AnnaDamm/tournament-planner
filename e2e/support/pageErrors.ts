import type { ConsoleMessage, Page } from 'puppeteer'

/** Messages that are expected on a page; a string matches when the message contains it. */
export type KnownErrors = (string | RegExp)[]

type WatchedPage = { label: string; errors: string[] }

const watchedPages: WatchedPage[] = []

const isKnown = (message: string, knownErrors: KnownErrors) =>
  knownErrors.some((known) =>
    typeof known === 'string' ? message.includes(known) : known.test(message),
  )

const describeConsoleMessage = (message: ConsoleMessage) => {
  const location = message.location().url ?? ''
  return location
    ? `console.error: ${message.text()} (${location})`
    : `console.error: ${message.text()}`
}

/**
 * Collects uncaught page errors and `console.error` messages of a page. The test fails in
 * `afterEach` (see `useE2eSession`) when any message was collected that is not in
 * `knownErrors`. `openOrganiser` and `openPhone` call this for you.
 */
export const watchPageErrors = (page: Page, label: string, knownErrors: KnownErrors = []) => {
  const watched: WatchedPage = { label, errors: [] }
  watchedPages.push(watched)
  const record = (message: string) => {
    if (!isKnown(message, knownErrors)) {
      watched.errors.push(message)
    }
  }
  page.on('pageerror', (error) => record(`pageerror: ${String(error)}`))
  page.on('console', (message) => {
    if (message.type() === 'error') {
      record(describeConsoleMessage(message))
    }
  })
}

/**
 * Returns the unexpected errors of all watched pages, labelled by page, and forgets the pages.
 * `useE2eSession` fails the test after every test when this is not empty.
 */
export const takePageErrors = (): string[] => {
  const failures = watchedPages.flatMap(({ label, errors }) =>
    errors.map((error) => `[${label}] ${error}`),
  )
  watchedPages.length = 0
  return failures
}
