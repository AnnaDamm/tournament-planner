import { describe, expect, it } from 'vitest'
import { closeDialog, registerPhone } from './support/phones'
import { openSection } from './support/navigation'
import { isBlocked } from './support/participants'
import { openOrganiser, openPhone } from './support/pages'
import {
  byRole,
  clickButton,
  defaultWaitMs,
  expectNoText,
  expectText,
  findByName,
  getFocusedName,
  getMainText,
  getPageText,
} from './support/queries'
import { advanceClock } from './support/clock'
import { enableRegistration, expectRegistered, getPairingLink } from './support/registration'
import { useE2eSession } from './support/session'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

// The browser logs the refusal of a code (401) like any failed request.
const refusedRequest = { knownErrors: ['401 (Unauthorized)'] }

const refusedCode =
  'Dieser Code wurde schon benutzt oder ist abgelaufen. Bitte hole bei der Turnierleitung einen neuen Code.'

/** The organiser with Anna, Bernd and Clara and self-reporting switched on. */
const openRegistration = async () => {
  const organiser = await openOrganiser(session.context, session.host)
  await addParticipants(organiser, ['Anna', 'Bernd', 'Clara'])
  await enableRegistration(organiser)
  return organiser
}

describe('the registration page', () => {
  it('asks to switch self-reporting on before codes can be shown', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])

    await openSection(organiser, 'Registrierung')

    await expectText(
      organiser,
      'Die Registrierung ist ausgeschaltet: Die Einstellung „Spieler können Ergebnisse melden“ ist für dieses Turnier nicht aktiv.',
    )
    expect(await isBlocked(organiser, 'QR-Code zeigen für Anna')).toBe(true)
    // The large view stays available for the sign-up code, which needs no self-reporting.
    expect(await isBlocked(organiser, 'QR-Codes präsentieren')).toBe(false)
    await clickButton(organiser, 'QR-Code zeigen für Anna')
    expect(await organiser.$('dialog[open]')).toBeNull()

    await enableRegistration(organiser)

    expect(await organiser.$(byRole('button', 'Einschalten'))).toBeNull()
    expect(await isBlocked(organiser, 'QR-Code zeigen für Anna')).toBe(false)
    expect(await isBlocked(organiser, 'QR-Codes präsentieren')).toBe(false)
  })

  it('lists every participant with the registration status and a count', async () => {
    const organiser = await openRegistration()

    const text = await getMainText(organiser)

    expect(text).toContain('0 von 3 registriert')
    expect(text.match(/Nicht registriert/g)).toHaveLength(3)
    for (const name of ['Anna', 'Bernd', 'Clara']) {
      await findByName(organiser, `QR-Code zeigen für ${name}`, 'button')
    }
    expect(await organiser.$(byRole('button', 'Widerrufen: Handy von Anna'))).toBeNull()
  })

  it('tells that there are no participants yet', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await enableRegistration(organiser)

    await expectText(
      organiser,
      'Es gibt noch keine Teilnehmenden. Füge sie auf der Tabellenseite hinzu.',
    )
    // Nobody to show a code for, but the sign-up code is open for everybody.
    expect(await isBlocked(organiser, 'QR-Codes präsentieren')).toBe(false)
  })
})

describe('the QR code dialog', () => {
  it('shows the code, its link and how long it is valid', async () => {
    const organiser = await openRegistration()

    const link = await getPairingLink(organiser, 'Anna')

    expect(link).toMatch(new RegExp(`^${session.host.viewerUrl}player#pair=[\\w-]{10,}$`))
    await findByName(organiser, 'QR-Code für Anna', 'dialog')
    await findByName(organiser, 'QR-Code mit dem Registrierungslink für Anna', 'image')
    await expectText(
      organiser,
      'Der Code gilt einmal und nur, solange dieses Fenster geöffnet ist. Eine neue Registrierung ersetzt das zuvor registrierte Handy.',
    )
    await expectText(organiser, /Gültig bis \d\d:\d\d \(noch \d+:\d\d\)/)
  })

  it('returns the focus to the button that opened it, also with Escape', async () => {
    const organiser = await openRegistration()
    await getPairingLink(organiser, 'Bernd')

    await organiser.keyboard.press('Escape')

    await organiser.waitForSelector('dialog[open]', { hidden: true })
    expect(await getFocusedName(organiser)).toBe('QR-Code zeigen für Bernd')
    await getPairingLink(organiser, 'Bernd')
    await closeDialog(organiser)
    expect(await getFocusedName(organiser)).toBe('QR-Code zeigen für Bernd')
  })

  it('copies the link', async () => {
    const organiser = await openRegistration()
    await session.context.overridePermissions(new URL(organiser.url()).origin, [
      'clipboard-read',
      'clipboard-write',
      'clipboard-sanitized-write',
    ])
    await organiser.bringToFront()
    const link = await getPairingLink(organiser, 'Anna')

    await clickButton(organiser, 'Link kopieren')

    await expectText(organiser, 'Link kopiert.')
    expect(await organiser.evaluate(() => navigator.clipboard.readText())).toBe(link)
  })

  it('works once: a second phone with the same code is refused', async () => {
    const organiser = await openRegistration()
    const link = await getPairingLink(organiser, 'Anna')
    const first = await openPhone(await session.newDevice(), link)
    await expectRegistered(organiser, 'Anna')
    await expectText(
      organiser,
      'Das Handy von Anna ist registriert. Der Code kann nicht noch einmal benutzt werden.',
    )

    const second = await openPhone(await session.newDevice(), link, refusedRequest)

    await expectText(second, refusedCode)
    expect(await second.$(byRole('button', 'Erneut versuchen'))).toBeNull()
    await expectText(second, 'Dieses Handy ist nicht registriert.')
    await expectText(first, 'Registriert als')
  })

  it('makes the old code useless when a new one is created', async () => {
    const organiser = await openRegistration()
    const oldLink = await getPairingLink(organiser, 'Anna')

    await clickButton(organiser, 'Neuer Code')
    await organiser.waitForFunction(
      (previous: string) => {
        const field = document.querySelector<HTMLInputElement>('dialog[open] input[readonly]')
        return field !== null && field.value !== previous
      },
      {},
      oldLink,
    )
    const newLink = await organiser.$eval(
      'dialog[open] input[readonly]',
      (input) => (input as HTMLInputElement).value,
    )
    const oldPhone = await openPhone(await session.newDevice(), oldLink, refusedRequest)
    const newPhone = await openPhone(await session.newDevice(), newLink)

    await expectText(oldPhone, refusedCode)
    await expectText(newPhone, 'Registriert als')
    await expectRegistered(organiser, 'Anna')
  })

  it('cancels the code when the dialog is closed', async () => {
    const organiser = await openRegistration()
    const link = await getPairingLink(organiser, 'Anna')
    await Promise.all([
      organiser.waitForResponse((response) => response.url().endsWith('/pairing-codes/cancel'), {
        timeout: defaultWaitMs,
      }),
      closeDialog(organiser),
    ])

    const phone = await openPhone(await session.newDevice(), link, refusedRequest)

    await expectText(phone, refusedCode)
    await expectNoText(organiser, 'Anna ist jetzt registriert.')
  })

  it('says when the code has expired and offers a new one', async () => {
    const organiser = await openRegistration()
    await getPairingLink(organiser, 'Anna')

    await advanceClock(organiser, 11)

    await expectText(organiser, 'Dieser Code ist abgelaufen. Erzeuge einen neuen.')
    await clickButton(organiser, 'Neuer Code')
    // The new code lasts ten minutes from the real time, so the shifted clock is set back.
    await advanceClock(organiser, -11)

    await expectText(organiser, /Gültig bis \d\d:\d\d/)
    await expectNoText(organiser, 'Dieser Code ist abgelaufen')
  })
})

describe('registered phones', () => {
  it('shows the registration on the phone and on the registration page', async () => {
    const organiser = await openRegistration()

    const phone = await registerPhone(session, organiser, 'Bernd')

    await expectText(phone, 'Registriert als')
    await expectText(phone, 'Bernd')
    await expectText(phone, 'Mit dem Turnier verbunden')
    await expectText(organiser, '1 von 3 registriert')
    await expectText(organiser, /Registriert seit \d/)
    await findByName(organiser, 'Widerrufen: Handy von Bernd', 'button')
    await findByName(organiser, 'Nachricht an Bernd senden', 'button')
    expect(await organiser.$(byRole('button', 'Widerrufen: Handy von Anna'))).toBeNull()
    await expectText(phone, 'Im Moment steht kein Spiel für dich an.')
    expect(phone.url()).not.toContain('pair=')
  })

  it('replaces the phone registered before', async () => {
    const organiser = await openRegistration()
    const oldPhone = await registerPhone(session, organiser, 'Anna')

    const newPhone = await registerPhone(session, organiser, 'Anna')

    await expectText(
      oldPhone,
      'Die Registrierung dieses Handys für „Tourny“ wurde beendet. Bitte hole bei der Turnierleitung einen neuen Code.',
    )
    await expectText(newPhone, 'Mit dem Turnier verbunden')
    await expectText(organiser, '1 von 3 registriert')
  })

  it('revokes a phone without a replacement', async () => {
    const organiser = await openRegistration()
    const phone = await registerPhone(session, organiser, 'Anna')

    await clickButton(organiser, 'Widerrufen: Handy von Anna')

    await expectText(organiser, 'Das Handy von Anna wurde widerrufen.')
    await expectText(organiser, /Gerät widerrufen am /)
    await expectText(organiser, '0 von 3 registriert')
    expect(await getFocusedName(organiser)).toBe('QR-Code zeigen für Anna')
    await expectText(
      phone,
      'Die Registrierung dieses Handys für „Tourny“ wurde beendet. Bitte hole bei der Turnierleitung einen neuen Code.',
    )
    // A new code registers the participant again.
    const again = await registerPhone(session, organiser, 'Anna')
    await expectText(again, 'Mit dem Turnier verbunden')
    await expectText(organiser, '1 von 3 registriert')
  })

  it('connects again after the phone page was reloaded', async () => {
    const organiser = await openRegistration()
    const phone = await registerPhone(session, organiser, 'Anna')

    await phone.reload({ waitUntil: 'load' })

    await expectText(phone, 'Registriert als')
    await expectText(phone, 'Anna')
    await expectText(phone, 'Mit dem Turnier verbunden')
    // Another tab of the same browser finds the registration too.
    const tab = await openPhone(phone.browserContext(), `${session.host.viewerUrl}player`)
    await expectText(tab, 'Registriert als')
    await expectText(tab, 'Mit dem Turnier verbunden')
  })

  it('keeps the registrations when the organiser page is reloaded', async () => {
    const organiser = await openRegistration()
    const phone = await registerPhone(session, organiser, 'Anna')

    await organiser.reload({ waitUntil: 'load' })
    await openSection(organiser, 'Registrierung')

    await expectText(organiser, '1 von 3 registriert')
    await expectText(phone, 'Mit dem Turnier verbunden')
    expect(await getPageText(phone)).not.toContain('beendet')
  })
})

describe('the phone page without a valid code', () => {
  it('says that the phone is not registered', async () => {
    await openRegistration()

    const phone = await openPhone(await session.newDevice(), `${session.host.viewerUrl}player`)

    await expectText(
      phone,
      'Dieses Handy ist nicht registriert. Frage die Turnierleitung nach deinem QR-Code und scanne ihn.',
    )
    expect(await phone.$(byRole('button', 'Dieses Handy abmelden'))).toBeNull()
  })

  it('refuses a code that never existed', async () => {
    await openRegistration()

    const phone = await openPhone(
      await session.newDevice(),
      `${session.host.viewerUrl}player#pair=gibt-es-nicht`,
      refusedRequest,
    )

    await expectText(phone, refusedCode)
    expect(await phone.$(byRole('button', 'Erneut versuchen'))).toBeNull()
  })
})
