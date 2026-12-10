import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  expectParticipantNames,
  getParticipantNames,
  openAddDialog,
  waitForDialogClosed,
} from './support/participants'
import { byRole, clickButton, fillLabelled, findByName } from './support/queries'
import { useE2eSession } from './support/session'
import { getTableColumn, readTable } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'

const session = useE2eSession()

/** The aria-sort state of the column header whose sort button has this name. */
const getAriaSort = (page: Page, header: string) =>
  page.$eval(byRole('button', header), (button) => button.closest('th')?.getAttribute('aria-sort'))

const clickHeader = async (page: Page, header: string) => {
  const before = await getAriaSort(page, header)
  await clickButton(page, header)
  await page.waitForFunction(
    (name: string, previous: string | null | undefined) => {
      const buttons = [...document.querySelectorAll('main thead button')]
      const button = buttons.find((item) => item.getAttribute('title') === name)
      return button?.closest('th')?.getAttribute('aria-sort') !== previous
    },
    {},
    header,
    before,
  )
}

/**
 * Four players after one Swiss round: the first of each pairing wins, 11:3 and 11:9, so the
 * standings are fixed. Returns the page on the table.
 */
const openAfterOneRound = async () => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
  await createRound(page)
  await startRound(page)
  const [first, second] = await getMatches(page)
  if (!first || !second) {
    throw new Error('Round 1 has fewer than two matches')
  }
  await fillScores(page, { ...first, sets: [[11, 3]] })
  await fillScores(page, { ...second, sets: [[11, 9]] })
  await openSection(page, 'Tabelle')
  return { page, winners: [first.first, second.first], losers: [first.second, second.second] }
}

describe('sorting the standings', () => {
  it('shows the official order first, sorted by position', async () => {
    const { page, winners, losers } = await openAfterOneRound()

    const names = await getParticipantNames(page)
    expect(names.slice(0, 2).toSorted()).toEqual(winners.toSorted())
    expect(names.slice(2).toSorted()).toEqual(losers.toSorted())
    expect(await getTableColumn(page, 'Pos.')).toEqual(['1', '2', '3', '4'])
    expect(await getAriaSort(page, 'POS.')).toBe('ascending')
    expect(await getAriaSort(page, 'Spieler')).toBe('none')
  })

  it('reverses the order when the position header is clicked', async () => {
    const { page } = await openAfterOneRound()
    const official = await getParticipantNames(page)

    await clickHeader(page, 'POS.')

    expect(await getAriaSort(page, 'POS.')).toBe('descending')
    await expectParticipantNames(page, official.toReversed())
    expect(await getTableColumn(page, 'Pos.')).toEqual(['4', '3', '2', '1'])
  })

  it('sorts by name, first ascending, then descending, and keeps the official positions', async () => {
    const { page } = await openAfterOneRound()
    const official = await getParticipantNames(page)
    const positionOf = (name: string) => String(official.indexOf(name) + 1)

    await clickHeader(page, 'Spieler')
    expect(await getAriaSort(page, 'Spieler')).toBe('ascending')
    expect(await getAriaSort(page, 'POS.')).toBe('none')
    await expectParticipantNames(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    const rows = await readTable(page)
    expect(rows.map((row) => row['pos.'])).toEqual(
      ['Anna', 'Bernd', 'Clara', 'Dieter'].map(positionOf),
    )

    await clickHeader(page, 'Spieler')
    expect(await getAriaSort(page, 'Spieler')).toBe('descending')
    await expectParticipantNames(page, ['Dieter', 'Clara', 'Bernd', 'Anna'])
  })

  it('sorts a number column with the most first and can turn it around', async () => {
    const { page, winners, losers } = await openAfterOneRound()

    await clickHeader(page, 'SIEGE')
    expect(await getAriaSort(page, 'SIEGE')).toBe('descending')
    expect(await getTableColumn(page, 'Siege')).toEqual(['1', '1', '0', '0'])
    const mostFirst = await getParticipantNames(page)
    expect(mostFirst.slice(0, 2).toSorted()).toEqual(winners.toSorted())

    await clickHeader(page, 'SIEGE')
    expect(await getAriaSort(page, 'SIEGE')).toBe('ascending')
    expect(await getTableColumn(page, 'Siege')).toEqual(['0', '0', '1', '1'])
    const fewestFirst = await getParticipantNames(page)
    expect(fewestFirst.slice(0, 2).toSorted()).toEqual(losers.toSorted())
  })

  it('sorts with the keyboard from a focused column header', async () => {
    const { page } = await openAfterOneRound()

    const header = await findByName(page, 'Spieler', 'button')
    await header.focus()
    await page.keyboard.press('Enter')
    await expectParticipantNames(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    expect(await getAriaSort(page, 'Spieler')).toBe('ascending')

    await page.keyboard.press('Space')
    await expectParticipantNames(page, ['Dieter', 'Clara', 'Bernd', 'Anna'])
    expect(await getAriaSort(page, 'Spieler')).toBe('descending')
  })

  it('marks participants with fewer games than the most played', async () => {
    const { page } = await openAfterOneRound()

    await openAddDialog(page)
    await fillLabelled(page, 'Spielernamen', 'Emil')
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)

    const rows = await readTable(page)
    const emil = rows.find((row) => row['spieler'] === 'Emil')
    expect(emil?.['spiele']).toBe('0(-1)')
    // The marker is a plain <small> with a tooltip; it has no role or accessible name to query.
    const marker = await page.$$eval('main tbody tr', (tableRows) => {
      const emilRow = tableRows.find((row) => (row as HTMLElement).innerText.includes('Emil'))
      return emilRow?.querySelector('small')?.title
    })
    expect(marker).toBe('Weniger Spiele als die aktuelle Höchstzahl')
    expect(rows.filter((row) => row['spiele'] === '1')).toHaveLength(4)
  })

  it('offers no sorting while the table is the seeding list before the start', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Dieter', 'Anna', 'Clara'])

    expect(await page.$(byRole('button', 'Spieler'))).toBeNull()
    expect(await page.$(byRole('button', 'SIEGE'))).toBeNull()
    expect(await page.$$('main thead th[aria-sort]')).toHaveLength(0)
    expect(await getTableColumn(page, 'Spieler')).toEqual(['Dieter', 'Anna', 'Clara'])
  })
})
