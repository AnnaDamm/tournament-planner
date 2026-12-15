import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import {
  answerOnPhone,
  checkResultOnPhone,
  sendCheckedStep,
  startReportingTournament,
} from './support/phones'
import { byRole, clickButton, defaultWaitMs, expectText } from './support/queries'
import { expectReportStatus } from './support/reports'
import { expectMatchResult } from './support/rounds'
import { useE2eSession } from './support/session'
import { chooseSetting } from './support/settings'

const session = useE2eSession()

const annaVsBernd = 'Anna gegen Bernd'
const matchOnPage = 'Begegnung 1: Anna gegen Bernd'

const startWith = (setting: (organiser: Page) => Promise<void>) =>
  startReportingTournament(session, ['Anna', 'Bernd'], { settings: setting })

/** Chooses the radio button with this name ("Du hast gewonnen", "Unentschieden") on the phone. */
const chooseOption = async (phone: Page, name: string) => {
  const radio = await phone.waitForSelector(byRole('radio', name), { timeout: defaultWaitMs })
  await radio?.click()
}

/** Chooses the answer ("Du hast gewonnen", "Bernd gewinnt") of one game on the phone. */
const chooseWinner = async (phone: Page, gameIndex: number, answer: string) => {
  const radio = byRole('radio', answer)
  const field = await phone.waitForSelector(`[data-game="${gameIndex}"] ${radio}`, {
    timeout: defaultWaitMs,
  })
  await field?.click()
}

/** Waits until the button of the match in the table of matches is pressed (the result is entered). */
const expectPressed = (organiser: Page, name: string) =>
  organiser.waitForSelector(`button[aria-label=${JSON.stringify(name)}][aria-pressed="true"]`, {
    timeout: defaultWaitMs,
  })

describe('sports with one score', () => {
  it('reports goals with one pair of fields and enters them as the result', async () => {
    const { organiser, phones } = await startWith((page) =>
      chooseSetting(page, '#sport', 'football'),
    )
    const { Anna: anna, Bernd: bernd } = phones

    await checkResultOnPhone(anna, 'Ergebnis eintragen', [[3, 1]])
    await expectText(anna, 'Stimmt das?')
    await sendCheckedStep(anna, 'Ergebnis senden')

    await expectText(bernd, 'Bitte bestätige oder korrigiere es.')
    await expectReportStatus(organiser, annaVsBernd, 'Gemeldet')
    await answerOnPhone(bernd, 'Ergebnis bestätigen', 'Ja, bestätigen')
    await expectMatchResult(organiser, matchOnPage, '3:1')
  })
})

describe('sports with game winners only', () => {
  it('asks who won each game and enters the games as the result', async () => {
    const { organiser, phones } = await startWith((page) =>
      chooseSetting(page, '#sport', 'esports'),
    )
    const { Anna: anna, Bernd: bernd } = phones

    await clickButton(anna, 'Ergebnis eintragen')
    await chooseWinner(anna, 0, 'Du hast gewonnen')
    await chooseWinner(anna, 1, 'Bernd gewinnt')
    await chooseWinner(anna, 2, 'Du hast gewonnen')
    await clickButton(anna, 'Ergebnis prüfen')
    await sendCheckedStep(anna, 'Ergebnis senden')

    await expectText(bernd, 'Bitte bestätige oder korrigiere es.')
    await answerOnPhone(bernd, 'Ergebnis bestätigen', 'Ja, bestätigen')
    await expectMatchResult(organiser, matchOnPage, '2:1')
  })
})

describe('sports without a score', () => {
  const outcomeOnly = (page: Page) => chooseSetting(page, '#scoring-rules', 'outcomeOnly')

  it('reports a win, which the opponent confirms', async () => {
    const { organiser, phones } = await startWith(outcomeOnly)
    const { Anna: anna, Bernd: bernd } = phones

    await clickButton(anna, 'Ergebnis eintragen')
    expect(await anna.$('::-p-aria([role="textbox"])')).toBeNull()
    await chooseOption(anna, 'Du hast gewonnen')
    await clickButton(anna, 'Ergebnis prüfen')
    await sendCheckedStep(anna, 'Ergebnis senden')

    await expectText(bernd, 'Bitte bestätige oder korrigiere es.')
    await answerOnPhone(bernd, 'Ergebnis bestätigen', 'Ja, bestätigen')
    await expectPressed(organiser, '1 – Anna gewinnt')
  })

  it('reports a draw', async () => {
    const { organiser, phones } = await startWith(outcomeOnly)
    const { Anna: anna, Bernd: bernd } = phones

    await clickButton(anna, 'Ergebnis eintragen')
    await chooseOption(anna, 'Unentschieden')
    await clickButton(anna, 'Ergebnis prüfen')
    await sendCheckedStep(anna, 'Ergebnis senden')

    await expectText(bernd, 'Bitte bestätige oder korrigiere es.')
    await answerOnPhone(bernd, 'Ergebnis bestätigen', 'Ja, bestätigen')
    await expectPressed(organiser, 'Unentschieden')
  })

  it('asks for a choice before the entry can be checked', async () => {
    const { phones } = await startWith(outcomeOnly)
    const { Anna: anna } = phones

    await clickButton(anna, 'Ergebnis eintragen')
    await clickButton(anna, 'Ergebnis prüfen')

    await anna.waitForSelector('[role="alert"]:not(:empty)', { timeout: defaultWaitMs })
  })
})
