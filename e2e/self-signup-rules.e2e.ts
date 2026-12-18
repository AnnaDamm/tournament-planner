import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { importIntoSettings, exportFromSettings, toJsonFile } from './support/backup'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { getParticipantNames } from './support/participants'
import { clickButton, expectText, fillLabelled } from './support/queries'
import { expectRegistered } from './support/registration'
import { useE2eSession } from './support/session'
import {
  changeSettings,
  chooseSetting,
  openSettings,
  saveSettings,
  setSettingChecked,
} from './support/settings'
import {
  openSignupPhone,
  readSignupLink,
  reloadUntilText,
  signUpPhone,
  submitSignup,
} from './support/signup'
import { addParticipants, createRound, startRound } from './support/tournament'

const session = useE2eSession()

/** The names of the table page; the organiser may be on any page. */
const readNames = async (page: Page) => {
  await openSection(page, 'Tabelle')
  return getParticipantNames(page)
}

const readSignupChecked = (page: Parameters<typeof openSettings>[0]) =>
  page.$eval('#self-signup', (box) => (box as HTMLInputElement).checked)

describe('the rules of signing up', () => {
  it('refuses a name that is taken, also in other capitals', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)

    await submitSignup(phone, ' anna ')

    await expectText(phone, 'Dieser Name ist schon vergeben.')
    expect(await readNames(organiser)).toEqual(['Anna'])
  })

  it('refuses a name of only spaces and a name that is too long', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)

    await submitSignup(phone, '    ')
    await expectText(phone, 'Bitte gib einen Namen ein.')
    await fillLabelled(phone, 'Dein Name', 'x'.repeat(100))
    const typed = await phone.$eval(
      'input[type="text"]',
      (input) => (input as HTMLInputElement).value.length,
    )

    expect(typed).toBe(80)
  })

  it('is on by default, and a phone is told when it is switched off', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)
    await expectText(phone, 'Dein Name')

    await openSection(organiser, 'Tabelle')
    await openSettings(organiser)
    expect(await readSignupChecked(organiser)).toBe(true)
    await setSettingChecked(organiser, '#self-signup', false)
    await saveSettings(organiser)

    await openSection(organiser, 'Registrierung')
    await expectText(organiser, 'Die Selbstanmeldung ist ausgeschaltet.')
    await reloadUntilText(phone, 'Die Anmeldung per QR-Code ist ausgeschaltet.')
  })

  it('tells a phone one thing when reporting results is switched off', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    const link = await readSignupLink(organiser, { enablesReporting: false })
    const phone = await openSignupPhone(session, link)

    await submitSignup(phone, 'Nora')

    await expectText(
      phone,
      'Du bist als Nora angemeldet. Die Ergebnismeldung ist für dieses Turnier ausgeschaltet.',
    )
    const text = await phone.$eval('body', (body) => body.innerText)
    expect(text).not.toContain('Mit dem Turnier verbunden')
    expect(text).not.toContain('Selbstmeldung ausgeschaltet')
    expect(await readNames(organiser)).toContain('Nora')
  })

  it('is closed once the first round has started', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)
    await expectText(phone, 'Dein Name')

    await createRound(organiser)
    await startRound(organiser)

    await openSection(organiser, 'Registrierung')
    await expectText(organiser, 'Die Anmeldung ist geschlossen, weil das Turnier begonnen hat.')
    await reloadUntilText(phone, 'Das Turnier hat schon begonnen.')
    expect(await readNames(organiser)).toEqual(['Anna', 'Bernd'])
  })

  it('asks for the team name and the members of fixed teams', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await changeSettings(organiser, async () => {
      await chooseSetting(organiser, '#participant-type', 'teams')
      await chooseSetting(organiser, '#teams-mode', 'fixed')
    })
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)

    await fillLabelled(phone, 'Teammitglieder (optional, eines pro Zeile)', 'Bo\nCy')
    await submitSignup(phone, 'Team Rot', 'Teamname')

    await expectText(phone, 'Du bist als Team Rot angemeldet.')
    await expectRegistered(organiser, 'Team Rot')
    await expectText(organiser, 'Bo, Cy')
  })

  it('lets one phone sign up three people and refuses the fourth', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    const link = await readSignupLink(organiser)
    const phone = await signUpPhone(session, link, 'Eins')

    for (const name of ['Zwei', 'Drei']) {
      await phone.goto(link, { waitUntil: 'load' })
      await expectText(phone, 'Dein Name')
      await submitSignup(phone, name)
      await expectText(phone, `Du bist als ${name} angemeldet.`)
    }
    await phone.goto(link, { waitUntil: 'load' })
    await submitSignup(phone, 'Vier')

    await expectText(phone, 'Mit diesem Handy wurden schon 3 Personen angemeldet.')
    expect(await readNames(organiser)).toEqual(['Eins', 'Zwei', 'Drei'])
  })
})

describe('data of earlier versions', () => {
  it('keeps sign-up on when an old backup has no such setting and keeps an explicit off', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    const exported = await exportFromSettings(organiser)
    const oldFile: Record<string, unknown> = { ...exported.snapshot }
    delete oldFile.selfSignupEnabled

    await importIntoSettings(organiser, toJsonFile('alt.json', oldFile))
    await clickButton(organiser, 'Ersetzen')
    await expectText(organiser, 'Aktuelles Turnier durch')
    expect(await readSignupChecked(organiser)).toBe(true)
    await clickButton(organiser, 'Abbrechen')

    const offFile = { ...oldFile, selfSignupEnabled: false }
    await importIntoSettings(organiser, toJsonFile('aus.json', offFile))
    await clickButton(organiser, 'Ersetzen')
    await expectText(organiser, 'Aktuelles Turnier durch')
    expect(await readSignupChecked(organiser)).toBe(false)
  })
})
