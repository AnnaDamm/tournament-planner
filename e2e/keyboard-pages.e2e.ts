import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { countTabStops, readFocus, tabThrough, type FocusInfo } from './support/keyboard'
import { openOrganiser } from './support/pages'
import { organiserPages, scenarios } from './support/scenarios'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const [swissRound] = scenarios

/**
 * Tabs through the page, a few presses more than there are stops. The keyboard continues after
 * the control that was clicked to open the page, so the run wraps around the page once and
 * visits every stop, wherever it starts.
 */
const tabThroughPage = async (page: Page) => {
  const stops = await countTabStops(page)
  const visited = await tabThrough(page, stops + 3)
  return {
    stops,
    left: visited.some((focus) => focus.isDocument),
    visited: visited.filter((focus) => !focus.isDocument),
  }
}

const describeProblems = (stops: number, left: boolean, visited: FocusInfo[]) => {
  const problems: string[] = []
  const reached = new Set(visited.map((focus) => focus.key))
  if (!left) {
    problems.push(`the focus never leaves the page within ${stops + 3} presses (keyboard trap)`)
  }
  if (reached.size < stops) {
    problems.push(`Tab reached ${reached.size} different elements of ${stops} controls`)
  }
  for (const focus of visited.filter((candidate) => !candidate.hasIndicator)) {
    problems.push(`no visible focus indicator on ${focus.description}`)
  }
  return problems
}

describe('the keyboard on the main pages', () => {
  it('reaches every control, never gets stuck and always shows where the focus is', async () => {
    const page = await openOrganiser(session.context, session.host)
    await swissRound.setUp(page)
    const problemsByPage: Record<string, string[]> = {}
    for (const { name, open } of organiserPages) {
      await open(page)
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      const { stops, left, visited } = await tabThroughPage(page)
      const problems = describeProblems(stops, left, visited)
      if (problems.length > 0) {
        problemsByPage[name] = problems
      }
    }

    expect(problemsByPage).toEqual({})
  })

  it('offers a link that skips the header and the navigation as the first stop', async () => {
    const page = await openOrganiser(session.context, session.host)

    // A fresh page, so the keyboard starts at the top like after opening the address.
    await page.reload({ waitUntil: 'load' })
    await page.waitForSelector('main table', { visible: true })
    await page.keyboard.press('Tab')
    const first = await readFocus(page)
    const box = await page.evaluate(() => {
      const rectangle = document.activeElement?.getBoundingClientRect()
      return {
        top: rectangle?.top ?? -1,
        left: rectangle?.left ?? -1,
        width: rectangle?.width ?? 0,
      }
    })
    await page.keyboard.press('Enter')

    expect(first.description).toBe('a "Zum Hauptinhalt springen"')
    // It is only shown while it has the focus, and then inside the window.
    expect(box.top).toBeGreaterThanOrEqual(0)
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.width).toBeGreaterThan(0)
    expect((await readFocus(page)).id).toBe('main-content')
  })
})
