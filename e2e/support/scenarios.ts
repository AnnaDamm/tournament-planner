import type { Page } from 'puppeteer'
import { openSection } from './navigation'
import { openAddDialog, waitForDialogClosed } from './participants'
import {
  changePhases,
  choosePhaseMode,
  createFirstPhase,
  phaseField,
  startRoundNumber,
} from './phases'
import { clickButton, fillLabelled } from './queries'
import { enableRegistration } from './registration'
import { typeIntoField } from './rounds'
import { changeSettings, chooseSetting, setSettingChecked } from './settings'
import { addParticipants, createRound, startRound } from './tournament'

/**
 * A tournament state that the cross-cutting checks (accessible names, layout, keyboard) look at:
 * `setUp` takes the German organiser page of an empty tournament and builds the state.
 */
export type Scenario = {
  name: string
  setUp: (page: Page) => Promise<void>
}

const eightPlayers = ['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil', 'Frida', 'Gustav', 'Hanna']

// Long names, with and without spaces, are what breaks layouts.
const longNames = [
  'Alexandra Konstantinopoulos-Wolfeschlegelsteinhausen',
  'Maximilian-Theodor von und zu Hohenzollern-Sigmaringen',
  ...Array.from({ length: 14 }, (_unused, index) => `Teilnehmer ${index + 3} mit langem Namen`),
]

/** Five players, the first Swiss round running and the registration of phones switched on. */
const startedSwissRound: Scenario = {
  name: 'a started Swiss round with registration',
  setUp: async (page) => {
    await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil'])
    await createRound(page)
    await startRound(page)
    await enableRegistration(page)
  },
}

/** Eight players in a knock-out bracket with a match for third place, round 1 running. */
const knockoutBracket: Scenario = {
  name: 'a knock-out bracket',
  setUp: async (page) => {
    await addParticipants(page, eightPlayers)
    await changePhases(page, async () => {
      await choosePhaseMode(page, 1, 'singleElimination')
      await setSettingChecked(page, phaseField(1, '-config-third'), true)
    })
    await createFirstPhase(page, 'Turnierbaum erstellen')
    await startRoundNumber(page, 1)
  },
}

/** Seven players in two groups, round 1 running. */
const groupPhase: Scenario = {
  name: 'two groups',
  setUp: async (page) => {
    await addParticipants(page, eightPlayers.slice(0, 7))
    await changePhases(page, async () => {
      await choosePhaseMode(page, 1, 'roundRobin')
      await typeIntoField(page, phaseField(1, '-config-count'), '2')
    })
    await createFirstPhase(page, 'Gruppen erstellen')
    await startRoundNumber(page, 1)
  },
}

/** Four fixed teams in a Swiss round, running. */
const teamTournament: Scenario = {
  name: 'four teams',
  setUp: async (page) => {
    await changeSettings(page, async () => {
      await chooseSetting(page, '#participant-type', 'teams')
      await chooseSetting(page, '#teams-mode', 'fixed')
    })
    await openAddDialog(page, 'Teams hinzufügen')
    await fillLabelled(
      page,
      'Teamnamen',
      ['Nordlichter', 'Südwind', 'Ostwind', 'Westlicht'].join('\n'),
    )
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)
    await createRound(page)
    await startRound(page)
  },
}

/** Sixteen players with very long names in a Swiss round that is not started yet. */
const sixteenLongNames: Scenario = {
  name: 'sixteen players with long names',
  setUp: async (page) => {
    await addParticipants(page, longNames)
    await createRound(page)
  },
}

/** The tournament states of the cross-cutting checks, besides the empty one. */
export const scenarios: Scenario[] = [
  startedSwissRound,
  knockoutBracket,
  groupPhase,
  teamTournament,
  sixteenLongNames,
]

/** A page of the organiser's app that a check visits: how to get there, and how to leave it. */
export type OrganiserPage = {
  name: string
  open: (page: Page) => Promise<void>
}

/** The pages of the navigation, the documentation and the settings of the open tournament. */
export const organiserPages: OrganiserPage[] = [
  { name: 'table', open: (page) => openSection(page, 'Tabelle') },
  { name: 'rounds', open: (page) => openSection(page, 'Runden') },
  { name: 'registration', open: (page) => openSection(page, 'Registrierung') },
  { name: 'share', open: (page) => openSection(page, 'Teilen') },
  { name: 'tournaments', open: (page) => openSection(page, 'Turniere') },
  {
    name: 'documentation',
    open: async (page) => {
      await clickButton(page, 'Dokumentation')
      await page.waitForFunction(() => location.pathname.startsWith('/docs/'))
      // The address changes a moment before the page does. Counting the Tab stops in between
      // counts the page that is being left and gives too few presses for the documentation.
      await page.waitForSelector('main article h1', { visible: true })
    },
  },
]
