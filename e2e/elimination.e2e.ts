import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { describeBracket, readBracket } from './support/brackets'
import { openSection } from './support/navigation'
import { isBlocked } from './support/participants'
import { openOrganiser } from './support/pages'
import {
  changePhases,
  choosePhaseMode,
  createFirstPhase,
  expectPlacements,
  phaseField,
  playOpenMatches,
  startRoundNumber,
  strongerWins,
} from './support/phases'
import {
  byRole,
  clickButton,
  defaultWaitMs,
  expectText,
  getPageText,
  waitUntilEqual,
} from './support/queries'
import { expectMatchResult, getRoundNames, typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, chooseSetting, setSettingChecked } from './support/settings'
import { addParticipants, fillScores, getMatches, typeScores } from './support/tournament'

const session = useE2eSession()

const fivePlayers = ['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil']

/** The organiser with these participants and a single elimination as the only phase. */
const openKnockout = async (
  players: string[],
  configurePhase?: (page: Page) => Promise<void>,
  configureSettings?: (page: Page) => Promise<void>,
) => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, players)
  if (configureSettings) {
    await changeSettings(page, () => configureSettings(page))
  }
  await changePhases(page, async () => {
    await choosePhaseMode(page, 1, 'singleElimination')
    await configurePhase?.(page)
  })
  return page
}

const withThirdPlace = (page: Page) => setSettingChecked(page, phaseField(1, '-config-third'), true)

/** Types the goals of Anna and Bernd and leaves the fields, which commits them. */
const enterGoals = async (page: Page, anna: number, bernd: number) => {
  await typeIntoField(page, 'Tore: Anna', String(anna))
  await typeIntoField(page, 'Tore: Bernd', String(bernd))
  await page.keyboard.press('Tab')
}

const bracketOf = async (page: Page) => describeBracket(await readBracket(page))

describe('creating a knock-out bracket', () => {
  it('explains the start and creates the whole bracket with byes for the best seeds', async () => {
    const page = await openKnockout(fivePlayers, withThirdPlace)
    await openSection(page, 'Runden')
    await expectText(
      page,
      'Erstelle den Turnierbaum, sobald alle Teilnehmenden angemeldet sind. Bis zum ersten Ergebnis oder Rundenstart wird er bei Änderungen an Setzliste oder Teilnehmenden neu erzeugt.',
    )

    await createFirstPhase(page, 'Turnierbaum erstellen')

    expect(await bracketOf(page)).toEqual([
      { title: 'Viertelfinale', matches: ['M1: Dieter – Emil'] },
      { title: 'Halbfinale', matches: ['M2: Anna – Sieger von M1', 'M3: Bernd – Clara'] },
      { title: 'Spiel um Platz 3', matches: ['M4: Verlierer von M2 – Verlierer von M3'] },
      { title: 'Finale', matches: ['M5: Sieger von M2 – Sieger von M3'] },
    ])
    await expectText(page, 'Freilos (direkt in der nächsten Runde): Anna, Bernd, Clara')
    await expectText(
      page,
      'Der Turnierbaum wird bei Änderungen an Setzliste oder Teilnehmenden neu erzeugt, bis das erste Ergebnis eingetragen wird oder die erste Runde startet.',
    )
    const roundNames = await getRoundNames(page)
    expect(roundNames.filter((name) => name.startsWith('RUNDE'))).toEqual([
      'RUNDE 1 – Viertelfinale',
      'RUNDE 2 – Halbfinale',
      'RUNDE 3 – Spiel um Platz 3',
      'RUNDE 4 – Finale',
    ])
    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1–5 Anna', '1–5 Bernd', '1–5 Clara', '1–5 Dieter', '1–5 Emil'])
  })

  it('offers neither re-pairing nor swapping, and keeps matches with an open side locked', async () => {
    const page = await openKnockout(fivePlayers)
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)

    expect(await page.$(byRole('button', 'Paarungen neu berechnen'))).toBeNull()
    expect(await page.$$('button[aria-label^="Teilnehmenden verschieben"]')).toHaveLength(0)
    // Anna waits for the winner of M1: no score can be entered and no court is assigned yet, so
    // the legend names no court (a match on a court reads "…, Feld 1, Läuft gerade").
    expect(await page.$('input[aria-label="Satz 1: Anna"]:not([disabled])')).toBeNull()
    const legends = await page.$$eval('fieldset > legend', (items) =>
      items.map((item) => item.textContent ?? ''),
    )
    expect(legends.find((text) => text.includes('Anna gegen Sieger von M1'))).toBe(
      'Begegnung 1: Anna gegen Sieger von M1',
    )
  })

  it('rebuilds the bracket when a participant is added before the start', async () => {
    const page = await openKnockout(['Anna', 'Bernd', 'Clara', 'Dieter'])
    await createFirstPhase(page, 'Turnierbaum erstellen')
    expect(await bracketOf(page)).toEqual([
      { title: 'Halbfinale', matches: ['M1: Anna – Dieter', 'M2: Bernd – Clara'] },
      { title: 'Finale', matches: ['M3: Sieger von M1 – Sieger von M2'] },
    ])

    await addParticipants(page, ['Emil'])

    await openSection(page, 'Runden')
    const quarterfinal = { title: 'Viertelfinale', matches: ['M1: Dieter – Emil'] }
    const rebuilt = await waitUntilEqual(async () => (await bracketOf(page))[0], quarterfinal)
    expect(rebuilt).toEqual(quarterfinal)
  })

  it('locks the participants and the seeding once the first round started', async () => {
    const page = await openKnockout(['Anna', 'Bernd', 'Clara', 'Dieter'])
    await createFirstPhase(page, 'Turnierbaum erstellen')

    await startRoundNumber(page, 1)

    await expectText(
      page,
      'Der Turnierbaum steht fest: Später hinzugefügte oder zurückgezogene Teilnehmende gehören nicht dazu.',
    )
    await openSection(page, 'Tabelle')
    await expectText(
      page,
      'Der Turnierbaum bzw. die Gruppen haben begonnen. Die Setzliste kann nicht mehr geändert und es können keine Teilnehmenden mehr hinzugefügt werden.',
    )
    expect(await isBlocked(page, 'Spieler hinzufügen')).toBe(true)
  })

  it('draws the seeding at random when chosen and says the table order does not matter', async () => {
    const players = ['Anna', 'Bernd', 'Clara', 'Dieter']
    const page = await openKnockout(players, (settingsPage) =>
      chooseSetting(settingsPage, phaseField(1, '-config-seeding'), 'random'),
    )

    await openSection(page, 'Tabelle')
    await expectText(
      page,
      'Die Setzung dieser Phase wird ausgelost, deshalb ändert die Reihenfolge in der Tabelle den Turnierbaum nicht.',
    )
    await createFirstPhase(page, 'Turnierbaum erstellen')
    const sides = (await getMatches(page))
      .slice(0, 2)
      .flatMap((match) => [match.first, match.second])
    expect(sides.toSorted()).toEqual(players)
  })
})

describe('playing a knock-out bracket', () => {
  it('plays to the end with a match for third place and lists exact placements', async () => {
    const page = await openKnockout(fivePlayers, withThirdPlace)
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)

    await playOpenMatches(page, strongerWins(fivePlayers))

    expect(await bracketOf(page)).toEqual([
      { title: 'Viertelfinale', matches: ['M1: Dieter 1 (Sieger) – Emil 0'] },
      {
        title: 'Halbfinale',
        matches: ['M2: Anna 1 (Sieger) – Dieter 0', 'M3: Bernd 1 (Sieger) – Clara 0'],
      },
      { title: 'Spiel um Platz 3', matches: ['M4: Dieter 0 – Clara 1 (Sieger)'] },
      { title: 'Finale', matches: ['M5: Anna 1 (Sieger) – Bernd 0'] },
    ])
    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1 Anna', '2 Bernd', '3 Clara', '4 Dieter', '5 Emil'])
  })

  it('shares the places of everybody who is out in the same round', async () => {
    const players = ['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil', 'Frida']
    const page = await openKnockout(players)
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)
    // The quarterfinals first: who is still in shares the top places.
    await fillScores(page, { first: 'Clara', second: 'Frida', sets: [[11, 5]] })
    await fillScores(page, { first: 'Dieter', second: 'Emil', sets: [[11, 5]] })
    await openSection(page, 'Tabelle')
    await expectPlacements(page, [
      '1–4 Anna',
      '1–4 Bernd',
      '1–4 Clara',
      '1–4 Dieter',
      '5–6 Emil',
      '5–6 Frida',
    ])

    await playOpenMatches(page, strongerWins(players))

    await openSection(page, 'Tabelle')
    await expectPlacements(page, [
      '1 Anna',
      '2 Bernd',
      '3–4 Clara',
      '3–4 Dieter',
      '5–6 Emil',
      '5–6 Frida',
    ])
  })

  it('blocks a change that would alter who plays a follow-up match with a result', async () => {
    const players = ['Anna', 'Bernd', 'Clara', 'Dieter']
    const page = await openKnockout(players)
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)
    await playOpenMatches(page, strongerWins(players))

    await typeScores(page, { first: 'Anna', second: 'Dieter', sets: [[5, 11]] })

    await expectText(
      page,
      'Diese Änderung würde ändern, wer das nächste Spiel bestreitet, das bereits ein Ergebnis hat. Leere zuerst das Ergebnis des Folgespiels.',
    )
    expect((await bracketOf(page)).at(-1)).toEqual({
      title: 'Finale',
      matches: ['M3: Anna 1 (Sieger) – Bernd 0'],
    })
  })

  it('gives the final its own number of sets to win', async () => {
    const players = ['Anna', 'Bernd', 'Clara', 'Dieter']
    const page = await openKnockout(players, async (settingsPage) => {
      await setSettingChecked(settingsPage, phaseField(1, '-config-format-0-own'), true)
      await typeIntoField(settingsPage, phaseField(1, '-config-format-0-games'), '2')
    })
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)
    await fillScores(page, { first: 'Anna', second: 'Dieter', sets: [[11, 5]] })
    await fillScores(page, { first: 'Bernd', second: 'Clara', sets: [[11, 5]] })

    // One set decided the semifinals; the final needs two.
    await typeScores(page, { first: 'Anna', second: 'Bernd', sets: [[11, 5]] })
    await expectMatchResult(page, 'Begegnung 1: Anna gegen Bernd', null)
    await fillScores(page, {
      first: 'Anna',
      second: 'Bernd',
      sets: [
        [11, 5],
        [11, 7],
      ],
    })
    await expectMatchResult(page, 'Begegnung 1: Anna gegen Bernd', '2:0')
  })
})

describe('knock-out results without a draw', () => {
  it('refuses a football draw and asks for the result after extra time', async () => {
    const page = await openKnockout(['Anna', 'Bernd'], undefined, (settingsPage) =>
      chooseSetting(settingsPage, '#sport', 'football'),
    )
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)

    await enterGoals(page, 1, 1)

    await expectText(
      page,
      'Kein Unentschieden im K.-o.-System: Trage das Ergebnis nach Verlängerung oder Elfmeterschießen ein.',
    )
    await expectMatchResult(page, 'Begegnung 1: Anna gegen Bernd', null)
    await enterGoals(page, 2, 1)
    await expectMatchResult(page, 'Begegnung 1: Anna gegen Bernd', '2:1')
    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1 Anna', '2 Bernd'])
  })

  it('offers only a winner for matches without sets', async () => {
    const page = await openKnockout(['Anna', 'Bernd'], undefined, (settingsPage) =>
      chooseSetting(settingsPage, '#scoring-rules', 'outcomeOnly'),
    )
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)

    await page.waitForSelector(byRole('button', '1 – Anna gewinnt'), { timeout: defaultWaitMs })
    expect(await page.$(byRole('button', 'Unentschieden'))).toBeNull()
    await clickButton(page, '2 – Bernd gewinnt')

    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1 Bernd', '2 Anna'])
    expect(await getPageText(page)).not.toContain('Unentschieden')
  })
})
