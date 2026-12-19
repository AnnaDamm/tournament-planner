import { describe, expect, it } from 'vitest'
import { findUnnamedControls } from './support/accessibilityAudit'
import { emulateColorScheme, findLowContrast } from './support/appearance'
import { expectText, findByName } from './support/queries'
import { changeSettings, chooseSetting } from './support/settings'
import { openOrganiser } from './support/pages'
import { addParticipants } from './support/tournament'
import { useE2eSession } from './support/session'
import { openSection } from './support/navigation'
import { openSignupPhone, readSignupLink, submitSignup } from './support/signup'

const session = useE2eSession()

describe('the sign-up pages are accessible', () => {
  it('names every control, with the labels of the fields', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)

    await findByName(phone, 'Dein Name', 'textbox')
    await findByName(phone, 'Anmelden', 'button')
    await findByName(organiser, 'Anmeldelink', 'textbox')
    await findByName(organiser, 'Selbstanmeldung', 'region')
    expect(await findUnnamedControls(phone)).toEqual([])
    expect(await findUnnamedControls(organiser)).toEqual([])
  })

  it('signs up with the keyboard and returns the focus to the name after a refusal', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)
    await findByName(phone, 'Dein Name', 'textbox')

    await phone.keyboard.press('Tab')
    await phone.keyboard.type('Anna')
    await phone.keyboard.press('Enter')

    await expectText(phone, 'Dieser Name ist schon vergeben.')
    const focusedLabel = await phone.evaluate(
      () => (document.activeElement as HTMLInputElement).labels?.[0]?.textContent,
    )
    expect(focusedLabel).toBe('Dein Name')
    await phone.keyboard.press('End')
    await phone.keyboard.type(' B')
    await phone.keyboard.press('Enter')
    await expectText(phone, 'Du bist als Anna B angemeldet.')
  })

  it('describes the field by its error, and focuses the confirmation after a sign-up', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)
    await findByName(phone, 'Dein Name', 'textbox')

    await submitSignup(phone, 'Anna')
    await expectText(phone, 'Dieser Name ist schon vergeben.')

    const description = await phone.$eval('input[type="text"]', (input) => {
      const ids = (input.getAttribute('aria-describedby') ?? '').split(' ')
      return ids.map((id) => document.getElementById(id)?.textContent).join(' ')
    })
    expect(description).toContain('Dieser Name ist schon vergeben.')

    await submitSignup(phone, 'Berta')
    await expectText(phone, 'Du bist als Berta angemeldet.')
    const focusedText = await phone.evaluate(() => document.activeElement?.textContent)
    expect(focusedText).toContain('Du bist als Berta angemeldet.')
  })

  it('does not let the browser suggest a name for a team', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await changeSettings(organiser, async () => {
      await chooseSetting(organiser, '#participant-type', 'teams')
      await chooseSetting(organiser, '#teams-mode', 'fixed')
    })
    const link = await readSignupLink(organiser)
    const people = await openSignupPhone(session, link)
    await findByName(people, 'Teamname', 'textbox')

    const autocomplete = await people.$eval('input[type="text"]', (input) =>
      input.getAttribute('autocomplete'),
    )

    expect(autocomplete).toBe('off')
  })

  it('has enough contrast in both themes', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    const link = await readSignupLink(organiser)
    const phone = await openSignupPhone(session, link)
    await findByName(phone, 'Dein Name', 'textbox')

    for (const scheme of ['light', 'dark'] as const) {
      await emulateColorScheme(organiser, scheme)
      await emulateColorScheme(phone, scheme)
      await openSection(organiser, 'Registrierung')
      expect({ scheme, page: await findLowContrast(organiser) }).toEqual({ scheme, page: [] })
      expect({ scheme, phone: await findLowContrast(phone) }).toEqual({ scheme, phone: [] })
    }
  })
})
