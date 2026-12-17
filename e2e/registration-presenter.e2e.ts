import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { registerPhone } from './support/phones'
import { openSection } from './support/navigation'
import { openOrganiser, openPhone } from './support/pages'
import { isBlocked } from './support/participants'
import {
  byName,
  byRole,
  clickButton,
  defaultWaitMs,
  expectNoText,
  expectText,
  findByName,
  getFocusedName,
  getPageText,
} from './support/queries'
import { capturePairingLink, enableRegistration } from './support/registration'
import { createRound, addParticipants, startRound } from './support/tournament'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const refusedRequest = { knownErrors: ['401 (Unauthorized)'] }

const refusedCode =
  'Dieser Code wurde schon benutzt oder ist abgelaufen. Bitte hole bei der Turnierleitung einen neuen Code.'

const openRegistration = async () => {
  const organiser = await openOrganiser(session.context, session.host)
  await addParticipants(organiser, ['Anna', 'Bernd', 'Clara'])
  await enableRegistration(organiser)
  return organiser
}

/** Opens the full screen view of the registration page. */
const openPresenter = async (organiser: Page) => {
  await clickButton(organiser, 'QR-Codes präsentieren')
  await findByName(organiser, 'Handy registrieren', 'dialog')
}

/** Chooses a participant in the list of the view and shows the code; returns the pairing link. */
const showCodeOf = async (organiser: Page, participant: string) => {
  const optionValue = await organiser.evaluate((name: string) => {
    const options = [...document.querySelectorAll<HTMLOptionElement>('dialog[open] option')]
    return options.find((option) => option.textContent?.startsWith(name))?.value ?? ''
  }, participant)
  await organiser.select('dialog[open] select', optionValue)
  return capturePairingLink(organiser, session.host, () =>
    clickDialogButton(organiser, 'QR-Code zeigen'),
  )
}

const clickDialogButton = async (page: Page, name: string) => {
  await page
    .locator(`dialog[open] ${byRole('button', name)}`)
    .setTimeout(defaultWaitMs)
    .click()
}

describe('the registration view for a projector', () => {
  it('lists the participants and shows nothing until one is chosen', async () => {
    const organiser = await openRegistration()

    await openPresenter(organiser)

    await expectText(organiser, 'Wähle eine Person oder ein Team, um den QR-Code zu zeigen.')
    await expectText(organiser, '0 von 3 registriert')
    const options = await organiser.$$eval('dialog[open] option', (items) =>
      items.map((item) => item.textContent),
    )
    expect(options).toEqual(['Bitte wählen', 'Anna', 'Bernd', 'Clara'])
    expect(await organiser.$('dialog[open] img')).toBeNull()
  })

  it('shows one large code with the name and no link', async () => {
    const organiser = await openRegistration()
    await openPresenter(organiser)

    const link = await showCodeOf(organiser, 'Anna')

    expect(link).toContain('/player#pair=')
    await findByName(organiser, 'Anna', 'region')
    await findByName(organiser, 'QR-Code mit dem Registrierungslink für Anna', 'image')
    await expectText(organiser, 'Scanne diesen Code mit der Kamera deines Handys.')
    await expectText(organiser, 'QR-Code für Anna wird gezeigt.')
    expect(await organiser.$(byName('Registrierungslink'))).toBeNull()
    expect(await organiser.$$('dialog[open] img')).toHaveLength(1)
  })

  it('shows the code of one participant at a time and cancels the one before', async () => {
    const organiser = await openRegistration()
    await openPresenter(organiser)
    const annaLink = await showCodeOf(organiser, 'Anna')

    const bernd = await showCodeOf(organiser, 'Bernd')

    // The image is drawn a moment after the link is shown; wait for it before counting.
    await findByName(organiser, 'QR-Code mit dem Registrierungslink für Bernd', 'image')
    expect(await organiser.$$('dialog[open] img')).toHaveLength(1)
    const oldPhone = await openPhone(await session.newDevice(), annaLink, refusedRequest)
    await expectText(oldPhone, refusedCode)
    const newPhone = await openPhone(await session.newDevice(), bernd)
    await expectText(newPhone, 'Registriert als')
  })

  it('confirms a scan with the name and counts it', async () => {
    const organiser = await openRegistration()
    await openPresenter(organiser)
    const link = await showCodeOf(organiser, 'Anna')

    const phone = await openPhone(await session.newDevice(), link)

    await expectText(phone, 'Mit dem Turnier verbunden')
    await expectText(
      organiser,
      'Das Handy von Anna ist registriert. Der Code kann nicht noch einmal benutzt werden.',
    )
    await expectText(organiser, '1 von 3 registriert')
    expect(await organiser.$('dialog[open] img')).toBeNull()
  })

  it('moves on to the next participant without a phone', async () => {
    const organiser = await openRegistration()
    await openPresenter(organiser)
    const link = await showCodeOf(organiser, 'Anna')
    await openPhone(await session.newDevice(), link)
    await expectText(organiser, 'Das Handy von Anna ist registriert.')

    const nextLink = await capturePairingLink(organiser, session.host, () =>
      clickDialogButton(organiser, 'Nächste ohne Handy'),
    )

    await findByName(organiser, 'Bernd', 'region')
    await findByName(organiser, 'QR-Code mit dem Registrierungslink für Bernd', 'image')
    expect(nextLink).not.toBe(link)
  })

  it('moves on by itself after a scan when asked to', async () => {
    const organiser = await openRegistration()
    await openPresenter(organiser)
    await organiser.locator(byRole('checkbox', 'Nach dem Scan automatisch weiter')).click()
    const link = await showCodeOf(organiser, 'Anna')

    await openPhone(await session.newDevice(), link)

    await expectText(organiser, 'Das Handy von Anna ist registriert.')
    await organiser.waitForSelector(byRole('region', 'Bernd'), { timeout: 20_000 })
    await findByName(organiser, 'QR-Code mit dem Registrierungslink für Bernd', 'image')
  })

  it('says that nobody is waiting once everybody is registered', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    await enableRegistration(organiser)
    await openPresenter(organiser)
    const link = await showCodeOf(organiser, 'Anna')

    await openPhone(await session.newDevice(), link)

    await expectText(organiser, 'Es wartet niemand mehr auf die Registrierung.')
    expect(await isBlocked(organiser, 'Nächste ohne Handy')).toBe(true)
  })

  it('warns that a scan replaces the phone of a registered participant', async () => {
    const organiser = await openRegistration()
    await registerPhone(session, organiser, 'Anna')
    await openPresenter(organiser)

    await showCodeOf(organiser, 'Anna')

    await expectText(
      organiser,
      'Bereits registriert: Ein Scan ersetzt das zuvor registrierte Handy.',
    )
    const options = await organiser.$$eval('dialog[open] option', (items) =>
      items.map((item) => item.textContent),
    )
    expect(options).toContain('Anna – registriert')
  })

  it('skips withdrawn participants and marks them', async () => {
    const organiser = await openRegistration()
    await openSection(organiser, 'Tabelle')
    await clickButton(organiser, 'Teilnahme aufgeben: Anna')
    await openSection(organiser, 'Registrierung')
    await expectText(organiser, 'Zurückgezogen')
    await openPresenter(organiser)

    const options = await organiser.$$eval('dialog[open] option', (items) =>
      items.map((item) => item.textContent),
    )
    expect(options).toContain('Anna – zurückgezogen')
    await showCodeOf(organiser, 'Clara')
    await clickDialogButton(organiser, 'Nächste ohne Handy')
    await findByName(organiser, 'Bernd', 'region')
  })

  it('closes with the button and with Escape and returns the focus', async () => {
    const organiser = await openRegistration()
    await openPresenter(organiser)

    await clickDialogButton(organiser, 'Schließen')

    await organiser.waitForSelector('dialog[open]', { hidden: true })
    expect(await getFocusedName(organiser)).toBe('QR-Codes präsentieren')
    await openPresenter(organiser)
    await organiser.keyboard.press('Escape')
    await organiser.waitForSelector('dialog[open]', { hidden: true })
    expect(await getFocusedName(organiser)).toBe('QR-Codes präsentieren')
    await expectText(organiser, 'Spieler-Registrierung')
  })
})

describe('the registration view on the rounds page', () => {
  it('is offered while self-reporting is on and opens over the rounds', async () => {
    const organiser = await openRegistration()
    await createRound(organiser)
    await startRound(organiser)

    await openPresenter(organiser)
    await showCodeOf(organiser, 'Bernd')
    await organiser.keyboard.press('Escape')

    await organiser.waitForSelector('dialog[open]', { hidden: true })
    await expectText(organiser, /aktuelle runde/i)
    expect(await getPageText(organiser)).not.toContain('Spieler-Registrierung')
  })

  it('is not offered while self-reporting is off', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await createRound(organiser)

    await expectNoText(organiser, 'QR-Codes präsentieren')
  })
})
