import type { Page } from 'puppeteer'

// The idle delay of the viewer scroll (useIdleRunningMatchScroll), documented as ten seconds.
const idleDelayMs = 10_000
const shortDelayMs = 200

/**
 * Makes the ten seconds of idle time of a viewer pass in a fraction of a second, for the next page
 * that `page` loads, and records in `window.scrollBehaviors` the behaviour ('smooth' or 'auto')
 * of every `window.scrollBy` call. Only timers of exactly ten seconds are shortened, all other
 * timers keep their real speed. Call it before navigating.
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
