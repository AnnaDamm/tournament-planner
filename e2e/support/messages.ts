import type { Page } from 'puppeteer'
import { expect } from 'vitest'
import { openSection } from './navigation'
import { clickButton, expectText, fillLabelled } from './queries'

/** Writes the text in the open message dialog of the organiser and sends it. */
export const sendText = async (organiser: Page, text: string) => {
  await fillLabelled(organiser, 'Nachricht', text)
  await clickButton(organiser, 'Senden')
  await expectText(organiser, 'Nachricht gesendet.')
}

/** Sends one message to a participant with the envelope button of the registration page. */
export const sendFromRegistration = async (organiser: Page, name: string, text: string) => {
  await openSection(organiser, 'Registrierung')
  await clickButton(organiser, `Nachricht an ${name} senden`)
  await sendText(organiser, text)
}

// The label of a recipient's checkbox also holds the state of the phone ("AnnaHandy verbunden"),
// which changes while the window loads, so the recipients are matched by the start of the label.
const recipientBoxes = 'dialog[open] fieldset input[type="checkbox"]'

const getRecipientLabels = (page: Page) =>
  page.$$eval(recipientBoxes, (boxes) =>
    boxes.map((box) => (box as HTMLInputElement).labels?.[0]?.textContent ?? ''),
  )

/** Expects exactly these participants as recipients in the open message dialog, in order. */
export const expectRecipients = async (page: Page, names: string[]) => {
  const labels = await getRecipientLabels(page)
  expect(labels).toHaveLength(names.length)
  names.forEach((name, index) => {
    expect(labels[index]).toMatch(new RegExp(`^${name}`))
  })
}

/** Ticks or unticks the recipient with this name in the open message dialog. */
export const clickRecipient = async (page: Page, name: string) => {
  const labels = await getRecipientLabels(page)
  const index = labels.findIndex((label) => label.startsWith(name))
  const boxes = await page.$$(recipientBoxes)
  const box = boxes[index]
  if (!box) {
    throw new Error(`No recipient ${name}`)
  }
  await box.click()
}
