import type { ElementHandle, Locator, Page } from 'puppeteer'

/** How long the query helpers wait for an element or text by default. */
export const defaultWaitMs = 10_000

// Puppeteer's ARIA query: the computed accessible name and role, as a screen reader sees them.
// Inside quotes only the quote itself and the backslash need escaping.
const quote = (value: string) => `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`

/** A selector for an element by its exact accessible name and, optionally, its ARIA role. */
export const byRole = (role: string, name: string) =>
  `::-p-aria([name=${quote(name)}][role=${quote(role)}])`

/** A selector for an element by its exact accessible name (label, aria-label or content). */
export const byName = (name: string) => `::-p-aria(${quote(name)})`

/** A locator for a button with this exact accessible name. */
export const button = (page: Page, name: string): Locator<Element> =>
  page.locator(byRole('button', name)).setTimeout(defaultWaitMs)

/**
 * Clicks the button with this exact accessible name, once it is visible, enabled and stable.
 * Icon-only buttons are found by their `aria-label`.
 */
export const clickButton = async (page: Page, name: string) => {
  await button(page, name).click()
}

/** Clicks the link with this exact accessible name (for example a navigation entry). */
export const clickLink = async (page: Page, name: string) => {
  await page.locator(byRole('link', name)).setTimeout(defaultWaitMs).click()
}

// Puppeteer's fill sets values of 100 characters and more directly instead of typing them,
// which React does not notice, so longer texts are typed key by key.
const longTextLength = 100

/**
 * Replaces the value of the form control labelled `label` (a `<label>`, `aria-label` or
 * `aria-labelledby`) with `value`, as typed input, also for long texts.
 */
export const fillLabelled = async (page: Page, label: string, value: string) => {
  const field = page.locator(byName(label)).setTimeout(defaultWaitMs)
  if (value.length < longTextLength) {
    await field.fill(value)
    return
  }
  await field.fill('')
  const handle = await field.waitHandle()
  await handle.type(value)
}

/**
 * The name of the element that has the keyboard focus: its `aria-label`, else its text, so a
 * test can assert where the focus lands after a dialog closes.
 */
export const getFocusedName = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const focused = document.activeElement
    return focused?.getAttribute('aria-label') ?? (focused?.textContent ?? '').trim()
  })

/** The visible text of the page's `<main>` element, or of the body when there is none. */
export const getMainText = (page: Page): Promise<string> =>
  page.evaluate(() => (document.querySelector('main') ?? document.body).innerText)

/**
 * The visible cell texts of every body row of the first table on the page (or of the table
 * matched by `tableSelector`), one array per row.
 */
export const getTableRows = (page: Page, tableSelector = 'table'): Promise<string[][]> =>
  page.$eval(tableSelector, (table) =>
    [...table.querySelectorAll('tbody tr')].map((row) =>
      [...row.querySelectorAll('td, th')].map((cell) => (cell as HTMLElement).innerText.trim()),
    ),
  )

/** The visible text of the whole page, including dialogs and the header. */
export const getPageText = (page: Page): Promise<string> =>
  page.evaluate(() => document.body.innerText)

type TextQuery = { source: string; flags: string; isLiteral: boolean }

const toTextQuery = (text: string | RegExp): TextQuery =>
  typeof text === 'string'
    ? { source: text, flags: '', isLiteral: true }
    : { source: text.source, flags: text.flags, isLiteral: false }

/**
 * Waits until `text` (a substring, or a pattern) is visible anywhere on the page. Hidden
 * elements do not count, because `innerText` skips them.
 */
export const waitForText = async (page: Page, text: string | RegExp, timeout = defaultWaitMs) => {
  await page.waitForFunction(
    ({ source, flags, isLiteral }: TextQuery) => {
      const visible = document.body.innerText
      return isLiteral ? visible.includes(source) : new RegExp(source, flags).test(visible)
    },
    { timeout },
    toTextQuery(text),
  )
}

/**
 * Like `waitForText`, but fails with the page's visible text in the message, which makes a
 * failed assertion readable without a screenshot.
 */
export const expectText = async (page: Page, text: string | RegExp, timeout = defaultWaitMs) => {
  try {
    await waitForText(page, text, timeout)
  } catch {
    const visible = await getPageText(page)
    throw new Error(`Expected to see ${String(text)} on the page. Visible text:\n${visible}`)
  }
}

/** Fails when `text` is visible on the page right now. */
export const expectNoText = async (page: Page, text: string) => {
  const visible = await getPageText(page)
  if (visible.includes(text)) {
    throw new Error(`Expected not to see "${text}" on the page. Visible text:\n${visible}`)
  }
}

/** Waits for a visible button whose accessible name starts with `prefix` and returns it. */
export const findButtonByPrefix = async (
  page: Page,
  prefix: string,
): Promise<ElementHandle<Element>> => {
  const handle = await page.waitForSelector(`button[aria-label^=${JSON.stringify(prefix)}]`, {
    timeout: defaultWaitMs,
    visible: true,
  })
  if (!handle) {
    throw new Error(`No button named "${prefix}…"`)
  }
  return handle
}

/** Waits for an element with this accessible name (and optional role) and returns it. */
export const findByName = async (
  page: Page,
  name: string,
  role?: string,
): Promise<ElementHandle<Element>> => {
  const selector = role ? byRole(role, name) : byName(name)
  const handle = await page.waitForSelector(selector, { timeout: defaultWaitMs, visible: true })
  if (!handle) {
    throw new Error(`No element named "${name}"`)
  }
  return handle
}

/**
 * Calls `read` again every 50 ms until its result equals `expected` (compared as JSON) or the
 * default wait is over, and returns the last result. Assert on the result, so a failure shows the
 * expected and the last read value.
 */
export const waitUntilEqual = async <T>(read: () => Promise<T>, expected: T): Promise<T> => {
  const wanted = JSON.stringify(expected)
  const deadline = Date.now() + defaultWaitMs
  let shown = await read()
  while (JSON.stringify(shown) !== wanted && Date.now() < deadline) {
    await new Promise((resolveWait) => setTimeout(resolveWait, 50))
    shown = await read()
  }
  return shown
}
