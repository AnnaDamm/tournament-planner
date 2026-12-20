import { describe, expect, it } from 'vitest'
import { openLibrary, readLibraryNames } from './support/library'
import { openSection } from './support/navigation'
import { openDisplay, openOrganiser } from './support/pages'
import { byRole, expectText, getMainText } from './support/queries'
import { useE2eSession } from './support/session'
import { showTab } from './support/tabs'
import { expectParticipantNames } from './support/participants'
import { addParticipants, createRound, startRound } from './support/tournament'
import { openReadOnly } from './support/viewers'

const session = useE2eSession()

const players = ['Anna', 'Bernd', 'Clara', 'Dieter']

const readStoredTournaments = (page: Awaited<ReturnType<typeof openOrganiser>>) =>
  page.evaluate(() => JSON.stringify({ ...localStorage }))

describe('the read-only tab', () => {
  it('reopens the current page without any way to change the tournament', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)
    await createRound(page)
    await startRound(page)

    await openReadOnly(page)

    expect(new URL(page.url()).searchParams.get('readonly')).toBe('1')
    await openSection(page, 'Tabelle')
    await expectParticipantNames(page, players)
    for (const name of ['Spieler hinzufügen', 'Bearbeiten', 'CSV exportieren']) {
      expect(await page.$(byRole('button', name)), name).toBeNull()
    }
    for (const label of [
      'Turniereinstellungen',
      'Dokumentation',
      'Read-only-Ansicht aktivieren',
      'Letzte Änderung rückgängig machen',
    ]) {
      expect(await page.$(`[aria-label^="${label}"]`), label).toBeNull()
    }
    await openSection(page, 'Runden')
    expect(await page.$(byRole('button', 'Runde erstellen'))).toBeNull()
    expect(await page.$('main fieldset input')).toBeNull()
  })

  it('shows only the table and the rounds in the navigation', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openReadOnly(page)

    const links = await page.$$eval('main nav:first-of-type a', (items) =>
      items.map((item) => (item.textContent ?? '').trim()),
    )

    expect(links).toEqual(['Tabelle', 'Runden0 / 0'])
  })

  it.each(['settings', 'tournaments', 'registration', 'share', 'docs'])(
    'does not open /%s and keeps the read-only mode',
    async (path) => {
      const page = await openOrganiser(session.context, session.host)
      await openReadOnly(page)

      await page.goto(new URL(`${path}?readonly=1`, session.host.organiserUrl).href)

      if (path === 'docs') {
        await page.waitForSelector('main nav[aria-label="Dokumentation"] a')
      } else {
        await page.waitForFunction(() => location.pathname === '/table')
        await page.waitForSelector('main nav a[aria-current="page"][href^="/table"]')
        expect(new URL(page.url()).searchParams.get('readonly')).toBe('1')
      }
      expect(await page.$(byRole('button', 'Turniereinstellungen'))).toBeNull()
      expect(await getMainText(page)).not.toContain('Gespeicherte Turniere')
    },
  )

  it('stays read-only after a reload and after a redirect of the address', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openReadOnly(page)

    await page.goto(new URL('?readonly=1', session.host.organiserUrl).href)
    await page.waitForFunction(() => location.pathname === '/table')
    await page.reload({ waitUntil: 'load' })
    await page.waitForSelector('main nav a')

    expect(new URL(page.url()).searchParams.get('readonly')).toBe('1')
    expect(await page.$(byRole('button', 'Spieler hinzufügen'))).toBeNull()
    expect(await page.$('a[aria-label="Read-only-Ansicht aktivieren"]')).toBeNull()
  })

  it('writes nothing to the storage of the browser', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna'])
    // Opening the list stores a change that is still waiting.
    await openLibrary(page)
    const before = await readStoredTournaments(page)

    const readOnly = await openDisplay(
      session.context,
      new URL('?readonly=1', session.host.organiserUrl).href,
    )
    await openSection(readOnly, 'Runden')
    await openSection(readOnly, 'Tabelle')
    await expectParticipantNames(readOnly, ['Anna'])

    expect(await readStoredTournaments(readOnly)).toBe(before)
  })

  it('follows the changes made in the live tab of the same browser', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna'])
    const readOnly = await openDisplay(
      session.context,
      new URL('?readonly=1', session.host.organiserUrl).href,
    )
    await openSection(readOnly, 'Tabelle')
    await expectParticipantNames(readOnly, ['Anna'])

    await addParticipants(await showTab(page), ['Bernd'])
    await showTab(readOnly)

    await expectParticipantNames(readOnly, ['Anna', 'Bernd'])
  })

  it('does not disturb the live tab and its list of tournaments', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna'])
    const readOnly = await openDisplay(
      session.context,
      new URL('?readonly=1', session.host.organiserUrl).href,
    )
    await expectText(readOnly, 'Anna')

    await showTab(page)
    await openLibrary(page)

    await expectText(page, 'Tourny')
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
  })
})
