import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { describeBracket, readBracket } from './support/brackets'
import { openSection } from './support/navigation'
import { openOrganiser, openPhone } from './support/pages'
import {
  addPhase,
  choosePhaseMode,
  createFirstPhase,
  expectPlacements,
  getPhaseTabs,
  phaseField,
  selectPhaseTab,
  startRoundNumber,
} from './support/phases'
import { byRole, defaultWaitMs, expectText, waitUntilEqual } from './support/queries'
import { typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings } from './support/settings'
import { addParticipants, createRound, fillScores, startRound } from './support/tournament'

const session = useE2eSession()

const players = ['Anna', 'Bernd', 'Clara', 'Dieter']

/** A knock-out phase followed by a placement bracket, with four participants. */
const openTwoPhases = async () => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, players)
  await changeSettings(page, async () => {
    await choosePhaseMode(page, 1, 'singleElimination')
    await addPhase(page)
    await choosePhaseMode(page, 2, 'placement')
  })
  return page
}

const focusedText = (page: Page) =>
  page.evaluate(() => (document.activeElement?.textContent ?? '').trim())

/** Waits until the bracket overview of the page reads exactly as expected. */
const expectBracket = async (page: Page, expected: ReturnType<typeof describeBracket>) => {
  const shown = await waitUntilEqual(async () => describeBracket(await readBracket(page)), expected)
  expect(shown).toEqual(expected)
}

/** Font size and colour of the first row header and the first data cell of a table. */
const readCellStyles = (page: Page, table: string) =>
  page.$eval(table, (element) => {
    const styleOf = (selector: string) => {
      const cell = element.querySelector(selector)
      const style = cell ? getComputedStyle(cell) : undefined
      return { size: style?.fontSize, color: style?.color }
    }
    return { rowHeader: styleOf('tbody th'), cell: styleOf('tbody td') }
  })

describe('phase tabs on the table page', () => {
  it('switches the phase with the tabs and with the arrow keys', async () => {
    const page = await openTwoPhases()
    await openSection(page, 'Tabelle')
    expect(await getPhaseTabs(page)).toEqual({
      names: ['K.-o.-System', 'Platzierungsturnier'],
      selected: 'K.-o.-System',
    })

    await page.focus(byRole('tab', 'K.-o.-System'))
    await page.keyboard.press('ArrowRight')

    await page.waitForSelector(`${byRole('tab', 'Platzierungsturnier')}[aria-selected="true"]`, {
      timeout: defaultWaitMs,
    })
    expect(await focusedText(page)).toBe('Platzierungsturnier')
    await page.waitForSelector(byRole('tabpanel', 'Platzierungsturnier'), {
      timeout: defaultWaitMs,
    })
    await expectText(page, 'Diese Phase hat noch nicht begonnen.')

    await page.keyboard.press('Home')
    await page.waitForSelector(`${byRole('tab', 'K.-o.-System')}[aria-selected="true"]`, {
      timeout: defaultWaitMs,
    })
    expect(await focusedText(page)).toBe('K.-o.-System')
    await page.keyboard.press('ArrowLeft')
    await page.waitForSelector(`${byRole('tab', 'Platzierungsturnier')}[aria-selected="true"]`, {
      timeout: defaultWaitMs,
    })

    await selectPhaseTab(page, 'K.-o.-System')
    await page.waitForSelector(byRole('table', 'Turnierrangliste'), { timeout: defaultWaitMs })
  })

  it('names a phase by its own name in the tabs and the round list', async () => {
    const page = await openTwoPhases()
    await changeSettings(page, () => typeIntoField(page, phaseField(1, '-name'), 'Hauptrunde'))

    await createFirstPhase(page, 'Turnierbaum erstellen')

    await expectText(page, 'Phase 1: Hauptrunde')
    await openSection(page, 'Tabelle')
    expect((await getPhaseTabs(page)).names).toEqual(['Hauptrunde', 'Platzierungsturnier'])
  })

  it('numbers unnamed phases of the same mode so their tabs and buttons differ', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await changeSettings(page, () => addPhase(page))

    await openSection(page, 'Tabelle')
    expect((await getPhaseTabs(page)).names).toEqual([
      'Schweizer System (Phase 1)',
      'Schweizer System (Phase 2)',
    ])
    await createRound(page)
    await startRound(page)
    await fillScores(page, { first: 'Anna', second: 'Bernd', sets: [[11, 5]] })
    await page.waitForSelector(
      byRole('button', 'Nächste Phase starten: Schweizer System (Phase 2)'),
      {
        timeout: defaultWaitMs,
      },
    )
  })

  it('shows participant names in the standings as body text, not as column headings', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await changeSettings(page, () => choosePhaseMode(page, 1, 'singleElimination'))
    await createFirstPhase(page, 'Turnierbaum erstellen')

    await openSection(page, 'Tabelle')

    const { rowHeader, cell } = await readCellStyles(
      page,
      byRole('table', 'Platzierungen der K.-o.-Phase'),
    )
    expect(rowHeader.size).toBe(cell.size)
    expect(rowHeader.color).toBe(cell.color)
  })
})

describe('viewers', () => {
  it('see the bracket, the placements and the phase tabs read-only and live', async () => {
    const page = await openTwoPhases()
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)
    await fillScores(page, { first: 'Anna', second: 'Dieter', sets: [[11, 5]] })
    await fillScores(page, { first: 'Bernd', second: 'Clara', sets: [[11, 5]] })

    const viewer = await openPhone(await session.newDevice(), session.host.viewerUrl)
    await viewer.setViewport({ width: 1280, height: 900 })
    await expectText(viewer, 'Platzierungen der K.-o.-Phase')
    await expectPlacements(viewer, ['1–2 Anna', '1–2 Bernd', '3–4 Clara', '3–4 Dieter'])
    expect(await getPhaseTabs(viewer)).toEqual({
      names: ['K.-o.-System', 'Platzierungsturnier'],
      selected: 'K.-o.-System',
    })

    await openSection(viewer, 'Runden')
    await expectText(viewer, 'Phase 1: K.-o.-System')
    await expectBracket(viewer, [
      {
        title: 'Halbfinale',
        matches: ['M1: Anna 1 (Sieger) – Dieter 0', 'M2: Bernd 1 (Sieger) – Clara 0'],
      },
      { title: 'Finale', matches: ['M3: Anna – Bernd'] },
    ])
    expect(await viewer.$$('main input')).toHaveLength(0)
    expect(await viewer.$(byRole('button', 'Runde starten'))).toBeNull()

    await fillScores(page, { first: 'Anna', second: 'Bernd', sets: [[5, 11]] })

    await expectBracket(viewer, [
      {
        title: 'Halbfinale',
        matches: ['M1: Anna 1 (Sieger) – Dieter 0', 'M2: Bernd 1 (Sieger) – Clara 0'],
      },
      { title: 'Finale', matches: ['M3: Anna 0 – Bernd 1 (Sieger)'] },
    ])
    expect(
      await viewer.$(byRole('button', 'Nächste Phase starten: Platzierungsturnier')),
    ).toBeNull()
    await openSection(viewer, 'Tabelle')
    await expectPlacements(viewer, ['1 Bernd', '2 Anna', '3–4 Clara', '3–4 Dieter'])
  })
})
