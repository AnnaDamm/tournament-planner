import { describe, expect, it } from 'vitest'
import {
  createTournament,
  openLibrary,
  readHeaderName,
  readLibrary,
  waitForHeaderName,
  waitForLibraryNames,
} from './support/library'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { clickButton, expectText } from './support/queries'
import { useE2eSession } from './support/session'
import { openAnotherTab, showTab } from './support/tabs'
import { addParticipants } from './support/tournament'
import { expectParticipantNames, getParticipantNames } from './support/participants'

const session = useE2eSession()

describe('several tabs of one browser', () => {
  it('follows a switch of the open tournament made in another tab', async () => {
    const first = await openOrganiser(session.context, session.host)
    await addParticipants(first, ['Anna', 'Bernd'])
    const second = await openAnotherTab(session.context, session.host)
    await openSection(second, 'Tabelle')
    await expectParticipantNames(second, ['Anna', 'Bernd'])

    await openLibrary(await showTab(first))
    await createTournament(first, 'Zweites Turnier')

    await waitForHeaderName(await showTab(second), 'Zweites Turnier')
    expect(await getParticipantNames(second)).toEqual([])
    await openLibrary(await showTab(first))
    await clickButton(first, 'Tourny öffnen')
    await waitForHeaderName(await showTab(second), 'Tourny')
    await expectParticipantNames(second, ['Anna', 'Bernd'])
  })

  it('shows a tournament created in another tab in the list', async () => {
    const first = await openOrganiser(session.context, session.host)
    const second = await openAnotherTab(session.context, session.host)
    await openLibrary(second)

    await openLibrary(await showTab(first))
    await createTournament(first, 'Aus dem ersten Tab')

    await waitForLibraryNames(await showTab(second), ['Tourny', 'Aus dem ersten Tab'])
    expect(await readLibrary(second)).toEqual([
      { name: 'Tourny', active: false },
      { name: 'Aus dem ersten Tab', active: true },
    ])
  })

  it('shows a rename made in another tab', async () => {
    const first = await openOrganiser(session.context, session.host)
    const second = await openAnotherTab(session.context, session.host)
    await openLibrary(second)

    await openLibrary(await showTab(first))
    await clickButton(first, 'Tourny umbenennen')
    await first.keyboard.type('Neuer Name')
    await first.keyboard.press('Enter')

    await waitForHeaderName(await showTab(second), 'Neuer Name')
    await waitForLibraryNames(second, ['Neuer Name'])
  })

  it('follows the deletion of the open tournament in another tab', async () => {
    const first = await openOrganiser(session.context, session.host)
    await addParticipants(first, ['Anna'])
    await openLibrary(first)
    await createTournament(first, 'Zweites')
    await expectText(first, '„Zweites“ angelegt.')
    const second = await openAnotherTab(session.context, session.host)
    await waitForHeaderName(second, 'Zweites')

    await showTab(first)
    await clickButton(first, 'Zweites löschen')
    await clickButton(first, 'Turnier löschen')

    await waitForHeaderName(await showTab(second), 'Tourny')
    await openSection(second, 'Tabelle')
    await expectParticipantNames(second, ['Anna'])
  })

  it('shows participants added in another tab', async () => {
    const first = await openOrganiser(session.context, session.host)
    const second = await openAnotherTab(session.context, session.host)
    await openSection(second, 'Tabelle')

    await addParticipants(await showTab(first), ['Clara', 'Dieter'])

    await showTab(second)
    await expectParticipantNames(second, ['Clara', 'Dieter'])
  })

  it('opens the tournament that was opened last in a new tab', async () => {
    const first = await openOrganiser(session.context, session.host)
    await openLibrary(first)
    await createTournament(first, 'Zuletzt geöffnet')
    await expectText(first, '„Zuletzt geöffnet“ angelegt.')

    const another = await openAnotherTab(session.context, session.host)

    expect(await readHeaderName(another)).toBe('Zuletzt geöffnet')
  })

  it('keeps tournaments of another browser profile apart', async () => {
    const first = await openOrganiser(session.context, session.host)
    await openLibrary(first)
    await createTournament(first, 'Nur hier')
    await expectText(first, '„Nur hier“ angelegt.')

    const otherProfile = await openOrganiser(await session.newDevice(), session.host)

    expect(await readHeaderName(otherProfile)).toBe('Tourny')
    await openLibrary(otherProfile)
    expect(await readLibrary(otherProfile)).toEqual([{ name: 'Tourny', active: true }])
  })
})
