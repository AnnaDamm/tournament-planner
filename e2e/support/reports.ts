import type { Page } from 'puppeteer'
import { byRole, clickButton, defaultWaitMs } from './queries'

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
export const expectReportStatus = async (
  page: Page,
  match: string,
  status: ReportStatusName,
  timeoutMs = defaultWaitMs,
) => {
  const selector = byRole('button', reportButtonName(status, match))
  await page.waitForSelector(selector, { visible: true, timeout: timeoutMs })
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
