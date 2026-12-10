import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  byRole,
  clickButton,
  clickLink,
  defaultWaitMs,
  expectText,
  getTableRows,
} from './support/queries'
import { useE2eSession } from './support/session'
import { changeSettings, chooseSetting } from './support/settings'
import { addParticipants, createRound, fillScores, startRound } from './support/tournament'

const session = useE2eSession()

type PrintWindow = Window & { printCalls?: number }

/** Replaces window.print by a counter, so no print dialog opens in the headless browser. */
const stubPrint = async (page: Page) => {
  await page.evaluate(() => {
    const printWindow = window as PrintWindow
    printWindow.printCalls = 0
    printWindow.print = () => {
      printWindow.printCalls = (printWindow.printCalls ?? 0) + 1
    }
  })
}

const getPrintCalls = (page: Page) => page.evaluate(() => (window as PrintWindow).printCalls ?? 0)

const waitForPrintCalls = async (page: Page, count: number) => {
  await page.waitForFunction(
    (wanted: number) => ((window as PrintWindow).printCalls ?? 0) === wanted,
    { timeout: defaultWaitMs },
    count,
  )
}

/** Opens the print menu of the first round and follows one of its links. */
const openPrintView = async (page: Page, view: 'Paarungsliste' | 'Spielberichtsbögen') => {
  await stubPrint(page)
  await clickButton(page, 'Diese Runde drucken')
  await clickLink(page, view)
  await page.waitForSelector(byRole('link', 'Zurück zu den Runden'), { timeout: defaultWaitMs })
}

/** The headings of all score sheets, one per match. */
const getSheetTitles = (page: Page): Promise<string[]> =>
  page.$$eval('main section h2', (headings) =>
    headings.map((heading) => (heading.textContent ?? '').replaceAll(/\s+/g, ' ').trim()),
  )

/** Five players with a started round 1: two matches and a bye. */
const openRound = async () => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
  await createRound(page)
  await startRound(page)
  return page
}

describe('print menu', () => {
  it('offers the pairing list and the score sheets of a round', async () => {
    const page = await openRound()

    await clickButton(page, 'Diese Runde drucken')

    await page.waitForSelector(byRole('navigation', 'Diese Runde drucken'), {
      visible: true,
      timeout: defaultWaitMs,
    })
    await page.waitForSelector(byRole('link', 'Paarungsliste'), { visible: true })
    await page.waitForSelector(byRole('link', 'Spielberichtsbögen'), { visible: true })
  })
})

describe('pairing list', () => {
  it('lists every match with time, court, sides and format and prints once', async () => {
    const page = await openRound()

    await openPrintView(page, 'Paarungsliste')

    await waitForPrintCalls(page, 1)
    expect(page.url()).toContain('/print/round/1?kind=pairings')
    expect(page.url()).not.toContain('autoprint')
    await expectText(page, 'Tourny · Runde 1')
    const headers = await page.$$eval('main thead th', (cells) =>
      cells.map((cell) => (cell.textContent ?? '').trim()),
    )
    expect(headers).toEqual(['Zeit', 'Feld', 'Seite A', '', 'Seite B', 'Format'])
    const rows = await getTableRows(page, 'main table')
    expect(rows.map((row) => row.slice(1))).toEqual([
      ['1', 'Anna', 'gegen', 'Clara', 'Wer zuerst 1 Satz gewinnt, 21 Punkte'],
      ['', 'Bernd', 'gegen', 'Dieter', 'Wer zuerst 1 Satz gewinnt, 21 Punkte'],
    ])
    expect(rows.every((row) => /^\d\d:\d\d$/.test(row[0] ?? ''))).toBe(true)
    const current = await page.$eval('a[aria-current="page"]', (link) => link.textContent)
    expect(current).toBe('Paarungsliste')
    // The print view has no app navigation.
    expect(await page.$(byRole('navigation', 'Turniernavigation'))).toBeNull()
  })

  it('names the bye below the pairings', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara'])
    await createRound(page)

    await openPrintView(page, 'Paarungsliste')

    await expectText(page, /Freilos: (Anna|Bernd|Clara)/)
  })

  it('prints again with the print button and returns to the rounds', async () => {
    const page = await openRound()
    await openPrintView(page, 'Paarungsliste')
    await waitForPrintCalls(page, 1)

    await clickButton(page, 'Drucken')
    await waitForPrintCalls(page, 2)

    await clickLink(page, 'Zurück zu den Runden')
    await page.waitForSelector(byRole('navigation', 'Turniernavigation'), {
      timeout: defaultWaitMs,
    })
    expect(new URL(page.url()).pathname).toBe('/rounds')
  })
})

describe('score sheets', () => {
  it('gives every open match a sheet with boxes, winner field and signatures', async () => {
    const page = await openRound()

    await openPrintView(page, 'Spielberichtsbögen')

    await waitForPrintCalls(page, 1)
    await expectText(page, 'Spielberichtsbögen, Runde 1')
    expect(await getSheetTitles(page)).toEqual(['Anna gegen Clara', 'Bernd gegen Dieter'])
    await expectText(page, 'Wer zuerst 1 Satz gewinnt, 21 Punkte')
    await expectText(page, 'Sieger:')
    await expectText(page, 'Schiedsrichter / Schreiber')
    const captions = await page.$$eval('main table caption', (items) =>
      items.map((item) => item.textContent),
    )
    expect(captions).toEqual([
      'Spielberichtsbogen für Anna gegen Clara',
      'Spielberichtsbogen für Bernd gegen Dieter',
    ])
  })

  it('leaves out matches that already have a result', async () => {
    const page = await openRound()
    await fillScores(page, { first: 'Anna', second: 'Clara', sets: [[11, 6]] })

    await openPrintView(page, 'Spielberichtsbögen')

    await waitForPrintCalls(page, 1)
    expect(await getSheetTitles(page)).toEqual(['Bernd gegen Dieter'])
  })

  it('says there is nothing to print and does not print when every match has a result', async () => {
    const page = await openRound()
    await fillScores(page, { first: 'Anna', second: 'Clara', sets: [[11, 6]] })
    await fillScores(page, { first: 'Bernd', second: 'Dieter', sets: [[11, 6]] })

    await openPrintView(page, 'Spielberichtsbögen')

    await expectText(page, 'Diese Runde hat noch keine Begegnungen zum Drucken.')
    expect(await getPrintCalls(page)).toBe(0)
  })

  it('switches between both views with the view links', async () => {
    const page = await openRound()
    await openPrintView(page, 'Paarungsliste')
    await waitForPrintCalls(page, 1)

    await clickLink(page, 'Spielberichtsbögen')

    await expectText(page, 'Spielberichtsbögen, Runde 1')
    expect(page.url()).toContain('kind=sheets')
    // Switching views does not open the print dialog again.
    expect(await getPrintCalls(page)).toBe(1)
  })

  it('gives football one box for the goals and a draw option', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await changeSettings(page, () => chooseSetting(page, '#sport', 'football'))
    await createRound(page)

    await openPrintView(page, 'Spielberichtsbögen')

    const rowLabels = await page.$$eval('main table tbody th', (cells) =>
      cells.map((cell) => cell.textContent),
    )
    expect(rowLabels).toEqual(['Tore'])
    await expectText(page, 'Unentschieden')
  })

  it('shows a Total row for several sets', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await changeSettings(page, () => chooseSetting(page, '#sport', 'badminton'))
    await createRound(page)

    await openPrintView(page, 'Spielberichtsbögen')

    const rowLabels = await page.$$eval('main table tbody th', (cells) =>
      cells.map((cell) => cell.textContent),
    )
    expect(rowLabels).toEqual(['Satz 1', 'Satz 2', 'Satz 3', 'Gesamt'])
    await expectText(page, 'Wer zuerst 2 Sätze gewinnt, 21 Punkte')
  })
})

describe('print view from the rounds page', () => {
  it('is not offered for a round without pairings', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await openSection(page, 'Runden')
    await clickButton(page, 'Runde erstellen')
    await page.waitForSelector(byRole('button', 'Paarungen berechnen'), { timeout: defaultWaitMs })

    expect(await page.$(byRole('button', 'Diese Runde drucken'))).toBeNull()
  })
})
