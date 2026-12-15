import { describe, expect, it } from 'vitest'
import { closeDialog, registerPhone, startReportingTournament } from './support/phones'
import {
  clickRecipient,
  expectRecipients,
  sendFromRegistration,
  sendText,
} from './support/messages'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { isBlocked } from './support/participants'
import {
  byName,
  byRole,
  clickButton,
  clickLink,
  expectNoText,
  expectText,
  fillLabelled,
  findByName,
  getPageText,
} from './support/queries'
import { enableRegistration } from './support/registration'
import { changeSettings } from './support/settings'
import { useE2eSession } from './support/session'
import { addParticipants, createRound, startRound } from './support/tournament'

const session = useE2eSession()

const phoneDialog = 'dialog[open]'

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
    expect(await organiser.$(byRole('button', 'Bitte komm zu Feld 1.'))).toBeNull()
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

    await findByName(organiser, 'Bitte komm zu Feld 1.', 'button')
    await expectRecipients(organiser, ['Anna', 'Bernd'])
    await clickRecipient(organiser, 'Bernd')
    await clickButton(organiser, 'Bitte komm zu Feld 1.')
    await clickButton(organiser, 'Senden')

    await expectText(phones.Anna, 'Bitte komm zu Feld 1.')
    await closeDialog(organiser)
    await sendFromRegistration(organiser, 'Bernd', 'Nur für Bernd.')
    await expectText(phones.Bernd, 'Nur für Bernd.')
    expect(await getPageText(phones.Bernd)).not.toContain('Bitte komm zu Feld 1.')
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

    await changeSettings(organiser, () => organiser.click('#self-reporting'))

    await expectText(organiser, 'Die Registrierung ist ausgeschaltet')
    expect(await organiser.$(byRole('button', 'Nachricht an Anna senden'))).toBeNull()
  })
})
