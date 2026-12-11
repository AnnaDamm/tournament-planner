import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { describeBracket, readBracket } from './support/brackets'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  choosePhaseMode,
  createFirstPhase,
  expectPlacements,
  findRoundSection,
  phaseField,
  playOpenMatches,
  readPlacements,
  startRoundNumber,
  strongerWins,
} from './support/phases'
import { expectText } from './support/queries'
import { getRoundNames, typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, setSettingChecked } from './support/settings'
import { addParticipants, fillScores, typeScores } from './support/tournament'

const session = useE2eSession()

const fivePlayers = ['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil']
const fourPlayers = ['Anna', 'Bernd', 'Clara', 'Dieter']

/** The organiser with these participants and a placement bracket that is created and started. */
const startPlacement = async (players: string[], configure?: (page: Page) => Promise<void>) => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, players)
  await changeSettings(page, async () => {
    await choosePhaseMode(page, 1, 'placement')
    await configure?.(page)
  })
  await createFirstPhase(page, 'Platzierungsturnier erstellen')
  await startRoundNumber(page, 1)
  return page
}

describe('placement bracket', () => {
  it('labels every match with its places and gives the middle entry of an odd group a bye', async () => {
    const page = await startPlacement(fivePlayers)

    // 5 participants need ceil(log2 5) = 3 rounds.
    const roundNames = await getRoundNames(page)
    expect(roundNames.filter((name) => name.startsWith('RUNDE'))).toEqual([
      'RUNDE 1 – Platzierungsrunde 1',
      'RUNDE 2 – Platzierungsrunde 2',
      'RUNDE 3 – Platzierungsrunde 3',
    ])
    expect(describeBracket(await readBracket(page, 'Platzierungsturnier'))).toEqual([
      {
        title: 'Platzierungsrunde 1 Plätze 1–5',
        matches: ['M1: Anna – Emil', 'M2: Bernd – Dieter'],
      },
      { title: 'Platzierungsrunde 2 Plätze 1–3', matches: ['M3: Sieger von M1 – Clara'] },
      {
        title: 'Platzierungsrunde 2 Plätze 4–5',
        matches: ['M4: Verlierer von M1 – Verlierer von M2'],
      },
      { title: 'Platzierungsrunde 3 Plätze 1–2', matches: ['M5: Sieger von M3 – Sieger von M2'] },
    ])
    await expectText(page, 'Freilos (kein Gegner): Clara')
    await expectText(page, 'Freilos (kein Gegner): Sieger von M2')
    // The round list names the places of every match next to its number.
    await expectText(page, 'M4 · 4–5')
    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1–3 Clara', '1–5 Anna', '1–5 Bernd', '1–5 Dieter', '1–5 Emil'])
  })

  it('narrows the places after every round until every place is exact', async () => {
    const page = await startPlacement(fivePlayers)
    await fillScores(page, { first: 'Anna', second: 'Emil', sets: [[11, 5]] })
    await fillScores(page, { first: 'Bernd', second: 'Dieter', sets: [[11, 5]] })

    await openSection(page, 'Tabelle')
    await expectText(page, '4–5')
    // Bernd has the bye of the group of places 1–3 in round 2, so he is in the final already.
    expect((await readPlacements(page)).toSorted()).toEqual([
      '1–2 Bernd',
      '1–3 Anna',
      '1–3 Clara',
      '4–5 Dieter',
      '4–5 Emil',
    ])

    await playOpenMatches(page, strongerWins(fivePlayers))

    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1 Anna', '2 Bernd', '3 Clara', '4 Dieter', '5 Emil'])
  })

  it('keeps a result while a follow-up match already has scores', async () => {
    const page = await startPlacement(fourPlayers)
    await playOpenMatches(page, strongerWins(fourPlayers))

    await typeScores(page, { first: 'Anna', second: 'Dieter', sets: [[5, 11]] })

    await expectText(
      page,
      'Diese Änderung würde ändern, wer das nächste Spiel bestreitet, das bereits ein Ergebnis hat. Leere zuerst das Ergebnis des Folgespiels.',
    )
    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1 Anna', '2 Bernd', '3 Clara', '4 Dieter'])
  })

  it('gives the last round its own number of sets to win', async () => {
    const page = await startPlacement(fourPlayers, async (settingsPage) => {
      await setSettingChecked(settingsPage, phaseField(1, '-config-format-0-own'), true)
      await typeIntoField(settingsPage, phaseField(1, '-config-format-0-games'), '2')
    })
    await fillScores(page, { first: 'Anna', second: 'Dieter', sets: [[11, 5]] })
    await fillScores(page, { first: 'Bernd', second: 'Clara', sets: [[11, 5]] })

    const lastRound = await findRoundSection(page, 2)
    const fieldNames = await lastRound.$$eval('input[type="number"]', (inputs) =>
      inputs.map((input) => input.getAttribute('aria-label')),
    )
    expect(fieldNames).toContain('Satz 2: Anna')
    expect(fieldNames).toContain('Satz 2: Dieter')
  })
})
