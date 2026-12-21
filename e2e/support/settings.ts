import type { Page } from 'puppeteer'
import { clickButton, defaultWaitMs } from './queries'

const autoStartNotice = 'startet automatisch'

// The label of the field also holds its help text, which would make the accessible name long
// and fragile, so the field is found by the id its label points to.
const scheduledStartField = '#scheduled-start'

// Puppeteer's fill cannot clear a datetime-local field, and React ignores a plain value change,
// so the value is set through the native setter followed by an input event.
const setReactInputValue = (input: Element, value: string) => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
  descriptor?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

// The first card of the settings page; it is gone once the page was left.
const generalCard = '#settings-section-general'

/** Opens the "Turniereinstellungen" page and waits until its fields are shown. */
export const openSettings = async (page: Page) => {
  await clickButton(page, 'Turniereinstellungen')
  await page.waitForSelector('#participant-type', { visible: true, timeout: defaultWaitMs })
}

/** Waits until the settings page has been left (saved, cancelled or back). */
export const waitForSettingsClosed = async (page: Page) => {
  await page.waitForSelector(generalCard, { hidden: true, timeout: defaultWaitMs })
}

/** Saves the open settings with "Speichern" and waits until the settings page has been left. */
export const saveSettings = async (page: Page) => {
  await clickButton(page, 'Speichern')
  await waitForSettingsClosed(page)
}

/**
 * Chooses `value` (the option's value, not its text) in the settings select with this id
 * selector, for example `chooseSetting(page, '#participant-type', 'teams')`. Settings fields
 * are found by id because their labels also hold long help texts.
 */
export const chooseSetting = async (page: Page, selector: string, value: string) => {
  await page.waitForSelector(selector, { visible: true, timeout: defaultWaitMs })
  const chosen = await page.select(selector, value)
  if (!chosen.includes(value)) {
    throw new Error(`The setting ${selector} has no option "${value}"`)
  }
}

/** Ticks or unticks the settings checkbox with this id selector. */
export const setSettingChecked = async (page: Page, selector: string, checked: boolean) => {
  const box = await page.waitForSelector(selector, { visible: true, timeout: defaultWaitMs })
  if (!box) {
    throw new Error(`No setting ${selector}`)
  }
  const isChecked = await box.evaluate((input) => (input as HTMLInputElement).checked)
  if (isChecked !== checked) {
    await box.click()
  }
}

/**
 * Opens the settings, lets `change` edit the fields, and saves them. For example
 * `changeSettings(page, () => chooseSetting(page, '#participant-type', 'teams'))`.
 */
export const changeSettings = async (page: Page, change: () => Promise<void>) => {
  await openSettings(page)
  await change()
  await saveSettings(page)
}

/**
 * Sets the "Geplanter Start" field of the open settings to the local time `minutesFromNow`
 * minutes from now in the browser (negative for the past), as `YYYY-MM-DDTHH:mm`.
 */
export const setScheduledStart = async (page: Page, minutesFromNow: number) => {
  const field = await page.waitForSelector(scheduledStartField, {
    visible: true,
    timeout: defaultWaitMs,
  })
  if (!field) {
    throw new Error('The settings show no scheduled start field')
  }
  const value = await page.evaluate((minutes: number) => {
    const start = new Date(Date.now() + minutes * 60_000)
    const pad = (number: number) => String(number).padStart(2, '0')
    const date = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`
    return `${date}T${pad(start.getHours())}:${pad(start.getMinutes())}`
  }, minutesFromNow)
  await field.evaluate(setReactInputValue, value)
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
  await field.evaluate(setReactInputValue, '')
  await saveSettings(page)
  const isNoticeGone = (notice: string) => !document.body.innerText.includes(notice)
  try {
    await page.waitForFunction(isNoticeGone, { timeout: defaultWaitMs }, autoStartNotice)
  } catch (error) {
    throw new Error('The automatic round start notice is still shown after saving', {
      cause: error,
    })
  }
}
