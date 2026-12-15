import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { emulateColorScheme, findLowContrast, hasHorizontalOverflow } from './support/appearance'
import { answerOnPhone, reportOnPhone, startReportingTournament } from './support/phones'
import { openSection } from './support/navigation'
import { openOrganiser, openPhone } from './support/pages'
import { enableRegistration, getPairingLink } from './support/registration'
import { addParticipants } from './support/tournament'
import { byRole, clickButton, expectText, findByName, getFocusedName } from './support/queries'
import { expectReportStatus, openReportDialog } from './support/reports'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const narrow = { width: 320, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }

/** The interactive elements without an accessible name. */
const findUnnamed = (page: Page) =>
  page.evaluate(() => {
    const controls = document.querySelectorAll('button, a[href], input, select, textarea')
    return [...controls]
      .filter((element) => {
        const input = element as HTMLInputElement
        const name =
          element.getAttribute('aria-label') ??
          input.labels?.[0]?.innerText ??
          (element as HTMLElement).innerText
        return name.trim() === ''
      })
      .map((element) => element.outerHTML.slice(0, 100))
  })

/** Fails with the details when the page overflows sideways, has unnamed controls or low contrast. */
const expectAccessible = async (page: Page) => {
  expect(await hasHorizontalOverflow(page)).toBe(false)
  expect(await findUnnamed(page)).toEqual([])
  expect(await findLowContrast(page)).toEqual([])
}

describe('the phone page', () => {
  it.each(['light', 'dark'] as const)(
    'stays readable and inside a 320 px screen in %s mode through a whole report',
    async (scheme) => {
      const { phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
      const { Anna: anna, Bernd: bernd } = phones
      for (const phone of [anna, bernd]) {
        await phone.setViewport(narrow)
        await emulateColorScheme(phone, scheme)
      }
      await expectAccessible(anna)

      await clickButton(anna, 'Ergebnis eintragen')
      await expectAccessible(anna)
      await clickButton(anna, 'Ergebnis prüfen')
      await expectText(anna, 'Trage zuerst das Ergebnis ein.')
      await expectAccessible(anna)
      await clickButton(anna, 'Abbrechen')

      await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
      await expectText(bernd, 'Bitte bestätige oder korrigiere es.')
      await expectAccessible(bernd)
      await reportOnPhone(bernd, 'Ergebnis korrigieren', [[9, 11]])
      await expectText(anna, 'Bitte nimm die Korrektur an oder lehne sie ab.')
      await expectAccessible(anna)
      await answerOnPhone(anna, 'Korrektur ablehnen', 'Ja, ablehnen')
      await expectText(anna, 'Dieses Spiel ist gesperrt.')
      await expectAccessible(anna)
      await expectAccessible(bernd)
    },
  )

  it('names its controls and keeps the focus in the unregister dialog', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones

    await clickButton(anna, 'Dieses Handy abmelden')

    await findByName(anna, 'Dieses Handy abmelden?', 'dialog')
    expect(await anna.evaluate(() => document.activeElement?.closest('dialog') !== null)).toBe(true)
    await anna.keyboard.press('Escape')
    await anna.waitForSelector('dialog[open]', { hidden: true })
    expect(await getFocusedName(anna)).toBe('Dieses Handy abmelden')
    await expectReportStatus(organiser, 'Anna gegen Bernd', 'Noch keine Meldung')
  })

  it('unregisters on the phone and revokes it for the organiser', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones
    await clickButton(anna, 'Dieses Handy abmelden')
    await expectText(
      anna,
      'Für eine neue Registrierung brauchst du einen neuen Code von der Turnierleitung.',
    )

    await anna.locator('dialog[open] ' + byRole('button', 'Dieses Handy abmelden')).click()

    await expectText(anna, 'Die Registrierung wurde von diesem Handy entfernt.')
    await expectText(
      anna,
      'Dieses Handy ist nicht registriert. Frage die Turnierleitung nach deinem QR-Code und scanne ihn.',
    )
    expect(await getFocusedName(anna)).toBe('Dein Handy')
    await openSection(organiser, 'Registrierung')
    await expectText(organiser, /Gerät widerrufen am /)
    await expectText(organiser, '1 von 2 registriert')
  })

  it('offers to remove the registration from the phone only when the host does not answer', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'], {
      phoneErrors: ['ERR_INTERNET_DISCONNECTED'],
    })
    const { Anna: anna } = phones
    await clickButton(anna, 'Dieses Handy abmelden')
    await anna.setOfflineMode(true)

    await anna.locator('dialog[open] ' + byRole('button', 'Dieses Handy abmelden')).click()

    await expectText(anna, 'Der Turniercomputer hat das nicht bestätigt.')
    await clickButton(anna, 'Nur von diesem Handy entfernen')
    await expectText(anna, 'Die Registrierung wurde von diesem Handy entfernt.')
    await openSection(organiser, 'Registrierung')
    await findByName(organiser, 'Widerrufen: Handy von Anna', 'button')
  })

  it('speaks English with an English browser', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await enableRegistration(organiser)
    const link = await getPairingLink(organiser, 'Anna')

    const phone = await openPhone(await session.newDevice(), link, { language: 'en' })

    await expectText(phone, 'Your phone')
    await expectText(phone, 'Registered as')
    await expectText(phone, 'Unregister this phone')
  })
})

describe('the report buttons of the organiser', () => {
  it.each(['light', 'dark'] as const)(
    'have enough contrast in every status in %s mode',
    async (scheme) => {
      const { organiser, phones } = await startReportingTournament(session, [
        'Anna',
        'Bernd',
        'Clara',
        'David',
      ])
      await emulateColorScheme(organiser, scheme)
      await reportOnPhone(phones.Anna, 'Ergebnis eintragen', [[11, 7]])
      await expectReportStatus(organiser, 'Anna gegen Clara', 'Gemeldet')
      await expectAccessible(organiser)

      await reportOnPhone(phones.Clara, 'Ergebnis korrigieren', [[9, 11]])
      await expectReportStatus(organiser, 'Anna gegen Clara', 'Korrigiert')
      await expectAccessible(organiser)

      await answerOnPhone(phones.Anna, 'Korrektur ablehnen', 'Ja, ablehnen')
      await expectReportStatus(organiser, 'Anna gegen Clara', 'Konflikt, gesperrt')
      await expectAccessible(organiser)

      await openReportDialog(organiser, 'Bernd gegen David', 'Noch keine Meldung')
      await clickButton(organiser, 'Sperren')
      await expectText(organiser, 'Status: Gesperrt')
      await expectAccessible(organiser)
    },
  )
})
