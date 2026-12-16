import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openOrganiser } from './support/pages'
import { organiserPages, scenarios } from './support/scenarios'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const [swissRound] = scenarios

const emulateMotion = (page: Page, preference: 'reduce' | 'no-preference') =>
  page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: preference }])

/** The longest transition or animation time, in seconds, that any element of the page has. */
const readLongestMotion = (page: Page) =>
  page.evaluate(() => {
    const toSeconds = (list: string) =>
      list
        .split(',')
        .map((value) => Number.parseFloat(value) * (value.trim().endsWith('ms') ? 0.001 : 1))
    let longest = 0
    for (const element of document.querySelectorAll('*')) {
      const style = getComputedStyle(element)
      const times = [...toSeconds(style.transitionDuration), ...toSeconds(style.animationDuration)]
      longest = Math.max(longest, ...times)
    }
    return longest
  })

/** The running animations of the page that last longer than a blink, with their length in ms. */
const readRunningAnimations = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => animation.playState === 'running')
      .map((animation) => Number(animation.effect?.getComputedTiming().duration ?? 0))
      .filter((duration) => duration > 1),
  )

describe('reduced motion', () => {
  it('shortens every transition and animation to nothing when the system asks for it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await swissRound.setUp(page)

    await emulateMotion(page, 'no-preference')
    const usual = await readLongestMotion(page)
    await emulateMotion(page, 'reduce')
    const reduced = await readLongestMotion(page)

    // The first value shows that the page has motion at all, so the second one means something.
    expect(usual).toBeGreaterThan(0.05)
    expect(reduced).toBeLessThan(0.001)
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior),
    ).toBe('auto')
  })

  it('does not spin the icon of the automatic view change when the system asks for it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await page.goto(new URL('table?readonly=1&rotate=1', session.host.organiserUrl).href)
    await page.waitForSelector('main table', { visible: true })

    await emulateMotion(page, 'no-preference')
    await page.waitForFunction(() =>
      document.getAnimations().some((animation) => animation.playState === 'running'),
    )
    const usual = await readRunningAnimations(page)
    await emulateMotion(page, 'reduce')
    const reduced = await readRunningAnimations(page)

    expect(usual.length).toBeGreaterThan(0)
    expect(reduced).toEqual([])
  })
})

/** The navigation, header and footer that are shown on the printed page. */
const readPrintedChrome = (page: Page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll(
        'header, nav, footer, [role="navigation"], a[href="#main-content"]',
      ),
    ]
      .filter((element) => element.checkVisibility({ visibilityProperty: true }))
      .map((element) => element.getAttribute('aria-label') ?? element.tagName.toLowerCase()),
  )

describe('print stylesheets', () => {
  it('leave out the header, the navigation and the footer on every page', async () => {
    const page = await openOrganiser(session.context, session.host)
    await swissRound.setUp(page)
    const shown: Record<string, string[]> = {}
    for (const { name, open } of organiserPages) {
      await open(page)
      await page.emulateMediaType('print')
      const chrome = await readPrintedChrome(page)
      await page.emulateMediaType('screen')
      if (chrome.length > 0) {
        shown[name] = chrome
      }
    }

    expect(shown).toEqual({})
  })
})
