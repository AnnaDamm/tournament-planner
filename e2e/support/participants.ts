import type { Page } from 'puppeteer'
import { openSection } from './navigation'
import { byRole, clickButton, defaultWaitMs, expectText } from './queries'

/**
 * Opens the add dialog on the table page with its button (`'Spieler hinzufügen'` for players,
 * `'Teams hinzufügen'` for teams) and waits until the dialog is open.
 */
export const openAddDialog = async (page: Page, buttonName = 'Spieler hinzufügen') => {
  await openSection(page, 'Tabelle')
  await clickButton(page, buttonName)
  await page.waitForSelector('dialog[open]', { visible: true, timeout: defaultWaitMs })
}

/** Waits until no dialog is open any more. */
export const waitForDialogClosed = async (page: Page) => {
  await page.waitForSelector('dialog[open]', { hidden: true, timeout: defaultWaitMs })
}

// Runs in the page. The participant table is the one captioned "Turnierrangliste"; phases with
// their own standings (bracket, groups) show another table before it. The name is the
// participant's history button (the only button of the cell without an aria-label; seed handle
// and check-in toggle have one) or, in edit mode, the value of the name field. Small labels such
// as "aufgegeben" are not part of it.
const readParticipantNamesInPage = () => {
  const tables = [...document.querySelectorAll<HTMLTableElement>('main table')]
  const table = tables.find((candidate) => candidate.caption?.textContent === 'Turnierrangliste')
  const rows = [...(table?.querySelectorAll('tbody tr') ?? [])]
  return rows.map((row) => {
    const nameCell = row.querySelectorAll('td')[1]
    const nameButton = [...(nameCell?.querySelectorAll('button') ?? [])].find(
      (button) => !button.hasAttribute('aria-label'),
    )
    const nameField = nameCell?.querySelector('input')
    return (nameButton?.textContent ?? nameField?.value ?? '').trim()
  })
}

/** The participant names of the table page, top to bottom. */
export const getParticipantNames = (page: Page): Promise<string[]> =>
  page.evaluate(readParticipantNamesInPage)

/** Waits until the table page lists exactly these participant names in this order. */
export const expectParticipantNames = async (page: Page, names: string[]) => {
  const wanted = JSON.stringify(names)
  const deadline = Date.now() + defaultWaitMs
  let shown = await getParticipantNames(page)
  while (JSON.stringify(shown) !== wanted && Date.now() < deadline) {
    await new Promise((resolveWait) => setTimeout(resolveWait, 50))
    shown = await getParticipantNames(page)
  }
  if (JSON.stringify(shown) !== wanted) {
    throw new Error(`Expected the participants ${names.join(', ')}, but saw ${shown.join(', ')}`)
  }
}

/** Switches the table page to its edit mode ("Bearbeiten"), which shows name and rating fields. */
export const startEditing = async (page: Page) => {
  await clickButton(page, 'Bearbeiten')
  await page.waitForSelector(byRole('button', 'Fertig'), { timeout: defaultWaitMs })
}

/** Leaves the edit mode of the table page with "Fertig". */
export const stopEditing = async (page: Page) => {
  await clickButton(page, 'Fertig')
  await page.waitForSelector(byRole('button', 'Bearbeiten'), { timeout: defaultWaitMs })
}

/**
 * Types a new name into the name field of `name` (edit mode) and confirms it with Enter, then
 * waits until the table shows the new name.
 */
export const renameParticipant = async (page: Page, name: string, newName: string) => {
  await page
    .locator(byRole('textbox', `Name bearbeiten: ${name}`))
    .setTimeout(defaultWaitMs)
    .fill(newName)
  await page.keyboard.press('Enter')
  await page.waitForSelector(byRole('textbox', `Name bearbeiten: ${newName}`), {
    timeout: defaultWaitMs,
  })
}

/**
 * Types `rating` into the rating field of `name` (edit mode) and confirms it with Enter.
 * An empty text clears the rating.
 */
export const enterRating = async (page: Page, name: string, rating: string) => {
  const field = page.locator(byRole('textbox', `Rating: ${name}`)).setTimeout(defaultWaitMs)
  if (rating === '') {
    // Like a user: select the text and delete it.
    await field.click()
    await page.keyboard.down('Control')
    await page.keyboard.press('KeyA')
    await page.keyboard.up('Control')
    await page.keyboard.press('Backspace')
  } else {
    await field.fill(rating)
  }
  await page.keyboard.press('Enter')
}

/** The current value of the rating field of `name` (edit mode). */
export const getRatingField = async (page: Page, name: string) => {
  const field = await page.waitForSelector(byRole('textbox', `Rating: ${name}`), {
    timeout: defaultWaitMs,
  })
  if (!field) {
    throw new Error(`No rating field for ${name}`)
  }
  return field.evaluate((input) => (input as HTMLInputElement).value)
}

/**
 * Whether the element with this accessible name (and role) is marked `aria-disabled` or is
 * disabled. Some buttons stay focusable while blocked, so both states count.
 */
export const isBlocked = async (page: Page, name: string, role = 'button') => {
  const element = await page.waitForSelector(byRole(role, name), { timeout: defaultWaitMs })
  if (!element) {
    throw new Error(`No ${role} "${name}"`)
  }
  return element.evaluate(
    (node) => node.getAttribute('aria-disabled') === 'true' || (node as HTMLButtonElement).disabled,
  )
}

/** The `aria-pressed` state of a toggle button, as `'true'` or `'false'`. */
export const getPressed = async (page: Page, name: string) => {
  const element = await page.waitForSelector(byRole('button', name), { timeout: defaultWaitMs })
  if (!element) {
    throw new Error(`No button "${name}"`)
  }
  return element.evaluate((node) => node.getAttribute('aria-pressed'))
}

/** Waits until the counter "N registriert" of the table page shows `count`. */
export const expectRegisteredCount = async (page: Page, count: number) => {
  await expectText(page, `${count} registriert`)
}
