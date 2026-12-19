import { describe, expect, it } from 'vitest'
import { findUnnamedControls } from './support/accessibilityAudit'
import { emulateColorScheme, findLowContrast } from './support/appearance'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { createFirstPhase, choosePhaseMode, startRoundNumber } from './support/phases'
import { expectText, expectNoText, findByName } from './support/queries'
import { useE2eSession } from './support/session'
import { changeSettings } from './support/settings'
import {
  changeSignupSettings,
  decideSignup,
  openSignupPhone,
  readSignupLink,
  reloadUntilText,
  submitSignup,
} from './support/signup'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'
import { getParticipantNames } from './support/participants'
import { getByeNames } from './support/rounds'

const session = useE2eSession()

const lateHint =
  'Das Turnier hat schon begonnen. Du kannst dich trotzdem anmelden: Du spielst ab der nächsten Runde mit, sobald die Turnierleitung zugestimmt hat.'

/** A Swiss tournament of Anna and Bernd whose first round runs. */
const openRunningSwiss = async () => {
  const organiser = await openOrganiser(session.context, session.host)
  await addParticipants(organiser, ['Anna', 'Bernd'])
  await createRound(organiser)
  await startRound(organiser)
  return organiser
}

describe('late sign-up after the start', () => {
  it('stays closed while the setting is off, and the page says why', async () => {
    const organiser = await openRunningSwiss()

    await openSection(organiser, 'Registrierung')

    await expectText(organiser, 'Die Anmeldung ist geschlossen, weil das Turnier begonnen hat.')
  })

  it('takes a person only with approval and lets them join the next round', async () => {
    const organiser = await openRunningSwiss()
    await changeSignupSettings(organiser, { afterStart: true })
    const link = await readSignupLink(organiser)
    await expectText(
      organiser,
      'Das Turnier läuft. Nachmeldungen warten auf deine Bestätigung und spielen ab der nächsten erstellten Runde mit.',
    )
    const phone = await openSignupPhone(session, link)
    await reloadUntilText(phone, lateHint)

    await submitSignup(phone, 'Cora')

    await expectText(phone, 'Wir warten darauf, dass die Turnierleitung deine Anmeldung bestätigt.')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')
    await openSection(organiser, 'Tabelle')
    expect(await getParticipantNames(organiser)).toEqual(['Anna', 'Bernd'])

    await decideSignup(organiser, 'Annehmen', 'Cora')

    await expectText(organiser, 'Cora wurde aufgenommen.')
    await expectText(phone, 'Du bist als Cora angemeldet.')
    await expectText(phone, 'Mit dem Turnier verbunden')
    await openSection(organiser, 'Tabelle')
    expect(await getParticipantNames(organiser)).toEqual(['Anna', 'Bernd', 'Cora'])

    // The running round keeps its pairing; the next round includes the new person.
    await openSection(organiser, 'Runden')
    expect(await getMatches(organiser)).toEqual([{ first: 'Anna', second: 'Bernd' }])
    await fillScores(organiser, { first: 'Anna', second: 'Bernd', sets: [[11, 5]] })
    await createRound(organiser)
    // Three people: one has the bye, the other two play. Cora is paired like everybody else.
    const byes = await getByeNames(organiser)
    const playing = (await getMatches(organiser)).flatMap(({ first, second }) => [first, second])
    expect(byes).toHaveLength(1)
    expect([...byes, ...playing]).toContain('Cora')
  })

  it('tells the phone when the organiser declines a late sign-up', async () => {
    const organiser = await openRunningSwiss()
    await changeSignupSettings(organiser, { afterStart: true })
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)
    await reloadUntilText(phone, lateHint)
    await submitSignup(phone, 'Dora')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')

    await decideSignup(organiser, 'Ablehnen', 'Dora')

    await expectText(phone, 'Die Turnierleitung hat diese Anmeldung nicht angenommen.')
    await openSection(organiser, 'Tabelle')
    expect(await getParticipantNames(organiser)).toEqual(['Anna', 'Bernd'])
  })

  it('keeps a running bracket closed, like adding participants', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    await changeSettings(organiser, () => choosePhaseMode(organiser, 1, 'singleElimination'))
    await changeSignupSettings(organiser, { afterStart: true })
    // The code is only shown while the bracket can still take people.
    const link = await readSignupLink(organiser)
    await createFirstPhase(organiser, 'Turnierbaum erstellen')
    await startRoundNumber(organiser, 1)
    const phone = await openSignupPhone(session, link)
    await reloadUntilText(phone, lateHint)

    await submitSignup(phone, 'Emil')

    await expectText(
      phone,
      'Die Anmeldung ist geschlossen: Es können keine Teilnehmenden mehr dazukommen.',
    )
    await openSection(organiser, 'Registrierung')
    await expectNoText(organiser, 'Anmeldungen warten auf Bestätigung')
    await expectText(
      organiser,
      'Die Anmeldung ist geschlossen: Turnierbaum oder Gruppen können keine Teilnehmenden mehr aufnehmen.',
    )
  })

  it('has accessible controls and enough contrast in both themes', async () => {
    const organiser = await openRunningSwiss()
    await changeSignupSettings(organiser, { afterStart: true })
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)
    await reloadUntilText(phone, lateHint)
    await submitSignup(phone, 'Fritz')
    await expectText(organiser, 'Anmeldungen warten auf Bestätigung (1)')
    await findByName(organiser, 'Annehmen: Fritz', 'button')

    expect(await findUnnamedControls(organiser)).toEqual([])
    expect(await findUnnamedControls(phone)).toEqual([])
    for (const scheme of ['light', 'dark'] as const) {
      await emulateColorScheme(organiser, scheme)
      await emulateColorScheme(phone, scheme)
      expect({ scheme, page: await findLowContrast(organiser) }).toEqual({ scheme, page: [] })
      expect({ scheme, phone: await findLowContrast(phone) }).toEqual({ scheme, phone: [] })
    }
  })
})
