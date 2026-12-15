import { describe, expect, it } from 'vitest'
import {
  answerOnPhone,
  checkResultOnPhone,
  reportOnPhone,
  startReportingTournament,
} from './support/phones'
import { byRole, clickButton, expectNoText, expectText, findByName } from './support/queries'
import { expectReportStatus, getDialogText, openReportDialog } from './support/reports'
import { closeDialog } from './support/phones'
import { expectMatchResult } from './support/rounds'
import { useE2eSession } from './support/session'
import { openSection } from './support/navigation'
import { readTable } from './support/tables'

const session = useE2eSession()

const annaVsBernd = 'Anna gegen Bernd'
const matchOnPage = 'Begegnung 1: Anna gegen Bernd'

describe('reporting and confirming a result', () => {
  it('enters a result only after the opponent confirmed it', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna, Bernd: bernd } = phones
    await expectText(anna, 'Noch kein Ergebnis gemeldet.')

    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])

    await expectText(anna, 'Warten auf die Bestätigung der Gegenseite.')
    await expectText(anna, 'Deine Meldung:')
    await expectText(anna, 'Du hast gewonnen')
    await expectText(anna, '11 : 7 (deine Zahl zuerst)')
    await findByName(anna, 'Mein Ergebnis ändern', 'button')
    await expectText(bernd, 'Anna hat ein Ergebnis gemeldet. Bitte bestätige oder korrigiere es.')
    await findByName(bernd, 'Zum Spiel gegen Anna', 'button')
    await expectText(bernd, 'Meldung der Gegenseite:')
    await expectText(bernd, 'Du hast verloren')
    await expectText(bernd, '7 : 11 (deine Zahl zuerst)')
    await expectReportStatus(organiser, annaVsBernd, 'Gemeldet')
    await expectMatchResult(organiser, matchOnPage, null)

    await answerOnPhone(bernd, 'Ergebnis bestätigen', 'Ja, bestätigen')

    await expectMatchResult(organiser, matchOnPage, '1:0')
    await expectReportStatus(organiser, annaVsBernd, 'Bestätigt')
    await expectText(organiser, 'Ergebnis bestätigt: Anna gegen Bernd')
    await openSection(organiser, 'Tabelle')
    const rows = await readTable(organiser)
    const annaRow = rows.find((row) => row['spieler'] === 'Anna')
    expect(annaRow?.['siege']).toBe('1')
    expect(annaRow?.['punkte']).toBe('11:7 (+4)')
    for (const phone of [anna, bernd]) {
      await expectText(phone, 'Deine bisherigen Spiele')
      await expectText(phone, 'Von beiden bestätigt:')
      await expectText(phone, 'Im Moment steht kein Spiel für dich an.')
    }
  })

  it('sends nothing before the player has checked the entry', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones

    await checkResultOnPhone(anna, 'Ergebnis eintragen', [[21, 15]])

    await expectText(anna, 'Vor dem Senden prüfen')
    await expectText(anna, 'Stimmt das? Die Gegenseite wird um Bestätigung gebeten.')
    await expectText(anna, '21 : 15 (deine Zahl zuerst)')
    await expectReportStatus(organiser, annaVsBernd, 'Noch keine Meldung')
  })

  it('goes back from the check step to the entry with the typed values', async () => {
    const { phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones
    await checkResultOnPhone(anna, 'Ergebnis eintragen', [[21, 15]])

    await clickButton(anna, 'Zurück')

    await findByName(anna, 'Ergebnis prüfen', 'button')
    const values = await anna.$$eval('::-p-aria([role="textbox"])', (fields) =>
      fields.map((field) => (field as HTMLInputElement).value),
    )
    expect(values).toEqual(['21', '15'])
  })

  it('cancels the entry without sending anything', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna } = phones
    await clickButton(anna, 'Ergebnis eintragen')

    await clickButton(anna, 'Abbrechen')

    await findByName(anna, 'Ergebnis eintragen', 'button')
    await expectReportStatus(organiser, annaVsBernd, 'Noch keine Meldung')
  })

  it('lets the phone keep reporting after a reload', async () => {
    const { phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna, Bernd: bernd } = phones
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(bernd, 'Bitte bestätige oder korrigiere es.')

    await bernd.reload({ waitUntil: 'load' })

    await expectText(bernd, 'Registriert als')
    await expectText(bernd, 'Mit dem Turnier verbunden')
    await expectText(
      bernd,
      'Die Gegenseite hat ein Ergebnis gemeldet. Bestätige oder korrigiere es.',
    )
    await findByName(bernd, 'Ergebnis bestätigen', 'button')
  })
})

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

describe('one correction', () => {
  it('counts a correction that the first player accepts', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna, Bernd: bernd } = phones
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(bernd, 'Bitte bestätige oder korrigiere es.')

    await reportOnPhone(bernd, 'Ergebnis korrigieren', [[9, 11]])

    await expectText(
      bernd,
      'Du hast das Ergebnis korrigiert. Warten auf die Antwort der Gegenseite.',
    )
    await expectText(
      anna,
      'Bernd hat das Ergebnis korrigiert. Bitte nimm die Korrektur an oder lehne sie ab.',
    )
    await expectText(anna, 'Meldung der Gegenseite:')
    await expectText(anna, '11 : 9 (deine Zahl zuerst)')
    await expectReportStatus(organiser, annaVsBernd, 'Korrigiert')
    // The correction itself cannot be corrected again.
    expect(await bernd.$(byRole('button', 'Ergebnis korrigieren'))).toBeNull()
    expect(await anna.$(byRole('button', 'Ergebnis korrigieren'))).toBeNull()

    await answerOnPhone(anna, 'Korrektur annehmen', 'Ja, annehmen')

    await expectMatchResult(organiser, matchOnPage, '1:0')
    await expectReportStatus(organiser, annaVsBernd, 'Bestätigt')
    await expectText(organiser, 'Korrektur angenommen: Anna gegen Bernd')
    await openSection(organiser, 'Tabelle')
    const annaRow = (await readTable(organiser)).find((row) => row['spieler'] === 'Anna')
    expect(annaRow?.['punkte']).toBe('11:9 (+2)')
    await expectText(bernd, 'Von beiden bestätigt:')
  })

  it('counts a correction with the same values as a confirmation', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna, Bernd: bernd } = phones
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(bernd, 'Bitte bestätige oder korrigiere es.')

    await reportOnPhone(bernd, 'Ergebnis korrigieren', [[7, 11]])

    await expectMatchResult(organiser, matchOnPage, '1:0')
    await expectReportStatus(organiser, annaVsBernd, 'Bestätigt')
    await expectText(organiser, 'Ergebnis bestätigt: Anna gegen Bernd')
    await expectNoText(organiser, 'Korrektur angenommen')
    await expectText(anna, 'Von beiden bestätigt:')
    await expectText(bernd, 'Von beiden bestätigt:')
  })

  it('locks the match for good when the correction is rejected', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna, Bernd: bernd } = phones
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(bernd, 'Bitte bestätige oder korrigiere es.')
    await reportOnPhone(bernd, 'Ergebnis korrigieren', [[9, 11]])
    await expectText(anna, 'Bitte nimm die Korrektur an oder lehne sie ab.')

    await answerOnPhone(anna, 'Korrektur ablehnen', 'Ja, ablehnen')

    for (const phone of [anna, bernd]) {
      await expectText(phone, 'Dieses Spiel ist gesperrt. Bitte geh zur Turnierleitung.')
      expect(await phone.$(byRole('button', 'Ergebnis bestätigen'))).toBeNull()
      expect(await phone.$(byRole('button', 'Ergebnis eintragen'))).toBeNull()
    }
    await expectText(anna, 'Spiel gegen Bernd: Bitte zur Turnierleitung.')
    await expectText(bernd, 'Spiel gegen Anna: Bitte zur Turnierleitung.')
    await expectReportStatus(organiser, annaVsBernd, 'Konflikt, gesperrt')
    await expectMatchResult(organiser, matchOnPage, null)
    await expectText(organiser, 'Konflikt: Anna gegen Bernd')
  })

  it('shows the review text of each answer before it is sent', async () => {
    const { phones } = await startReportingTournament(session, ['Anna', 'Bernd'])
    const { Anna: anna, Bernd: bernd } = phones
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(bernd, 'Bitte bestätige oder korrigiere es.')

    await clickButton(bernd, 'Ergebnis bestätigen')

    await expectText(bernd, 'Du bestätigst das Ergebnis der Gegenseite. Es gilt dann.')
    await clickButton(bernd, 'Zurück')
    await findByName(bernd, 'Ergebnis bestätigen', 'button')
  })
})
