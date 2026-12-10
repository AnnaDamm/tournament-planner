import type { Page } from 'puppeteer'
import { defaultWaitMs } from './queries'

/**
 * Opens a section of the organiser's app through the tournament navigation, for example
 * `'Tabelle'`, `'Runden'` or `'Registrierung'`, and waits until it is the current page. The
 * link text may carry more, such as the round counter (`Runden 1 / 2`), so only its start is
 * compared.
 */
export const openSection = async (page: Page, name: string) => {
  await page.waitForSelector('main nav a', { timeout: defaultWaitMs })
  const links = await page.$$('main nav a')
  const texts = await Promise.all(
    links.map((link) => link.evaluate((anchor) => anchor.textContent)),
  )
  const index = texts.findIndex((text) => (text ?? '').trim().startsWith(name))
  const link = links.at(index)
  if (index < 0 || !link) {
    throw new Error(`No navigation link "${name}" among: ${texts.join(', ')}`)
  }
  await link.click()
  await page.waitForFunction(
    (wanted: string) => {
      const current = document.querySelector('main nav a[aria-current="page"]')
      return (current?.textContent ?? '').trim().startsWith(wanted)
    },
    { timeout: defaultWaitMs },
    name,
  )
}
