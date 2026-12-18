import type { Page } from 'puppeteer'
import type { E2eSession } from './session'
import { openSection } from './navigation'
import { openPhone } from './pages'
import { byName, clickButton, defaultWaitMs, expectText, fillLabelled } from './queries'
import { enableRegistration } from './registration'

/**
 * The link of the sign-up code on the registration page. Unless told otherwise it switches
 * reporting on first; the sign-up itself does not need it.
 */
export const readSignupLink = async (
  organiser: Page,
  { enablesReporting = true } = {},
): Promise<string> => {
  if (enablesReporting) {
    await enableRegistration(organiser)
  }
  await openSection(organiser, 'Registrierung')
  const field = await organiser.waitForSelector(byName('Anmeldelink'), {
    timeout: defaultWaitMs,
    visible: true,
  })
  if (!field) {
    throw new Error('The registration page shows no sign-up link')
  }
  return field.evaluate((input) => (input as HTMLInputElement).value)
}

// The browser logs every refused request as an error; these are the refusals of sign-ups.
const refusedSignups = [
  '400 (Bad Request)',
  '403 (Forbidden)',
  '409 (Conflict)',
  '429 (Too Many Requests)',
]

/** Opens the sign-up link on a new phone (its own context, like another device). */
export const openSignupPhone = async (session: E2eSession, link: string): Promise<Page> =>
  openPhone(await session.newDevice(), link, { knownErrors: refusedSignups })

/** Types the name into the open sign-up page and presses "Anmelden". */
export const submitSignup = async (phone: Page, name: string, label = 'Dein Name') => {
  await fillLabelled(phone, label, name)
  await clickButton(phone, 'Anmelden')
}

/** Signs a new phone up as `name` and waits until it is registered and connected. */
export const signUpPhone = async (
  session: E2eSession,
  link: string,
  name: string,
): Promise<Page> => {
  const phone = await openSignupPhone(session, link)
  await submitSignup(phone, name)
  await expectText(phone, `Du bist als ${name} angemeldet.`)
  await expectText(phone, 'Mit dem Turnier verbunden')
  return phone
}

/**
 * Reloads the page until it shows the text. The host learns a changed setting or a started round
 * a moment after the organiser's page, so a phone that opens at once may still see the old state.
 */
export const reloadUntilText = async (page: Page, text: string) => {
  const deadline = Date.now() + defaultWaitMs
  for (;;) {
    await page.reload({ waitUntil: 'load' })
    try {
      await expectText(page, text, 1_500)
      return
    } catch (error) {
      if (Date.now() > deadline) {
        throw error
      }
    }
  }
}
