import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  button,
  byRole,
  clickButton,
  defaultWaitMs,
  expectNoText,
  expectText,
} from './support/queries'
import {
  createEmptyRound,
  getByeNames,
  getMatchDescriptions,
  getRoundNames,
} from './support/rounds'
import { useE2eSession } from './support/session'
import { readTable } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
  type MatchSides,
} from './support/tournament'

const session = useE2eSession()

const fourPlayers = ['Anna', 'Bernd', 'Clara', 'Dieter']
const fivePlayers = [...fourPlayers, 'Emil']

const pairKey = ({ first, second }: MatchSides) => [first, second].toSorted().join('–')

/** Enters 11:5 for the first side of every match of the newest round that has no result yet. */
const finishOpenMatches = async (page: Page, matches: MatchSides[]) => {
  for (const match of matches) {
    await fillScores(page, { ...match, sets: [[11, 5]] })
  }
}

/** The matches of the newest round: the last `count` matches on the page. */
const getNewestMatches = async (page: Page, count: number) => {
  const matches = await getMatches(page)
  return matches.slice(-count)
}

describe('round lifecycle', () => {
  it('creates an empty round that waits for its pairings', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)

    await createEmptyRound(page)

    expect(await getRoundNames(page)).toEqual(['RUNDE 1'])
    await expectText(page, 'Paarungen noch nicht berechnet.')
    expect(await getMatches(page)).toEqual([])
    expect(await page.$(byRole('button', 'Runde starten'))).toBeNull()
    expect(await page.$(byRole('button', 'Diese Runde drucken'))).toBeNull()
    await button(page, 'Runde löschen').wait()
  })

  it('pairs the first round across both halves of the seeding', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)

    await createRound(page)

    expect(await getMatches(page)).toEqual([
      { first: 'Anna', second: 'Clara' },
      { first: 'Bernd', second: 'Dieter' },
    ])
    expect(await getByeNames(page)).toEqual([])
    await expectText(page, 'Paarungen von Runde 1 berechnet')
    await button(page, 'Runde starten').wait()
    await button(page, 'Paarungen neu berechnen').wait()
  })

  it('undoes the calculated pairings back to the empty round', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await createRound(page)

    await clickButton(page, 'Rückgängig')

    await expectText(page, 'Paarungen noch nicht berechnet.')
    await expectText(page, 'Änderung rückgängig gemacht.')
    expect(await getMatches(page)).toEqual([])
  })

  it('starts a round: the first match gets court 1, the next waits for it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await createRound(page)

    await startRound(page)

    expect(await getMatchDescriptions(page)).toEqual([
      'Begegnung 1: Anna gegen Clara, Feld 1, Läuft gerade',
      'Begegnung 2: Bernd gegen Dieter',
    ])
    await expectText(page, 'AKTUELLE RUNDE')
    // The started match shows its start time, the waiting one an expected start 25 + 5 later.
    const times = await page.$$eval('main fieldset time', (elements) =>
      elements.map((element) => ({ title: element.title, time: element.getAttribute('datetime') })),
    )
    expect(times.map((time) => time.title)).toEqual(['Gestartet um', 'Erwarteter Start'])
    const [started, expected] = times.map((time) => new Date(time.time ?? '').getTime())
    expect(((expected ?? 0) - (started ?? 0)) / 60_000).toBe(30)
  })

  it('gives the next match the court of a finished one', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await createRound(page)
    await startRound(page)

    await fillScores(page, { first: 'Anna', second: 'Clara', sets: [[11, 7]] })

    await page.waitForFunction(
      () =>
        document.body.innerText.includes('Begegnung 2: Bernd gegen Dieter, Feld 1, Läuft gerade'),
      { timeout: defaultWaitMs },
    )
    expect(await getMatchDescriptions(page)).toEqual([
      'Begegnung 1: Anna gegen Clara',
      'Begegnung 2: Bernd gegen Dieter, Feld 1, Läuft gerade',
    ])
  })

  it('starts the first round by itself when the first result is entered', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await createRound(page)

    await fillScores(page, { first: 'Bernd', second: 'Dieter', sets: [[11, 9]] })

    await page.waitForSelector(byRole('button', 'Runde starten'), {
      hidden: true,
      timeout: defaultWaitMs,
    })
    await expectText(page, 'AKTUELLE RUNDE')
  })

  it('offers re-rolling and deleting only while the round has no score', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await createRound(page)
    await startRound(page)
    await button(page, 'Paarungen neu berechnen').wait()
    await button(page, 'Runde löschen').wait()

    await fillScores(page, { first: 'Anna', second: 'Clara', sets: [[11, 7]] })

    expect(await page.$(byRole('button', 'Paarungen neu berechnen'))).toBeNull()
    expect(await page.$(byRole('button', 'Runde löschen'))).toBeNull()
    // A match with a score is locked: its participants can no longer be moved.
    expect(await page.$(byRole('button', 'Teilnehmenden verschieben: Anna'))).toBeNull()
    await button(page, 'Teilnehmenden verschieben: Bernd').wait()
  })

  it('deletes a round and brings it back with undo', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await createRound(page)

    await clickButton(page, 'Runde löschen')

    await expectText(page, 'Runde 1 gelöscht')
    await expectText(page, 'Noch keine Runden')
    expect(await getRoundNames(page)).toEqual([])

    await clickButton(page, 'Rückgängig')

    await expectText(page, 'Änderung rückgängig gemacht.')
    expect(await getMatches(page)).toEqual([
      { first: 'Anna', second: 'Clara' },
      { first: 'Bernd', second: 'Dieter' },
    ])
  })

  it('undoes with Ctrl+Z and the undo button of the header', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await createRound(page)
    await clickButton(page, 'Runde löschen')
    await expectText(page, 'Noch keine Runden')

    await page.keyboard.down('Control')
    await page.keyboard.press('KeyZ')
    await page.keyboard.up('Control')

    await page.waitForSelector(byRole('button', 'Runde starten'), { timeout: defaultWaitMs })
    await clickButton(page, 'Runde löschen')
    await expectText(page, 'Noch keine Runden')
    await clickButton(page, 'Letzte Änderung rückgängig machen (Strg+Z)')
    await page.waitForSelector(byRole('button', 'Runde starten'), { timeout: defaultWaitMs })
    expect(await getRoundNames(page)).toEqual(['RUNDE 1'])
  })
})

describe('byes', () => {
  it('gives one of an odd number of participants a bye instead of a match', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fivePlayers)

    await createRound(page)

    const byes = await getByeNames(page)
    expect(byes).toHaveLength(1)
    const [bye] = byes
    const matches = await getMatches(page)
    const paired = matches.flatMap((match) => [match.first, match.second])
    expect(matches).toHaveLength(2)
    expect([...paired, bye].toSorted()).toEqual(fivePlayers)
    await button(page, 'Bye neu berechnen').wait()
  })

  it('re-rolls the bye of an unstarted round and keeps one bye', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fivePlayers)
    await createRound(page)

    await clickButton(page, 'Bye neu berechnen')

    await expectText(page, 'Paarungen von Runde 1 neu berechnet')
    expect(await getByeNames(page)).toHaveLength(1)
    expect(await getMatches(page)).toHaveLength(2)
  })

  it('counts the bye as the best possible win once the next round starts', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fivePlayers)
    await createRound(page)
    await startRound(page)
    const [firstBye] = await getByeNames(page)
    await finishOpenMatches(page, await getMatches(page))

    await createRound(page)

    // Round 2 started by itself (round 1 is complete), so the bye of round 1 counts now.
    await expectText(page, 'AKTUELLE RUNDE')
    const byes = await getByeNames(page)
    expect(byes).toHaveLength(2)
    expect(byes[1]).not.toBe(firstBye)
    await openSection(page, 'Tabelle')
    const rows = await readTable(page)
    const byeRow = rows.find((row) => row['spieler'] === firstBye)
    expect(byeRow?.['siege']).toBe('1')
    expect(byeRow?.['sätze']).toBe('1:0 (+1)')
    expect(byeRow?.['punkte']).toBe('21:0 (+21)')
  })
})

describe('narrow screens', () => {
  it('keeps a long bye name inside the page on a phone', async () => {
    const page = await openOrganiser(session.context, session.host)
    // Every name is long, because the bye goes to any of them.
    await addParticipants(page, [
      'Anna-Maria Musterfrau-Beispiel',
      'Bernd-Josef Beispielmann-Muster',
      'Clara-Sophie Langername-Testfall',
    ])
    await createRound(page)
    await startRound(page)

    await page.setViewport({ width: 390, height: 844 })

    await page.waitForFunction(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      { timeout: defaultWaitMs },
    )
    const [bye] = await getByeNames(page)
    // The bye sits below the start time in the round title, not beside it.
    const layout = await page.$eval(byRole('button', `Freilos: ${bye}`), (byeButton) => {
      const section = byeButton.closest('section')
      const startTime = section?.querySelector('time[title="Gestartet um"]')
      return {
        byeTop: byeButton.getBoundingClientRect().top,
        titleBottom: startTime?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY,
      }
    })
    expect(layout.byeTop).toBeGreaterThanOrEqual(layout.titleBottom)
  })
})

describe('later rounds', () => {
  it('pairs three rounds of four without a rematch', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    const pairs: string[] = []

    for (let round = 1; round <= 3; round += 1) {
      await createRound(page)
      const matches = await getNewestMatches(page, 2)
      pairs.push(...matches.map(pairKey))
      await finishOpenMatches(page, matches)
    }

    expect(new Set(pairs).size).toBe(6)
    expect(await getRoundNames(page)).toEqual(['RUNDE 1', 'RUNDE 2', 'RUNDE 3'])
  })

  it('pairs the second round by the ranking: winners against winners', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await createRound(page)
    await startRound(page)
    await fillScores(page, { first: 'Anna', second: 'Clara', sets: [[11, 3]] })
    await fillScores(page, { first: 'Bernd', second: 'Dieter', sets: [[11, 9]] })

    await createRound(page)

    const matches = await getNewestMatches(page, 2)
    expect(matches.map(pairKey).toSorted()).toEqual(['Anna–Bernd', 'Clara–Dieter'])
  })

  it('leaves positions unknown until the earlier round is final and fills them later', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await createRound(page)
    await startRound(page)
    await fillScores(page, { first: 'Anna', second: 'Clara', sets: [[11, 3]] })

    await createRound(page)

    await expectText(page, '<noch nicht bekannt>')
    await button(page, 'Weitere befüllen').wait()
    await fillScores(page, { first: 'Bernd', second: 'Dieter', sets: [[11, 9]] })
    await clickButton(page, 'Weitere befüllen')

    await page.waitForSelector(byRole('button', 'Weitere befüllen'), {
      hidden: true,
      timeout: defaultWaitMs,
    })
    await expectNoText(page, '<noch nicht bekannt>')
    const roundTwo = await getNewestMatches(page, 2)
    expect(roundTwo.map(pairKey).toSorted()).toEqual(['Anna–Bernd', 'Clara–Dieter'])
  })
})

describe('planned rounds', () => {
  it('ends the Swiss phase after the suggested number of rounds', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, fourPlayers)
    await clickButton(page, 'Turniereinstellungen')
    await expectText(page, 'Vorschlag für 4 Teilnehmende: 2 Runden.')
    await clickButton(page, 'Vorschlag übernehmen (2 Runden)')
    await clickButton(page, 'Speichern')
    await page.waitForSelector('dialog[open]', { hidden: true, timeout: defaultWaitMs })

    for (let round = 1; round <= 2; round += 1) {
      await createRound(page)
      await finishOpenMatches(page, await getNewestMatches(page, 2))
    }

    expect(await getRoundNames(page)).toEqual(['RUNDE 1 von 2', 'RUNDE 2 von 2'])
    expect(await page.$(byRole('button', 'Runde erstellen'))).toBeNull()
  })
})
