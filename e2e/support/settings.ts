import type { Page } from 'puppeteer'
import { clickButton, defaultWaitMs } from './queries'

const autoStartNotice = 'startet automatisch'

// The label of the field also holds its help text, which would make the accessible name long
// and fragile, so the field is found by the id its label points to.
const scheduledStartField = '#scheduled-start'

// Puppeteer's fill cannot clear a datetime-local field, and React ignores a plain value change,
// so the value is set through the native setter followed by an input event.
const clearReactInput = (input: Element) => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
  descriptor?.set?.call(input, '')
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

/**
 * Clears the "Geplanter Start" of the open tournament in its settings and saves them, then
 * returns to the page that was open before. A new tournament starts round 1 automatically at the
 * next full hour, so a test crossing hh:00 would otherwise see a round start by itself.
 * `openOrganiser` calls this unless `keepAutoStart` is set.
 */
export const disableAutoStart = async (page: Page) => {
  await clickButton(page, 'Turniereinstellungen')
  const field = await page.waitForSelector(scheduledStartField, {
    visible: true,
    timeout: defaultWaitMs,
  })
  if (!field) {
    throw new Error('The settings show no scheduled start field')
  }
  await field.evaluate(clearReactInput)
  await clickButton(page, 'Speichern')
  await page.waitForSelector('dialog[open]', { hidden: true, timeout: defaultWaitMs })
  const isNoticeGone = (notice: string) => !document.body.innerText.includes(notice)
  try {
    await page.waitForFunction(isNoticeGone, { timeout: defaultWaitMs }, autoStartNotice)
  } catch (error) {
    throw new Error('The automatic round start notice is still shown after saving', {
      cause: error,
    })
  }
}
