import type { Page } from 'puppeteer'
import type { KnownErrors } from './pageErrors'
import type { E2eSession } from './session'
import { openOrganiser, openPhone } from './pages'
import { byRole, clickButton, defaultWaitMs, expectText } from './queries'
import { expectReportStatus } from './reports'
import { enableRegistration, expectRegistered, getPairingLink } from './registration'
import { changeSettings } from './settings'
import { addParticipants, createRound, startRound } from './tournament'

/** The phones of a test by the name of the participant each one is registered as. */
export type Phones = Record<string, Page>

/** Closes the open dialog with its "Schließen" button and waits until no dialog is open. */
export const closeDialog = async (page: Page) => {
  await clickButton(page, 'Schließen')
  await page.waitForSelector('dialog[open]', { hidden: true, timeout: defaultWaitMs })
}

/**
 * Pairs a new phone (a separate browser context, like another device) with the participant: shows
 * the QR code dialog on the organiser's registration page, opens its link on the phone, waits until
 * both sides report the registration and closes the dialog. Self-reporting has to be switched on
 * (`enableRegistration`) and the organiser has to show the registration page.
 */
export const registerPhone = async (
  session: E2eSession,
  organiser: Page,
  participantName: string,
  knownErrors: KnownErrors = [],
): Promise<Page> => {
  const link = await getPairingLink(organiser, participantName)
  const phone = await openPhone(await session.newDevice(), link, { knownErrors })
  await expectText(phone, 'Mit dem Turnier verbunden')
  await expectRegistered(organiser, participantName)
  await closeDialog(organiser)
  return phone
}

export type ReportingOptions = {
  /** Browser messages the phones may log, such as the failed requests of a phone that is offline. */
  phoneErrors?: KnownErrors
  /** Changes the tournament settings (on the settings page) before the phones register, for example the sport. */
  settings?: (organiser: Page) => Promise<void>
}

export type ReportingTournament = {
  organiser: Page
  phones: Phones
}

/**
 * Starts the usual scenario of a self-reporting test: the participants are added, every one of them
 * registers a phone, and round 1 is created and started, so all phones show their first match.
 * The organiser ends on the rounds page. Pass `phoneErrors` when a test breaks the connection of
 * the phones on purpose: the browser logs every failed request as an error.
 */
export const startReportingTournament = async (
  session: E2eSession,
  names: string[],
  options: ReportingOptions = {},
): Promise<ReportingTournament> => {
  const organiser = await openOrganiser(session.context, session.host)
  await addParticipants(organiser, names)
  const { settings } = options
  if (settings) {
    await changeSettings(organiser, () => settings(organiser))
  }
  await enableRegistration(organiser)
  const phones: Phones = {}
  for (const name of names) {
    phones[name] = await registerPhone(session, organiser, name, options.phoneErrors)
  }
  await createRound(organiser)
  await startRound(organiser)
  return { organiser, phones }
}

// All text fields of the phone's entry form, in reading order: the own score first, then the
// opponent's, game after game. The page has no other text field.
const scoreFields = (phone: Page) => phone.$$('::-p-aria([role="textbox"])')

/** The games of a result as [own score, opponent's score], the own side first as on the phone. */
export type PhoneGame = [own: number, opponent: number]

/** Types the scores into the open entry form of the phone. */
export const fillPhoneScores = async (phone: Page, games: PhoneGame[]) => {
  await phone.waitForSelector(byRole('button', 'Ergebnis prüfen'), { timeout: defaultWaitMs })
  const fields = await scoreFields(phone)
  const values = games.flat().map(String)
  if (fields.length < values.length) {
    throw new Error(`The form has ${fields.length} score fields, but ${values.length} are needed`)
  }
  for (const [index, value] of values.entries()) {
    const field = fields[index]
    if (!field) {
      throw new Error(`No score field ${index + 1}`)
    }
    // A correction or a changed report starts with the values sent before, so they are replaced.
    await field.focus()
    await phone.keyboard.down('Control')
    await phone.keyboard.press('KeyA')
    await phone.keyboard.up('Control')
    await phone.keyboard.press('Backspace')
    await field.type(value)
  }
}

/**
 * Enters a result on the phone up to the check step and stops there: opens the entry with this
 * button (for example "Ergebnis eintragen", "Mein Ergebnis ändern" or "Ergebnis korrigieren"),
 * types the games and presses "Ergebnis prüfen".
 */
export const checkResultOnPhone = async (phone: Page, startButton: string, games: PhoneGame[]) => {
  await clickButton(phone, startButton)
  await fillPhoneScores(phone, games)
  await clickButton(phone, 'Ergebnis prüfen')
  await phone.waitForSelector(byRole('button', 'Ergebnis senden'), { timeout: defaultWaitMs })
}

// How long one tap waits for the check step to close before the next tap.
const tapAttemptMs = 300

/**
 * Taps the send button of the check step until the step closes. The phone ignores a tap that
 * follows the opening of the step within half a second (it was meant for the button before), so
 * the first tap of a fast test may do nothing, like a hasty tap of a player.
 */
export const sendCheckedStep = async (phone: Page, sendButton: string) => {
  const selector = byRole('button', sendButton)
  const deadline = Date.now() + defaultWaitMs
  while (Date.now() < deadline) {
    const button = await phone.waitForSelector(selector, { timeout: defaultWaitMs })
    await button?.click()
    try {
      await phone.waitForSelector(selector, { hidden: true, timeout: tapAttemptMs })
      return
    } catch {
      // The step is still open: the tap came too early.
    }
  }
  throw new Error(`The check step did not close after tapping "${sendButton}"`)
}

/** Enters a result on the phone, checks it and sends it. */
export const reportOnPhone = async (phone: Page, startButton: string, games: PhoneGame[]) => {
  await checkResultOnPhone(phone, startButton, games)
  await sendCheckedStep(phone, 'Ergebnis senden')
}

/**
 * Answers the opponent's report on the phone: presses the action ("Ergebnis bestätigen",
 * "Korrektur annehmen" or "Korrektur ablehnen") and confirms the check step with its send button
 * ("Ja, bestätigen", "Ja, annehmen" or "Ja, ablehnen").
 */
export const answerOnPhone = async (phone: Page, action: string, sendButton: string) => {
  await clickButton(phone, action)
  await sendCheckedStep(phone, sendButton)
}

/** Anna reports 11:7 and Bernd has the report in front of him. */
export const reportByAnna = async (phones: Phones) => {
  await reportOnPhone(phones.Anna, 'Ergebnis eintragen', [[11, 7]])
  await expectText(phones.Bernd, 'Bitte bestätige oder korrigiere es.')
}

/** Anna and Bernd disagree: Anna 11:7, Bernd corrects to 9:11 and Anna rejects. */
export const createConflict = async (organiser: Page, phones: Phones) => {
  await reportByAnna(phones)
  await reportOnPhone(phones.Bernd, 'Ergebnis korrigieren', [[9, 11]])
  await expectText(phones.Anna, 'Bitte nimm die Korrektur an oder lehne sie ab.')
  await answerOnPhone(phones.Anna, 'Korrektur ablehnen', 'Ja, ablehnen')
  await expectReportStatus(organiser, 'Anna gegen Bernd', 'Konflikt, gesperrt')
}
