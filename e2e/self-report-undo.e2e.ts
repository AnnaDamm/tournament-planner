import { describe, expect, it } from 'vitest'
import { reportOnPhone, startReportingTournament } from './support/phones'
import { openSection } from './support/navigation'
import { isBlocked } from './support/participants'
import { clickButton, expectText, findByName, fillLabelled } from './support/queries'
import { expectReportStatus, openReportDialog } from './support/reports'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const undoButton = 'Letzte Änderung rückgängig machen (Strg+Z)'
const four = ['Anna', 'Bernd', 'Clara', 'Dieter']

describe('undo and player reports', () => {
  it('keeps a received report when an earlier change is undone', async () => {
    const { organiser, phones } = await startReportingTournament(session, four)
    await openSection(organiser, 'Tabelle')
    await clickButton(organiser, 'Teilnahme aufgeben: Dieter')
    await findByName(organiser, undoButton, 'button')
    await reportOnPhone(phones.Anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(phones.Clara, 'Bitte bestätige oder korrigiere es.')

    await clickButton(organiser, undoButton)

    await findByName(organiser, 'Teilnahme aufgeben: Dieter', 'button')
    await openSection(organiser, 'Runden')
    await expectReportStatus(organiser, 'Anna gegen Clara', 'Gemeldet')
    await expectText(phones.Clara, 'Bitte bestätige oder korrigiere es.')
  })

  it('ends the undo history when the organiser locks a match', async () => {
    const { organiser } = await startReportingTournament(session, four)
    await openSection(organiser, 'Tabelle')
    await clickButton(organiser, 'Teilnahme aufgeben: Dieter')
    expect(await isBlocked(organiser, undoButton)).toBe(false)
    await openSection(organiser, 'Runden')

    await openReportDialog(organiser, 'Anna gegen Clara', 'Noch keine Meldung')
    await clickButton(organiser, 'Sperren')
    await expectText(organiser, 'Status: Gesperrt')
    await organiser.keyboard.press('Escape')

    // The button stays focusable but has nothing left to undo.
    expect(await isBlocked(organiser, undoButton)).toBe(true)
  })

  it('does not take a sent message back', async () => {
    const { organiser, phones } = await startReportingTournament(session, four)
    await openSection(organiser, 'Registrierung')
    await clickButton(organiser, 'Nachricht an Anna senden')
    await fillLabelled(organiser, 'Nachricht', 'Hallo Anna')
    await clickButton(organiser, 'Senden')
    await expectText(phones.Anna, 'Hallo Anna')
    await organiser.keyboard.press('Escape')
    await openSection(organiser, 'Tabelle')
    await clickButton(organiser, 'Teilnahme aufgeben: Dieter')

    await clickButton(organiser, undoButton)

    await openSection(organiser, 'Registrierung')
    await clickButton(organiser, 'Nachricht an Anna senden')
    await expectText(organiser, 'Hallo Anna')
    expect(await phones.Anna.title()).toContain('(1)')
  })
})
