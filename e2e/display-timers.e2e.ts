import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openDisplay, openOrganiser } from './support/pages'
import { defaultWaitMs, expectText, findByName } from './support/queries'
import { shortenIdleDelay } from './support/idle'
import { useE2eSession } from './support/session'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'
import { waitForLiveConnection } from './support/viewers'

// The displays wait for the times the documentation names (30, 10 and 5 seconds). Their tests
// are in a file of their own so that they run beside the other files and not behind them.
const session = useE2eSession()

const openViewer = async (path: string) =>
  openDisplay(await session.newDevice(), new URL(path, session.host.viewerUrl).href)

const currentSearch = (page: Page) => new URL(page.url()).search

describe('the automatic change between table and rounds', () => {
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

/** Twelve players with a finished round 1 and a running round 2, on a short screen below the first matches. */
const startRunningRoundForViewer = async (organiser: Page) => {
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
}

const readScrollBehaviors = (viewer: Page) =>
  viewer.evaluate(() => (window as unknown as { scrollBehaviors: string[] }).scrollBehaviors)

/**
 * Opens the rounds as an untouched viewer whose ten seconds of idle time pass in a fraction of a
 * second (see `shortenIdleDelay`), and returns the behaviours its automatic scrolls asked for.
 */
const scrollBehaviorOfIdleViewer = async (motion: 'reduce' | 'no-preference') => {
  const viewer = await openViewer('table')
  await viewer.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: motion }])
  // The script runs in the next page load, so the viewer navigates to the rounds afterwards.
  await shortenIdleDelay(viewer)
  await viewer.goto(new URL('rounds', session.host.viewerUrl).href, { waitUntil: 'load' })
  await viewer.setViewport({ width: 1280, height: 400 })
  await expectText(viewer, 'Läuft gerade')
  await viewer.waitForFunction(
    () => (window as unknown as { scrollBehaviors: string[] }).scrollBehaviors.length > 0,
    { timeout: defaultWaitMs },
  )
  return readScrollBehaviors(viewer)
}

describe('a display that nobody touches', () => {
  it('scrolls to the running match after 10 seconds without interaction', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await startRunningRoundForViewer(organiser)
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
    // Documented: 10 seconds, the old code used 5. The listener starts a moment after the page timer,
    // so the bound is only required to be clearly above the old delay.
    expect(firstScroll - started).toBeGreaterThan(7_500)
    expect(await viewer.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  }, 90_000)

  it('scrolls smoothly to the running match when idle', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await startRunningRoundForViewer(organiser)

    const behaviors = await scrollBehaviorOfIdleViewer('no-preference')

    expect(behaviors[0]).toBe('smooth')
  })

  it('scrolls without animation to the running match when reduced motion is requested', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await startRunningRoundForViewer(organiser)

    const behaviors = await scrollBehaviorOfIdleViewer('reduce')

    expect(behaviors[0]).toBe('auto')
  })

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
    // Documented: 5 seconds, the old code used 3. The bound must be above the old delay; it is
    // lower than 5 seconds because the resize event comes a moment after the change.
    expect(hiddenAt - resizedAt).toBeGreaterThan(4_500)
    expect(await viewer.evaluate(() => getComputedStyle(document.body).cursor)).toBe('none')
    await viewer.mouse.move(100, 100)
    await viewer.mouse.move(120, 120)
    await viewer.waitForFunction(() => getComputedStyle(document.body).cursor !== 'none')
  }, 60_000)
})
