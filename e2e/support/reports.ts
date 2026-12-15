import type { Page } from 'puppeteer'
import { byRole, clickButton, defaultWaitMs, findByName } from './queries'

/** The status words of the report button of a match, as its accessible name starts with them. */
export type ReportStatusName =
  | 'Noch keine Meldung'
  | 'Gemeldet'
  | 'Korrigiert'
  | 'Bestätigt'
  | 'Konflikt, gesperrt'
  | 'Gesperrt'
  | 'Gemeldet, gesperrt'
  | 'Korrigiert, gesperrt'

/** The accessible name of the report button of "Anna gegen Bernd" in this status. */
export const reportButtonName = (status: ReportStatusName, match: string) =>
  `${status}: Meldungen zu ${match}`

/**
 * Waits until the report button of the match (for example `Anna gegen Bernd`) shows this status,
 * which makes it the check that the organiser's page has processed what the phones sent.
 */
export const expectReportStatus = async (page: Page, match: string, status: ReportStatusName) => {
  await findByName(page, reportButtonName(status, match), 'button')
}

/** Opens the report dialog of a match whose report button shows this status. */
export const openReportDialog = async (page: Page, match: string, status: ReportStatusName) => {
  await clickButton(page, reportButtonName(status, match))
  await page.waitForSelector(byRole('dialog', 'Meldungen'), {
    visible: true,
    timeout: defaultWaitMs,
  })
}

/** The visible text of the open dialog. */
export const getDialogText = (page: Page): Promise<string> =>
  page.$eval('dialog[open]', (dialog) => (dialog as HTMLElement).innerText)

/**
 * Lets the page believe that `minutes` more minutes have passed: `new Date()` and `Date.now()`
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
