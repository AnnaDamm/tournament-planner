import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { findUnnamedControls } from './support/accessibilityAudit'
import { emulateColorScheme, findLowContrast } from './support/appearance'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { getParticipantNames } from './support/participants'
import {
  clickButton,
  expectNoText,
  expectText,
  findByName,
  getFocusedName,
  waitUntilEqual,
} from './support/queries'
import { useE2eSession } from './support/session'
import { openSettings } from './support/settings'
import {
  changeSignupSettings,
  decideSignup,
  openSignupPhone,
  readRegistrationNavText,
  readSignupLink,
  reloadUntilText,
  submitSignup,
} from './support/signup'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

/** An organiser who confirms sign-ups, the link of the sign-up code and a phone that opened it. */
const openConfirming = async () => {
  const organiser = await openOrganiser(session.context, session.host)
  await changeSignupSettings(organiser, { approval: true })
  const link = await readSignupLink(organiser)
  const phone = await openSignupPhone(session, link)
  await reloadUntilText(phone, 'Die Turnierleitung bestätigt jede Anmeldung.')
  return { organiser, phone, link }
}

const waitingText = 'Wir warten darauf, dass die Turnierleitung deine Anmeldung bestätigt.'

/** Signs another person up on a second phone, because a phone that reloads resumes waiting. */
const submitOnAnotherPhone = async (link: string, name: string) => {
  const phone = await openSignupPhone(session, link)
  await submitSignup(phone, name)
  await expectText(phone, waitingText)
  return phone
}

/** Presses Tab until the control with this name has the focus. */
const focusByTab = async (page: Page, name: string) => {
  for (let step = 0; step < 80; step += 1) {
    await page.keyboard.press('Tab')
    if ((await getFocusedName(page)) === name) {
      return
    }
  }
  throw new Error(`Tab never reached "${name}"`)
}

describe('confirming sign-ups', () => {
  it('has both new settings switched off at first', async () => {
    const organiser = await openOrganiser(session.context, session.host)

    await openSettings(organiser)

    const read = (selector: string) =>
      organiser.$eval(selector, (box) => (box as HTMLInputElement).checked)
    expect(await read('#self-signup-approval')).toBe(false)
    expect(await read('#self-signup-after-start')).toBe(false)
    const readLabel = (selector: string) =>
      organiser.$eval(`label[for="${selector}"] b`, (label) => label.textContent)
    expect(await readLabel('self-signup-approval')).toBe('Anmeldungen bestätigen')
    expect(await readLabel('self-signup-after-start')).toBe('Nachmeldung nach dem Start erlauben')
  })

  it('lets the phone wait, adds the person when accepted and registers the phone', async () => {
    const { organiser, phone } = await openConfirming()
    await expectText(organiser, 'Jede Anmeldung wartet auf deine Bestätigung auf dieser Seite.')

    await submitSignup(phone, 'Anna')

    await expectText(phone, waitingText)
    await findByName(phone, 'Warte auf Bestätigung …', 'button')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')
    await expectText(organiser, 'Anna')

    await clickButton(organiser, 'Annehmen: Anna')

    await expectText(organiser, 'Anna wurde aufgenommen.')
    await expectText(phone, 'Du bist als Anna angemeldet.')
    await expectText(phone, 'Mit dem Turnier verbunden')
    await expectNoText(organiser, 'Anmeldungen warten auf Bestätigung')
    await openSection(organiser, 'Tabelle')
    expect(await getParticipantNames(organiser)).toEqual(['Anna'])
  })

  it('tells the phone in a friendly way when the organiser declines', async () => {
    const { organiser, phone } = await openConfirming()
    await submitSignup(phone, 'Berta')
    await expectText(phone, waitingText)

    await decideSignup(organiser, 'Ablehnen', 'Berta')

    await expectText(organiser, 'Die Anmeldung von Berta wurde abgelehnt.')
    await expectText(phone, 'Die Turnierleitung hat diese Anmeldung nicht angenommen.')
    await findByName(phone, 'Anmelden', 'button')
    await openSection(organiser, 'Tabelle')
    expect(await getParticipantNames(organiser)).toEqual([])
  })

  it('shows the count in the navigation on every page and keeps the list after a reload', async () => {
    const { organiser, phone } = await openConfirming()
    await submitSignup(phone, 'Clara')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')

    await openSection(organiser, 'Tabelle')
    await waitUntilEqual(
      () => readRegistrationNavText(organiser),
      'Registrierung 1 Anmeldungen warten auf Bestätigung',
    )
    expect(await readRegistrationNavText(organiser)).toBe(
      'Registrierung 1 Anmeldungen warten auf Bestätigung',
    )

    await organiser.reload({ waitUntil: 'load' })
    await openSection(organiser, 'Registrierung')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')
    await clickButton(organiser, 'Annehmen: Clara')
    await expectText(phone, 'Du bist als Clara angemeldet.')
  })

  it('checks the rules again when accepting and tells both sides', async () => {
    const { organiser, phone } = await openConfirming()
    await submitSignup(phone, 'Bert')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')
    await addParticipants(organiser, ['Bert'])

    await decideSignup(organiser, 'Annehmen', 'Bert')

    await expectText(
      organiser,
      'Bert konnte nicht aufgenommen werden: der Name ist schon vergeben.',
    )
    await expectText(phone, 'Dieser Name ist schon vergeben.')
    await openSection(organiser, 'Tabelle')
    expect(await getParticipantNames(organiser)).toEqual(['Bert'])
  })

  it('keeps waiting for the same sign-up when the phone is reloaded', async () => {
    const { organiser, phone } = await openConfirming()
    await submitSignup(phone, 'Hanna')
    await expectText(phone, waitingText)
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')

    await phone.reload({ waitUntil: 'load' })

    await expectText(phone, waitingText)
    await findByName(phone, 'Warte auf Bestätigung …', 'button')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')
    await clickButton(organiser, 'Annehmen: Hanna')
    await expectText(phone, 'Du bist als Hanna angemeldet.')
    await openSection(organiser, 'Tabelle')
    expect(await getParticipantNames(organiser)).toEqual(['Hanna'])
  })

  it('refuses a sign-up that breaks a rule at once, without asking the organiser', async () => {
    const { organiser, phone } = await openConfirming()
    await addParticipants(organiser, ['Doris'])

    await submitSignup(phone, 'doris')

    await expectText(phone, 'Dieser Name ist schon vergeben.')
    await openSection(organiser, 'Registrierung')
    await expectNoText(organiser, 'Anmeldungen warten auf Bestätigung')
  })

  it('can be decided with the keyboard, with accessible names, and moves the focus on', async () => {
    const { organiser, phone, link } = await openConfirming()
    await submitSignup(phone, 'Emil')
    await submitOnAnotherPhone(link, 'Frieda')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (2)')
    await findByName(organiser, 'Annehmen: Emil', 'button')
    await findByName(organiser, 'Ablehnen: Emil', 'button')
    expect(await findUnnamedControls(organiser)).toEqual([])
    expect(await findUnnamedControls(phone)).toEqual([])

    await focusByTab(organiser, 'Annehmen: Emil')
    await organiser.keyboard.press('Enter')

    await expectText(organiser, 'Emil wurde aufgenommen.')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')
    expect(await getFocusedName(organiser)).toBe('Anmeldungen warten auf Bestätigung (1)')
    await focusByTab(organiser, 'Ablehnen: Frieda')
    await organiser.keyboard.press('Space')
    await expectText(organiser, 'Die Anmeldung von Frieda wurde abgelehnt.')
  })

  it('has enough contrast in both themes while sign-ups wait', async () => {
    const { organiser, phone } = await openConfirming()
    await submitSignup(phone, 'Gustav')
    await expectText(phone, waitingText)
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')

    for (const scheme of ['light', 'dark'] as const) {
      await emulateColorScheme(organiser, scheme)
      await emulateColorScheme(phone, scheme)
      expect({ scheme, page: await findLowContrast(organiser) }).toEqual({ scheme, page: [] })
      expect({ scheme, phone: await findLowContrast(phone) }).toEqual({ scheme, phone: [] })
    }
  })
})
