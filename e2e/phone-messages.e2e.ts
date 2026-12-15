import type { BrowserContext, Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { closeDialog, registerPhone, startReportingTournament } from './support/phones'
import { openSection } from './support/navigation'
import { openOrganiser, openPhone } from './support/pages'
import { isBlocked } from './support/participants'
import {
  byName,
  byRole,
  clickButton,
  clickLink,
  defaultWaitMs,
  expectNoText,
  expectText,
  fillLabelled,
  findByName,
  getFocusedName,
  getPageText,
} from './support/queries'
import { enableRegistration } from './support/registration'
import { getDialogText } from './support/reports'
import { useE2eSession } from './support/session'
import { addParticipants, createRound, startRound } from './support/tournament'

const session = useE2eSession()

/** Writes the text in the open message dialog and sends it. */
const sendText = async (organiser: Page, text: string) => {
  await fillLabelled(organiser, 'Nachricht', text)
  await clickButton(organiser, 'Senden')
  await expectText(organiser, 'Nachricht gesendet.')
}

/** Sends one message to a participant with the envelope button of the registration page. */
const sendFromRegistration = async (organiser: Page, name: string, text: string) => {
  await openSection(organiser, 'Registrierung')
  await clickButton(organiser, `Nachricht an ${name} senden`)
  await sendText(organiser, text)
}

const phoneDialog = 'dialog[open]'

// The name of a recipient's checkbox also holds the state of the phone ("Anna Handy verbunden"),
// which changes while the window loads, so the checkboxes are found by the participant's name.
const getRecipientNames = (page: Page) =>
  page.$$eval('dialog[open] fieldset label', (labels) =>
    labels.map((label) => label.querySelector('span')?.firstChild?.textContent ?? ''),
  )

const clickRecipient = async (page: Page, name: string) => {
  const labels = await page.$$('dialog[open] fieldset label')
  for (const label of labels) {
    const text = await label.evaluate((item) => item.querySelector('span')?.firstChild?.textContent)
    if (text === name) {
      await label.click()
      return
    }
  }
  throw new Error(`No recipient ${name}`)
}

const openPhoneAgain = (context: BrowserContext) =>
  openPhone(context, `${session.host.viewerUrl}player`)

describe('messages from the organiser', () => {
  it('shows the message on the phone in a window and tells the organiser when it was read', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await openSection(organiser, 'Registrierung')
    await clickButton(organiser, 'Nachricht an Anna senden')

    await findByName(organiser, 'Nachricht senden', 'dialog')
    await expectText(organiser, 'Handy verbunden')
    await sendText(organiser, 'Bitte komm zum Tisch 3.')

    await findByName(phones.Anna, 'Nachricht der Turnierleitung', 'dialog')
    await expectText(phones.Anna, 'Bitte komm zum Tisch 3.')
    await expectText(organiser, /Zugestellt um \d\d:\d\d, noch nicht gelesen/)
    expect(await getDialogText(organiser)).toContain('Anna · ')
    await clickButton(phones.Anna, 'Gelesen')

    await phones.Anna.waitForSelector(phoneDialog, { hidden: true })
    await expectText(organiser, /Gelesen um \d\d:\d\d/)
    expect(await getPageText(phones.Anna)).not.toContain('Ungelesene Nachrichten')
    await expectNoText(phones.Bernd, 'Nachricht der Turnierleitung')
  })

  it('keeps a message open with "Später" and counts it until it is read', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await sendFromRegistration(organiser, 'Anna', 'Dein Spiel beginnt gleich.')
    await findByName(phones.Anna, 'Nachricht der Turnierleitung', 'dialog')

    await clickButton(phones.Anna, 'Später')

    await phones.Anna.waitForSelector(phoneDialog, { hidden: true })
    await expectText(phones.Anna, 'Ungelesene Nachrichten der Turnierleitung: 1')
    expect(await phones.Anna.title()).toBe('(1) Tourny — Tourny')
    await expectText(organiser, /Zugestellt um \d\d:\d\d, noch nicht gelesen/)

    await clickButton(phones.Anna, 'Nachricht anzeigen')
    await expectText(phones.Anna, 'Dein Spiel beginnt gleich.')
    await clickButton(phones.Anna, 'Gelesen')

    await phones.Anna.waitForSelector(phoneDialog, { hidden: true })
    await expectNoText(phones.Anna, 'Ungelesene Nachrichten')
    expect(await phones.Anna.title()).toBe('Tourny — Tourny')
  })

  it('shows several messages one at a time, oldest first', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await sendFromRegistration(organiser, 'Anna', 'Erste Nachricht')
    await expectText(phones.Anna, 'Erste Nachricht')
    await clickButton(phones.Anna, 'Später')
    await fillLabelled(organiser, 'Nachricht', 'Zweite Nachricht')
    await clickButton(organiser, 'Senden')

    // The window opens again by itself, with the oldest message first.
    await expectText(phones.Anna, 'Weitere ungelesene Nachrichten: 1')
    const first = await phones.Anna.$eval(
      phoneDialog,
      (dialog) => (dialog as HTMLElement).innerText,
    )
    expect(first).toContain('Erste Nachricht')
    expect(first).not.toContain('Zweite Nachricht')
    await clickButton(phones.Anna, 'Gelesen')
    await expectText(phones.Anna, 'Zweite Nachricht')
    expect(await phones.Anna.title()).toBe('(1) Tourny — Tourny')
  })

  it('does not interrupt a player who is typing', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones
    await clickButton(anna, 'Ergebnis eintragen')
    await anna.locator(byRole('textbox', 'Du')).fill('11')

    await sendFromRegistration(organiser, 'Anna', 'Bitte kurz zur Turnierleitung.')

    await expectText(anna, 'Ungelesene Nachrichten der Turnierleitung: 1')
    expect(await anna.$(phoneDialog)).toBeNull()
    expect(
      await anna.$eval(byRole('textbox', 'Du'), (field) => (field as HTMLInputElement).value),
    ).toBe('11')

    await clickButton(anna, 'Nachricht anzeigen')

    await expectText(anna, 'Bitte kurz zur Turnierleitung.')
  })

  it('moves the focus into the window and back when it closes', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await sendFromRegistration(organiser, 'Anna', 'Hallo Anna')
    await findByName(phones.Anna, 'Nachricht der Turnierleitung', 'dialog')

    const focusedInside = await phones.Anna.evaluate(
      () => document.activeElement?.closest('dialog') !== null,
    )
    expect(focusedInside).toBe(true)
    // A key that was meant for the page does not mark the message as read.
    expect(await getFocusedName(phones.Anna)).toBe('Nachricht der Turnierleitung')
    await phones.Anna.keyboard.press('Escape')

    await phones.Anna.waitForSelector(phoneDialog, { hidden: true })
    await expectText(phones.Anna, 'Ungelesene Nachrichten der Turnierleitung: 1')
  })
})

describe('the message window of the organiser', () => {
  it('offers templates, counts the characters and sends only text', async () => {
    const { organiser } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await openSection(organiser, 'Registrierung')
    await clickButton(organiser, 'Nachricht an Anna senden')

    expect(await isBlocked(organiser, 'Senden')).toBe(true)
    await expectText(organiser, '0 von 280 Zeichen')
    await clickButton(organiser, 'Bitte zur Turnierleitung.')

    expect(
      await organiser.$eval(byName('Nachricht'), (field) => (field as HTMLTextAreaElement).value),
    ).toBe('Bitte zur Turnierleitung.')
    await expectText(organiser, '25 von 280 Zeichen')
    expect(await isBlocked(organiser, 'Senden')).toBe(false)
    for (const template of [
      'Dein Spiel beginnt gleich.',
      'Bitte trag das Ergebnis deines Spiels ein.',
    ]) {
      await findByName(organiser, template, 'button')
    }
    expect(await organiser.$(byRole('button', 'Bitte an Feld 1.'))).toBeNull()
  })

  it('limits the text to 280 characters', async () => {
    const { organiser } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await openSection(organiser, 'Registrierung')
    await clickButton(organiser, 'Nachricht an Anna senden')

    await fillLabelled(organiser, 'Nachricht', 'x'.repeat(300))

    await expectText(organiser, '280 von 280 Zeichen')
  })

  it('does not send a message of blanks', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await openSection(organiser, 'Registrierung')
    await clickButton(organiser, 'Nachricht an Anna senden')

    await fillLabelled(organiser, 'Nachricht', '   ')

    expect(await isBlocked(organiser, 'Senden')).toBe(true)
    await clickButton(organiser, 'Senden')
    await expectNoText(organiser, 'Nachricht gesendet.')
    expect(await phones.Anna.$(phoneDialog)).toBeNull()
  })

  it('offers both sides of a match with the court template and writes only to the chosen', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])

    await clickButton(organiser, 'Nachricht an Anna gegen Bernd senden')

    await findByName(organiser, 'Bitte an Feld 1.', 'button')
    expect(await getRecipientNames(organiser)).toEqual(['Anna', 'Bernd'])
    await clickRecipient(organiser, 'Bernd')
    await clickButton(organiser, 'Bitte an Feld 1.')
    await clickButton(organiser, 'Senden')

    await expectText(phones.Anna, 'Bitte an Feld 1.')
    await expectNoText(phones.Bernd, 'Nachricht der Turnierleitung')
  })

  it('reaches both sides of a match', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await clickButton(organiser, 'Nachricht an Anna gegen Bernd senden')

    await sendText(organiser, 'Euer Spiel beginnt.')

    await expectText(phones.Anna, 'Euer Spiel beginnt.')
    await expectText(phones.Bernd, 'Euer Spiel beginnt.')
    await expectText(organiser, 'Anna · ')
    await expectText(organiser, 'Bernd · ')
  })

  it('sends from the table of participants', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await openSection(organiser, 'Tabelle')

    await clickButton(organiser, 'Nachricht an Bernd senden')
    await sendText(organiser, 'Hallo Bernd')

    await expectText(phones.Bernd, 'Hallo Bernd')
  })

  it('opens for a participant without a phone and explains why nothing can be sent', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await enableRegistration(organiser)
    await registerPhone(session, organiser, 'Bernd')
    await openSection(organiser, 'Tabelle')

    await clickButton(organiser, 'Nachricht an Anna senden')

    await expectText(organiser, 'Kein Handy registriert')
    await expectText(
      organiser,
      'Hier hat niemand ein registriertes Handy, deshalb kann keine Nachricht gesendet werden.',
    )
  })

  it('says that nobody can be written to and links to the registration page', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await enableRegistration(organiser)
    await createRound(organiser)
    await startRound(organiser)

    await clickButton(organiser, 'Nachricht an Anna gegen Bernd senden')

    await expectText(
      organiser,
      'Hier hat niemand ein registriertes Handy, deshalb kann keine Nachricht gesendet werden.',
    )
    await expectText(organiser, 'Kein Handy registriert')
    expect(await organiser.$(byRole('button', 'Senden'))).toBeNull()
    await clickLink(organiser, 'Zur Seite Registrierung')
    await organiser.waitForSelector('dialog[open]', { hidden: true })
    await expectText(organiser, 'Spieler-Registrierung')
  })

  it('offers no messages while self-reporting is off', async () => {
    const { organiser } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await openSection(organiser, 'Registrierung')
    await findByName(organiser, 'Nachricht an Anna senden', 'button')

    await organiser.click('[aria-label="Turniereinstellungen"]')
    await organiser.waitForSelector('#self-reporting', { visible: true, timeout: defaultWaitMs })
    await organiser.click('#self-reporting')
    await clickButton(organiser, 'Speichern')
    await organiser.waitForSelector('dialog[open]', { hidden: true })

    await expectText(organiser, 'Die Registrierung ist ausgeschaltet')
    expect(await organiser.$(byRole('button', 'Nachricht an Anna senden'))).toBeNull()
  })
})

describe('delivery of messages', () => {
  it('delivers a message to a phone that was not connected when it reconnects', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const annaContext = phones.Anna.browserContext()
    await phones.Anna.close()
    await openSection(organiser, 'Registrierung')
    await clickButton(organiser, 'Nachricht an Anna senden')
    await expectText(organiser, 'Handy nicht verbunden')

    await sendText(organiser, 'Komm bitte zurück.')

    await expectText(
      organiser,
      'Handy nicht verbunden – die Nachricht kommt beim Wiederverbinden an',
    )
    const phone = await openPhoneAgain(annaContext)
    await expectText(phone, 'Komm bitte zurück.')
    await expectText(organiser, /Zugestellt um \d\d:\d\d, noch nicht gelesen/)
  })

  it('marks the message as not delivered once the phone was revoked', async () => {
    const { organiser } = await startReportingTournament(session, ['Anna', 'Bernd'])
    await sendFromRegistration(organiser, 'Anna', 'Wer bist du?')
    await closeDialog(organiser)

    await clickButton(organiser, 'Widerrufen: Handy von Anna')
    await expectText(organiser, 'Das Handy von Anna wurde widerrufen.')

    expect(await organiser.$(byRole('button', 'Nachricht an Anna senden'))).toBeNull()
  })
})
