import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import {
  findBrokenReferences,
  findDuplicateIds,
  findHeadingProblems,
} from './support/accessibilityAudit'
import { readChangelog } from './support/changelog'
import {
  goToAppPath,
  readDocumentationContent,
  readDocumentationIndex,
  readDocumentedVersions,
  type DocumentationEntry,
} from './support/documentationPages'
import { openOrganiser, type Language } from './support/pages'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const languages: Language[] = ['de', 'en']

// The first page of the German test already switched the automatic round start off in the
// storage of the context, so only the first page of a context needs to do it.
const openDocumentation = async (language: Language) => {
  const page = await openOrganiser(session.context, session.host, {
    language,
    keepAutoStart: language !== 'de',
  })
  await goToAppPath(page, session.host.organiserUrl, '/docs')
  const index = await readDocumentationIndex(page, language)
  return { page, index }
}

const checkEveryPage = async (page: Page, index: DocumentationEntry[]) => {
  const problems: Record<string, unknown> = {}
  for (const entry of index) {
    await goToAppPath(page, session.host.organiserUrl, entry.path)
    const content = await readDocumentationContent(page)
    const pageProblems = {
      titleDiffers: content.headings.join('|') === entry.title ? [] : [content.headings.join('|')],
      currentEntryDiffers: content.currentEntry === entry.title ? [] : [content.currentEntry],
      noSummary: content.summary === '' ? ['the summary is empty'] : [],
      emptySections: content.emptySections,
      headings: await findHeadingProblems(page),
      duplicateIds: await findDuplicateIds(page),
      brokenReferences: await findBrokenReferences(page),
    }
    const found = Object.entries(pageProblems).filter(([, list]) => list.length > 0)
    if (found.length > 0) {
      problems[entry.path] = Object.fromEntries(found)
    }
  }
  return problems
}

describe('the documentation index and its pages', () => {
  it.each(languages)(
    'opens every page of the index in %s with its title, summary, content and headings',
    async (language) => {
      const { page, index } = await openDocumentation(language)

      expect(index.length).toBeGreaterThan(10)
      expect(new Set(index.map((entry) => entry.path)).size).toBe(index.length)
      expect(await checkEveryPage(page, index)).toEqual({})
    },
  )

  it.each(languages)(
    'links from every page of the %s documentation to existing pages',
    async (language) => {
      const { page, index } = await openDocumentation(language)
      const targets = new Set<string>()
      for (const entry of index) {
        await goToAppPath(page, session.host.organiserUrl, entry.path)
        const { articleLinks } = await readDocumentationContent(page)
        articleLinks.forEach((link) => targets.add(link))
      }

      const redirected: string[] = []
      for (const target of targets) {
        await goToAppPath(page, session.host.organiserUrl, target)
        const arrived = await page.evaluate(() => location.pathname)
        if (arrived !== new URL(target, session.host.organiserUrl).pathname) {
          redirected.push(`${target} ends at ${arrived}`)
        }
      }

      expect([...targets].length).toBeGreaterThan(0)
      expect(redirected).toEqual([])
    },
  )
})

describe('the version history', () => {
  it.each(languages)('lists the versions of the changelog in %s', async (language) => {
    const { page } = await openDocumentation(language)
    await goToAppPath(page, session.host.organiserUrl, '/docs/version-history')

    const changelog = await readChangelog()
    const documented = await readDocumentedVersions(page)

    const isVersion = (heading: string) => /^v\d/.test(heading)
    expect(documented.filter((entry) => isVersion(entry.version))).toEqual(
      changelog.filter((entry) => isVersion(entry.version)),
    )
    expect(documented[0]?.version).toBe(changelog[0]?.version)
  })
})

describe('the language of the documentation', () => {
  it('swaps the content of every page with the language of the browser', async () => {
    const german = await openDocumentation('de')
    const english = await openDocumentation('en')

    expect(english.index.map((entry) => entry.path)).toEqual(
      german.index.map((entry) => entry.path),
    )
    // A few titles are the same word in both languages (such as "Teams").
    expect(english.index.map((entry) => entry.title)).not.toEqual(
      german.index.map((entry) => entry.title),
    )
    for (const [position, entry] of german.index.entries()) {
      const counterpart = english.index[position]
      await goToAppPath(german.page, session.host.organiserUrl, entry.path)
      await goToAppPath(english.page, session.host.organiserUrl, entry.path)
      const germanContent = await readDocumentationContent(german.page)
      const englishContent = await readDocumentationContent(english.page)
      expect(germanContent.summary).not.toBe(englishContent.summary)
      expect(germanContent.headings).toEqual([entry.title])
      expect(englishContent.headings).toEqual([counterpart?.title])
    }
    expect(await german.page.evaluate(() => document.documentElement.lang)).toBe('de')
    expect(await english.page.evaluate(() => document.documentElement.lang)).toBe('en')
  })
})
