import { describe, expect, it } from 'vitest'
import {
  closeDialog,
  answerOnPhone,
  reportByAnna,
  reportOnPhone,
  startReportingTournament,
} from './support/phones'
import { byRole, clickButton, expectText, findByName } from './support/queries'
import { expectReportStatus, getDialogText, openReportDialog } from './support/reports'
import { expectMatchResult, typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { fillScores } from './support/tournament'

const session = useE2eSession()

const annaVsBernd = 'Anna gegen Bernd'
const matchOnPage = 'Begegnung 1: Anna gegen Bernd'

const start = () => startReportingTournament(session, ['Anna', 'Bernd'])

describe('the report dialog', () => {
  it('starts without reports and offers only locking', async () => {
    const { organiser } = await start()

    await openReportDialog(organiser, annaVsBernd, 'Noch keine Meldung')

    const text = await getDialogText(organiser)
    expect(text).toContain('Anna gegen Bernd')
    expect(text).toContain('Status: Noch keine Meldung')
    expect(text).toContain('Spieler können für diese Begegnung melden.')
    expect(text).toContain('Noch ist nichts passiert.')
    await findByName(organiser, 'Sperren', 'button')
    expect(await organiser.$(byRole('button', 'Meldung verwerfen'))).toBeNull()
  })

  it('shows the reported values, the correction and who did what', async () => {
    const { organiser, phones } = await start()
    await reportByAnna(phones)
    await reportOnPhone(phones.Bernd, 'Ergebnis korrigieren', [[9, 11]])
    await expectReportStatus(organiser, annaVsBernd, 'Korrigiert')

    await openReportDialog(organiser, annaVsBernd, 'Korrigiert')

    const text = await getDialogText(organiser)
    expect(text).toContain('Status: Korrigiert')
    expect(text).toContain('Gemeldet von Anna\n11:7')
    expect(text).toContain('Korrektur von Bernd\n11:9')
    const history = text.slice(text.indexOf('Verlauf'))
    expect(history.indexOf('Anna: Ergebnis gemeldet')).toBeGreaterThan(-1)
    expect(history.indexOf('Bernd: Korrektur gesendet')).toBeGreaterThan(
      history.indexOf('Anna: Ergebnis gemeldet'),
    )
  })

  it('returns the focus to the report button when it closes', async () => {
    const { organiser } = await start()
    await openReportDialog(organiser, annaVsBernd, 'Noch keine Meldung')

    await organiser.keyboard.press('Escape')

    await organiser.waitForSelector('dialog[open]', { hidden: true })
    const focused = await organiser.evaluate(() =>
      document.activeElement?.getAttribute('aria-label'),
    )
    expect(focused).toBe('Noch keine Meldung: Meldungen zu Anna gegen Bernd')
  })
})

describe('locking a match', () => {
  it('stops the players from reporting until it is unlocked', async () => {
    const { organiser, phones } = await start()
    await openReportDialog(organiser, annaVsBernd, 'Noch keine Meldung')

    await clickButton(organiser, 'Sperren')

    await expectText(organiser, 'Status: Gesperrt')
    await expectText(organiser, 'Solange die Begegnung gesperrt ist, können Spieler nichts melden.')
    for (const phone of [phones.Anna, phones.Bernd]) {
      await expectText(phone, 'Dieses Spiel ist gesperrt. Bitte geh zur Turnierleitung.')
      expect(await phone.$(byRole('button', 'Ergebnis eintragen'))).toBeNull()
    }

    await clickButton(organiser, 'Entsperren')

    await expectText(organiser, 'Status: Noch keine Meldung')
    await expectText(phones.Anna, 'Noch kein Ergebnis gemeldet.')
    await findByName(phones.Anna, 'Ergebnis eintragen', 'button')
    const text = await getDialogText(organiser)
    expect(text).toContain('Turnierleitung: Begegnung gesperrt')
    expect(text).toContain('Turnierleitung: Begegnung entsperrt')
    await closeDialog(organiser)
    await expectReportStatus(organiser, annaVsBernd, 'Noch keine Meldung')
  })

  it('names the lock next to the report status and keeps the report', async () => {
    const { organiser, phones } = await start()
    await reportByAnna(phones)
    await openReportDialog(organiser, annaVsBernd, 'Gemeldet')

    await clickButton(organiser, 'Sperren')

    await expectText(organiser, 'Status: Gemeldet, gesperrt')
    await expectText(phones.Bernd, 'Dieses Spiel ist gesperrt. Bitte geh zur Turnierleitung.')
    await closeDialog(organiser)
    await expectReportStatus(organiser, annaVsBernd, 'Gemeldet, gesperrt')
  })
})

describe('discarding a report', () => {
  it('asks once more, then removes what the players sent', async () => {
    const { organiser, phones } = await start()
    await reportByAnna(phones)
    await openReportDialog(organiser, annaVsBernd, 'Gemeldet')

    await clickButton(organiser, 'Meldung verwerfen')

    await findByName(organiser, 'Wirklich verwerfen?', 'button')
    await expectText(organiser, 'Status: Gemeldet')
    await clickButton(organiser, 'Wirklich verwerfen?')

    await expectText(organiser, 'Status: Noch keine Meldung')
    await expectText(phones.Anna, 'Die Turnierleitung hat die Meldung verworfen.')
    await expectText(phones.Bernd, 'Die Turnierleitung hat die Meldung verworfen.')
    await findByName(phones.Anna, 'Ergebnis eintragen', 'button')
    expect(await phones.Bernd.$(byRole('button', 'Ergebnis bestätigen'))).toBeNull()
    expect(await getDialogText(organiser)).toContain('Turnierleitung: Meldung verworfen')
    expect(await organiser.$(byRole('button', 'Meldung verwerfen'))).toBeNull()
  })

  it('forgets the question when another action follows', async () => {
    const { organiser, phones } = await start()
    await reportByAnna(phones)
    await openReportDialog(organiser, annaVsBernd, 'Gemeldet')
    await clickButton(organiser, 'Meldung verwerfen')

    await clickButton(organiser, 'Sperren')

    await findByName(organiser, 'Meldung verwerfen', 'button')
    await expectText(organiser, 'Status: Gemeldet, gesperrt')
  })

  it('keeps the lock of the organiser', async () => {
    const { organiser, phones } = await start()
    await reportByAnna(phones)
    await openReportDialog(organiser, annaVsBernd, 'Gemeldet')
    await clickButton(organiser, 'Sperren')
    await expectText(organiser, 'Status: Gemeldet, gesperrt')

    await clickButton(organiser, 'Meldung verwerfen')
    await clickButton(organiser, 'Wirklich verwerfen?')

    await expectText(organiser, 'Status: Gesperrt')
    await expectText(phones.Anna, 'Dieses Spiel ist gesperrt. Bitte geh zur Turnierleitung.')
  })
})

describe('the organiser has the last word', () => {
  it('replaces a report that nobody answered yet', async () => {
    const { organiser, phones } = await start()
    await reportByAnna(phones)

    await fillScores(organiser, { first: 'Anna', second: 'Bernd', sets: [[11, 9]] })

    await expectMatchResult(organiser, matchOnPage, '1:0')
    for (const phone of [phones.Anna, phones.Bernd]) {
      await expectText(phone, 'Deine bisherigen Spiele')
      await expectText(phone, 'Ergebnis')
    }
    await expectText(phones.Anna, '11 : 9 (deine Zahl zuerst)')
    expect(await phones.Bernd.$(byRole('button', 'Ergebnis bestätigen'))).toBeNull()
  })

  it('replaces a result that both sides confirmed', async () => {
    const { organiser, phones } = await start()
    await reportByAnna(phones)
    await answerOnPhone(phones.Bernd, 'Ergebnis bestätigen', 'Ja, bestätigen')
    await expectMatchResult(organiser, matchOnPage, '1:0')
    await expectReportStatus(organiser, annaVsBernd, 'Bestätigt')

    await typeIntoField(organiser, 'Satz 1: Bernd', '13')
    await typeIntoField(organiser, 'Satz 1: Anna', '11')
    await organiser.keyboard.press('Tab')

    await expectMatchResult(organiser, matchOnPage, '0:1')
    await expectText(phones.Anna, '11 : 13 (deine Zahl zuerst)')
    await expectText(phones.Anna, 'Du hast verloren')
  })
})
