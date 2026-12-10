import type { Page } from 'puppeteer'
import { openSection } from './navigation'
import { byName, clickButton, defaultWaitMs, expectText } from './queries'

/**
 * Opens the registration page and switches self-reporting on, unless it is on already. Phones
 * can only pair while it is on.
 */
export const enableRegistration = async (page: Page) => {
  await openSection(page, 'Registrierung')
  const enableButton = await page.$(byName('Einschalten'))
  if (enableButton) {
    await enableButton.click()
  }
  await page.waitForSelector(byName('Einschalten'), { hidden: true, timeout: defaultWaitMs })
}

/**
 * Opens the QR code dialog of a participant on the registration page and returns the pairing
 * link it shows. The code only works while the dialog is open, so keep it open until the phone
 * has paired (`expectText(page, 'ist jetzt registriert')` on the organiser's page).
 */
export const getPairingLink = async (page: Page, participantName: string): Promise<string> => {
  await clickButton(page, `QR-Code zeigen für ${participantName}`)
  const field = await page.waitForSelector(byName('Registrierungslink'), {
    timeout: defaultWaitMs,
    visible: true,
  })
  if (!field) {
    throw new Error(`No pairing link shown for ${participantName}`)
  }
  return field.evaluate((input) => (input as HTMLInputElement).value)
}

/** Waits until the organiser's registration page reports that this participant has paired. */
export const expectRegistered = async (page: Page, participantName: string) => {
  await expectText(page, `${participantName} ist jetzt registriert.`)
}
