import type { HTTPResponse, Page } from 'puppeteer'
import type { TestHost } from './host'
import { openSection } from './navigation'
import { byName, byRole, clickButton, defaultWaitMs, expectText } from './queries'

const enablesSelfReporting = (body: string | undefined) => {
  try {
    const snapshot: unknown = JSON.parse(body ?? '')
    return (
      typeof snapshot === 'object' &&
      snapshot !== null &&
      'selfReportingEnabled' in snapshot &&
      snapshot.selfReportingEnabled === true
    )
  } catch {
    return false
  }
}

const isEnabledSnapshotUpload = (response: HTTPResponse) =>
  response.url().endsWith('/api/snapshot') &&
  response.ok() &&
  enablesSelfReporting(response.request().postData())

const waitForEnabledSnapshot = async (page: Page) => {
  try {
    await page.waitForResponse(isEnabledSnapshotUpload, { timeout: defaultWaitMs })
  } catch (error) {
    throw new Error('The server never received a snapshot with self-reporting enabled', {
      cause: error,
    })
  }
}

const enableButtonSelector = byRole('button', 'Einschalten')
const participantListSelector = byRole('region', 'Teilnehmende und ihr Registrierungsstatus')

// The list and the switch-on button render together, so once the list is there the button is
// either shown (switched off) or absent (already on).
const findEnableButton = async (page: Page) => {
  try {
    await page.waitForSelector(participantListSelector, { timeout: defaultWaitMs })
  } catch (error) {
    throw new Error('The registration page shows neither its participant list nor "Einschalten"', {
      cause: error,
    })
  }
  return page.$(enableButtonSelector)
}

/**
 * Opens the registration page and switches self-reporting on, unless it is on already, and
 * waits until the server has received the snapshot with it. The organiser publishes changes
 * after a short delay; a phone pairing before that is refused because the server still sees
 * self-reporting switched off.
 */
export const enableRegistration = async (page: Page) => {
  await openSection(page, 'Registrierung')
  const enableButton = await findEnableButton(page)
  if (!enableButton) {
    return
  }
  // Listening starts before the click, so the upload cannot be missed; Promise.all keeps a
  // failing click from leaving the wait as an unhandled rejection.
  const switchOn = async () => {
    await enableButton.click()
    await page.waitForSelector(enableButtonSelector, { hidden: true, timeout: defaultWaitMs })
  }
  await Promise.all([waitForEnabledSnapshot(page), switchOn()])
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

const isPairingCodeResponse = (response: HTTPResponse) =>
  response.url().endsWith('/api/master/pairing-codes') && response.ok()

/**
 * Runs `showCode` (the click that makes the host create a code, for example in the presenter)
 * and returns the pairing link of the code the host made. The dialog of a single participant
 * shows its link as text (`getPairingLink`); the full screen view shows the QR code only, so its
 * link is read from the host's answer.
 */
export const capturePairingLink = async (
  page: Page,
  host: TestHost,
  showCode: () => Promise<void>,
): Promise<string> => {
  const [response] = await Promise.all([
    page.waitForResponse(isPairingCodeResponse, { timeout: defaultWaitMs }),
    showCode(),
  ])
  const { token } = (await response.json()) as { token: string }
  return `${host.viewerUrl}player#pair=${token}`
}
