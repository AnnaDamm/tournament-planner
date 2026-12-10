import type { Page } from 'puppeteer'
import { openSection } from './navigation'
import { button, byRole, clickButton, defaultWaitMs, expectText, fillLabelled } from './queries'

/**
 * Adds participants on the table page through the "Spieler hinzufügen" dialog and waits until
 * every name is shown. Works for a tournament of single players (the default).
 */
export const addParticipants = async (page: Page, names: string[]) => {
  await openSection(page, 'Tabelle')
  await clickButton(page, 'Spieler hinzufügen')
  await fillLabelled(page, 'Spielernamen', names.join('\n'))
  await clickButton(page, 'Hinzufügen')
  await page.waitForSelector('dialog[open]', { hidden: true, timeout: defaultWaitMs })
  for (const name of names) {
    await expectText(page, name)
  }
}

/**
 * Creates the next round on the rounds page and computes its pairings, so the matches are
 * shown. The round is not started yet; see `startRound`.
 */
export const createRound = async (page: Page) => {
  await openSection(page, 'Runden')
  await clickButton(page, 'Runde erstellen')
  await clickButton(page, 'Paarungen berechnen')
  await button(page, 'Runde starten').wait()
}

/** Starts the round that is ready to start on the rounds page. */
export const startRound = async (page: Page) => {
  await clickButton(page, 'Runde starten')
  await page.waitForSelector(byRole('button', 'Runde starten'), {
    hidden: true,
    timeout: defaultWaitMs,
  })
}

/** The two sides of a match as the rounds page lists them. */
export type MatchSides = { first: string; second: string }

/**
 * The matches of all rounds on the rounds page, in page order, read from the accessible match
 * descriptions ("Begegnung 1: Anna gegen Clara, Feld 1, …").
 */
export const getMatches = (page: Page): Promise<MatchSides[]> =>
  // Every match row is a fieldset whose screen-reader legend names both sides. It is the only
  // place that states the pairing as one text; the visible names are separate buttons.
  page.$$eval('fieldset > legend', (legends) =>
    legends.flatMap((legend) => {
      const found = /^Begegnung \d+: (.+?) gegen (.+?)(?:,|$)/.exec(legend.textContent ?? '')
      return found ? [{ first: found[1], second: found[2] }] : []
    }),
  )

export type MatchScores = {
  /** The participant on the left of the match row. */
  first: string
  /** The participant on the right of the match row. */
  second: string
  /** Points per set as [first, second], for example [[11, 5]]. */
  sets: [number, number][]
}

/**
 * Types the set scores of one match on the rounds page, leaves the fields (which commits the
 * result) and waits until the match row shows the result: the records of both sides change from
 * "0" to "0 → 1" style once a result exists.
 */
export const fillScores = async (page: Page, { first, second, sets }: MatchScores) => {
  for (const [index, [firstPoints, secondPoints]] of sets.entries()) {
    const setNumber = index + 1
    await fillLabelled(page, `Satz ${setNumber}: ${first}`, String(firstPoints))
    await fillLabelled(page, `Satz ${setNumber}: ${second}`, String(secondPoints))
  }
  // The result is committed when the focus leaves the match.
  await page.keyboard.press('Tab')
  await page.waitForFunction(
    (description: string) => {
      const legends = [...document.querySelectorAll('fieldset > legend')]
      const legend = legends.find((item) => (item.textContent ?? '').includes(description))
      const row = legend?.parentElement
      return row instanceof HTMLElement && row.innerText.includes('→')
    },
    { timeout: defaultWaitMs },
    `: ${first} gegen ${second}`,
  )
}
