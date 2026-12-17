import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { countTabStops, readFocus, tabThrough } from './support/keyboard'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { createTournament, openLibrary } from './support/library'
import {
  clickButton,
  defaultWaitMs,
  expectText,
  findByName,
  getFocusedName,
} from './support/queries'
import { scenarios } from './support/scenarios'
import { toJsonFile } from './support/backup'
import { changeSettings, openSettings, setSettingChecked } from './support/settings'
import { uploadFile } from './support/uploads'
import { addParticipants, createRound, getMatches } from './support/tournament'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const [swissRound, , , teamTournament] = scenarios

/** A control that opens a dialog, on a page of the navigation (or on every page). */
type Opener = { name: string; section?: string }

const dialogOpen = 'dialog[open]'

const countOpenDialogs = (page: Page) =>
  page.evaluate((selector: string) => document.querySelectorAll(selector).length, dialogOpen)

const waitForOpenDialogs = (page: Page, count: number) =>
  page.waitForFunction(
    (selector: string, wanted: number) => document.querySelectorAll(selector).length === wanted,
    { timeout: defaultWaitMs },
    dialogOpen,
    count,
  )

const isOpener = (page: Page, opener: ElementHandleLike) =>
  // A list that re-renders while the dialog is open has a new element with the same name.
  page.evaluate((element) => {
    const focused = document.activeElement
    const label = element.getAttribute('aria-label')
    return focused === element || (label !== null && focused?.getAttribute('aria-label') === label)
  }, opener)

type ElementHandleLike = Awaited<ReturnType<typeof findByName>>

/**
 * Opens the dialog of this control with the keyboard and checks what a keyboard user needs: the
 * focus moves into the dialog and stays there while tabbing both ways, Escape closes the dialog,
 * and the focus is back on the control. Returns what is wrong, in words.
 */
const checkDialog = async (page: Page, { name, section }: Opener) => {
  const problems: string[] = []
  if (section) {
    await openSection(page, section)
  }
  const control = await findByName(page, name)
  const dialogsBefore = await countOpenDialogs(page)
  await control.focus()
  await page.keyboard.press('Enter')
  await waitForOpenDialogs(page, dialogsBefore + 1)

  if (!(await readFocus(page)).inDialog) {
    problems.push('the focus does not move into the dialog')
  }
  const stops = await countTabStops(page, dialogOpen)
  for (const backwards of [false, true]) {
    const visited = await tabThrough(page, stops + 2, backwards)
    // After the last control the focus passes the browser's own controls, which show as the page.
    if (visited.some((focus) => !focus.inDialog && !focus.isDocument)) {
      problems.push(`the focus leaves the dialog tabbing ${backwards ? 'backwards' : 'forwards'}`)
    }
  }

  await page.keyboard.press('Escape')
  await waitForOpenDialogs(page, dialogsBefore)
  // A route that closes its dialog may hand the focus back a frame later; a page without any
  // focused element at all means it was lost.
  await page
    .waitForFunction(() => document.activeElement !== document.body, { timeout: defaultWaitMs })
    .catch(() => undefined)
  if (!(await isOpener(page, control))) {
    problems.push(
      `the focus does not return to the control, it is on ${(await readFocus(page)).description}`,
    )
  }
  return problems
}

const checkAll = async (page: Page, openers: Opener[]) => {
  const problems: Record<string, string[]> = {}
  for (const opener of openers) {
    const found = await checkDialog(page, opener)
    if (found.length > 0) {
      problems[opener.name] = found
    }
  }
  return problems
}

describe('dialogs and the keyboard', () => {
  it('open with Enter, keep the focus inside, close with Escape and give the focus back', async () => {
    const page = await openOrganiser(session.context, session.host)
    await swissRound.setUp(page)
    await openSection(page, 'Runden')
    const [match] = await getMatches(page)
    const sides = `${match?.first} gegen ${match?.second}`

    const problems = await checkAll(page, [
      { name: 'Spieler hinzufügen', section: 'Tabelle' },
      { name: 'Anna' },
      { name: 'Nachricht an Anna senden' },
      { name: 'Benachrichtigungen' },
      { name: 'Turniereinstellungen' },
      { name: 'Rundeneinstellungen', section: 'Runden' },
      { name: `Spieler vergleichen: ${sides}` },
      { name: `Spieleinstellungen: ${sides}` },
      { name: `Noch keine Meldung: Meldungen zu ${sides}` },
      { name: `Nachricht an ${sides} senden` },
      { name: 'QR-Codes präsentieren', section: 'Registrierung' },
      { name: 'QR-Code zeigen für Anna' },
      { name: 'Tourny umbenennen', section: 'Turniere' },
      { name: 'Tourny löschen' },
    ])

    expect(problems).toEqual({})
  })

  it('open the confirmation of deleting everything from the settings', async () => {
    const page = await openOrganiser(session.context, session.host)
    await findByName(page, 'Turniereinstellungen').then((link) => link.click())
    await page.waitForSelector('#participant-type', { visible: true })

    const problems = await checkAll(page, [{ name: 'Alles löschen' }])

    expect(problems).toEqual({})
  })

  it('open the settings of a tournament that is not open and return to its button', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openLibrary(page)
    await createTournament(page, 'Zweites')
    await expectText(page, '„Zweites“ angelegt.')

    const problems = await checkAll(page, [{ name: 'Einstellungen von Tourny öffnen' }])

    expect(problems).toEqual({})
  })

  it('open the question about players who are not checked in when the round starts', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara'])
    await changeSettings(page, () => setSettingChecked(page, '#check-in-before-start', true))
    await openSection(page, 'Tabelle')
    await clickButton(page, 'Anwesend: Anna')
    await createRound(page)

    const problems = await checkAll(page, [{ name: 'Runde starten' }])

    expect(problems).toEqual({})
  })

  it('open for the members of a team', async () => {
    const page = await openOrganiser(session.context, session.host)
    await teamTournament.setUp(page)

    const problems = await checkAll(page, [
      { name: 'Mitglieder bearbeiten: Nordlichter', section: 'Tabelle' },
    ])

    expect(problems).toEqual({})
  })
})

describe('the question how to import a file', () => {
  const importQuestion = 'dialog[aria-labelledby="import-confirm-title"]'

  /** The focus is inside the question itself, not only inside the settings dialog around it. */
  const isFocusInQuestion = (page: Page) =>
    page.evaluate(
      (selector: string) => document.activeElement?.closest(selector) != null,
      importQuestion,
    )

  it('keeps the focus inside, closes with Escape and returns the focus to the import button', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    const file = toJsonFile('import.json', {
      version: 1,
      tournamentName: 'Import',
      participantType: 'players',
      courtCount: 2,
      defaultWinningGames: 2,
      defaultSetPoints: 11,
      expectedDurationMinutes: 20,
      breakBetweenMatchesMinutes: 5,
      scheduledStart: '',
      players: [],
      rounds: [],
    })

    await uploadFile(page, () => clickButton(page, 'JSON importieren'), file)
    await page.waitForSelector(`${importQuestion}[open]`, { timeout: defaultWaitMs })

    expect(await isFocusInQuestion(page)).toBe(true)
    const stops = await countTabStops(page, importQuestion)
    for (const backwards of [false, true]) {
      for (let press = 0; press < stops + 2; press += 1) {
        const [focus] = await tabThrough(page, 1, backwards)
        // After the last control the focus passes the browser's own controls, which show as the page.
        const isAllowed = focus?.isDocument || (await isFocusInQuestion(page))
        expect(isAllowed).toBe(true)
      }
    }

    await page.keyboard.press('Escape')

    await page.waitForSelector('#import-confirm-title', { hidden: true, timeout: defaultWaitMs })
    expect(await getFocusedName(page)).toBe('JSON importieren')
  })
})
