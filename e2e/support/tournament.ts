import type { ElementHandle, Page } from 'puppeteer'
import { openSection } from './navigation'
import { byRole, clickButton, defaultWaitMs, expectText, fillLabelled } from './queries'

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
 * shown. Round 1 is not started yet (see `startRound`); a later round starts by itself when the
 * rounds before it are complete.
 */
export const createRound = async (page: Page) => {
  await openSection(page, 'Runden')
  await clickButton(page, 'Runde erstellen')
  await clickButton(page, 'Paarungen berechnen')
  // Once paired, the round offers "Paarungen neu berechnen" instead.
  await page.waitForSelector(byRole('button', 'Paarungen berechnen'), {
    hidden: true,
    timeout: defaultWaitMs,
  })
}

/** Starts the round that is ready to start on the rounds page. */
export const startRound = async (page: Page) => {
  await clickButton(page, 'Runde starten')
  await page.waitForSelector(byRole('button', 'Runde starten'), {
    hidden: true,
    timeout: defaultWaitMs,
  })
}

// Every match row is a fieldset whose screen-reader legend names both sides
// ("Begegnung 1: Anna gegen Clara, Feld 1, Läuft gerade"). It is the only place that states the
// pairing as one text; the visible names are separate buttons. The legend has no separator
// that names cannot contain, so participant names with ", " or " gegen " are not supported.
const matchDescriptionPattern = String.raw`^Begegnung \d+: (.+?) gegen (.+?)(?:, |$)`

/** The two sides of a match as the rounds page lists them. */
export type MatchSides = { first: string; second: string }

/**
 * The matches of all rounds on the rounds page, in page order, read from the accessible match
 * descriptions. Names containing ", " or " gegen " are not read correctly.
 */
export const getMatches = (page: Page): Promise<MatchSides[]> =>
  page.$$eval(
    'fieldset > legend',
    (legends, pattern: string) =>
      legends.flatMap((legend) => {
        const found = new RegExp(pattern).exec(legend.textContent ?? '')
        return found ? [{ first: found[1], second: found[2] }] : []
      }),
    matchDescriptionPattern,
  )

/**
 * Waits for the match row (the fieldset of one match on the rounds page) of exactly these two
 * sides, found by its legend, and returns it. Groups and brackets list all their rounds at once,
 * so a participant has fields in several matches; a rematch (a later Swiss round) is listed after
 * the first meeting, so the last row is taken.
 */
export const findMatchRow = async (page: Page, sides: MatchSides) => {
  const row = await page.waitForFunction(
    (pattern: string, wanted: MatchSides) => {
      const rows = [...document.querySelectorAll('fieldset > legend')].filter((legend) => {
        const found = new RegExp(pattern).exec(legend.textContent ?? '')
        return found?.[1] === wanted.first && found[2] === wanted.second
      })
      return rows.at(-1)?.parentElement ?? false
    },
    { timeout: defaultWaitMs },
    matchDescriptionPattern,
    sides,
  )
  const element = row.asElement()
  if (!element) {
    throw new Error(`No match ${sides.first} gegen ${sides.second}`)
  }
  return element as ElementHandle<Element>
}

// Replaces the value of the score field with this accessible name (its aria-label) inside the
// match row.
const fillMatchField = async (
  page: Page,
  row: ElementHandle<Element>,
  label: string,
  value: string,
) => {
  const selector = `input[aria-label=${JSON.stringify(label)}]`
  const field = await row.waitForSelector(selector, { visible: true, timeout: defaultWaitMs })
  if (!field) {
    throw new Error(`No field "${label}"`)
  }
  await field.focus()
  await page.keyboard.down('Control')
  await page.keyboard.press('KeyA')
  await page.keyboard.up('Control')
  await page.keyboard.press('Backspace')
  await field.type(value)
}

export type MatchScores = {
  /** The participant on the left of the match row. */
  first: string
  /** The participant on the right of the match row. */
  second: string
  /** Points per set as [first, second], for example [[11, 5]]. */
  sets: [number, number][]
}

/**
 * Types the scores of one match on the rounds page and leaves the fields with Tab, which
 * commits them, without waiting for a result: use it for scores that are not valid. `game` is
 * the sport's word in the field names (`Satz`, `Frame`, `Leg`, `Tore`). The fields are those of
 * the match of exactly these two sides; when they met before, of their latest match, the last
 * one on the page.
 */
export const typeScores = async (
  page: Page,
  { first, second, sets }: MatchScores,
  game = 'Satz',
) => {
  const row = await findMatchRow(page, { first, second })
  for (const [index, [firstPoints, secondPoints]] of sets.entries()) {
    const gameNumber = index + 1
    await fillMatchField(page, row, `${game} ${gameNumber}: ${first}`, String(firstPoints))
    await fillMatchField(page, row, `${game} ${gameNumber}: ${second}`, String(secondPoints))
  }
  // The result is committed when the focus leaves the match.
  await page.keyboard.press('Tab')
}

/**
 * Types the set scores of one match on the rounds page (see `typeScores`) and waits until the
 * match row shows the result: the records of both sides change from "0" to "0 → 1" style once a
 * result exists.
 */
export const fillScores = async (page: Page, scores: MatchScores, game = 'Satz') => {
  const { first, second } = scores
  await typeScores(page, scores, game)
  await page.waitForFunction(
    (pattern: string, sides: MatchSides) => {
      const rows = [...document.querySelectorAll('fieldset > legend')].filter((legend) => {
        const found = new RegExp(pattern).exec(legend.textContent ?? '')
        return found?.[1] === sides.first && found[2] === sides.second
      })
      // The newest match of the pairing: a rematch in a later round is listed after the first.
      const row = rows.at(-1)?.parentElement
      return row instanceof HTMLElement && row.innerText.includes('→')
    },
    { timeout: defaultWaitMs },
    matchDescriptionPattern,
    { first, second },
  )
}
