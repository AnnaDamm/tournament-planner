import { describe, expect, it } from 'vitest'
import { createTournament, openLibrary, waitForHeaderName } from './support/library'
import { openSection } from './support/navigation'
import { openDisplay, openOrganiser } from './support/pages'
import { byRole, clickButton, expectNoText, expectText, getMainText } from './support/queries'
import { typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings } from './support/settings'
import { getTableColumn, readTable } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'
import { waitForLiveConnection } from './support/viewers'

const session = useE2eSession()

const players = ['Anna', 'Bernd', 'Clara', 'Dieter']

const openViewer = async (path = 'table', options: Parameters<typeof openDisplay>[2] = {}) =>
  openDisplay(await session.newDevice(), new URL(path, session.host.viewerUrl).href, options)

const readNames = async (viewer: Awaited<ReturnType<typeof openViewer>>) =>
  (await getTableColumn(viewer, 'Spieler')).map((name) => name.trim()).toSorted()

describe('live sharing to viewers', () => {
  it('shows a viewer the tournament the organiser published', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, players)
    await waitForLiveConnection(organiser)

    const viewer = await openViewer()

    await expectText(viewer, '4 registriert')
    expect(await readNames(viewer)).toEqual(players)
  })

  it('updates the viewer without a reload when the organiser changes the tournament', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await waitForLiveConnection(organiser)
    const viewer = await openViewer()
    await expectText(viewer, '2 registriert')

    await addParticipants(organiser, ['Clara'])

    await expectText(viewer, '3 registriert')
    expect(await readNames(viewer)).toEqual(['Anna', 'Bernd', 'Clara'])
  })

  it('shows rounds, running matches and results live', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, players)
    await waitForLiveConnection(organiser)
    const viewer = await openViewer('rounds')
    await expectNoText(viewer, 'Begegnung 1')

    await createRound(organiser)
    await startRound(organiser)

    await expectText(viewer, 'Läuft gerade')
    await expectText(viewer, /runde 1/i)
    const matches = await getMatches(organiser)
    for (const match of matches) {
      await fillScores(organiser, { ...match, sets: [[11, 5]] })
    }
    await expectText(viewer, '1 : 0')
    await openSection(viewer, 'Tabelle')
    await expectText(viewer, '11:5 (+6)')
    const standings = await readTable(viewer)
    expect(standings.map((row) => row['siege'])).toEqual(['1', '1', '0', '0'])
  })

  it('shows the new name of the tournament in the header and the browser title', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await waitForLiveConnection(organiser)
    const viewer = await openViewer()

    await changeSettings(organiser, () =>
      typeIntoField(organiser, '#tournament-name', 'Sommerturnier'),
    )

    await waitForHeaderName(viewer, 'Sommerturnier')
    await viewer.waitForFunction(() => document.title.startsWith('Sommerturnier'))
  })

  it('follows the organiser to another tournament', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await waitForLiveConnection(organiser)
    const viewer = await openViewer()
    await expectText(viewer, '2 registriert')

    await openLibrary(organiser)
    await createTournament(organiser, 'Zweites Turnier')

    await waitForHeaderName(viewer, 'Zweites Turnier')
    await expectText(viewer, '0 registriert')
    await clickButton(organiser, 'Tourny öffnen')
    await waitForHeaderName(viewer, 'Tourny')
    await expectText(viewer, '2 registriert')
  })

  it('serves several viewers at once', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await waitForLiveConnection(organiser)
    const viewers = await Promise.all([openViewer(), openViewer(), openViewer()])

    await addParticipants(organiser, ['Anna'])

    for (const viewer of viewers) {
      await expectText(viewer, '1 registriert')
    }
  })

  it('shows a viewer that opens later the latest state', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    await waitForLiveConnection(organiser)
    const earlyViewer = await openViewer()
    await expectText(earlyViewer, '1 registriert')

    await addParticipants(organiser, ['Bernd'])
    const lateViewer = await openViewer()

    await expectText(lateViewer, '2 registriert')
    expect(await readNames(lateViewer)).toEqual(['Anna', 'Bernd'])
  })

  it('catches up after the connection of the viewer was lost', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    await waitForLiveConnection(organiser)
    const viewer = await openViewer()
    await expectText(viewer, '1 registriert')

    await viewer.setOfflineMode(true)
    await addParticipants(organiser, ['Bernd'])
    await viewer.setOfflineMode(false)

    await expectText(viewer, '2 registriert')
  })

  it('shows the viewer in English when the browser is English', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    await waitForLiveConnection(organiser)

    const viewer = await openViewer('table', { language: 'en' })

    await expectText(viewer, '1 registered')
    await expectText(viewer, 'Tournament ranking')
    expect(await viewer.$eval('html', (html) => html.lang)).toBe('en')
  })
})

describe('what a viewer cannot do', () => {
  it('offers neither editing nor settings nor other tournaments', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await waitForLiveConnection(organiser)

    const viewer = await openViewer()
    await expectText(viewer, '2 registriert')

    for (const name of ['Spieler hinzufügen', 'Bearbeiten', 'CSV exportieren']) {
      expect(await viewer.$(byRole('button', name)), name).toBeNull()
    }
    for (const label of [
      'Turniereinstellungen',
      'Einstellungen',
      'Dokumentation',
      'Read-only-Ansicht aktivieren',
      'Letzte Änderung rückgängig machen',
    ]) {
      expect(await viewer.$(`[aria-label^="${label}"]`), label).toBeNull()
    }
    const links = await viewer.$$eval('main nav:first-of-type a', (items) =>
      items.map((item) => (item.textContent ?? '').trim()),
    )
    expect(links).toEqual(['Tabelle', 'Runden0 / 0'])
  })

  it.each(['settings', 'tournaments', 'registration', 'share', 'gibtesnicht'])(
    'sends the address /%s to the table',
    async (path) => {
      const organiser = await openOrganiser(session.context, session.host)
      await waitForLiveConnection(organiser)

      const viewer = await openViewer(path)

      await viewer.waitForFunction(() => location.pathname === '/table')
      await viewer.waitForSelector('main nav a[aria-current="page"][href^="/table"]')
      expect(await getMainText(viewer)).not.toContain('Gespeicherte Turniere')
    },
  )

  it('cannot publish a tournament to the host', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    await waitForLiveConnection(organiser)
    // The refused request is logged by the browser as a failed resource, which is expected here.
    const viewer = await openViewer('table', { knownErrors: ['status of 403'] })
    await expectText(viewer, '1 registriert')

    const status = await viewer.evaluate(async () => {
      const response = await fetch('/api/snapshot', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          version: 2,
          tournamentName: 'Manipuliert',
          players: [],
          rounds: [],
        }),
      })
      return response.status
    })

    expect(status).toBe(403)
    const another = await openViewer()
    await expectText(another, '1 registriert')
    await waitForHeaderName(another, 'Tourny')
  })

  it('does not offer the score fields of the organiser on the rounds page', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, players)
    await createRound(organiser)
    await startRound(organiser)
    await waitForLiveConnection(organiser)

    const viewer = await openViewer('rounds')

    await expectText(viewer, 'Läuft gerade')
    for (const name of ['Runde erstellen', 'Runde starten', 'Paarungen berechnen']) {
      expect(await viewer.$(byRole('button', name)), name).toBeNull()
    }
    expect(await viewer.$('main fieldset input')).toBeNull()
  })
})

describe('the page for sharing', () => {
  it('shows the viewer address and a QR code for it', async () => {
    const organiser = await openOrganiser(session.context, session.host)

    await openSection(organiser, 'Teilen')

    await expectText(organiser, 'Scannen, um live zuzuschauen')
    await expectText(organiser, /zuschaueradresse/i)
    expect(await organiser.$eval('main code', (code) => code.textContent)).toBe(
      session.host.viewerUrl,
    )
    const code = await organiser.waitForSelector(
      'img[alt="QR-Code für die Live-Ansicht des Turniers"]',
    )
    expect(
      await code?.evaluate((image) => (image as HTMLImageElement).naturalWidth),
    ).toBeGreaterThan(0)
  })

  it('opens the viewer address that it shows', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna'])
    await waitForLiveConnection(organiser)
    await openSection(organiser, 'Teilen')
    const address = await organiser.$eval('main code', (code) => code.textContent ?? '')

    const viewer = await openDisplay(await session.newDevice(), address)

    await expectText(viewer, '1 registriert')
  })
})
