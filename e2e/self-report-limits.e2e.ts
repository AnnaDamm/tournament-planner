import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import {
  closeDialog,
  reportByAnna,
  reportOnPhone,
  sendCheckedStep,
  startReportingTournament,
} from './support/phones'
import {
  clickButton,
  expectText,
  findButtonByPrefix,
  findByName,
  getPageText,
} from './support/queries'
import { advanceClock } from './support/clock'
import { expectReportStatus, getDialogText, openReportDialog } from './support/reports'
import { typeIntoField } from './support/rounds'
import { openAnotherTab, showTab } from './support/tabs'
import { useE2eSession } from './support/session'
import { changeSettings } from './support/settings'
import { fillScores } from './support/tournament'

const session = useE2eSession()

const annaVsBernd = 'Anna gegen Bernd'

// The check of the time limit runs every ten seconds of real time. A shift of a few seconds past
// the one-minute limit keeps the check on its normal path: after a long jump it assumes the
// computer was asleep and skips that round.
const overdueShiftMinutes = 65 / 60
const checkIntervalWaitMs = 15_000

const start = () => startReportingTournament(session, ['Anna', 'Bernd'])

// The browser logs a failed request of a phone without a connection, and a refusal (403) by the
// host while self-reporting is switched off (probably of the live data stream), as console errors.
const offlinePhones = { phoneErrors: ['ERR_INTERNET_DISCONNECTED'] }
const switchedOffPhones = { phoneErrors: ['403 (Forbidden)'] }

const setReportLimit = (organiser: Page, minutes: number) =>
  changeSettings(organiser, () => typeIntoField(organiser, '#report-overdue', String(minutes)))

describe('time limit for answers', () => {
  it('marks an unanswered report as overdue and reminds the silent side', async () => {
    const { organiser, phones } = await start()
    await setReportLimit(organiser, 1)
    await reportByAnna(phones)

    await advanceClock(organiser, overdueShiftMinutes)

    await expectText(organiser, 'Meldung überfällig: Anna gegen Bernd', checkIntervalWaitMs)
    await expectText(
      phones.Bernd,
      'Erinnerung: Anna wartet noch auf deine Antwort.',
      checkIntervalWaitMs,
    )
    await findByName(phones.Bernd, 'Zum Spiel gegen Anna', 'button')
    await clickButton(organiser, 'Benachrichtigungen (1 neu oder offen)')
    const inbox = await getDialogText(organiser)
    expect(inbox).toContain('Neu: Meldung überfällig: Anna gegen Bernd')
    expect(inbox.match(/Meldung überfällig/g)).toHaveLength(1)
    await clickButton(organiser, 'Schließen')
    await openReportDialog(organiser, annaVsBernd, 'Gemeldet')
    expect(await getDialogText(organiser)).toContain('Automatisch: Meldung überfällig')
    // The reporter is not reminded of an answer owed by the other side.
    expect(await getPageText(phones.Anna)).not.toContain('Erinnerung')
  })

  it('still marks the report overdue after a reload', async () => {
    const { organiser, phones } = await start()
    await setReportLimit(organiser, 1)
    await reportByAnna(phones)
    await expectReportStatus(organiser, annaVsBernd, 'Gemeldet')

    await organiser.reload({ waitUntil: 'load' })
    await advanceClock(organiser, overdueShiftMinutes)

    await expectText(organiser, 'Meldung überfällig: Anna gegen Bernd', checkIntervalWaitMs)
  })
})

describe('several organiser tabs', () => {
  it('lists an overdue report once although two organiser tabs are open', async () => {
    const { organiser, phones } = await start()
    await setReportLimit(organiser, 1)
    await reportByAnna(phones)
    const second = await openAnotherTab(session.context, session.host)
    await advanceClock(organiser, overdueShiftMinutes)
    await advanceClock(second, overdueShiftMinutes)

    await expectText(second, 'Meldung überfällig: Anna gegen Bernd', checkIntervalWaitMs)
    await showTab(organiser)
    await expectText(organiser, 'Meldung überfällig: Anna gegen Bernd', checkIntervalWaitMs)

    // The notices live in the tab that processes the reports of the phones, so the other tab may
    // list none; no tab may list the notice twice.
    for (const tab of [second, organiser]) {
      await showTab(tab)
      const bell = await findButtonByPrefix(tab, 'Benachrichtigungen')
      await bell.click()
      const inbox = await getDialogText(tab)
      const count = inbox.match(/Meldung überfällig/g)?.length ?? 0
      expect(count).toBeLessThanOrEqual(1)
      if (tab === organiser) {
        expect(count).toBe(1)
      }
      await closeDialog(tab)
    }
  })
})

describe('sending without a connection', () => {
  it('keeps the entry and sends it again by itself', async () => {
    const { organiser, phones } = await startReportingTournament(
      session,
      ['Anna', 'Bernd'],
      offlinePhones,
    )
    const { Anna: anna } = phones
    await anna.setOfflineMode(true)

    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])

    await expectText(
      anna,
      'Keine Verbindung. Dieses Handy sendet es von selbst erneut; lass die Seite geöffnet.',
    )
    await expectText(anna, 'Deine Eingabe:')
    await expectReportStatus(organiser, annaVsBernd, 'Noch keine Meldung')

    await anna.setOfflineMode(false)

    await expectText(anna, 'Warten auf die Bestätigung der Gegenseite.', checkIntervalWaitMs)
    await expectReportStatus(organiser, annaVsBernd, 'Gemeldet')
    await expectText(phones.Bernd, 'Bitte bestätige oder korrigiere es.')
  })

  it('keeps the entry while self-reporting is switched off and sends it when it is back on', async () => {
    const { organiser, phones } = await startReportingTournament(session, ['Anna', 'Bernd'], {
      phoneErrors: [...offlinePhones.phoneErrors, ...switchedOffPhones.phoneErrors],
    })
    const { Anna: anna } = phones
    await anna.setOfflineMode(true)
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(anna, 'Keine Verbindung.')
    await changeSettings(organiser, async () => {
      await organiser.click('#self-reporting')
    })

    await anna.setOfflineMode(false)

    // The phone hides its matches while self-reporting is off (the "not sent yet" text of the entry
    // shows only for a moment), but it keeps the entry and sends it when the setting is back on.
    await expectText(
      anna,
      'Die Turnierleitung hat die Selbsteintragung ausgeschaltet. Deine Registrierung bleibt erhalten.',
      checkIntervalWaitMs,
    )
    await changeSettings(organiser, async () => {
      await organiser.click('#self-reporting')
    })

    await expectReportStatus(organiser, annaVsBernd, 'Gemeldet', checkIntervalWaitMs)
  })

  it('gives the entry up when the organiser entered the result meanwhile', async () => {
    const { organiser, phones } = await startReportingTournament(
      session,
      ['Anna', 'Bernd'],
      offlinePhones,
    )
    const { Anna: anna } = phones
    await anna.setOfflineMode(true)
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(anna, 'Keine Verbindung.')

    await fillScores(organiser, { first: 'Anna', second: 'Bernd', sets: [[9, 11]] })

    await expectText(anna, 'Deine bisherigen Spiele')
    await expectText(
      anna,
      'Dieses Spiel hat bereits ein Ergebnis; deine Eingabe wurde nicht verwendet.',
    )
    await anna.setOfflineMode(false)
    await expectReportStatus(organiser, annaVsBernd, 'Noch keine Meldung')
  })

  it('gives the entry up when the organiser locked the match meanwhile', async () => {
    const { organiser, phones } = await startReportingTournament(
      session,
      ['Anna', 'Bernd'],
      offlinePhones,
    )
    const { Anna: anna } = phones
    await anna.setOfflineMode(true)
    await reportOnPhone(anna, 'Ergebnis eintragen', [[11, 7]])
    await expectText(anna, 'Keine Verbindung.')

    await openReportDialog(organiser, annaVsBernd, 'Noch keine Meldung')
    await clickButton(organiser, 'Sperren')

    await expectText(
      anna,
      'Dieses Spiel ist gesperrt; deine Eingabe wurde nicht verwendet. Bitte geh zur Turnierleitung.',
    )
    await anna.setOfflineMode(false)
    await expectText(organiser, 'Status: Gesperrt')
  })

  it('gives an answer up when the report it answers changed meanwhile', async () => {
    const { organiser, phones } = await startReportingTournament(
      session,
      ['Anna', 'Bernd'],
      offlinePhones,
    )
    const { Anna: anna, Bernd: bernd } = phones
    await reportByAnna(phones)
    await bernd.setOfflineMode(true)
    await clickButton(bernd, 'Ergebnis bestätigen')
    await sendCheckedStep(bernd, 'Ja, bestätigen')
    await expectText(bernd, 'Keine Verbindung.')

    await reportOnPhone(anna, 'Mein Ergebnis ändern', [[11, 9]])

    await expectText(
      bernd,
      'Das Spiel hat sich inzwischen geändert. Bitte prüfe den aktuellen Stand.',
    )
    await expectText(bernd, '9 : 11 (deine Zahl zuerst)')
    await findByName(bernd, 'Ergebnis bestätigen', 'button')
    await bernd.setOfflineMode(false)
    await expectReportStatus(organiser, annaVsBernd, 'Gemeldet')
  })
})

describe('self-reporting switched off', () => {
  it('stops the phones and the registration page and comes back when switched on', async () => {
    const { organiser, phones } = await startReportingTournament(
      session,
      ['Anna', 'Bernd'],
      switchedOffPhones,
    )
    await reportByAnna(phones)

    await changeSettings(organiser, async () => {
      await organiser.click('#self-reporting')
    })

    for (const phone of [phones.Anna, phones.Bernd]) {
      await expectText(
        phone,
        'Die Turnierleitung hat die Selbsteintragung ausgeschaltet. Deine Registrierung bleibt erhalten.',
      )
      expect(await getPageText(phone)).not.toContain('Dein aktuelles Spiel')
    }
    await openReportDialog(organiser, annaVsBernd, 'Gemeldet')
    expect(await getDialogText(organiser)).toContain(
      'Die Spieler-Meldung ist für dieses Turnier ausgeschaltet. Offene Meldungen bleiben unverändert erhalten.',
    )
    await clickButton(organiser, 'Schließen')

    await changeSettings(organiser, async () => {
      await organiser.click('#self-reporting')
    })

    await expectText(
      phones.Bernd,
      'Die Gegenseite hat ein Ergebnis gemeldet. Bestätige oder korrigiere es.',
    )
    await findByName(phones.Bernd, 'Ergebnis bestätigen', 'button')
  })
})
