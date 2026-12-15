import { describe, expect, it } from 'vitest'
import {
  answerOnPhone,
  fillPhoneScores,
  closeDialog,
  reportOnPhone,
  sendCheckedStep,
  startReportingTournament,
} from './support/phones'
import { byRole, clickButton, expectNoText, expectText, findByName } from './support/queries'
import { expectReportStatus, getDialogText, openReportDialog } from './support/reports'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const annaVsBernd = 'Anna gegen Bernd'

describe('entry errors on the phone', () => {
  it('asks for a result when nothing was typed', async () => {
    const { phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones
    await clickButton(anna, 'Ergebnis eintragen')

    await clickButton(anna, 'Ergebnis prüfen')

    await expectText(anna, 'Trage zuerst das Ergebnis ein.')
    await anna.waitForSelector(byRole('textbox', 'Du') + '[aria-invalid="true"]')
  })

  it('refuses a score without a winner and explains it', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones
    await clickButton(anna, 'Ergebnis eintragen')
    await anna.locator(byRole('textbox', 'Du')).fill('11')
    await anna.locator(byRole('textbox', 'Bernd')).fill('11')

    await clickButton(anna, 'Ergebnis prüfen')

    await expectText(anna, 'Dieser Stand hat keinen Sieger.')
    await expectReportStatus(organiser, annaVsBernd, 'Noch keine Meldung')
  })

  it('refuses a half entered score', async () => {
    const { phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones
    await clickButton(anna, 'Ergebnis eintragen')
    await anna.locator(byRole('textbox', 'Du')).fill('11')

    await clickButton(anna, 'Ergebnis prüfen')

    await expectText(anna, 'Trage für beide Seiten eine ganze Zahl ein.')
  })
})

describe('changing a report', () => {
  it('lets the reporter change the own report until the opponent answered', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna, Bernd: bernd } = phones
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(bernd, '7 : 11 (deine Zahl zuerst)')

    await reportOnPhone(anna, 'Mein Ergebnis ändern', [[11, 9]])

    await expectText(bernd, '9 : 11 (deine Zahl zuerst)')
    await expectText(anna, '11 : 9 (deine Zahl zuerst)')
    await openReportDialog(organiser, annaVsBernd, 'Gemeldet')
    expect(await getDialogText(organiser)).toContain('Gemeldet von Anna\n11:9')
    await closeDialog(organiser)
    // The change did not use up the one correction of the opponent.
    await findByName(bernd, 'Ergebnis korrigieren', 'button')
  })
})

describe('alerts on the phone', () => {
  it('shows a banner and counts the answer owed in the tab title', async () => {
    const { phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna, Bernd: bernd } = phones
    expect(await bernd.title()).toBe('Tourny — Tourny')

    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])

    await expectText(bernd, 'Anna hat ein Ergebnis gemeldet. Bitte bestätige oder korrigiere es.')
    await findByName(bernd, 'Zum Spiel gegen Anna', 'button')
    await bernd.waitForFunction(() => document.title === '(1) Tourny — Tourny')
    expect(await anna.title()).toBe('Tourny — Tourny')

    await reportOnPhone(bernd, 'Ergebnis korrigieren', [[9, 11]])

    await expectText(
      anna,
      'Bernd hat das Ergebnis korrigiert. Bitte nimm die Korrektur an oder lehne sie ab.',
    )
    await anna.waitForFunction(() => document.title === '(1) Tourny — Tourny')
    await bernd.waitForFunction(() => document.title === 'Tourny — Tourny')

    await answerOnPhone(anna, 'Korrektur annehmen', 'Ja, annehmen')

    await anna.waitForFunction(() => document.title === 'Tourny — Tourny')
    await expectNoText(anna, 'Bitte nimm die Korrektur an')
  })
})

describe('tapping twice', () => {
  it('ignores a tap on "Ergebnis senden" right after the check step opened', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones
    await clickButton(anna, 'Ergebnis eintragen')
    await fillPhoneScores(anna, [[11, 7]])

    // The tap happens inside the page in the moment the button appears, so it does not depend on
    // how fast the test's connection to the browser answers.
    const tapSend = anna.waitForFunction(
      () => {
        const send = [...document.querySelectorAll('button')].find(
          (button) => button.textContent?.trim() === 'Ergebnis senden',
        )
        send?.click()
        return send !== undefined
      },
      { polling: 'mutation' },
    )
    await clickButton(anna, 'Ergebnis prüfen')
    await tapSend

    // The tap came within half a second of the check step opening, so it did nothing.
    await expect(
      anna.waitForSelector(byRole('button', 'Ergebnis senden'), { hidden: true, timeout: 300 }),
    ).rejects.toThrow()
    await sendCheckedStep(anna, 'Ergebnis senden')

    await expectReportStatus(organiser, annaVsBernd, 'Gemeldet')
    await openReportDialog(organiser, annaVsBernd, 'Gemeldet')
    const history = await getDialogText(organiser)
    expect(history.match(/Anna: Ergebnis gemeldet/g)).toHaveLength(1)
  })
})
