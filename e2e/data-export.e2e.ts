import { describe, expect, it } from 'vitest'
import { exportFromLibrary, exportFromSettings } from './support/backup'
import { createTournament, openLibrary } from './support/library'
import { openOrganiser } from './support/pages'
import { expectText } from './support/queries'
import { useE2eSession } from './support/session'
import { changeSettings, setScheduledStart } from './support/settings'
import { typeIntoField } from './support/rounds'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

const renameOpenTournament = (page: Awaited<ReturnType<typeof openOrganiser>>, name: string) =>
  changeSettings(page, () => typeIntoField(page, '#tournament-name', name))

describe('exporting a tournament as JSON', () => {
  it('downloads the open tournament from the settings, named after it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await renameOpenTournament(page, 'Stadtmeisterschaft')
    await addParticipants(page, ['Anna', 'Bernd'])

    const exported = await exportFromSettings(page)

    expect(exported.fileName).toBe('stadtmeisterschaft.json')
    expect(exported.snapshot).toMatchObject({
      version: 2,
      tournamentName: 'Stadtmeisterschaft',
      players: [{ name: 'Anna' }, { name: 'Bernd' }],
      rounds: [],
    })
    // Readable and diffable: indented JSON.
    expect(exported.text).toContain('\n  "tournamentName": "Stadtmeisterschaft"')
  })

  it('writes umlauts and other characters of the name in a plain file name', async () => {
    const page = await openOrganiser(session.context, session.host)
    await renameOpenTournament(page, 'Frühjahrs-Cup  Größe')

    const exported = await exportFromSettings(page)

    expect(exported.fileName).toBe('fruehjahrs-cup-groesse.json')
  })

  it('exports exactly the changes that were just made', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna'])
    await changeSettings(page, () => typeIntoField(page, '#court-count', '3'))

    const exported = await exportFromSettings(page)

    expect(exported.snapshot.courtCount).toBe(3)
    expect(exported.snapshot.players.map((player) => player.name)).toEqual(['Anna'])
  })

  it('exports a tournament of the list that is not open', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await openLibrary(page)
    await createTournament(page, 'Zweites Turnier')
    await expectText(page, '„Zweites Turnier“ angelegt.')

    const exported = await exportFromLibrary(page, 'Tourny')

    expect(exported.fileName).toBe('tourny.json')
    expect(exported.snapshot.tournamentName).toBe('Tourny')
    expect(exported.snapshot.players.map((player) => player.name)).toEqual(['Anna', 'Bernd'])
  })

  it('exports the open tournament from the list with its latest changes', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Clara'])
    await openLibrary(page)

    const exported = await exportFromLibrary(page, 'Tourny')

    expect(exported.snapshot.players.map((player) => player.name)).toEqual(['Clara'])
  })

  it('keeps the scheduled start in the file', async () => {
    const page = await openOrganiser(session.context, session.host)
    await changeSettings(page, () => setScheduledStart(page, 90))

    const exported = await exportFromSettings(page)

    expect(exported.snapshot.scheduledStart).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })
})
