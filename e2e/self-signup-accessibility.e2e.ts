import { describe, expect, it } from 'vitest'
import { findUnnamedControls } from './support/accessibilityAudit'
import { emulateColorScheme, findLowContrast } from './support/appearance'
import { expectText, findByName } from './support/queries'
import { openOrganiser } from './support/pages'
import { addParticipants } from './support/tournament'
import { useE2eSession } from './support/session'
import { openSection } from './support/navigation'
import { openSignupPhone, readSignupLink } from './support/signup'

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
