import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { auditAccessibility } from './support/accessibilityAudit'
import { waitForDialogClosed } from './support/participants'
import { openOrganiser } from './support/pages'
import { clickButton } from './support/queries'
import { organiserPages, scenarios, type Scenario } from './support/scenarios'
import { useE2eSession } from './support/session'
import { openSettings } from './support/settings'

const session = useE2eSession()

const emptyTournament: Scenario = { name: 'an empty tournament', setUp: async () => {} }

/** Audits every page of the organiser in the current state; returns only the pages with problems. */
const auditAllPages = async (page: Page) => {
  const problemsByPage: Record<string, Record<string, string[]>> = {}
  for (const { name, open } of organiserPages) {
    await open(page)
    const problems = await auditAccessibility(page)
    if (Object.keys(problems).length > 0) {
      problemsByPage[name] = problems
    }
  }
  return problemsByPage
}

describe('the accessibility audit itself', () => {
  it('finds unnamed controls, duplicate ids, broken references and missing alt texts', async () => {
    const page = await openOrganiser(session.context, session.host)
    await page.evaluate(() => {
      document
        .querySelector('main')
        ?.insertAdjacentHTML(
          'beforeend',
          '<button id="twice"></button><input id="twice"><label for="gone">x</label><img src="x.png"><h4>skipped</h4>',
        )
    })

    const problems = await auditAccessibility(page)

    expect(Object.keys(problems).toSorted()).toEqual([
      'brokenReferences',
      'duplicateIds',
      'headings',
      'labelsAndImages',
      'unnamedControls',
    ])
  })
})

describe('accessible names, labels, references and headings of the main pages', () => {
  it.each([emptyTournament, ...scenarios])('has no problems for $name', async ({ setUp }) => {
    const page = await openOrganiser(session.context, session.host)
    await setUp(page)

    expect(await auditAllPages(page)).toEqual({})
  })

  it('names every control of the settings and the add dialog', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openSettings(page)
    const settings = await auditAccessibility(page)
    await page.keyboard.press('Escape')
    await waitForDialogClosed(page)
    await clickButton(page, 'Spieler hinzufügen')
    await page.waitForSelector('dialog[open] textarea', { visible: true })
    const addDialog = await auditAccessibility(page)

    expect({ settings, addDialog }).toEqual({ settings: {}, addDialog: {} })
  })
})
