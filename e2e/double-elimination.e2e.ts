import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { describeBracket, readBracket } from './support/brackets'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  choosePhaseMode,
  createFirstPhase,
  expectPlacements,
  phaseField,
  playOpenMatches,
  startRoundNumber,
  strongerWins,
  type PickWinner,
} from './support/phases'
import { expectNoText, expectText } from './support/queries'
import { getRoundNames } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, setSettingChecked } from './support/settings'
import { addParticipants } from './support/tournament'

const session = useE2eSession()

const players = ['Anna', 'Bernd', 'Clara', 'Dieter']

/** The organiser with these participants, a double elimination bracket and round 1 started. */
const startDoubleElimination = async (
  participants: string[],
  configure?: (page: Page) => Promise<void>,
) => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, participants)
  await changeSettings(page, async () => {
    await choosePhaseMode(page, 1, 'doubleElimination')
    await configure?.(page)
  })
  await createFirstPhase(page, 'Turnierbaum erstellen')
  await startRoundNumber(page, 1)
  return page
}

const roundTitles = async (page: Page) => {
  const names = await getRoundNames(page)
  return names.filter((name) => name.startsWith('RUNDE'))
}

/**
 * The stronger side wins, except that Bernd, after losing the winners bracket final to Anna, wins
 * every later meeting with her: the grand final from the losers bracket and the reset.
 */
const losersChampionWinsGrandFinal = (): PickWinner => {
  let meetings = 0
  return (first, second) => {
    const isAnnaAgainstBernd = [first, second].toSorted().join() === 'Anna,Bernd'
    if (!isAnnaAgainstBernd) {
      return strongerWins(players)(first, second)
    }
    meetings += 1
    return meetings === 1 ? 'Anna' : 'Bernd'
  }
}

describe('double elimination bracket', () => {
  it('shows the winners bracket, the losers bracket and the grand final with byes', async () => {
    const page = await startDoubleElimination(['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil'])

    expect(describeBracket(await readBracket(page))).toEqual([
      { title: 'Gewinnerbaum Runde 1', matches: ['M1: Dieter – Emil'] },
      {
        title: 'Gewinnerbaum Runde 2',
        matches: ['M2: Anna – Sieger von M1', 'M3: Bernd – Clara'],
      },
      { title: 'Gewinnerbaum Finale', matches: ['M6: Sieger von M2 – Sieger von M3'] },
      { title: 'Verliererbaum Runde 1', matches: ['M4: Verlierer von M1 – Verlierer von M3'] },
      { title: 'Verliererbaum Runde 2', matches: ['M5: Sieger von M4 – Verlierer von M2'] },
      { title: 'Verliererbaum Finale', matches: ['M7: Sieger von M5 – Verlierer von M6'] },
      { title: 'Großes Finale', matches: ['M8: Sieger von M6 – Sieger von M7'] },
    ])
    await expectText(page, 'Freilos (direkt in der nächsten Runde): Anna, Bernd, Clara')
    await expectText(
      page,
      'Das Rückspiel wird nur ausgetragen, wenn der Sieger des Verliererbaums das Große Finale gewinnt.',
    )
    // The rounds of both brackets are interleaved in the round list.
    expect(await roundTitles(page)).toEqual([
      'RUNDE 1 – Gewinnerbaum, Runde 1',
      'RUNDE 2 – Gewinnerbaum, Runde 2',
      'RUNDE 3 – Verliererbaum, Runde 1',
      'RUNDE 4 – Verliererbaum, Runde 2',
      'RUNDE 5 – Finale des Gewinnerbaums',
      'RUNDE 6 – Finale des Verliererbaums',
      'RUNDE 7 – Großes Finale',
      'RUNDE 8 – Großes Finale, Rückspiel',
    ])
  })

  it('drops losers into the losers bracket and ends without a reset when the winners bracket champion wins', async () => {
    const page = await startDoubleElimination(players)

    await playOpenMatches(page, strongerWins(players))

    expect(describeBracket(await readBracket(page))).toEqual([
      {
        title: 'Gewinnerbaum Runde 1',
        matches: ['M1: Anna 1 (Sieger) – Dieter 0', 'M2: Bernd 1 (Sieger) – Clara 0'],
      },
      { title: 'Gewinnerbaum Finale', matches: ['M4: Anna 1 (Sieger) – Bernd 0'] },
      { title: 'Verliererbaum Runde 1', matches: ['M3: Dieter 0 – Clara 1 (Sieger)'] },
      { title: 'Verliererbaum Finale', matches: ['M5: Clara 0 – Bernd 1 (Sieger)'] },
      { title: 'Großes Finale', matches: ['M6: Anna 1 (Sieger) – Bernd 0'] },
    ])
    await expectText(
      page,
      'Das Rückspiel ist nicht nötig: Der Sieger des Gewinnerbaums hat das Große Finale gewonnen.',
    )
    await expectText(
      page,
      'Das Große Finale wurde ohne Rückspiel entschieden: Diese Begegnung wird nicht gespielt.',
    )
    expect((await roundTitles(page)).at(-1)).toBe(
      'RUNDE 6 – Großes Finale, Rückspiel – nicht nötig',
    )
    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1 Anna', '2 Bernd', '3 Clara', '4 Dieter'])
  })

  it('plays the grand final reset when the losers bracket champion wins the grand final', async () => {
    const page = await startDoubleElimination(players)

    const played = await playOpenMatches(page, losersChampionWinsGrandFinal())

    // Both have lost once now, so the reset is played between the same two.
    expect(played.at(-1)).toEqual({ first: 'Bernd', second: 'Anna' })
    expect(describeBracket(await readBracket(page)).slice(-2)).toEqual([
      { title: 'Großes Finale', matches: ['M6: Anna 0 – Bernd 1 (Sieger)'] },
      { title: 'Großes Finale, Rückspiel', matches: ['M7: Bernd 1 (Sieger) – Anna 0'] },
    ])
    await expectNoText(page, 'nicht nötig')
    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1 Bernd', '2 Anna', '3 Clara', '4 Dieter'])
  })

  it('lets the grand final decide when the reset is switched off', async () => {
    const page = await startDoubleElimination(players, async (settingsPage) => {
      const reset = phaseField(1, '-config-reset')
      const isOnByDefault = await settingsPage.$eval(
        reset,
        (input) => (input as HTMLInputElement).checked,
      )
      expect(isOnByDefault).toBe(true)
      await setSettingChecked(settingsPage, reset, false)
    })
    const titles = await roundTitles(page)
    expect(titles.filter((title) => title.includes('Rückspiel'))).toEqual([])

    await playOpenMatches(page, losersChampionWinsGrandFinal())

    await expectNoText(page, 'Rückspiel')
    await openSection(page, 'Tabelle')
    await expectPlacements(page, ['1 Bernd', '2 Anna', '3 Clara', '4 Dieter'])
  })
})
