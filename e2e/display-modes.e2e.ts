import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { getRoundNames } from './support/rounds'
import { openSection } from './support/navigation'
import { openDisplay, openOrganiser } from './support/pages'
import { byRole, clickButton, defaultWaitMs, expectText, findByName } from './support/queries'
import { typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings } from './support/settings'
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

const viewerAddress = (path: string) => new URL(path, session.host.viewerUrl).href

const openViewer = async (path: string) =>
  openDisplay(await session.newDevice(), viewerAddress(path))

const isPressed = (page: Page, name: string) =>
  page.$eval(byRole('button', name), (button) => button.getAttribute('aria-pressed'))

const currentSearch = (page: Page) => new URL(page.url()).search

/** Round 1 played, round 2 running: a finished and a current round. */
const playUntilSecondRound = async (organiser: Page) => {
  await addParticipants(organiser, players)
  await createRound(organiser)
  await startRound(organiser)
  for (const match of await getMatches(organiser)) {
    await fillScores(organiser, { ...match, sets: [[11, 5]] })
  }
  await createRound(organiser)
  await waitForLiveConnection(organiser)
}

describe('the large view', () => {
  it('is switched on and off with its button and the address', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await waitForLiveConnection(organiser)
    const viewer = await openViewer('table')

    expect(await isPressed(viewer, 'Große Ansicht aktivieren')).toBe('false')
    await clickButton(viewer, 'Große Ansicht aktivieren')

    await findByName(viewer, 'Große Ansicht deaktivieren', 'button')
    expect(await isPressed(viewer, 'Große Ansicht deaktivieren')).toBe('true')
    expect(currentSearch(viewer)).toBe('?focus=1')
    await clickButton(viewer, 'Große Ansicht deaktivieren')
    await findByName(viewer, 'Große Ansicht aktivieren', 'button')
    expect(currentSearch(viewer)).toBe('')
  })

  it('is kept when an address without a page is opened', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await waitForLiveConnection(organiser)

    const viewer = await openViewer('?focus=1&rotate=1')

    await viewer.waitForFunction(() => location.pathname === '/table')
    expect(currentSearch(viewer)).toBe('?focus=1&rotate=1')
    await findByName(viewer, 'Große Ansicht deaktivieren', 'button')
    await findByName(viewer, 'Automatischen Ansichtswechsel deaktivieren', 'button')
  })

  it('stays on while moving between the table and the rounds', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await waitForLiveConnection(organiser)
    const viewer = await openViewer('table?focus=1')

    // The navigation slides in at the left edge of the screen.
    await viewer.mouse.move(1, 450)
    await viewer.waitForFunction(
      () => (document.querySelector('nav')?.getBoundingClientRect().left ?? -1) >= 0,
      { timeout: defaultWaitMs },
    )
    await openSection(viewer, 'Runden')

    expect(new URL(viewer.url()).pathname).toBe('/rounds')
    expect(currentSearch(viewer)).toBe('?focus=1')
    await findByName(viewer, 'Große Ansicht deaktivieren', 'button')
  })

  it('hides the project links of the footer', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await waitForLiveConnection(organiser)
    const viewer = await openViewer('table')
    const footerLinks = () =>
      viewer.$eval('nav[aria-label="Projektlinks"]', (nav) => nav.getBoundingClientRect().width)
    expect(await footerLinks()).toBeGreaterThan(0)

    await clickButton(viewer, 'Große Ansicht aktivieren')

    await viewer.waitForFunction(
      () =>
        document.querySelector('nav[aria-label="Projektlinks"]')?.getBoundingClientRect().width ===
        0,
      { timeout: defaultWaitMs },
    )
  })

  it('works in a read-only tab of the organiser as well', async () => {
    await openOrganiser(session.context, session.host)
    const readOnly = await openDisplay(
      session.context,
      new URL('?readonly=1&focus=1', session.host.organiserUrl).href,
    )

    await findByName(readOnly, 'Große Ansicht deaktivieren', 'button')
    await readOnly.waitForFunction(() => location.pathname === '/table')
    expect(currentSearch(readOnly)).toBe('?readonly=1&focus=1')
  })
})

describe('the presenter view of the rounds', () => {
  it('shows the current round first, then the finished ones newest first', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await playUntilSecondRound(organiser)

    const normal = await openViewer('rounds')
    await expectText(normal, /runde 2/i)
    const large = await openViewer('rounds?focus=1')
    await expectText(large, /runde 2/i)

    expect(await getRoundNames(normal)).toEqual(['RUNDE 1', 'RUNDE 2'])
    expect(await getRoundNames(large)).toEqual(['RUNDE 2', 'RUNDE 1'])
  })

  it('shows the running matches of the current round with their court', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await playUntilSecondRound(organiser)

    const viewer = await openViewer('rounds?focus=1')

    await expectText(viewer, 'Begegnung 1: Anna gegen Bernd, Feld 1, Läuft gerade')
  })
})

describe('the countdown of a round with a time limit', () => {
  it('shows viewers the time that is left in the current round', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await changeSettings(organiser, () => typeIntoField(organiser, '#round-time-limit', '30'))
    await addParticipants(organiser, players)
    await createRound(organiser)
    await startRound(organiser)
    await waitForLiveConnection(organiser)

    const viewer = await openViewer('rounds?focus=1')

    const timer = await findByName(viewer, 'Verbleibende Zeit der Runde', 'timer')
    const text = await timer.evaluate((element) => element.textContent ?? '')
    // The limit is 30 minutes, so a viewer never sees more than that.
    expect(text).toMatch(/^(30:00|29:[0-5]\d)$/)
  })
})

describe('the automatic change between table and rounds', () => {
  it('is switched on and off with its button and the address', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await waitForLiveConnection(organiser)
    const viewer = await openViewer('table')

    await clickButton(viewer, 'Automatischen Ansichtswechsel aktivieren')

    await findByName(viewer, 'Automatischen Ansichtswechsel deaktivieren', 'button')
    expect(currentSearch(viewer)).toBe('?rotate=1')
    expect(await isPressed(viewer, 'Automatischen Ansichtswechsel deaktivieren')).toBe('true')
    await clickButton(viewer, 'Automatischen Ansichtswechsel deaktivieren')
    await findByName(viewer, 'Automatischen Ansichtswechsel aktivieren', 'button')
    expect(currentSearch(viewer)).toBe('')
  })

  it('can be combined with the large view', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await waitForLiveConnection(organiser)
    const viewer = await openViewer('table')

    await clickButton(viewer, 'Große Ansicht aktivieren')
    await clickButton(viewer, 'Automatischen Ansichtswechsel aktivieren')

    await findByName(viewer, 'Automatischen Ansichtswechsel deaktivieren', 'button')
    expect(currentSearch(viewer)).toBe('?focus=1&rotate=1')
  })
})
