import type { Page } from 'puppeteer'

/** The colour theme of the system, which the app follows without a setting of its own. */
export type ColorScheme = 'light' | 'dark'

/** Switches the system theme the page sees (`prefers-color-scheme`), also while it is open. */
export const emulateColorScheme = (page: Page, scheme: ColorScheme) =>
  page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }])

/** True when the page can be scrolled sideways: something sticks out of the screen. */
export const hasHorizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

/** A text whose colour does not stand out enough from the colour behind it. */
export type LowContrast = {
  text: string
  /** The contrast ratio of text and background (WCAG): 1 is none, 21 is black on white. */
  ratio: number
  color: string
  background: string
}

/**
 * The visible texts of the page that miss the contrast of WCAG AA: 4.5:1, or 3:1 for large text.
 * Texts over images and gradients, disabled controls, screen-reader-only texts and elements that
 * are not fully opaque (fading in, dimmed) are skipped.
 * The result is sorted from the weakest and holds one entry per text and colour pair.
 */
export const findLowContrast = (page: Page): Promise<LowContrast[]> =>
  page.evaluate(() => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    type Rgba = [number, number, number, number]
    // Any CSS colour (rgb, oklch, light-dark results) becomes plain RGBA by drawing it once.
    const toRgba = (css: string): Rgba => {
      if (!context) {
        return [0, 0, 0, 1]
      }
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = css
      context.fillRect(0, 0, 1, 1)
      const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data
      return [red, green, blue, alpha / 255]
    }
    const blend = (top: Rgba, bottom: Rgba): Rgba => {
      const alpha = top[3] + bottom[3] * (1 - top[3])
      const mix = (index: 0 | 1 | 2) =>
        alpha === 0 ? 0 : (top[index] * top[3] + bottom[index] * bottom[3] * (1 - top[3])) / alpha
      return [mix(0), mix(1), mix(2), alpha]
    }
    const luminance = ([red, green, blue]: Rgba) => {
      const linear = (value: number) => {
        const unit = value / 255
        return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
    }
    // The colour behind an element: its ancestors' backgrounds painted over each other, or null
    // when an image or gradient is involved or nothing opaque lies behind.
    const backgroundOf = (element: Element): Rgba | null => {
      const layers: Rgba[] = []
      for (let node: Element | null = element; node; node = node.parentElement) {
        const style = getComputedStyle(node)
        if (style.backgroundImage !== 'none') {
          return null
        }
        const layer = toRgba(style.backgroundColor)
        layers.push(layer)
        if (layer[3] === 1) {
          // The first opaque layer hides everything below it: paint the ones above it.
          const transparent: Rgba = [0, 0, 0, 0]
          return layers.toReversed().reduce((below, above) => blend(above, below), transparent)
        }
      }
      return null
    }
    const opacityOf = (element: Element) => {
      let opacity = 1
      for (let node: Element | null = element; node; node = node.parentElement) {
        opacity *= Number(getComputedStyle(node).opacity)
      }
      return opacity
    }
    const ownText = (element: Element) =>
      [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join(' ')
        .replaceAll(/\s+/g, ' ')
        .trim()
    const isShown = (element: Element) => {
      const { width, height } = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      return width > 1 && height > 1 && style.visibility === 'visible' && style.display !== 'none'
    }
    const isLarge = (style: CSSStyleDeclaration) => {
      const size = Number.parseFloat(style.fontSize)
      return size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
    }
    const findings = new Map<
      string,
      { text: string; ratio: number; color: string; background: string }
    >()
    for (const element of document.body.querySelectorAll('*')) {
      const text = ownText(element)
      const isDisabled = element.closest(':disabled') !== null
      if (!text || isDisabled || !isShown(element)) {
        continue
      }
      const style = getComputedStyle(element)
      const background = backgroundOf(element)
      if (!background) {
        continue
      }
      const opacity = opacityOf(element)
      // Fading elements (tooltips, transitions) have no settled colour yet.
      if (opacity < 1) {
        continue
      }
      const textColor = toRgba(style.color)
      const color = blend(
        [textColor[0], textColor[1], textColor[2], textColor[3] * opacity],
        background,
      )
      const lighter = Math.max(luminance(color), luminance(background))
      const darker = Math.min(luminance(color), luminance(background))
      const ratio = (lighter + 0.05) / (darker + 0.05)
      const needed = isLarge(style) ? 3 : 4.5
      if (ratio < needed) {
        const key = `${text}|${style.color}|${style.backgroundColor}`
        findings.set(key, {
          text: text.slice(0, 60),
          ratio: Math.round(ratio * 100) / 100,
          color: style.color,
          background: style.backgroundColor,
        })
      }
    }
    return [...findings.values()].toSorted((first, second) => first.ratio - second.ratio)
  })
