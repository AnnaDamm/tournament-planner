import type { Page } from 'puppeteer'

/**
 * Lets the organiser page believe that `minutes` more minutes have passed: `new Date()` and `Date.now()`
 * run ahead from now on. The time limit of reports is checked against the clock of the organiser's
 * page every ten seconds, and the shortest limit is one minute, so tests move the clock instead
 * of waiting. Timers keep their real speed. Call it again to move further.
 */
export const advanceClock = (page: Page, minutes: number) =>
  page.evaluate((shiftMs: number) => {
    const RealDate = Date
    globalThis.Date = new Proxy(RealDate, {
      construct: (target, args: number[]) =>
        args.length === 0 ? new target(target.now() + shiftMs) : new target(...(args as [number])),
      get: (target, property) =>
        property === 'now' ? () => target.now() + shiftMs : Reflect.get(target, property),
    })
  }, minutes * 60_000)
