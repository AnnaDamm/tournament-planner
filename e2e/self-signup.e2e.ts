import { describe, expect, it } from 'vitest'
import { answerOnPhone, reportOnPhone } from './support/phones'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { clickButton, expectText, findByName } from './support/queries'
import { expectRegistered } from './support/registration'
import { expectMatchResult } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, setSettingChecked } from './support/settings'
import { readSignupLink, signUpPhone } from './support/signup'
import { getParticipantNames } from './support/participants'
import { createRound, startRound } from './support/tournament'

const session = useE2eSession()

describe('signing up by QR code', () => {
  it('adds the players, pairs their phones and lets them report a result', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await changeSettings(organiser, () =>
      setSettingChecked(organiser, '#check-in-before-start', true),
    )
    const link = await readSignupLink(organiser)
    expect(link).toMatch(/\/player#signup=/)

    const anna = await signUpPhone(session, link, 'Anna')
    await expectRegistered(organiser, 'Anna')
    const bernd = await signUpPhone(session, link, 'Bernd')
    await expectRegistered(organiser, 'Bernd')

    await expectText(anna, 'Registriert als')
    await openSection(organiser, 'Tabelle')
    expect(await getParticipantNames(organiser)).toEqual(['Anna', 'Bernd'])
    await expectText(organiser, '2 von 2 eingecheckt')

    await createRound(organiser)
    await startRound(organiser)
    await expectText(anna, 'Noch kein Ergebnis gemeldet.')
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(bernd, 'Anna hat ein Ergebnis gemeldet. Bitte bestätige oder korrigiere es.')
    await answerOnPhone(bernd, 'Ergebnis bestätigen', 'Ja, bestätigen')
    await expectMatchResult(organiser, 'Begegnung 1: Anna gegen Bernd', '1:0')
  })

  it('shows the one code in the large view, apart from the codes of single players', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await readSignupLink(organiser)

    await clickButton(organiser, 'QR-Codes präsentieren')
    await findByName(organiser, 'Handy registrieren', 'dialog')
    await clickButton(organiser, 'Anmelde-QR-Code zeigen')

    await findByName(organiser, 'Hier anmelden', 'region')
    const image = await organiser.waitForSelector(
      'dialog[open] img[alt^="QR-Code zur Anmeldung bei"]',
      {
        visible: true,
      },
    )
    expect(image).not.toBeNull()
    await expectText(organiser, 'Dieser Code gilt für alle.')
  })
})
