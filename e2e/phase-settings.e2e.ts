import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { isBlocked } from './support/participants'
import { openOrganiser } from './support/pages'
import {
  addPhase,
  changePhases,
  choosePhaseMode,
  createFirstPhase,
  getPhaseTabs,
  openPhaseEditor,
  phaseField,
  savePhases,
  startRoundNumber,
  type PhaseMode,
} from './support/phases'
import { openSection } from './support/navigation'
import { byRole, clickButton, defaultWaitMs, expectNoText, expectText } from './support/queries'
import { getFieldValue, typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, chooseSetting, openSettings, setSettingChecked } from './support/settings'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

const openPhaseEditorOfNewTournament = async () => {
  const page = await openOrganiser(session.context, session.host)
  await openPhaseEditor(page)
  return page
}

const countPhaseCards = (page: Page) =>
  page.$$eval('#phases-title ~ fieldset', (cards) => cards.length)

const optionTexts = (page: Page, selector: string) =>
  page.$$eval(`${selector} option`, (options) => options.map((option) => option.textContent))

const isPresent = async (page: Page, selector: string) => (await page.$(selector)) !== null

/** The visible text of the phase card with this number. */
const cardText = (page: Page, phaseNumber: number) =>
  page.$eval(
    `#phases-title ~ fieldset:nth-of-type(${phaseNumber})`,
    (card) => (card as HTMLElement).innerText,
  )

describe('phases on the rounds page', () => {
  it('adds a phase, saves it and applies it to the tournament', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await openPhaseEditor(page)
    await addPhase(page)
    await typeIntoField(page, phaseField(2, '-name'), 'Finale')

    await savePhases(page)

    // The editor is closed and the list names both phases.
    expect(await page.$('#phases-title ~ fieldset')).toBeNull()
    await expectText(page, 'Finale')
    await openSection(page, 'Tabelle')
    expect((await getPhaseTabs(page)).names).toEqual(['Schweizer System', 'Finale'])
  })

  it('discards the edits with "Abbrechen"', async () => {
    const page = await openPhaseEditorOfNewTournament()
    await addPhase(page)

    await clickButton(page, 'Abbrechen')

    await page.waitForSelector(byRole('button', 'Phasen bearbeiten'), { timeout: defaultWaitMs })
    await openSection(page, 'Tabelle')
    expect(await page.$('[role="tablist"][aria-label="Phase"]')).toBeNull()
  })

  it('warns live that teams drawn every round need Swiss phases only', async () => {
    const page = await openOrganiser(session.context, session.host)
    await changeSettings(page, async () => {
      await chooseSetting(page, '#participant-type', 'teams')
      await chooseSetting(page, '#teams-mode', 'drawEachRound')
    })
    await openPhaseEditor(page)

    await choosePhaseMode(page, 1, 'singleElimination')

    await expectText(
      page,
      'Neue Teams in jeder Runde funktionieren nur, wenn alle Phasen Schweizer System sind.',
    )
  })

  it('no longer offers the phases in the settings', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openSettings(page)

    await expectNoText(page, 'Phase hinzufügen')
  })

  it('adds, names, moves and removes phases', async () => {
    const page = await openPhaseEditorOfNewTournament()
    expect(await isBlocked(page, 'Phase entfernen: Phase 1')).toBe(true)
    expect(await isBlocked(page, 'Phase nach oben verschieben: Phase 1')).toBe(true)
    expect(await isBlocked(page, 'Phase nach unten verschieben: Phase 1')).toBe(true)
    expect(await cardText(page, 1)).toContain('Alle starten in der ersten Phase.')

    await addPhase(page)

    await expectText(page, 'Phase hinzugefügt: Schweizer System')
    expect(await getFieldValue(page, phaseField(2, '-mode'))).toBe('swiss')
    expect(await optionTexts(page, phaseField(2, '-entry'))).toEqual([
      'Alle aus der vorherigen Phase',
      'Die besten N jeder Gruppe',
      'Die besten N der vorherigen Phase',
    ])
    await typeIntoField(page, phaseField(2, '-name'), 'Finale')
    expect(await cardText(page, 2)).toContain('Finale')

    await clickButton(page, 'Phase nach oben verschieben: Phase 2')

    await expectText(page, 'Phase Finale steht jetzt auf Position 1 von 2')
    expect(await getFieldValue(page, phaseField(1, '-name'))).toBe('Finale')
    expect(await isBlocked(page, 'Phase nach oben verschieben: Phase 1')).toBe(true)

    await clickButton(page, 'Phase entfernen: Phase 1')

    await expectText(page, 'Phase entfernt: Finale')
    expect(await countPhaseCards(page)).toBe(1)
  })

  it('shows only the entry fields that the chosen entry needs', async () => {
    const page = await openPhaseEditorOfNewTournament()
    await addPhase(page)
    const count = phaseField(2, '-entry-count')
    const remaining = phaseField(2, '-entry-remaining')
    expect(await isPresent(page, count)).toBe(false)

    await chooseSetting(page, phaseField(2, '-entry'), 'topN')
    expect(await getFieldValue(page, count)).toBe('4')
    expect(await isPresent(page, remaining)).toBe(false)

    await chooseSetting(page, phaseField(2, '-entry'), 'topNPerGroup')
    expect(await isPresent(page, count)).toBe(true)
    expect(await getFieldValue(page, remaining)).toBe('0')
    await expectText(page, 'Zusätzlich die Besten der übrigen')
  })

  const modeTexts: Record<Exclude<PhaseMode, 'swiss'>, string[]> = {
    roundRobin: [
      'Anzahl der Gruppen',
      'Einmal (einfache Runde)',
      'Nach Tabellenreihenfolge, Schlange (A, B, B, A, ...)',
      'Eigene Tie-Breaker für diese Phase',
    ],
    singleElimination: [
      'Nach Tabellenreihenfolge (Bester gegen Schwächsten)',
      'Spiel um Platz 3 austragen',
      'Finale: eigenes Format',
      'Halbfinale: eigenes Format',
      'Viertelfinale: eigenes Format',
    ],
    doubleElimination: [
      'Rückspiel im Großen Finale austragen',
      'Großes Finale: eigenes Format',
      'Finale von Gewinner- und Verliererbaum: eigenes Format',
    ],
    placement: [
      'Letzte Runde: eigenes Format',
      'Vorletzte Runde: eigenes Format',
      'Drittletzte Runde: eigenes Format',
    ],
  }

  for (const [mode, texts] of Object.entries(modeTexts)) {
    it(`offers the settings of the mode ${mode} with usable check boxes`, async () => {
      const page = await openPhaseEditorOfNewTournament()

      await choosePhaseMode(page, 1, mode as PhaseMode)

      const text = await cardText(page, 1)
      for (const expected of texts) {
        expect(text).toContain(expected)
      }
      // Brackets are ranked by the bracket and have no tie-breakers of their own.
      expect(text.includes('Eigene Tie-Breaker für diese Phase')).toBe(mode === 'roundRobin')
      const checkBoxWidths = await page.$$eval(
        '#phases-title ~ fieldset:nth-of-type(1) input[type="checkbox"]',
        (boxes) => boxes.map((box) => Math.round(box.getBoundingClientRect().width)),
      )
      for (const width of checkBoxWidths) {
        expect(width).toBeGreaterThanOrEqual(12)
        expect(width).toBeLessThanOrEqual(24)
      }
    })
  }

  it('asks for the number of sets of a round with its own format', async () => {
    const page = await openPhaseEditorOfNewTournament()
    await choosePhaseMode(page, 1, 'singleElimination')

    await setSettingChecked(page, phaseField(1, '-config-format-0-own'), true)

    await expectText(page, 'Finale: Gewinnsätze')
    expect(await getFieldValue(page, phaseField(1, '-config-format-0-games'))).toBe('1')
  })

  it('plays a grand final reset by default', async () => {
    const page = await openPhaseEditorOfNewTournament()

    await choosePhaseMode(page, 1, 'doubleElimination')

    const reset = await page.$eval(phaseField(1, '-config-reset'), (input) => {
      const box = input.getBoundingClientRect()
      const label = input.closest('label')?.getBoundingClientRect()
      const help = document.getElementById(input.getAttribute('aria-describedby') ?? '')
      return {
        checked: (input as HTMLInputElement).checked,
        box: { top: box.top, bottom: box.bottom },
        label: { top: label?.top ?? 0, bottom: label?.bottom ?? 0 },
        helpTop: help?.getBoundingClientRect().top ?? 0,
      }
    })
    expect(reset.checked).toBe(true)
    // The check box sits on the line of its label (one short row), the explanation below it.
    expect(reset.label.bottom - reset.label.top).toBeLessThan(30)
    expect(reset.box.top).toBeGreaterThanOrEqual(reset.label.top)
    expect(reset.box.bottom).toBeLessThanOrEqual(reset.label.bottom)
    expect(reset.helpTop).toBeGreaterThanOrEqual(reset.label.bottom)
  })

  it('keeps the fields of two placement phases apart', async () => {
    const page = await openPhaseEditorOfNewTournament()
    await choosePhaseMode(page, 1, 'placement')
    await addPhase(page)
    await choosePhaseMode(page, 2, 'placement')

    const ids = await page.$$eval('main [id]', (elements) => elements.map((element) => element.id))
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([])
    // Every label of a phase card belongs to a field of the same card.
    const strayLabels = await page.$$eval('#phases-title ~ fieldset', (cards) =>
      cards.flatMap((card) =>
        [...card.querySelectorAll<HTMLLabelElement>('label[for]')]
          .filter((label) => !card.contains(document.getElementById(label.htmlFor)))
          .map((label) => label.htmlFor),
      ),
    )
    expect(strayLabels).toEqual([])
  })

  it('locks a phase once it has started', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await changePhases(page, () => choosePhaseMode(page, 1, 'singleElimination'))
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)

    await openPhaseEditor(page)

    expect(await cardText(page, 1)).toContain(
      'Diese Phase hat bereits begonnen und kann nicht mehr geändert werden.',
    )
    const modeDisabled = await page.$eval(phaseField(1, '-mode'), (select) =>
      select.matches(':disabled'),
    )
    expect(modeDisabled).toBe(true)
    expect(await isBlocked(page, 'Phase entfernen: Phase 1')).toBe(true)
  })
})
