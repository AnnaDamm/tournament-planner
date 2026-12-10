import { describe, it } from 'vitest'
import { openOrganiser, openPhone } from './support/pages'
import { expectText } from './support/queries'
import { enableRegistration, expectRegistered, getPairingLink } from './support/registration'
import { useE2eSession } from './support/session'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

describe('phone registration', () => {
  it('pairs a phone through the registration link', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await enableRegistration(organiser)

    const link = await getPairingLink(organiser, 'Bernd')
    const phone = await openPhone(await session.newDevice(), link)

    await expectText(phone, 'Registriert als')
    await expectText(phone, 'Bernd')
    await expectText(phone, 'Mit dem Turnier verbunden')
    await expectRegistered(organiser, 'Bernd')
    await expectText(organiser, '1 von 2 registriert')
  })
})
