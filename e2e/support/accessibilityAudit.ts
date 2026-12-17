import type { Page } from 'puppeteer'

/**
 * Checks of the accessibility tree of the page as it is shown right now. Every check returns
 * the problems as short readable texts (the element and what is wrong), so a test asserts that
 * the list is empty and a failure names the elements. Hidden elements (display none,
 * aria-hidden, inert) are skipped, because a screen reader skips them too.
 */

// Everything a keyboard or screen reader user operates, by element or by ARIA role.
const controlSelector = [
  'button',
  'a[href]',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'summary',
  ...[
    'button',
    'link',
    'tab',
    'checkbox',
    'switch',
    'radio',
    'textbox',
    'combobox',
    'menuitem',
  ].map((role) => `[role="${role}"]`),
  ...['searchbox', 'slider', 'spinbutton', 'option'].map((role) => `[role="${role}"]`),
].join(', ')

/**
 * Buttons, links, inputs, selects, textareas and elements with a control role whose accessible
 * name is empty: no `aria-labelledby`, `aria-label`, associated `<label>`, text content, image
 * `alt`, button `value` or `title`. A `placeholder` is not a name.
 */
export const findUnnamedControls = (page: Page): Promise<string[]> =>
  page.evaluate((selector: string) => {
    const isHidden = (element: Element) =>
      !element.checkVisibility({ visibilityProperty: true }) ||
      element.closest('[aria-hidden="true"], [inert]') !== null
    const isButtonInput = (element: Element) =>
      element instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(element.type)
    const isFormField = (element: Element) =>
      (element instanceof HTMLInputElement && !isButtonInput(element)) ||
      element instanceof HTMLSelectElement ||
      element instanceof HTMLTextAreaElement
    // The text a screen reader reads for a node: aria-label, image alt and text, not hidden parts.
    const readText = (node: Node): string => {
      if (node instanceof Text) {
        return node.data
      }
      if (!(node instanceof Element) || node.getAttribute('aria-hidden') === 'true') {
        return ''
      }
      if (!node.checkVisibility()) {
        return ''
      }
      const label = node.getAttribute('aria-label')?.trim()
      if (label) {
        return label
      }
      if (node instanceof HTMLImageElement) {
        return node.alt
      }
      if (isButtonInput(node)) {
        return (node as HTMLInputElement).value
      }
      if (isFormField(node)) {
        return ''
      }
      return [...node.childNodes].map(readText).join(' ')
    }
    const referencedText = (ids: string) =>
      ids
        .split(/\s+/)
        .map((id) => document.getElementById(id))
        .map((target) => (target ? readText(target) : ''))
        .join(' ')
    const labelText = (element: Element) => {
      const labels = 'labels' in element ? [...((element.labels as NodeListOf<Element>) ?? [])] : []
      return labels.map(readText).join(' ')
    }
    const nameOf = (element: Element) => {
      const labelledBy = element.getAttribute('aria-labelledby')
      const sources = [
        labelledBy ? referencedText(labelledBy) : '',
        element.getAttribute('aria-label') ?? '',
        labelText(element),
        isFormField(element) ? '' : readText(element),
        isButtonInput(element) ? (element as HTMLInputElement).value : '',
        element.getAttribute('title') ?? '',
      ]
      return sources.map((source) => source.trim()).find((source) => source !== '') ?? ''
    }
    return [...document.querySelectorAll(selector)]
      .filter((element) => !isHidden(element) && nameOf(element) === '')
      .map((element) => `no accessible name: ${element.outerHTML.slice(0, 160)}`)
  }, controlSelector)

/** Ids that more than one element of the page has. */
export const findDuplicateIds = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const counts = new Map<string, number>()
    for (const element of document.querySelectorAll('[id]')) {
      counts.set(element.id, (counts.get(element.id) ?? 0) + 1)
    }
    return [...counts]
      .filter(([, count]) => count > 1)
      .map(([id, count]) => `id "${id}" is used ${count} times`)
  })

// ARIA attributes whose value lists the ids of other elements.
const referenceAttributes = [
  'aria-labelledby',
  'aria-describedby',
  'aria-owns',
  'aria-activedescendant',
  'aria-errormessage',
  'aria-details',
]

/** ARIA id lists, `<label for>` and `aria-controls` of a control that is not collapsed. */
const findBrokenIdReferences = (page: Page): Promise<string[]> =>
  page.evaluate((attributes: string[]) => {
    const problems: string[] = []
    const missing = (value: string) =>
      value.split(/\s+/).filter((id) => id !== '' && !document.getElementById(id))
    for (const attribute of [...attributes, 'for', 'aria-controls']) {
      for (const element of document.querySelectorAll(`[${attribute}]`)) {
        const lost = missing(element.getAttribute(attribute) ?? '')
        const isCollapsed = element.getAttribute('aria-expanded') === 'false'
        if (lost.length > 0 && !(attribute === 'aria-controls' && isCollapsed)) {
          problems.push(
            `${attribute} points to missing id ${lost.join(', ')}: ${element.outerHTML.slice(0, 100)}`,
          )
        }
      }
    }
    return problems
  }, referenceAttributes)

/** Links to an anchor (`#id`) of the page that does not exist. */
const findBrokenAnchors = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[href^="#"]')]
      .map((link) => link.getAttribute('href')?.slice(1) ?? '')
      .filter((anchor) => anchor !== '' && !document.getElementById(anchor))
      .map((anchor) => `link to a missing anchor #${anchor}`),
  )

/**
 * References that point nowhere: ARIA id lists (`aria-labelledby`, `aria-describedby` and
 * the like), `<label for>`, `aria-controls` of a control that is not collapsed, and links to
 * an anchor (`#id`) of the page that does not exist.
 */
export const findBrokenReferences = async (page: Page): Promise<string[]> => [
  ...(await findBrokenIdReferences(page)),
  ...(await findBrokenAnchors(page)),
]

/**
 * Visible labels that belong to no form field, and visible images, canvases and icons that a
 * screen reader would meet without a text: `<img>` without `alt`, `<canvas>` or `<svg>` that
 * is neither hidden from assistive technology nor named.
 */
export const findLabelAndImageProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const isHidden = (element: Element) =>
      !element.checkVisibility({ visibilityProperty: true }) ||
      element.closest('[aria-hidden="true"], [inert]') !== null
    const problems: string[] = []
    for (const label of document.querySelectorAll('label')) {
      if (!isHidden(label) && label.control === null) {
        problems.push(`label without a field: ${label.outerHTML.slice(0, 100)}`)
      }
    }
    for (const image of document.querySelectorAll('img:not([alt])')) {
      problems.push(`image without alt: ${image.outerHTML.slice(0, 100)}`)
    }
    const hasName = (element: Element) =>
      (element.getAttribute('aria-label') ?? '').trim() !== '' ||
      element.hasAttribute('aria-labelledby') ||
      element.querySelector('title') !== null
    for (const graphic of document.querySelectorAll('canvas, svg, [role="img"]')) {
      if (!isHidden(graphic) && !hasName(graphic)) {
        problems.push(
          `graphic that is neither named nor aria-hidden: ${graphic.outerHTML.slice(0, 100)}`,
        )
      }
    }
    return problems
  })

/**
 * Structure problems: not exactly one `<main>`, several visible `<nav>` elements with the same
 * name, tables and open dialogs without a name.
 */
export const findLandmarkProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const isHidden = (element: Element) =>
      !element.checkVisibility({ visibilityProperty: true }) ||
      element.closest('[aria-hidden="true"], [inert]') !== null
    const problems: string[] = []
    const mains = [...document.querySelectorAll('main, [role="main"]')].filter(
      (element) => !isHidden(element),
    )
    if (mains.length !== 1) {
      problems.push(`${mains.length} main landmarks instead of 1`)
    }
    const navNames = [...document.querySelectorAll('nav')]
      .filter((element) => !isHidden(element))
      .map((element) => element.getAttribute('aria-label') ?? '')
    navNames.forEach((name, index) => {
      if (navNames.indexOf(name) !== index) {
        problems.push(`two navigations are both named "${name}"`)
      }
    })
    const nameOfElement = (element: Element) =>
      (element.getAttribute('aria-label') ?? '') + (element.getAttribute('aria-labelledby') ?? '')
    for (const table of document.querySelectorAll('table')) {
      if (!isHidden(table) && !table.caption && nameOfElement(table) === '') {
        problems.push(`table without a name: ${table.outerHTML.slice(0, 100)}`)
      }
    }
    for (const dialog of document.querySelectorAll('dialog[open]')) {
      if (nameOfElement(dialog) === '') {
        problems.push(`dialog without a name: ${dialog.outerHTML.slice(0, 100)}`)
      }
    }
    return problems
  })

/**
 * The visible headings in page order as "h2 Title" texts and the problems with them: not exactly
 * one `<h1>`, a first heading that is not the `<h1>`, an empty heading, or a level that skips one
 * (an `<h4>` right after an `<h2>`).
 */
export const findHeadingProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const isHidden = (element: Element) =>
      !element.checkVisibility({ visibilityProperty: true }) ||
      element.closest('[aria-hidden="true"], [inert]') !== null
    const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')]
      .filter((element) => !isHidden(element))
      .map((element) => ({
        level: Number(element.tagName.slice(1)),
        text: (element.textContent ?? '').replaceAll(/\s+/g, ' ').trim(),
      }))
    const outline = headings.map(({ level, text }) => `h${level} ${text}`).join(' | ')
    const problems: string[] = []
    const h1Count = headings.filter(({ level }) => level === 1).length
    if (h1Count !== 1) {
      problems.push(`${h1Count} h1 headings instead of 1: ${outline}`)
    }
    headings.forEach(({ level, text }, index) => {
      const previous = headings[index - 1]?.level ?? 0
      if (text === '') {
        problems.push(`empty h${level}: ${outline}`)
      }
      if (level > previous + 1) {
        problems.push(`h${level} "${text}" follows h${previous}: ${outline}`)
      }
    })
    return problems
  })

/** All checks of this file for the page as it is shown now; empty when there is nothing to fix. */
export const auditAccessibility = async (page: Page): Promise<Record<string, string[]>> => {
  const results = {
    unnamedControls: await findUnnamedControls(page),
    duplicateIds: await findDuplicateIds(page),
    brokenReferences: await findBrokenReferences(page),
    labelsAndImages: await findLabelAndImageProblems(page),
    landmarks: await findLandmarkProblems(page),
    headings: await findHeadingProblems(page),
  }
  return Object.fromEntries(Object.entries(results).filter(([, problems]) => problems.length > 0))
}
