import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { byRole, clickButton, defaultWaitMs, expectText } from './support/queries'
import { expectMatchResult, getAlerts, getScoreFieldNames, typeIntoField } from './support/rounds'
import { changePhases } from './support/phases'
import { useE2eSession } from './support/session'
import { changeSettings, chooseSetting, openSettings, setSettingChecked } from './support/settings'
import { readTable } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  findMatchRow,
  startRound,
  typeScores,
} from './support/tournament'

const session = useE2eSession()

const match = 'Begegnung 1: Anna gegen Bernd'

const firstPhaseMode = 'fieldset[aria-labelledby^="phase-"] select[id$="-mode"]'

/** Anna against Bernd in a started round 1, after `configure` changed the settings. */
const openMatch = async (configure: (page: Page) => Promise<void>) => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, ['Anna', 'Bernd'])
  await changeSettings(page, () => configure(page))
  await createRound(page)
  await startRound(page)
  return page
}

const chooseSport = (sport: string) => (page: Page) => chooseSetting(page, '#sport', sport)

const expectResult = (page: Page, expected: string | null) =>
  expectMatchResult(page, match, expected)

/** Types the goals of Anna and Bernd and leaves the fields, which commits them. */
const enterGoals = async (page: Page, anna: number, bernd: number) => {
  await typeIntoField(page, 'Tore: Anna', String(anna))
  await typeIntoField(page, 'Tore: Bernd', String(bernd))
  await page.keyboard.press('Tab')
}

const readStandings = async (page: Page) => {
  await openSection(page, 'Tabelle')
  return readTable(page)
}

const rowOf = (rows: Awaited<ReturnType<typeof readTable>>, name: string) =>
  rows.find((row) => row['spieler'] === name)

/**
 * Waits until the button with this accessible name in the match of Anna and Bernd reports
 * `aria-pressed` as `pressed`. Only that match is searched, so a button of the same name
 * elsewhere cannot answer.
 */
const expectPressed = async (page: Page, name: string, pressed: boolean) => {
  const row = await findMatchRow(page, { first: 'Anna', second: 'Bernd' })
  const selector = `button[aria-label=${JSON.stringify(name)}][aria-pressed="${String(pressed)}"]`
  await row.waitForSelector(selector, { timeout: defaultWaitMs })
}

const waitForAlert = async (page: Page, text: string) => {
  await page.waitForFunction(
    (wanted: string) =>
      [...document.querySelectorAll('[role="alert"]')].some(
        (alert) => alert.textContent === wanted,
      ),
    { timeout: defaultWaitMs },
    text,
  )
}

describe('sport presets', () => {
  it('badminton: best of three sets to 15 points', async () => {
    const page = await openMatch(chooseSport('badminton'))

    expect(await getScoreFieldNames(page)).toEqual([
      'Satz 1: Anna',
      'Satz 1: Bernd',
      'Satz 2: Anna',
      'Satz 2: Bernd',
    ])
    await fillScores(page, {
      first: 'Anna',
      second: 'Bernd',
      sets: [
        [15, 11],
        [15, 12],
      ],
    })

    await expectResult(page, '2:0')
    const anna = rowOf(await readStandings(page), 'Anna')
    expect(anna?.['sätze']).toBe('2:0 (+2)')
    expect(anna?.['punkte']).toBe('30:23 (+7)')
  })

  it('volleyball: three sets to win to 25 points', async () => {
    const page = await openMatch(chooseSport('volleyball'))

    expect(await getScoreFieldNames(page)).toHaveLength(6)
    await fillScores(page, {
      first: 'Anna',
      second: 'Bernd',
      sets: [
        [25, 20],
        [23, 25],
        [25, 19],
        [25, 22],
      ],
    })

    await expectResult(page, '3:1')
  })

  it('football: one score line, a draw gives both one table point', async () => {
    const page = await openMatch(chooseSport('football'))

    // One score line: the fields are named without a game number.
    expect(await getScoreFieldNames(page)).toEqual(['Tore: Anna', 'Tore: Bernd'])
    await enterGoals(page, 2, 2)

    await expectResult(page, '2:2, Unentschieden')
    const rows = await readStandings(page)
    expect(rows.map((row) => row['unentsch.'])).toEqual(['1', '1'])
    expect(rows.map((row) => row['tabellenpunkte'])).toEqual(['1', '1'])
  })

  it('football: a win counts three table points', async () => {
    const page = await openMatch(chooseSport('football'))

    await enterGoals(page, 3, 1)

    await expectResult(page, '3:1')
    const rows = await readStandings(page)
    expect(rowOf(rows, 'Anna')?.['tabellenpunkte']).toBe('3')
    expect(rowOf(rows, 'Bernd')?.['tabellenpunkte']).toBe('0')
  })

  it('eSports: each map only selects its winner', async () => {
    const page = await openMatch(chooseSport('esports'))
    const annaMapOne = '1 : 0 – Map 1: Anna gewinnt'

    await clickButton(page, annaMapOne)
    await expectPressed(page, annaMapOne, true)
    await clickButton(page, '0 : 1 – Map 2: Bernd gewinnt')
    await page.waitForSelector(byRole('button', '1 : 0 – Map 3: Anna gewinnt'), {
      timeout: defaultWaitMs,
    })
    await clickButton(page, '1 : 0 – Map 3: Anna gewinnt')

    await expectResult(page, '2:1')
    expect(await getScoreFieldNames(page)).toEqual([])
    const anna = rowOf(await readStandings(page), 'Anna')
    expect(anna?.['maps']).toBe('2:1 (+1)')
  })

  it('eSports: pressing the chosen winner again clears the map', async () => {
    const page = await openMatch(chooseSport('esports'))
    const annaMapOne = '1 : 0 – Map 1: Anna gewinnt'
    await clickButton(page, annaMapOne)
    await expectPressed(page, annaMapOne, true)

    await clickButton(page, annaMapOne)

    await expectPressed(page, annaMapOne, false)
    await expectResult(page, null)
  })

  it('snooker: frames with points, three frames to win', async () => {
    const page = await openMatch(chooseSport('snooker'))

    expect(await getScoreFieldNames(page)).toEqual([
      'Frame 1: Anna',
      'Frame 1: Bernd',
      'Frame 2: Anna',
      'Frame 2: Bernd',
      'Frame 3: Anna',
      'Frame 3: Bernd',
    ])
    await fillScores(
      page,
      {
        first: 'Anna',
        second: 'Bernd',
        sets: [
          [70, 20],
          [64, 30],
          [55, 41],
        ],
      },
      'Frame',
    )

    await expectResult(page, '3:0')
    const anna = rowOf(await readStandings(page), 'Anna')
    expect(anna?.['frames']).toBe('3:0 (+3)')
  })

  it('darts: the side at 0 wins the leg and the points count down from 501', async () => {
    const page = await openMatch(chooseSport('darts'))

    await fillScores(
      page,
      {
        first: 'Anna',
        second: 'Bernd',
        sets: [
          [0, 120],
          [0, 40],
          [0, 301],
        ],
      },
      'Leg',
    )

    await expectResult(page, '3:0')
    const anna = rowOf(await readStandings(page), 'Anna')
    expect(anna?.['legs']).toBe('3:0 (+3)')
    expect(anna?.['punkte']).toBe('1503:1042 (+461)')
  })

  it('darts: explains a leg without exactly one side at 0', async () => {
    const page = await openMatch(chooseSport('darts'))

    await typeScores(page, { first: 'Anna', second: 'Bernd', sets: [[20, 40]] }, 'Leg')

    await waitForAlert(page, 'Leg 1: Genau eine Seite muss bei 0 stehen, um das Leg zu gewinnen.')
    const field = await page.$(byRole('spinbutton', 'Leg 1: Anna'))
    expect(await field?.evaluate((input) => input.getAttribute('aria-invalid'))).toBe('true')
    await expectResult(page, null)
  })

  it('darts: explains decimals and scores above the start score', async () => {
    const page = await openMatch(chooseSport('darts'))

    await typeScores(page, { first: 'Anna', second: 'Bernd', sets: [[0, 12.5]] }, 'Leg')
    await waitForAlert(page, 'Leg 1: Bitte ganze Zahlen ab 0 eingeben.')

    await typeIntoField(page, 'Leg 1: Bernd', '502')
    await waitForAlert(
      page,
      'Leg 1: Die Restpunktzahl darf nicht höher als die Startpunktzahl 501 sein.',
    )

    await typeIntoField(page, 'Leg 1: Bernd', '501')
    await page.waitForFunction(() => document.querySelectorAll('[role="alert"]').length === 0, {
      timeout: defaultWaitMs,
    })
    expect(await getAlerts(page)).toEqual([])
  })

  it('other without sets: only win, draw or loss per match', async () => {
    const page = await openMatch((settingsPage) =>
      chooseSetting(settingsPage, '#scoring-rules', 'outcomeOnly'),
    )

    expect(await getScoreFieldNames(page)).toEqual([])
    await clickButton(page, 'Unentschieden')

    await expectPressed(page, 'Unentschieden', true)
    await clickButton(page, '1 – Anna gewinnt')
    await expectPressed(page, '1 – Anna gewinnt', true)
    await expectPressed(page, 'Unentschieden', false)
    const anna = rowOf(await readStandings(page), 'Anna')
    expect(anna?.['siege']).toBe('1')
  })

  it('other with a fixed number of sets: 1:1 is a draw worth half a point', async () => {
    const page = await openMatch((settingsPage) =>
      setSettingChecked(settingsPage, '#default-format-fixed-toggle', true),
    )

    await fillScores(page, {
      first: 'Anna',
      second: 'Bernd',
      sets: [
        [11, 5],
        [7, 11],
      ],
    })

    await expectResult(page, '1:1, Unentschieden')
    const rows = await readStandings(page)
    expect(rows.map((row) => row['tabellenpunkte'])).toEqual(['0,5', '0,5'])
  })
})

describe('group phase', () => {
  it('shows half a table point for a 1:1 draw in the group table', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await changeSettings(page, () => setSettingChecked(page, '#default-format-fixed-toggle', true))
    await changePhases(page, () => chooseSetting(page, firstPhaseMode, 'roundRobin'))
    await openSection(page, 'Runden')
    await clickButton(page, 'Gruppen erstellen')
    await startRound(page)

    await fillScores(page, {
      first: 'Anna',
      second: 'Bernd',
      sets: [
        [11, 5],
        [7, 11],
      ],
    })

    await expectResult(page, '1:1, Unentschieden')
    await openSection(page, 'Tabelle')
    const groupTable = 'table:has(> caption)'
    await page.waitForSelector(groupTable, { timeout: defaultWaitMs })
    const rows = await readTable(page, groupTable)
    expect(rows.map((row) => row['tabellenpunkte'])).toEqual(['0,5', '0,5'])
  })
})

describe('sport lock', () => {
  it('locks the sport while rounds exist and explains how to unlock it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await createRound(page)

    await openSettings(page)

    // The select stays focusable, so screen readers reach the explanation.
    const sport = await page.$('#sport')
    expect(await sport?.evaluate((select) => select.getAttribute('aria-disabled'))).toBe('true')
    await expectText(
      page,
      'Sportart und Wertungsregeln können nicht geändert werden, solange Runden existieren. Lösche geplante Runden ohne Ergebnisse, um die Sportart zu ändern.',
    )
  })

  it('names the settings fields in the terms of the chosen sport before saving', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    await chooseSetting(page, '#sport', 'darts')

    await expectText(page, 'Gewinn-Legs im Turnier')
    await expectText(page, 'Startpunktzahl')
    await expectText(page, 'Legdifferenz')
    const startScore = await page.$('#default-format-gamePoints')
    expect(await startScore?.evaluate((input) => (input as HTMLInputElement).value)).toBe('501')
  })
})
