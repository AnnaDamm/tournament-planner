import type { Page, SerializedAXNode } from 'puppeteer'
import { openSection } from './navigation'
import { button, byName, byRole, clickButton, defaultWaitMs } from './queries'

/**
 * Creates the next round on the rounds page without computing its pairings and waits until the
 * round offers "Paarungen berechnen".
 */
export const createEmptyRound = async (page: Page) => {
  await openSection(page, 'Runden')
  await clickButton(page, 'Runde erstellen')
  await button(page, 'Paarungen berechnen').wait()
}

/**
 * The accessible names of all round sections on the rounds page, top to bottom, for example
 * `RUNDE 1` (their headings name them).
 */
export const getRoundNames = (page: Page): Promise<string[]> =>
  page.$$eval('main section[aria-labelledby]', (sections) =>
    sections.map((section) => {
      const heading = document.getElementById(section.getAttribute('aria-labelledby') ?? '')
      return (heading?.textContent ?? '').replaceAll(/\s+/g, ' ').trim()
    }),
  )

/**
 * The full screen-reader descriptions of every match on the rounds page, in page order, for
 * example `Begegnung 1: Anna gegen Clara, Feld 1, Läuft gerade`.
 */
export const getMatchDescriptions = (page: Page): Promise<string[]> =>
  page.$$eval('fieldset > legend', (legends) =>
    legends
      .map((legend) => (legend.textContent ?? '').replaceAll(/\s+/g, ' ').trim())
      .filter((text) => text.startsWith('Begegnung ')),
  )

/**
 * The names of the participants with a bye, one per round that has one, in page order: the
 * buttons whose accessible name starts with "Freilos: ".
 */
export const getByeNames = async (page: Page): Promise<string[]> => {
  const tree = await page.accessibility.snapshot({ interestingOnly: true })
  const prefix = 'Freilos: '
  const names: string[] = []
  const visit = (node: SerializedAXNode | null | undefined) => {
    if (!node) {
      return
    }
    if (node.role === 'button' && node.name?.startsWith(prefix)) {
      names.push(node.name.slice(prefix.length))
    }
    node.children?.forEach(visit)
  }
  visit(tree)
  return names
}

/**
 * Swaps two participants of a round with the keyboard alternative to drag and drop: the move
 * button of the first ("Teilnehmenden verschieben: <name>"), then the one of the second. Uses the
 * first round on the page that lists the first participant as movable.
 */
export const swapParticipants = async (page: Page, first: string, second: string) => {
  const firstName = `Teilnehmenden verschieben: ${first}`
  await clickButton(page, firstName)
  // The chosen button reports itself as pressed; only then do the others become drop targets.
  await page.waitForSelector(`${byRole('button', firstName)}[aria-pressed="true"]`, {
    timeout: defaultWaitMs,
  })
  await clickButton(page, `Teilnehmenden verschieben: ${second}`)
}

/** Opens the "Rundeneinstellungen" of the round at this position (0 is the first round). */
export const openRoundSettings = async (page: Page, roundIndex = 0) => {
  await page.waitForSelector(byRole('button', 'Rundeneinstellungen'), { timeout: defaultWaitMs })
  const buttons = await page.$$(byRole('button', 'Rundeneinstellungen'))
  const settingsButton = buttons.at(roundIndex)
  if (!settingsButton) {
    throw new Error(`There is no round ${roundIndex + 1} with settings`)
  }
  await settingsButton.click()
  await page.waitForSelector(byRole('dialog', 'Rundeneinstellungen'), {
    visible: true,
    timeout: defaultWaitMs,
  })
}

/**
 * Replaces the value of a number field found by its accessible name (or a CSS selector such as
 * `#court-count`) by typing, like a user: select all, delete, type. Leaves the field focused.
 */
export const typeIntoField = async (page: Page, field: string, value: string) => {
  const selector = field.startsWith('#') ? field : byName(field)
  const handle = await page.waitForSelector(selector, { visible: true, timeout: defaultWaitMs })
  if (!handle) {
    throw new Error(`No field ${field}`)
  }
  await handle.click()
  await page.keyboard.down('Control')
  await page.keyboard.press('KeyA')
  await page.keyboard.up('Control')
  await page.keyboard.press('Backspace')
  if (value !== '') {
    await handle.type(value)
  }
}

/** The current value of an input found by its accessible name or a CSS selector. */
export const getFieldValue = async (page: Page, field: string) => {
  const selector = field.startsWith('#') ? field : byName(field)
  const handle = await page.waitForSelector(selector, { timeout: defaultWaitMs })
  if (!handle) {
    throw new Error(`No field ${field}`)
  }
  return handle.evaluate((input) => (input as HTMLInputElement).value)
}

/** The accessible names of the score fields (`Satz 1: Anna`, ...) of the rounds page. */
export const getScoreFieldNames = (page: Page): Promise<string[]> =>
  page.$$eval('main fieldset input[type="number"]', (inputs) =>
    inputs.map((input) => input.getAttribute('aria-label') ?? ''),
  )

/** The texts of all alerts on the page, such as score validation messages. */
export const getAlerts = (page: Page): Promise<string[]> =>
  page.$$eval('[role="alert"]', (alerts) =>
    alerts.map((alert) => (alert.textContent ?? '').trim()).filter(Boolean),
  )

/**
 * The result shown between both sides of a match (its accessible label, such as `2:1` or
 * `1:1, Unentschieden`), or null while it shows "VS". Finds the match by the start of its
 * description, for example `Begegnung 1: Anna gegen Bernd`.
 */
export const getMatchResult = (page: Page, description: string) =>
  page.$$eval(
    'fieldset > legend',
    (legends, wanted: string) => {
      const legend = legends.find((item) => (item.textContent ?? '').startsWith(wanted))
      const labelled = [...(legend?.parentElement?.querySelectorAll('span[aria-label]') ?? [])]
      const score = labelled.find((element) => /^\d/.test(element.getAttribute('aria-label') ?? ''))
      return score?.getAttribute('aria-label') ?? null
    },
    description,
  )

/**
 * Waits until the match whose description starts with `description` (for example
 * `Begegnung 1: Anna gegen Bernd`) shows this result label, or "VS" when `expected` is null.
 */
export const expectMatchResult = async (
  page: Page,
  description: string,
  expected: string | null,
) => {
  try {
    await page.waitForFunction(
      (wanted: string, label: string | null) => {
        const legend = [...document.querySelectorAll('fieldset > legend')].find((item) =>
          (item.textContent ?? '').startsWith(wanted),
        )
        const labelled = [...(legend?.parentElement?.querySelectorAll('span[aria-label]') ?? [])]
        const score = labelled.find((element) =>
          /^\d/.test(element.getAttribute('aria-label') ?? ''),
        )
        return (score?.getAttribute('aria-label') ?? null) === label
      },
      { timeout: defaultWaitMs },
      description,
      expected,
    )
  } catch (error) {
    const shown = await getMatchResult(page, description)
    throw new Error(`Expected ${description} to show ${String(expected)}, saw ${String(shown)}`, {
      cause: error,
    })
  }
}
