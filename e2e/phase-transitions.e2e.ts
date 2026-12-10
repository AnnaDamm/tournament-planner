import { describe, expect, it } from 'vitest'
import { describeBracket, readBracket } from './support/brackets'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  addPhase,
  choosePhaseMode,
  createFirstPhase,
  expectPlacements,
  getPhaseTabs,
  phaseField,
  playOpenMatches,
  readGroupTable,
  readPlacements,
  selectPhaseTab,
  startNextPhase,
  startRoundNumber,
  strongerWins,
} from './support/phases'
import { byRole, expectNoText, expectText } from './support/queries'
import { getRoundNames, typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, chooseSetting } from './support/settings'
import { readTable } from './support/tables'
import { addParticipants, createRound, getMatches, startRound } from './support/tournament'

const session = useE2eSession()

const eightPlayers = ['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil', 'Frida', 'Gustav', 'Hanna']

const nextPhaseButton = 'Nächste Phase starten: Finalrunde'

describe('from groups to a knock-out phase', () => {
  it('seeds the best of every group into the bracket and keeps both phases apart', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, eightPlayers)
    await changeSettings(page, async () => {
      await choosePhaseMode(page, 1, 'roundRobin')
      await typeIntoField(page, phaseField(1, '-config-count'), '2')
      await addPhase(page)
      await choosePhaseMode(page, 2, 'singleElimination')
      await typeIntoField(page, phaseField(2, '-name'), 'Finalrunde')
      await chooseSetting(page, phaseField(2, '-entry'), 'topNPerGroup')
      await typeIntoField(page, phaseField(2, '-entry-count'), '2')
    })
    await createFirstPhase(page, 'Gruppen erstellen')
    await expectText(page, 'Phase 1: Gruppenphase')
    await expectNoText(page, 'Phase 2: Finalrunde')

    // Before the knock-out phase starts, its tab says so instead of an empty table.
    await openSection(page, 'Tabelle')
    expect(await getPhaseTabs(page)).toEqual({
      names: ['Gruppenphase', 'Finalrunde'],
      selected: 'Gruppenphase',
    })
    await selectPhaseTab(page, 'Finalrunde')
    await expectText(page, 'Diese Phase hat noch nicht begonnen.')
    await expectNoText(page, 'registriert')
    expect(await page.$(byRole('table', 'Turnierrangliste'))).toBeNull()

    await openSection(page, 'Runden')
    await startRoundNumber(page, 1)
    expect(await page.$(byRole('button', nextPhaseButton))).toBeNull()
    await playOpenMatches(page, strongerWins(eightPlayers))
    await startNextPhase(page, 'Finalrunde')

    await expectText(page, 'Phase 2: Finalrunde')
    // Winner of group A against the runner-up of group B, and the other way round.
    expect(describeBracket(await readBracket(page))).toEqual([
      { title: 'Halbfinale', matches: ['M1: Anna – Clara', 'M2: Bernd – Dieter'] },
      { title: 'Finale', matches: ['M3: Sieger von M1 – Sieger von M2'] },
    ])
    const roundNames = await getRoundNames(page)
    expect(roundNames.filter((name) => name.startsWith('RUNDE')).slice(-2)).toEqual([
      'RUNDE 4 – Halbfinale',
      'RUNDE 5 – Finale',
    ])

    await playOpenMatches(page, strongerWins(eightPlayers))

    await openSection(page, 'Tabelle')
    expect((await getPhaseTabs(page)).selected).toBe('Finalrunde')
    await expectText(page, '3–4')
    expect(await readPlacements(page)).toEqual([
      '1 Anna',
      '2 Bernd',
      expect.stringMatching(/^3–4 (Clara|Dieter)$/),
      expect.stringMatching(/^3–4 (Clara|Dieter)$/),
    ])
    await selectPhaseTab(page, 'Gruppenphase')
    const groupA = await readGroupTable(page, 'A')
    expect(groupA.map((row) => row['teilnehmende'])).toEqual(['Anna', 'Dieter', 'Emil', 'Hanna'])
  })

  it('lets the best of the remaining participants advance as well', async () => {
    const players = eightPlayers.slice(0, 6)
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)
    await changeSettings(page, async () => {
      await choosePhaseMode(page, 1, 'roundRobin')
      await typeIntoField(page, phaseField(1, '-config-count'), '2')
      await addPhase(page)
      await choosePhaseMode(page, 2, 'singleElimination')
      await typeIntoField(page, phaseField(2, '-name'), 'Finalrunde')
      await chooseSetting(page, phaseField(2, '-entry'), 'topNPerGroup')
      await typeIntoField(page, phaseField(2, '-entry-count'), '1')
      await typeIntoField(page, phaseField(2, '-entry-remaining'), '2')
    })
    await createFirstPhase(page, 'Gruppen erstellen')
    await startRoundNumber(page, 1)
    await playOpenMatches(page, strongerWins(players))

    await startNextPhase(page, 'Finalrunde')

    // Both group winners and the two runners-up: Dieter (group A) and Clara (group B).
    const semifinals = (await readBracket(page))[0]
    const entrants = semifinals?.matches.flatMap((match) => match.sides.map((side) => side.name))
    expect(entrants?.toSorted()).toEqual(['Anna', 'Bernd', 'Clara', 'Dieter'])
  })
})

describe('from a Swiss phase to a knock-out phase', () => {
  it('lets the best N of the previous phase play the bracket', async () => {
    const players = eightPlayers.slice(0, 4)
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)
    await changeSettings(page, async () => {
      await addPhase(page)
      await choosePhaseMode(page, 2, 'singleElimination')
      await typeIntoField(page, phaseField(2, '-name'), 'Finalrunde')
      await chooseSetting(page, phaseField(2, '-entry'), 'topN')
      await typeIntoField(page, phaseField(2, '-entry-count'), '2')
    })
    await createRound(page)
    await startRound(page)
    await playOpenMatches(page, strongerWins(players))
    await openSection(page, 'Tabelle')
    const swissTable = await readTable(page, byRole('table', 'Turnierrangliste'))
    const bestTwo = swissTable.slice(0, 2).map((row) => row['spieler'])

    await startNextPhase(page, 'Finalrunde')

    const final = (await getMatches(page)).at(-1)
    expect([final?.first, final?.second].toSorted()).toEqual(bestTwo.toSorted())
    await openSection(page, 'Tabelle')
    expect(await getPhaseTabs(page)).toEqual({
      names: ['Schweizer System', 'Finalrunde'],
      selected: 'Finalrunde',
    })
    await expectPlacements(
      page,
      bestTwo.toSorted().map((name) => `1–2 ${name}`),
    )
  })
})
