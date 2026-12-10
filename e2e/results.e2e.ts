import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { byRole, clickButton, defaultWaitMs, expectText } from './support/queries'
import {
  expectMatchResult,
  getFieldValue,
  getScoreFieldNames,
  openRoundSettings,
  typeIntoField,
} from './support/rounds'
import { useE2eSession } from './support/session'
import { readTable } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  startRound,
  typeScores,
} from './support/tournament'

const session = useE2eSession()

const annaVsBernd = 'Begegnung 1: Anna gegen Bernd'

/** Two players with a started round 1 of the given games to win: Anna against Bernd. */
const openMatch = async (winningGames = 1) => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, ['Anna', 'Bernd'])
  await createRound(page)
  if (winningGames !== 1) {
    await openRoundSettings(page)
    await typeIntoField(page, 'Gewinnsätze', String(winningGames))
    await clickButton(page, 'Speichern')
    await page.waitForSelector(byRole('dialog', 'Rundeneinstellungen'), { hidden: true })
  }
  await startRound(page)
  return page
}

const expectResult = (page: Page, expected: string | null) =>
  expectMatchResult(page, annaVsBernd, expected)

const readRow = async (page: Page, name: string) => {
  await openSection(page, 'Tabelle')
  const rows = await readTable(page)
  return rows.find((row) => row['spieler'] === name)
}

describe('entering results', () => {
  it('counts a single set won 11:7 as a win with its points', async () => {
    const page = await openMatch()

    await fillScores(page, { first: 'Anna', second: 'Bernd', sets: [[11, 7]] })

    await expectResult(page, '1:0')
    const anna = await readRow(page, 'Anna')
    expect(anna?.['siege']).toBe('1')
    expect(anna?.['punkte']).toBe('11:7 (+4)')
  })

  it('does not count a set with equal points', async () => {
    const page = await openMatch()

    await typeScores(page, { first: 'Anna', second: 'Bernd', sets: [[11, 11]] })

    await expectResult(page, null)
    const anna = await readRow(page, 'Anna')
    expect(anna?.['siege']).toBe('0')
    expect(anna?.['spiele']).toBe('0')
  })

  it('does not count a set with only one side entered', async () => {
    const page = await openMatch()

    await typeIntoField(page, 'Satz 1: Anna', '11')
    await page.keyboard.press('Tab')

    await expectResult(page, null)
    expect(await getFieldValue(page, 'Satz 1: Bernd')).toBe('')
  })

  it('turns a negative entry into 0', async () => {
    const page = await openMatch()

    await typeIntoField(page, 'Satz 1: Bernd', '-5')

    expect(await getFieldValue(page, 'Satz 1: Bernd')).toBe('0')
  })

  it('accepts decimal points', async () => {
    const page = await openMatch()

    await fillScores(page, { first: 'Anna', second: 'Bernd', sets: [[10.5, 9]] })

    await expectResult(page, '1:0')
    const anna = await readRow(page, 'Anna')
    // German uses a decimal comma, also in the player comparison.
    expect(anna?.['punkte']).toBe('10,5:9 (+1,5)')
    await openSection(page, 'Runden')
    await clickButton(page, 'Spieler vergleichen: Anna gegen Bernd')
    await expectText(page, '10,5:9')
  })

  it('lets the loser of the first set still win a best of three', async () => {
    const page = await openMatch(2)

    await fillScores(page, {
      first: 'Anna',
      second: 'Bernd',
      sets: [
        [8, 11],
        [11, 9],
        [11, 6],
      ],
    })

    await expectResult(page, '2:1')
    const bernd = await readRow(page, 'Bernd')
    expect(bernd?.['siege']).toBe('0')
    expect(bernd?.['sätze']).toBe('1:2 (-1)')
  })

  it('shows a third set row only while the first two are split', async () => {
    const page = await openMatch(2)
    expect(await getScoreFieldNames(page)).toEqual([
      'Satz 1: Anna',
      'Satz 1: Bernd',
      'Satz 2: Anna',
      'Satz 2: Bernd',
    ])

    await typeScores(page, {
      first: 'Anna',
      second: 'Bernd',
      sets: [
        [11, 5],
        [5, 11],
      ],
    })

    await page.waitForSelector(byRole('spinbutton', 'Satz 3: Anna'), { timeout: defaultWaitMs })
    expect(await getScoreFieldNames(page)).toHaveLength(6)
  })

  it('ends the match with the deciding set: a 2:0 needs no third set', async () => {
    const page = await openMatch(2)

    await fillScores(page, {
      first: 'Anna',
      second: 'Bernd',
      sets: [
        [11, 5],
        [11, 7],
      ],
    })

    await expectResult(page, '2:0')
    expect(await page.$(byRole('spinbutton', 'Satz 3: Anna'))).toBeNull()
  })
})
