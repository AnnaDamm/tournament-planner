import type { ElementHandle, Page } from 'puppeteer'
import { openSection } from './navigation'
import { byRole, clickButton, defaultWaitMs, waitUntilEqual } from './queries'
import { chooseSetting } from './settings'
import { readTable } from './tables'
import { fillScores, type MatchSides } from './tournament'

/** The phase modes of the settings, as the option values of the "Modus" select. */
export type PhaseMode =
  'swiss' | 'singleElimination' | 'doubleElimination' | 'placement' | 'roundRobin'

/**
 * A selector for a field of the phase card with this number (1 is the first phase) in the open
 * phase editor of the rounds page, by the end of its id: for example `phaseField(2, '-entry')` for "Wer startet in
 * dieser Phase" of phase 2 or `phaseField(1, '-config-third')` for "Spiel um Platz 3
 * austragen". Like the other settings fields they are found by id, because their labels also hold
 * long help texts; the ids start with a generated phase id, so only their end is fixed.
 */
export const phaseField = (phaseNumber: number, idSuffix: string) =>
  `#phases-title ~ fieldset:nth-of-type(${phaseNumber}) [id$="${idSuffix}"]`

/** Chooses the mode of the phase with this number in the open phase editor. */
export const choosePhaseMode = async (page: Page, phaseNumber: number, mode: PhaseMode) => {
  await chooseSetting(page, phaseField(phaseNumber, '-mode'), mode)
}

const countPhaseCards = (page: Page) =>
  page.$$eval('#phases-title ~ fieldset', (cards) => cards.length)

/**
 * Adds a phase with "Phase hinzufügen" in the open phase editor and waits until its card is shown.
 * A new phase is a Swiss phase that everyone from the previous phase enters.
 */
export const addPhase = async (page: Page) => {
  const before = await countPhaseCards(page)
  await clickButton(page, 'Phase hinzufügen')
  await page.waitForSelector(phaseField(before + 1, '-mode'), { timeout: defaultWaitMs })
}

/** Opens the rounds page and its phase editor with "Phasen bearbeiten", and waits for the cards. */
export const openPhaseEditor = async (page: Page) => {
  await openSection(page, 'Runden')
  await clickButton(page, 'Phasen bearbeiten')
  await page.waitForSelector('#phases-title ~ fieldset', { timeout: defaultWaitMs })
}

/** Saves the open phase editor with "Phasen speichern" and waits until it is closed again. */
export const savePhases = async (page: Page) => {
  await clickButton(page, 'Phasen speichern')
  await page.waitForSelector(byRole('button', 'Phasen bearbeiten'), { timeout: defaultWaitMs })
}

/**
 * Opens the phase editor of the rounds page, lets `change` edit the phases, and saves them. For
 * example `changePhases(page, () => choosePhaseMode(page, 1, 'singleElimination'))`.
 */
export const changePhases = async (page: Page, change: () => Promise<void>) => {
  await openPhaseEditor(page)
  await change()
  await savePhases(page)
}

/**
 * Opens the rounds page and creates all rounds of the first phase with its start button
 * (`'Gruppen erstellen'`, `'Turnierbaum erstellen'` or `'Platzierungsturnier erstellen'`) and
 * waits until the button is gone. Round 1 is not started yet (see `startRoundNumber`).
 */
export const createFirstPhase = async (page: Page, startLabel: string) => {
  await openSection(page, 'Runden')
  await clickButton(page, startLabel)
  await page.waitForSelector(byRole('button', startLabel), { hidden: true, timeout: defaultWaitMs })
}

/**
 * Waits for the round section of the rounds page whose heading starts with "Runde <number>" in
 * any case (screen readers hear a bracket round as "RUNDE 1 – Viertelfinale") and returns it.
 */
export const findRoundSection = async (
  page: Page,
  roundNumber: number,
): Promise<ElementHandle<Element>> => {
  const handle = await page.waitForFunction(
    (number: number) => {
      const pattern = new RegExp(`^Runde ${number}(?!\\d)`, 'i')
      const sections = [...document.querySelectorAll('main section[aria-labelledby]')]
      const found = sections.find((section) => {
        const heading = document.getElementById(section.getAttribute('aria-labelledby') ?? '')
        return pattern.test((heading?.textContent ?? '').replaceAll(/\s+/g, ' ').trim())
      })
      return found ?? false
    },
    { timeout: defaultWaitMs },
    roundNumber,
  )
  const section = handle.asElement()
  if (!section) {
    throw new Error(`There is no round ${roundNumber}`)
  }
  return section as ElementHandle<Element>
}

/**
 * Starts round `roundNumber` with its "Runde starten" button and waits until the button is gone.
 * Groups and brackets create all their rounds at once and every round that has not started offers
 * the button, so it is pressed in that round only. Later rounds of a phase start by themselves
 * once the rounds before them are complete.
 */
export const startRoundNumber = async (page: Page, roundNumber: number) => {
  const section = await findRoundSection(page, roundNumber)
  // The start button is icon-only; its aria-label is its accessible name.
  const startButton = await section.waitForSelector('button[aria-label="Runde starten"]', {
    timeout: defaultWaitMs,
  })
  await startButton?.click()
  await page.waitForFunction(
    (element: Element) => !element.querySelector('button[aria-label="Runde starten"]'),
    { timeout: defaultWaitMs },
    section,
  )
}

/**
 * Presses "Nächste Phase starten: <name>" below the round list and waits until the button is
 * gone, which means the rounds of that phase exist.
 */
export const startNextPhase = async (page: Page, phaseName: string) => {
  const label = `Nächste Phase starten: ${phaseName}`
  await openSection(page, 'Runden')
  await clickButton(page, label)
  await page.waitForSelector(byRole('button', label), { hidden: true, timeout: defaultWaitMs })
}

/** The phase tabs above the table: their names in order and the selected one. */
export type PhaseTabs = { names: string[]; selected: string | null }

/** Reads the tabs of the "Phase" tab list on the table page. */
export const getPhaseTabs = (page: Page): Promise<PhaseTabs> =>
  page.$eval('[role="tablist"][aria-label="Phase"]', (list) => {
    const tabs = [...list.querySelectorAll('[role="tab"]')]
    const selected = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true')
    return {
      names: tabs.map((tab) => (tab.textContent ?? '').trim()),
      selected: selected ? (selected.textContent ?? '').trim() : null,
    }
  })

/** Selects the phase tab with this name on the table page and waits until it is selected. */
export const selectPhaseTab = async (page: Page, name: string) => {
  await page.locator(byRole('tab', name)).setTimeout(defaultWaitMs).click()
  await page.waitForSelector(`${byRole('tab', name)}[aria-selected="true"]`, {
    timeout: defaultWaitMs,
  })
}

/** Chooses the winner of a match between these two sides; returns one of the two names. */
export type PickWinner = (first: string, second: string) => string

/** A winner picker that lets the participant listed first in `ranking` win every match. */
export const strongerWins =
  (ranking: string[]): PickWinner =>
  (first, second) =>
    ranking.indexOf(first) <= ranking.indexOf(second) ? first : second

// Runs in the page: the matches whose sides are both known (their score fields can be used) and
// that have no result yet (the records of both sides change to "0 → 1" style with a result).
const readOpenMatchesInPage = (pattern: string) =>
  [...document.querySelectorAll('fieldset > legend')].flatMap((legend) => {
    const found = new RegExp(pattern).exec(legend.textContent ?? '')
    const row = legend.parentElement
    if (!found || !row) {
      return []
    }
    const hasResult = row.innerText.includes('→')
    const canEnter = row.querySelector('input:not([disabled])') !== null
    return hasResult || !canEnter ? [] : [{ first: found[1], second: found[2] }]
  })

const openMatchPattern = String.raw`^Begegnung \d+: (.+?) gegen (.+?)(?:, |$)`

/**
 * Plays the open matches of the rounds page one after another until none is left: every match
 * whose sides are both known and that has no result yet is won 11:5 (in one set) by the side
 * `pickWinner` chooses. Brackets fill in later matches as results arrive, so they are played too.
 * Returns the matches in the order they were played.
 */
export const playOpenMatches = async (page: Page, pickWinner: PickWinner) => {
  const played: MatchSides[] = []
  await openSection(page, 'Runden')
  for (let count = 0; count < 100; count += 1) {
    const open = await page.evaluate(readOpenMatchesInPage, openMatchPattern)
    const next = open.at(0)
    if (!next) {
      return played
    }
    const firstWins = pickWinner(next.first, next.second) === next.first
    const points: [number, number] = firstWins ? [11, 5] : [5, 11]
    await fillScores(page, { ...next, sets: [points] })
    played.push(next)
  }
  throw new Error('The rounds page still has open matches after 100 results')
}

const placementsTable = byRole('table', 'Platzierungen der K.-o.-Phase')

/**
 * The placements of the bracket phase shown on the table page (its table is named "Platzierungen
 * der K.-o.-Phase" for every bracket mode), one "place name" text per row, for example "3–4 Clara".
 */
export const readPlacements = async (page: Page) => {
  await page.waitForSelector(placementsTable, { timeout: defaultWaitMs })
  const rows = await readTable(page, placementsTable)
  return rows.map((row) => `${row['platz']} ${row['teilnehmende']}`)
}

/** Waits until the placements of the table page are exactly these "place name" texts. */
export const expectPlacements = async (page: Page, expected: string[]) => {
  const shown = await waitUntilEqual(() => readPlacements(page), expected)
  if (JSON.stringify(shown) !== JSON.stringify(expected)) {
    throw new Error(
      `Expected the placements ${JSON.stringify(expected)}, saw ${JSON.stringify(shown)}`,
    )
  }
}

/** The rows of the table of one group ("Gruppe A") on the table page, keyed by column header. */
export const readGroupTable = async (page: Page, group: string) => {
  const table = byRole('table', `Gruppe ${group}`)
  await page.waitForSelector(table, { timeout: defaultWaitMs })
  return readTable(page, table)
}
