import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { isBlocked } from './support/participants'
import { openOrganiser } from './support/pages'
import {
  choosePhaseMode,
  createFirstPhase,
  phaseField,
  playOpenMatches,
  readGroupTable,
  startRoundNumber,
  strongerWins,
} from './support/phases'
import { byRole, clickButton, defaultWaitMs, expectText, getPageText } from './support/queries'
import { getRoundNames, typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, chooseSetting } from './support/settings'
import { addParticipants, getMatches } from './support/tournament'

const session = useE2eSession()

const sevenPlayers = ['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil', 'Frida', 'Gustav']
const fourPlayers = ['Anna', 'Bernd', 'Clara', 'Dieter']

type GroupOptions = { groups: number; legs?: '1' | '2' }

/** The organiser with these participants and a group phase as the only phase, not created yet. */
const openGroupPhase = async (players: string[], { groups, legs = '1' }: GroupOptions) => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, players)
  await changeSettings(page, async () => {
    await choosePhaseMode(page, 1, 'roundRobin')
    await typeIntoField(page, phaseField(1, '-config-count'), String(groups))
    await chooseSetting(page, phaseField(1, '-config-legs'), legs)
  })
  return page
}

/** Every match of the rounds page as "Anna – Dieter: A", with the group its badge names. */
const getMatchGroups = (page: Page) =>
  page.$$eval('fieldset > legend', (legends) =>
    legends.flatMap((legend) => {
      const sides = /^Begegnung \d+: (.+?) gegen (.+?)(?:, |$)/.exec(legend.textContent ?? '')
      const row = legend.parentElement
      const group = row ? /Gruppe ([A-Z])/.exec(row.innerText)?.[1] : undefined
      return sides ? [`${sides[1]} – ${sides[2]}: ${group ?? '-'}`] : []
    }),
  )

const namesOf = (rows: Record<string, string>[]) => rows.map((row) => row['teilnehmende'])

describe('creating groups', () => {
  it('distributes the participants in a snake and creates every round at once', async () => {
    const page = await openGroupPhase(sevenPlayers, { groups: 2 })
    await openSection(page, 'Runden')
    await expectText(
      page,
      'Erstelle die Gruppen und alle Runden, sobald alle Teilnehmenden angemeldet sind. Die Gruppen stehen danach fest.',
    )

    await createFirstPhase(page, 'Gruppen erstellen')

    // A group of four needs three rounds; the group of three rests one participant per round.
    expect(await getRoundNames(page)).toEqual(['RUNDE 1', 'RUNDE 2', 'RUNDE 3'])
    await expectText(page, 'Spielfrei (Gruppe A): Anna')
    await expectText(page, 'Spielfrei (Gruppe A): Dieter')
    await expectText(page, 'Spielfrei (Gruppe A): Emil')
    const groupA = ['Anna', 'Dieter', 'Emil']
    const matchGroups = await getMatchGroups(page)
    expect(matchGroups).toHaveLength(9)
    for (const entry of matchGroups) {
      const isGroupA = groupA.some((name) => entry.startsWith(`${name} –`))
      expect(entry.endsWith(isGroupA ? ': A' : ': B')).toBe(true)
    }
    await openSection(page, 'Tabelle')
    expect(namesOf(await readGroupTable(page, 'A'))).toEqual(groupA)
    expect(namesOf(await readGroupTable(page, 'B'))).toEqual(['Bernd', 'Clara', 'Frida', 'Gustav'])
  })

  it('uses at most half as many groups as participants', async () => {
    const page = await openGroupPhase(fourPlayers, { groups: 3 })

    await createFirstPhase(page, 'Gruppen erstellen')

    await openSection(page, 'Tabelle')
    expect(namesOf(await readGroupTable(page, 'A'))).toEqual(['Anna', 'Dieter'])
    expect(namesOf(await readGroupTable(page, 'B'))).toEqual(['Bernd', 'Clara'])
    expect(await page.$(byRole('table', 'Gruppe C'))).toBeNull()
  })

  it('plays every pairing twice with home and away', async () => {
    const page = await openGroupPhase(['Anna', 'Bernd', 'Clara'], { groups: 1, legs: '2' })

    await createFirstPhase(page, 'Gruppen erstellen')

    expect(await getRoundNames(page)).toHaveLength(6)
    const pairings = (await getMatches(page)).map((match) => `${match.first} – ${match.second}`)
    expect(pairings.toSorted()).toEqual([
      'Anna – Bernd',
      'Anna – Clara',
      'Bernd – Anna',
      'Bernd – Clara',
      'Clara – Anna',
      'Clara – Bernd',
    ])
  })

  it('locks adding participants once the groups have started', async () => {
    const page = await openGroupPhase(fourPlayers, { groups: 1 })
    await createFirstPhase(page, 'Gruppen erstellen')
    await openSection(page, 'Tabelle')
    expect(await isBlocked(page, 'Spieler hinzufügen')).toBe(false)

    await openSection(page, 'Runden')
    await startRoundNumber(page, 1)

    await openSection(page, 'Tabelle')
    expect(await isBlocked(page, 'Spieler hinzufügen')).toBe(true)
    await expectText(
      page,
      'Der Turnierbaum bzw. die Gruppen haben begonnen. Die Setzliste kann nicht mehr geändert und es können keine Teilnehmenden mehr hinzugefügt werden.',
    )
  })
})

describe('playing the groups', () => {
  it('ranks a group by its results and shows games, wins, losses, sets and points', async () => {
    const page = await openGroupPhase(fourPlayers, { groups: 1 })
    await createFirstPhase(page, 'Gruppen erstellen')
    await startRoundNumber(page, 1)

    await playOpenMatches(page, strongerWins(['Dieter', 'Clara', 'Bernd', 'Anna']))

    await openSection(page, 'Tabelle')
    const rows = await readGroupTable(page, 'A')
    expect(rows.map((row) => Object.values(row).join(' | '))).toEqual([
      '1 | Dieter | 3 | 3 | 0 | 3:0 (+3) | 33:15 (+18)',
      '2 | Clara | 3 | 2 | 1 | 2:1 (+1) | 27:21 (+6)',
      '3 | Bernd | 3 | 1 | 2 | 1:2 (-1) | 21:27 (-6)',
      '4 | Anna | 3 | 0 | 3 | 0:3 (-3) | 15:33 (-18)',
    ])
    expect(Object.keys(rows[0] ?? {})).toEqual([
      'pos.',
      'teilnehmende',
      'spiele',
      'siege',
      'niederlagen',
      'sätze',
      'punkte',
    ])
  })

  it('awards the open matches of a withdrawn participant as walkovers and takes them back', async () => {
    const page = await openGroupPhase(fourPlayers, { groups: 1 })
    await createFirstPhase(page, 'Gruppen erstellen')
    await startRoundNumber(page, 1)
    await openSection(page, 'Tabelle')

    await clickButton(page, 'Teilnahme aufgeben: Dieter')

    await openSection(page, 'Runden')
    await expectText(page, 'Anna gewinnt kampflos')
    const text = await getPageText(page)
    expect(text.match(/gewinnt kampflos/g)).toHaveLength(3)
    await openSection(page, 'Tabelle')
    const dieter = (await readGroupTable(page, 'A')).find((row) => row['teilnehmende'] === 'Dieter')
    expect(dieter?.['niederlagen']).toBe('3')

    await clickButton(page, 'Aufgabe rückgängig machen: Dieter')

    await page.waitForFunction(() => !document.body.innerText.includes('aufgegeben'), {
      timeout: defaultWaitMs,
    })
    await openSection(page, 'Runden')
    expect(await getPageText(page)).not.toContain('gewinnt kampflos')
  })
})
