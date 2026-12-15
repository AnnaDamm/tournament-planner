import type { Page } from 'puppeteer'

/** What has the keyboard focus right now. */
export type FocusInfo = {
  /** The element's accessible label or text, with its tag, for messages. */
  description: string
  /** Nothing but the page itself has the focus. */
  isDocument: boolean
  /** The focus is inside an open modal dialog. */
  inDialog: boolean
  /** The element's id, or an empty text. */
  id: string
  /** The outline or shadow that shows where the focus is, or false when nothing shows it. */
  hasIndicator: boolean
}

/** Reads the focused element: where it is and whether it shows a focus indicator. */
export const readFocus = (page: Page): Promise<FocusInfo> =>
  page.evaluate(() => {
    const element = document.activeElement
    if (!element || element === document.body || element === document.documentElement) {
      return {
        description: 'the page',
        isDocument: true,
        inDialog: false,
        id: '',
        hasIndicator: false,
      }
    }
    const style = getComputedStyle(element)
    const hasOutline =
      style.outlineStyle !== 'none' &&
      Number.parseFloat(style.outlineWidth) > 0 &&
      !/rgba?\(.*,\s*0\)$/.test(style.outlineColor)
    const label = element.getAttribute('aria-label') ?? (element.textContent ?? '').trim()
    return {
      description: `${element.tagName.toLowerCase()} "${label.replaceAll(/\s+/g, ' ').slice(0, 50)}"`,
      isDocument: false,
      inDialog: element.closest('dialog[open]') !== null,
      id: element.id,
      hasIndicator: hasOutline || style.boxShadow !== 'none',
    }
  })

/**
 * The number of elements inside `rootSelector` (the whole page by default) that Tab reaches:
 * visible, enabled, not inert, not tabindex -1.
 */
export const countTabStops = (page: Page, rootSelector = 'body'): Promise<number> =>
  page.evaluate((root: string) => {
    const selector = [
      'a[href]',
      'button',
      'input:not([type="hidden"])',
      'select',
      'textarea',
      'summary',
      '[tabindex]',
    ].join(', ')
    const isTabStop = (element: Element) => {
      const tabIndex = (element as HTMLElement).tabIndex
      const isDisabled = element.matches(':disabled')
      const isVisible = element.checkVisibility({ visibilityProperty: true })
      return tabIndex >= 0 && !isDisabled && isVisible && element.closest('[inert]') === null
    }
    const container = document.querySelector(root)
    return [...(container?.querySelectorAll(selector) ?? [])].filter(isTabStop).length
  }, rootSelector)

/**
 * Presses Tab `count` times (Shift+Tab with `backwards`) and returns the focus after every press,
 * to see where it goes and whether it gets stuck.
 */
export const tabThrough = async (page: Page, count: number, backwards = false) => {
  const visited: FocusInfo[] = []
  if (backwards) {
    await page.keyboard.down('Shift')
  }
  try {
    for (let press = 0; press < count; press += 1) {
      await page.keyboard.press('Tab')
      visited.push(await readFocus(page))
    }
  } finally {
    if (backwards) {
      await page.keyboard.up('Shift')
    }
  }
  return visited
}
