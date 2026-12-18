import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { reportOnPhone, answerOnPhone, registerPhone } from './support/phones'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { isBlocked, openAddDialog, waitForDialogClosed } from './support/participants'
import { clickButton, expectText, fillLabelled, findByName, getMainText } from './support/queries'
import { enableRegistration } from './support/registration'
import { expectMatchResult } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, chooseSetting } from './support/settings'
import { addParticipants, createRound, startRound } from './support/tournament'

const session = useE2eSession()

const useTeams = async (page: Page, mode: 'fixed' | 'drawOnce' | 'drawEachRound') => {
  await changeSettings(page, async () => {
    await chooseSetting(page, '#participant-type', 'teams')
    await chooseSetting(page, '#teams-mode', mode)
  })
  await openSection(page, 'Tabelle')
}

describe('fixed teams', () => {
  it('registers one phone per team, which reports for the team', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await useTeams(organiser, 'fixed')
    await openAddDialog(organiser, 'Teams hinzufügen')
    await fillLabelled(organiser, 'Teamnamen', 'Nordlichter\nSüdwind')
    await clickButton(organiser, 'Hinzufügen')
    await waitForDialogClosed(organiser)
    await enableRegistration(organiser)
    await expectText(
      organiser,
      'Jedes Team registriert ein Handy; jedes Mitglied kann seines nutzen.',
    )

    const north = await registerPhone(session, organiser, 'Nordlichter')
    const south = await registerPhone(session, organiser, 'Südwind')
    await createRound(organiser)
    await startRound(organiser)

    await expectText(north, 'Registriert als')
    await expectText(north, 'Nordlichter')
    await expectText(north, 'Gegen Südwind')
    await reportOnPhone(north, 'Ergebnis eintragen', [[11, 7]])
    await expectText(south, 'Nordlichter hat ein Ergebnis gemeldet.')
    await answerOnPhone(south, 'Ergebnis bestätigen', 'Ja, bestätigen')
    await expectMatchResult(organiser, 'Begegnung 1: Nordlichter gegen Südwind', '1:0')
  })
})

describe('teams drawn once', () => {
  it('asks to draw the teams first and then lists the teams', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await useTeams(organiser, 'drawOnce')
    await openAddDialog(organiser, 'Spieler hinzufügen')
    await fillLabelled(organiser, 'Spielernamen', 'Anna\nBernd\nClara\nDieter')
    await clickButton(organiser, 'Hinzufügen')
    await waitForDialogClosed(organiser)
    await enableRegistration(organiser)

    await expectText(
      organiser,
      'Lose zuerst die Teams aus: Jedes ausgeloste Team registriert ein Handy. Registrierungen vor der Auslosung gingen verloren.',
    )
    expect(await isBlocked(organiser, 'QR-Code zeigen für Anna')).toBe(true)
    // The large view stays available: it also shows the sign-up code.
    expect(await isBlocked(organiser, 'QR-Codes präsentieren')).toBe(false)

    await openSection(organiser, 'Tabelle')
    await clickButton(organiser, 'Teams auslosen')
    await findByName(organiser, 'Neu auslosen', 'button')
    await openSection(organiser, 'Registrierung')

    await expectText(
      organiser,
      'Jedes Team registriert ein Handy; jedes Mitglied kann seines nutzen.',
    )
    expect(await getMainText(organiser)).toContain('0 von 2 registriert')
    await findByName(organiser, 'QR-Codes präsentieren', 'button')
    expect(await isBlocked(organiser, 'QR-Codes präsentieren')).toBe(false)
  })
})

describe('teams drawn every round', () => {
  it('lets every player register and shows the own team on the phone', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await useTeams(organiser, 'drawEachRound')
    await addParticipants(organiser, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    await enableRegistration(organiser)
    const phones: Record<string, Page> = {}
    for (const name of ['Anna', 'Bernd', 'Clara', 'Dieter']) {
      phones[name] = await registerPhone(session, organiser, name)
    }
    expect(await getMainText(organiser)).toContain('4 von 4 registriert')
    await createRound(organiser)
    await startRound(organiser)

    const anna = phones.Anna
    await expectText(anna, 'Dein Team')
    await expectText(anna, /Gegen \w+ & \w+/)
  })
})
