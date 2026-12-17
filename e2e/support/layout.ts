import type { Page } from 'puppeteer'

/** The widths of the layout checks: small phones, a phone, a tablet and a desktop window. */
export const layoutWidths = [320, 360, 390, 768, 1280]

/**
 * Sets the window width the way a phone has it (touch screen, mobile viewport) below the
 * desktop width, so the app switches to its compact layout.
 */
export const setWidth = (page: Page, width: number) =>
  page.setViewport({
    width,
    height: width >= 1280 ? 900 : 844,
    isMobile: width < 1280,
    hasTouch: width < 1280,
  })

/**
 * The controls of the header that stick out of the window or lie on top of each other, as texts.
 * Only controls that are shown count.
 */
export const findHeaderCollisions = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const controls = [...document.querySelectorAll('header a[href], header button')]
      .filter((element) => element.checkVisibility({ visibilityProperty: true }))
      .map((element) => ({
        name: element.getAttribute('aria-label') ?? (element.textContent ?? '').trim(),
        box: element.getBoundingClientRect(),
      }))
      .filter(({ box }) => box.width > 0 && box.height > 0)
    const width = document.documentElement.clientWidth
    const problems = controls
      .filter(({ box }) => box.left < -0.5 || box.right > width + 0.5)
      .map(({ name }) => `"${name}" sticks out of the window`)
    controls.forEach((first, index) => {
      for (const second of controls.slice(index + 1)) {
        const overlapWidth =
          Math.min(first.box.right, second.box.right) - Math.max(first.box.left, second.box.left)
        const overlapHeight =
          Math.min(first.box.bottom, second.box.bottom) - Math.max(first.box.top, second.box.top)
        if (overlapWidth > 1 && overlapHeight > 1) {
          problems.push(`"${first.name}" and "${second.name}" overlap`)
        }
      }
    })
    return problems
  })

/** The names of the header controls that are shown, in page order. */
export const readVisibleHeaderControls = (page: Page): Promise<string[]> =>
  page.$$eval('header a[href], header button', (elements) =>
    elements
      .filter((element) => element.checkVisibility({ visibilityProperty: true }))
      .map((element) => element.getAttribute('aria-label') ?? (element.textContent ?? '').trim()),
  )
