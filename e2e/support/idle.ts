import type { Page } from 'puppeteer'

// The idle delay of the viewer scroll (useIdleRunningMatchScroll), documented as ten seconds.
const idleDelayMs = 10_000
const shortDelayMs = 200

type ScrollRecordWindow = Window & { scrollBehaviors: string[] }

/** The behaviours ('smooth' or 'auto') of the `window.scrollBy` calls since `shortenIdleDelay`. */
export const readScrollBehaviors = (page: Page) =>
  page.evaluate(() => (window as unknown as ScrollRecordWindow).scrollBehaviors)

/** Waits until the page has scrolled by itself at least once. */
export const waitForAutomaticScroll = (page: Page, timeoutMs: number) =>
  page.waitForFunction(() => (window as unknown as ScrollRecordWindow).scrollBehaviors.length > 0, {
    timeout: timeoutMs,
  })

/**
 * Makes the ten seconds of idle time of a viewer pass in a fraction of a second, for the next page
 * that `page` loads, and records in `window.scrollBehaviors` the behaviour ('smooth' or 'auto')
 * of every `window.scrollBy` call. It shortens every timer of exactly ten seconds on that page,
 * not only the idle scroll but also others such as the undo and notice toasts; all other timers
 * keep their real speed. Call it before navigating. An exception to the rule that tests do not
 * move timers (compare `advanceClock`), made because the delay is fixed in the app.
 */
export const shortenIdleDelay = (page: Page) =>
  page.evaluateOnNewDocument(
    (longDelay: number, shortDelay: number) => {
      const realSetTimeout = window.setTimeout.bind(window)
      window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) =>
        realSetTimeout(
          handler,
          delay === longDelay ? shortDelay : delay,
          ...args,
        )) as typeof setTimeout

      const behaviors: string[] = []
      Object.assign(window, { scrollBehaviors: behaviors })
      const realScrollBy = window.scrollBy.bind(window) as (options: ScrollToOptions) => void
      window.scrollBy = ((options: ScrollToOptions) => {
        behaviors.push(String(options.behavior))
        realScrollBy(options)
      }) as typeof window.scrollBy
    },
    idleDelayMs,
    shortDelayMs,
  )
