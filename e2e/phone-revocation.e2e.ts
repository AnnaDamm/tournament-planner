import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { registerPhone } from './support/phones'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { openAddDialog, waitForDialogClosed } from './support/participants'
import { clickButton, expectText, fillLabelled, getMainText } from './support/queries'
import { enableRegistration } from './support/registration'
import { useE2eSession } from './support/session'
import { changeSettings, chooseSetting } from './support/settings'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

const revokedNotice =
  'Die Registrierung dieses Handys für „Tourny“ wurde beendet. Bitte hole bei der Turnierleitung einen neuen Code.'

/** The names of the teams (or participants) that offer a QR code on the registration page. */
const getRegistrableNames = (organiser: Page) =>
  organiser.$$eval('button[aria-label^="QR-Code zeigen für "]', (buttons) =>
    buttons.map((button) =>
      (button.getAttribute('aria-label') ?? '').replace('QR-Code zeigen für ', ''),
    ),
  )

describe('phones that lose their registration', () => {
  it('is revoked when its participant is deleted', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await enableRegistration(organiser)
    const annaPhone = await registerPhone(session, organiser, 'Anna')
    const bernd = await registerPhone(session, organiser, 'Bernd')

    await openSection(organiser, 'Tabelle')
    await clickButton(organiser, 'Löschen: Anna')

    await expectText(annaPhone, revokedNotice)
    await expectText(bernd, 'Mit dem Turnier verbunden')
    await openSection(organiser, 'Registrierung')
    expect(await getMainText(organiser)).toContain('1 von 1 registriert')
  })

  it('is revoked when the teams are drawn again', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await changeSettings(organiser, async () => {
      await chooseSetting(organiser, '#participant-type', 'teams')
      await chooseSetting(organiser, '#teams-mode', 'drawOnce')
    })
    await openAddDialog(organiser, 'Spieler hinzufügen')
    await fillLabelled(organiser, 'Spielernamen', 'Anna\nBernd\nClara\nDieter')
    await clickButton(organiser, 'Hinzufügen')
    await waitForDialogClosed(organiser)
    await clickButton(organiser, 'Teams auslosen')
    await enableRegistration(organiser)
    const teamNames = await getRegistrableNames(organiser)
    const phone = await registerPhone(session, organiser, teamNames[0] ?? '')
    await openSection(organiser, 'Tabelle')

    await clickButton(organiser, 'Neu auslosen')

    await expectText(phone, revokedNotice)
    await openSection(organiser, 'Registrierung')
    expect(await getMainText(organiser)).toContain('0 von 2 registriert')
  })
})
