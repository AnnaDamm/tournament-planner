import type { BrowserContext } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { closeDialog, startReportingTournament } from './support/phones'
import { sendFromRegistration, sendText } from './support/messages'
import { openSection } from './support/navigation'
import { openPhone } from './support/pages'
import {
  byRole,
  clickButton,
  expectNoText,
  expectText,
  fillLabelled,
  findByName,
  getFocusedName,
  getPageText,
} from './support/queries'
import { getDialogText } from './support/reports'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const phoneDialog = 'dialog[open]'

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
    await closeDialog(organiser)
    await sendFromRegistration(organiser, 'Bernd', 'Nur für Bernd.')
    await expectText(phones.Bernd, 'Nur für Bernd.')
    expect(await getPageText(phones.Bernd)).not.toContain('Bitte komm zum Tisch 3.')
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
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    // A message that never reached the phone stays undelivered when the phone is revoked.
    await phones.Anna.close()
    await sendFromRegistration(organiser, 'Anna', 'Wer bist du?')
    await closeDialog(organiser)

    await clickButton(organiser, 'Widerrufen: Handy von Anna')
    await expectText(organiser, 'Das Handy von Anna wurde widerrufen.')

    await openSection(organiser, 'Tabelle')
    await clickButton(organiser, 'Nachricht an Anna senden')
    await findByName(organiser, 'Nachricht senden', 'dialog')
    await expectText(organiser, 'Wer bist du?')
    await expectText(organiser, 'Nicht zugestellt')
  })
})
