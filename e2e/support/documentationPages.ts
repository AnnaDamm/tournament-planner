import type { Page } from 'puppeteer'
import type { Language } from './pages'
import { defaultWaitMs } from './queries'

const navigationLabels: Record<Language, string> = { de: 'Dokumentation', en: 'Documentation' }

/** A page of the documentation index: where it lives and what the index calls it. */
export type DocumentationEntry = { path: string; title: string }

/** Opens an address of the app in this page and waits until its `<main>` is shown. */
export const goToAppPath = async (page: Page, baseUrl: string, path: string) => {
  await page.goto(new URL(path.replace(/^\//, ''), baseUrl).href, { waitUntil: 'load' })
  await page.waitForSelector('main', { visible: true, timeout: defaultWaitMs })
}

/** The pages listed in the index (the navigation of the documentation) in their order. */
export const readDocumentationIndex = async (
  page: Page,
  language: Language,
): Promise<DocumentationEntry[]> => {
  const selector = `nav[aria-label="${navigationLabels[language]}"] a`
  await page.waitForSelector(selector, { visible: true, timeout: defaultWaitMs })
  return page.$$eval(selector, (links) =>
    links.map((link) => ({
      path: new URL((link as HTMLAnchorElement).href).pathname,
      title: (link.textContent ?? '').trim(),
    })),
  )
}

/** What a documentation page shows. */
export type DocumentationContent = {
  headings: string[]
  summary: string
  /** Titles of sections (and their subsections) that have no text, list or link below them. */
  emptySections: string[]
  /** The target of every link in the article, as written (not resolved). */
  articleLinks: string[]
  /** The index entry marked as the current page. */
  currentEntry: string
}

/** Reads the open documentation page: its headings, summary, empty sections and links. */
export const readDocumentationContent = (page: Page): Promise<DocumentationContent> =>
  page.evaluate(() => {
    const textOf = (element: Element | null) =>
      (element?.textContent ?? '').replaceAll(/\s+/g, ' ').trim()
    const article = document.querySelector('article')
    const headings = [...(article?.querySelectorAll('h1') ?? [])].map(textOf)
    // A section is empty when nothing but its heading has text.
    const isEmpty = (container: Element) => {
      const heading = container.querySelector('h2, h3')
      const own = [...container.children].filter((child) => !child.matches('h2, h3'))
      return textOf(heading) !== '' && own.every((child) => textOf(child) === '')
    }
    const containers = [...(article?.querySelectorAll('section, section > div:has(> h3)') ?? [])]
    const emptyHeadings = containers
      .filter(isEmpty)
      .map((container) => textOf(container.querySelector('h2, h3')))
    return {
      headings,
      summary: textOf(article?.querySelector('h1 + p') ?? null),
      emptySections: emptyHeadings,
      articleLinks: [...(article?.querySelectorAll('a[href]') ?? [])].map(
        (link) => link.getAttribute('href') ?? '',
      ),
      currentEntry: textOf(document.querySelector('nav a[aria-current="page"][href^="/docs/"]')),
    }
  })

/** One version of the version history: its heading and the number of entries per subsection. */
export type DocumentedVersion = { version: string; entryCounts: number[] }

/** The versions of the version history page in page order, with the entries of each subsection. */
export const readDocumentedVersions = (page: Page): Promise<DocumentedVersion[]> =>
  page.$$eval('article section', (sections) =>
    sections.map((section) => ({
      version: (section.querySelector('h2')?.textContent ?? '').trim(),
      entryCounts: [...section.querySelectorAll('h3')].map(
        (heading) => heading.parentElement?.querySelectorAll('li').length ?? 0,
      ),
    })),
  )
