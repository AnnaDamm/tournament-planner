import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { countTabStops, readFocus, tabThrough, type FocusInfo } from './support/keyboard'
import { openOrganiser } from './support/pages'
import { organiserPages, scenarios } from './support/scenarios'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const [swissRound] = scenarios

/** Every Tab stop of the page in order: the focus after each press until it leaves the page. */
const tabThroughPage = async (page: Page) => {
  const stops = await countTabStops(page)
  // The press after the last control leaves the page; a few more show that it starts again.
  return { stops, visited: await tabThrough(page, stops + 3) }
}

const describeProblems = (stops: number, visited: FocusInfo[]) => {
  const problems: string[] = []
  const inPage = visited.filter((focus) => !focus.isDocument)
  const distinct = new Set(inPage.map((focus, index) => `${focus.description}#${focus.id}${index}`))
  const leftThePage = visited.some((focus) => focus.isDocument)
  if (!leftThePage) {
    problems.push(`the focus never leaves the page within ${stops + 3} presses (keyboard trap)`)
  }
  if (inPage.length < stops) {
    problems.push(`Tab reached ${inPage.length} of ${stops} controls`)
  }
  for (const focus of inPage.filter((candidate) => !candidate.hasIndicator)) {
    problems.push(`no visible focus indicator on ${focus.description}`)
  }
  return distinct.size === 0 ? ['nothing can be reached with Tab', ...problems] : problems
}

describe('the keyboard on the main pages', () => {
  it('reaches every control, never gets stuck and always shows where the focus is', async () => {
    const page = await openOrganiser(session.context, session.host)
    await swissRound.setUp(page)
    const problemsByPage: Record<string, string[]> = {}
    for (const { name, open } of organiserPages) {
      await open(page)
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      const { stops, visited } = await tabThroughPage(page)
      const problems = describeProblems(stops, visited)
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
