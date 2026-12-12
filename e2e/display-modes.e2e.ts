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

  it('switches from the table to the rounds after 30 seconds', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await waitForLiveConnection(organiser)
    const viewer = await openViewer('table?rotate=1')
    const thirtySecondsAndMore = 45_000

    await viewer.waitForFunction(() => location.pathname === '/rounds', {
      timeout: thirtySecondsAndMore,
    })

    expect(currentSearch(viewer)).toBe('?rotate=1')
    await findByName(viewer, 'Automatischen Ansichtswechsel deaktivieren', 'button')
  }, 90_000)
})

describe('a display that nobody touches', () => {
  it('scrolls to the running match after 10 seconds without interaction', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, [
      'Anna',
      'Bernd',
      'Clara',
      'Dieter',
      'Emil',
      'Frieda',
      'Gustav',
      'Hanna',
      'Ida',
      'Jonas',
      'Klara',
      'Leon',
    ])
    await createRound(organiser)
    await startRound(organiser)
    for (const match of await getMatches(organiser)) {
      await fillScores(organiser, { ...match, sets: [[11, 5]] })
    }
    await createRound(organiser)
    await waitForLiveConnection(organiser)
    // A short screen, so the running matches of round 2 are below the visible part.
    const viewer = await openViewer('rounds')
    await viewer.setViewport({ width: 1280, height: 400 })
    await expectText(viewer, 'Läuft gerade')
    await viewer.evaluate(() => {
      const state = { started: performance.now(), firstScroll: 0 }
      Object.assign(window, { idleScroll: state })
      window.addEventListener('scroll', () => {
        state.firstScroll ||= performance.now()
      })
    })

    await viewer.waitForFunction(
      () =>
        (window as unknown as { idleScroll: { firstScroll: number } }).idleScroll.firstScroll > 0,
      { timeout: 25_000 },
    )

    const { started, firstScroll } = await viewer.evaluate(
      () =>
        (window as unknown as { idleScroll: { started: number; firstScroll: number } }).idleScroll,
    )
    // Documented: 10 seconds. The page loaded a moment before the listener, so the limit between
    // 5 and 10 seconds is used.
    expect(firstScroll - started).toBeGreaterThan(7_500)
    expect(await viewer.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  }, 90_000)

  it('hides the mouse pointer in full screen after 5 seconds and shows it again on a move', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await waitForLiveConnection(organiser)
    const viewer = await openViewer('table')
    const screen = await viewer.evaluate(() => ({ width: screen.width, height: screen.height }))
    await viewer.evaluate(() => {
      const state = { resizedAt: 0, hiddenAt: 0 }
      Object.assign(window, { cursorTimes: state })
      window.addEventListener('resize', () => {
        state.resizedAt ||= performance.now()
      })
      new MutationObserver(() => {
        if (document.documentElement.classList.contains('fullscreen-cursor-hidden')) {
          state.hiddenAt ||= performance.now()
        }
      }).observe(document.documentElement, { attributeFilter: ['class'] })
    })

    // A window as big as the screen counts as full screen.
    await viewer.setViewport(screen)

    await viewer.waitForFunction(
      () => (window as unknown as { cursorTimes: { hiddenAt: number } }).cursorTimes.hiddenAt > 0,
      { timeout: 15_000 },
    )
    const { resizedAt, hiddenAt } = await viewer.evaluate(
      () =>
        (window as unknown as { cursorTimes: { resizedAt: number; hiddenAt: number } }).cursorTimes,
    )
    // Documented: 5 seconds. The limit between 3 and 5 seconds is used because the resize event
    // comes a moment after the change.
    expect(hiddenAt - resizedAt).toBeGreaterThan(4_500)
    expect(await viewer.evaluate(() => getComputedStyle(document.body).cursor)).toBe('none')
    await viewer.mouse.move(100, 100)
    await viewer.mouse.move(120, 120)
    await viewer.waitForFunction(() => getComputedStyle(document.body).cursor !== 'none')
  }, 60_000)
})
