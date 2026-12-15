import { describe, expect, it } from 'vitest'
import {
  closeDialog,
  answerOnPhone,
  createConflict,
  reportByAnna,
  reportOnPhone,
  startReportingTournament,
} from './support/phones'
import {
  byRole,
  clickButton,
  expectNoText,
  expectText,
  findByName,
  getPageText,
} from './support/queries'
import { expectReportStatus, getDialogText, openReportDialog } from './support/reports'
import { expectMatchResult, typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { fillScores, getMatches } from './support/tournament'

const session = useE2eSession()

const annaVsBernd = 'Anna gegen Bernd'
const matchOnPage = 'Begegnung 1: Anna gegen Bernd'

const start = () => startReportingTournament(session, ['Anna', 'Bernd'])

describe('a conflict', () => {
  it('can be neither unlocked nor discarded and says what to do', async () => {
    const { organiser, phones } = await start()
    await createConflict(organiser, phones)

    await openReportDialog(organiser, annaVsBernd, 'Konflikt, gesperrt')

    const text = await getDialogText(organiser)
    expect(text).toContain('Status: Konflikt, gesperrt')
    expect(text).toContain('Die beiden Seiten sind sich nicht einig.')
    expect(text).toContain('Anna: Korrektur abgelehnt')
    for (const name of ['Sperren', 'Entsperren', 'Meldung verwerfen']) {
      expect(await organiser.$(byRole('button', name))).toBeNull()
    }
  })

  it('is settled by the result of the organiser and comes back when it is removed', async () => {
    const { organiser, phones } = await start()
    await createConflict(organiser, phones)
    await expectText(organiser, 'Konflikt: Anna gegen Bernd')

    await fillScores(organiser, { first: 'Anna', second: 'Bernd', sets: [[11, 9]] })

    await expectMatchResult(organiser, matchOnPage, '1:0')
    await expectText(phones.Anna, 'Deine bisherigen Spiele')
    await expectText(phones.Anna, 'Ergebnis')
    await clickButton(organiser, 'Benachrichtigungen')
    await expectText(organiser, 'Zurzeit ist nichts zu klären.')
    await closeDialog(organiser)

    await typeIntoField(organiser, 'Satz 1: Anna', '')
    await typeIntoField(organiser, 'Satz 1: Bernd', '')
    await organiser.keyboard.press('Tab')

    await expectMatchResult(organiser, matchOnPage, null)
    await expectReportStatus(organiser, annaVsBernd, 'Konflikt, gesperrt')
    await expectText(phones.Anna, 'Dieses Spiel ist gesperrt. Bitte geh zur Turnierleitung.')
  })
})

describe('notifications of the organiser', () => {
  it('lists a conflict under "Zu klären" until the result is entered', async () => {
    const { organiser, phones } = await start()
    await createConflict(organiser, phones)

    await clickButton(organiser, 'Benachrichtigungen (1 neu oder offen)')

    const text = await getDialogText(organiser)
    expect(text).toContain('Zu klären')
    expect(text).toContain('Prüfe die Begegnung und trage das Ergebnis ein.')
    expect(text).toContain('Konflikt: Anna gegen Bernd')
    expect(text).toContain('Noch keine Neuigkeiten.')
    await closeDialog(organiser)
    // Closing the window does not handle the conflict.
    await findByName(organiser, 'Benachrichtigungen (1 neu oder offen)', 'button')
  })

  it('lists confirmations under "Neuigkeiten" and marks them read when closed', async () => {
    const { organiser, phones } = await start()
    await reportByAnna(phones)
    await answerOnPhone(phones.Bernd, 'Ergebnis bestätigen', 'Ja, bestätigen')
    await expectText(organiser, 'Ergebnis bestätigt: Anna gegen Bernd')

    await clickButton(organiser, 'Benachrichtigungen (1 neu oder offen)')

    const text = await getDialogText(organiser)
    expect(text).toContain('Neu: Ergebnis bestätigt: Anna gegen Bernd')
    expect(text).toContain('Zurzeit ist nichts zu klären.')
    await closeDialog(organiser)
    await findByName(organiser, 'Benachrichtigungen', 'button')
    await clickButton(organiser, 'Benachrichtigungen')
    const again = await getDialogText(organiser)
    expect(again).toContain('Ergebnis bestätigt: Anna gegen Bernd')
    expect(again).not.toContain('Neu:')
  })

  it('does not announce an old notice again after a reload', async () => {
    const { organiser, phones } = await start()
    await reportByAnna(phones)
    await answerOnPhone(phones.Bernd, 'Ergebnis bestätigen', 'Ja, bestätigen')
    await findByName(organiser, 'Ausblenden: Ergebnis bestätigt: Anna gegen Bernd', 'button')

    await organiser.reload({ waitUntil: 'load' })

    await findByName(organiser, 'Benachrichtigungen (1 neu oder offen)', 'button')
    expect(await getPageText(organiser)).not.toContain('Ergebnis bestätigt: Anna gegen Bernd')
    expect(
      await organiser.$(byRole('button', 'Ausblenden: Ergebnis bestätigt: Anna gegen Bernd')),
    ).toBeNull()
  })

  it('jumps to the report button of the match with "Zur Begegnung"', async () => {
    const { organiser, phones } = await start()
    await createConflict(organiser, phones)
    await clickButton(organiser, 'Benachrichtigungen (1 neu oder offen)')

    await clickButton(organiser, 'Zur Begegnung: Anna gegen Bernd')

    await organiser.waitForSelector('dialog[open]', { hidden: true })
    await organiser.waitForFunction(
      () =>
        document.activeElement?.getAttribute('aria-label') ===
        'Konflikt, gesperrt: Meldungen zu Anna gegen Bernd',
    )
  })

  it('hides a popup without handling its conflict', async () => {
    const { organiser, phones } = await start()
    await createConflict(organiser, phones)
    await expectText(organiser, 'Konflikt: Anna gegen Bernd')

    await clickButton(organiser, 'Ausblenden: Konflikt: Anna gegen Bernd')

    await organiser.waitForSelector(byRole('button', 'Ausblenden: Konflikt: Anna gegen Bernd'), {
      hidden: true,
    })
    await expectNoText(organiser, 'Zur Begegnung')
    await findByName(organiser, 'Benachrichtigungen (1 neu oder offen)', 'button')
  })
})

describe('matches of other pairings', () => {
  it('reports and confirms only within the own match', async () => {
    const { organiser, phones } = await startReportingTournament(session, [
      'Anna',
      'Bernd',
      'Clara',
      'David',
    ])
    const matches = await getMatches(organiser)
    const [first] = matches
    if (!first) {
      throw new Error('No match')
    }

    await reportOnPhone(phones[first.first], 'Ergebnis eintragen', [[11, 7]])

    await expectText(phones[first.second], 'Bitte bestätige oder korrigiere es.')
    const others = Object.keys(phones).filter(
      (name) => name !== first.first && name !== first.second,
    )
    // The organiser's page has processed the report, so it would have reached the others by now.
    await expectReportStatus(organiser, `${first.first} gegen ${first.second}`, 'Gemeldet')
    for (const name of others) {
      expect(await getPageText(phones[name])).not.toContain('Bitte bestätige')
    }
  })
})
