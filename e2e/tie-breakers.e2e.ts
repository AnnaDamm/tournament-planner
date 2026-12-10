import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { expectParticipantNames, getParticipantNames, isBlocked } from './support/participants'
import { byRole, clickButton, defaultWaitMs, expectText } from './support/queries'
import { useE2eSession } from './support/session'
import { chooseSetting, openSettings, saveSettings } from './support/settings'
import { readTable } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'

const session = useE2eSession()

const defaultOrder = [
  'Letzte Niederlage',
  'Gewonnene Sätze',
  'Verlorene Sätze',
  'Erzielte Punkte',
  'Kassierte Punkte',
]

/** The tie-breakers of the open settings, top to bottom. */
const getTieBreakers = (page: Page): Promise<string[]> =>
  page
    .$$eval(`${byRole('list', 'Reihenfolge der Tie-Breaker')} > li b`, (labels) =>
      labels.map((label) => (label.textContent ?? '').trim()),
    )
    .catch(() => [])

const waitForTieBreakers = async (page: Page, expected: string[]) => {
  await page.waitForFunction(
    (wanted: string) => {
      const list = [...document.querySelectorAll('ol')].find(
        (element) => element.getAttribute('aria-label') === 'Reihenfolge der Tie-Breaker',
      )
      const labels = [...(list?.querySelectorAll('li b') ?? [])].map((label) => label.textContent)
      return JSON.stringify(labels) === wanted
    },
    { timeout: defaultWaitMs },
    JSON.stringify(expected),
  )
}

/** Enters an 11:5 win of `winner` in the newest match of the two, whichever side it is on. */
const winMatch = async (page: Page, winner: string, loser: string) => {
  const matches = await getMatches(page)
  const match = matches.findLast(
    (item) => [item.first, item.second].toSorted().join() === [winner, loser].toSorted().join(),
  )
  if (!match) {
    throw new Error(`${winner} and ${loser} have no match`)
  }
  const points: [number, number] = match.first === winner ? [11, 5] : [5, 11]
  await fillScores(page, { ...match, sets: [points] })
}

/** Waits until the polite live region of the tie-breaker editor announces `text`. */
const expectAnnouncement = async (page: Page, text: string) => {
  await page.waitForFunction(
    (wanted: string) =>
      [...document.querySelectorAll('output[aria-live="polite"]')].some(
        (output) => output.textContent === wanted,
      ),
    { timeout: defaultWaitMs },
    text,
  )
}

const addTieBreaker = async (page: Page, id: string) => {
  await chooseSetting(page, '#tie-breakers-add', id)
  await page.click('#tie-breakers-add-button')
}

/**
 * Four players after round 1: Anna beat Clara 11:9 and Bernd beat Dieter 15:13. Anna and Bernd
 * are tied on wins, sets and losses; Bernd scored more points, Anna conceded fewer.
 */
const openAfterOneRound = async () => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
  await createRound(page)
  await startRound(page)
  await fillScores(page, { first: 'Anna', second: 'Clara', sets: [[11, 9]] })
  await fillScores(page, { first: 'Bernd', second: 'Dieter', sets: [[15, 13]] })
  await openSection(page, 'Tabelle')
  return page
}

describe('tie-breaker settings', () => {
  it('lists the default tie-breakers with the outer arrows disabled', async () => {
    const page = await openOrganiser(session.context, session.host)

    await openSettings(page)

    expect(await getTieBreakers(page)).toEqual(defaultOrder)
    expect(await isBlocked(page, 'Nach oben: Letzte Niederlage')).toBe(true)
    expect(await isBlocked(page, 'Nach unten: Kassierte Punkte')).toBe(true)
    expect(await isBlocked(page, 'Nach unten: Letzte Niederlage')).toBe(false)
    expect(await isBlocked(page, 'Auf Standard zurücksetzen')).toBe(true)
  })

  it('moves a tie-breaker down, announces it and resets to the default', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    await clickButton(page, 'Nach unten: Letzte Niederlage')

    await waitForTieBreakers(page, [
      'Gewonnene Sätze',
      'Letzte Niederlage',
      'Verlorene Sätze',
      'Erzielte Punkte',
      'Kassierte Punkte',
    ])
    await expectAnnouncement(page, 'Letzte Niederlage steht jetzt an Position 2 von 5')
    expect(await isBlocked(page, 'Auf Standard zurücksetzen')).toBe(false)

    await clickButton(page, 'Auf Standard zurücksetzen')

    await waitForTieBreakers(page, defaultOrder)
    await expectAnnouncement(page, 'Tie-Breaker auf Standard zurückgesetzt')
  })

  it('adds and removes tie-breakers and offers only the ones not in the list', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    await addTieBreaker(page, 'buchholz')

    await waitForTieBreakers(page, [...defaultOrder, 'Buchholz'])
    await expectAnnouncement(page, 'Buchholz an Position 6 hinzugefügt')
    const options = await page.$$eval('#tie-breakers-add option', (items) =>
      items.map((item) => item.textContent),
    )
    expect(options).not.toContain('Buchholz')
    expect(options).toContain('Median-Buchholz')

    await clickButton(page, 'Entfernen: Gewonnene Sätze')

    await waitForTieBreakers(page, [
      'Letzte Niederlage',
      'Verlorene Sätze',
      'Erzielte Punkte',
      'Kassierte Punkte',
      'Buchholz',
    ])
    await expectAnnouncement(page, 'Gewonnene Sätze entfernt')
  })

  it('says that the name decides when every tie-breaker is removed', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    for (const name of defaultOrder) {
      await clickButton(page, `Entfernen: ${name}`)
    }

    await expectText(page, 'Keine Tie-Breaker: Bei gleichen Matchpunkten entscheidet der Name.')
    expect(await page.$(byRole('list', 'Reihenfolge der Tie-Breaker'))).toBeNull()
  })

  it('discards the changed order with Abbrechen', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    await clickButton(page, 'Nach unten: Letzte Niederlage')

    await clickButton(page, 'Abbrechen')
    await page.waitForSelector('dialog[open]', { hidden: true, timeout: defaultWaitMs })
    await openSettings(page)

    expect(await getTieBreakers(page)).toEqual(defaultOrder)
  })

  it('names the criteria after the sport: goals in football', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    await chooseSetting(page, '#sport', 'football')

    await waitForTieBreakers(page, [
      'Letzte Niederlage',
      'Erzielte Tore',
      'Kassierte Tore',
      'Erzielte Punkte',
      'Kassierte Punkte',
    ])
    const options = await page.$$eval('#tie-breakers-add option', (items) =>
      items.map((item) => item.textContent),
    )
    expect(options).toContain('Tordifferenz')
  })
})

describe('tie-breakers in the standings', () => {
  it('ranks equal wins by the default order: more points scored first', async () => {
    const page = await openAfterOneRound()

    // Dieter scored 13 points in his loss, Clara 9.
    expect(await getParticipantNames(page)).toEqual(['Bernd', 'Anna', 'Dieter', 'Clara'])
  })

  it('ranks Anna first once fewer conceded points come before scored points', async () => {
    const page = await openAfterOneRound()
    await openSettings(page)

    await clickButton(page, 'Nach oben: Kassierte Punkte')
    await saveSettings(page)

    await expectParticipantNames(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
  })

  it('ranks by name when no tie-breaker is left', async () => {
    const page = await openAfterOneRound()
    await openSettings(page)

    for (const name of defaultOrder) {
      await clickButton(page, `Entfernen: ${name}`)
    }
    await saveSettings(page)

    await expectParticipantNames(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
  })

  it('shows a column for Buchholz and Sonneborn-Berger once they are added', async () => {
    const page = await openAfterOneRound()
    await openSettings(page)

    await addTieBreaker(page, 'buchholz')
    await addTieBreaker(page, 'sonnebornBerger')
    await saveSettings(page)

    await page.waitForFunction(
      () =>
        document.querySelector('main thead')?.textContent?.toLowerCase().includes('buchholz') ===
        true,
      { timeout: defaultWaitMs },
    )
    const rows = await readTable(page)
    const buchholz = Object.fromEntries(rows.map((row) => [row['spieler'], row['buchholz']]))
    // A winner met a player without a win, a loser met a winner.
    expect(buchholz).toEqual({ Anna: '0', Bernd: '0', Clara: '1', Dieter: '1' })
    expect(rows.map((row) => row['sonneborn-berger'])).toEqual(['0', '0', '0', '0'])
  })

  it('ranks by head-to-head before the name', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    await createRound(page)
    await startRound(page)
    // Round 1: Clara beats Anna. Round 2: Bernd beats Clara, Anna beats Dieter. Anna and Clara
    // end with one win each; Clara won their match.
    await winMatch(page, 'Clara', 'Anna')
    await winMatch(page, 'Bernd', 'Dieter')
    await createRound(page)
    await winMatch(page, 'Bernd', 'Clara')
    await winMatch(page, 'Anna', 'Dieter')
    await openSection(page, 'Tabelle')
    await openSettings(page)
    for (const name of defaultOrder) {
      await clickButton(page, `Entfernen: ${name}`)
    }
    await saveSettings(page)
    await expectParticipantNames(page, ['Bernd', 'Anna', 'Clara', 'Dieter'])

    await openSettings(page)
    await addTieBreaker(page, 'headToHead')
    await saveSettings(page)

    await expectParticipantNames(page, ['Bernd', 'Clara', 'Anna', 'Dieter'])
  })
})
