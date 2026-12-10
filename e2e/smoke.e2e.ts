import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { expectText, findByName } from './support/queries'
import { useE2eSession } from './support/session'
import { readTable } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'

const session = useE2eSession()

const players = ['Anna', 'Bernd', 'Clara', 'Dieter']

/** Name, wins and points of every row of the standings table, in table order. */
const readStandings = async (page: Parameters<typeof readTable>[0]) => {
  const rows = await readTable(page)
  return rows.map((row) => ({
    name: row['spieler'],
    wins: Number(row['siege']),
    points: row['punkte'],
  }))
}

const sortedNames = (rows: { name: string }[]) => rows.map((row) => row.name).toSorted()

describe('smoke', () => {
  it('loads the organiser app in German without errors', async () => {
    const page = await openOrganiser(session.context, session.host)

    await expectText(page, 'Turnierrangliste')
    expect(await page.title()).toContain('Tourny')
    expect(await page.$eval('html', (html) => html.lang)).toBe('de')
    await findByName(page, 'Live-Verbindung aktiv', 'status')
  })

  it('shows added participants in the table', async () => {
    const page = await openOrganiser(session.context, session.host)

    await addParticipants(page, players)

    expect(sortedNames(await readStandings(page))).toEqual(players)
  })

  it('updates the standings after the results of a Swiss round', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)

    await createRound(page)
    await startRound(page)
    const matches = await getMatches(page)
    expect(matches).toHaveLength(2)
    for (const match of matches) {
      await fillScores(page, { ...match, sets: [[11, 5]] })
    }

    await openSection(page, 'Tabelle')
    const standings = await readStandings(page)
    const winners = matches.map((match) => match.first)
    const losers = matches.map((match) => match.second)
    expect(sortedNames(standings.slice(0, 2))).toEqual(winners.toSorted())
    expect(sortedNames(standings.slice(2))).toEqual(losers.toSorted())
    expect(standings.map((row) => row.wins)).toEqual([1, 1, 0, 0])
    expect(standings.map((row) => row.points)).toEqual([
      '11:5 (+6)',
      '11:5 (+6)',
      '5:11 (-6)',
      '5:11 (-6)',
    ])
  })
})
