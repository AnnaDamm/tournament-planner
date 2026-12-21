import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  expectParticipantNames,
  getPressed,
  getParticipantNames,
  isBlocked,
} from './support/participants'
import {
  byRole,
  defaultWaitMs,
  clickButton,
  expectNoText,
  expectText,
  getPageText,
} from './support/queries'
import { chooseSetting } from './support/settings'
import { changePhases } from './support/phases'
import { useE2eSession } from './support/session'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'

const session = useE2eSession()

const players = ['Anna', 'Bernd', 'Clara', 'Dieter']

const firstPhaseMode = 'fieldset[aria-labelledby^="phase-"] select[id$="-mode"]'
const firstPhaseSeeding = 'fieldset[aria-labelledby^="phase-"] select[id$="-config-seeding"]'

/** Makes the first phase a single-elimination bracket, optionally with random seeding. */
const useBracket = async (page: Page, seeding: 'standard' | 'random' = 'standard') => {
  await changePhases(page, async () => {
    await chooseSetting(page, firstPhaseMode, 'singleElimination')
    await chooseSetting(page, firstPhaseSeeding, seeding)
  })
}

/** Starts the first round of a created bracket; the later rounds keep their start buttons. */
const startFirstBracketRound = async (page: Page) => {
  const countStartButtons = async () => (await page.$$(byRole('button', 'Runde starten'))).length
  const before = await countStartButtons()
  await clickButton(page, 'Runde starten')
  // Every round has an icon button "Runde starten" (aria-label); the started one loses it.
  await page.waitForFunction(
    (expected: number) =>
      document.querySelectorAll('main button[aria-label="Runde starten"]').length === expected,
    { timeout: defaultWaitMs },
    before - 1,
  )
}

const seedHandle = (name: string) => `Setzplatz verschieben: ${name}`

const focusSeedHandle = async (page: Page, name: string) => {
  const handle = await page.waitForSelector(byRole('button', seedHandle(name)))
  await handle?.focus()
}

describe('moving seeds with the seed handle', () => {
  it('moves a participant to the position of another with the keyboard', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)

    await focusSeedHandle(page, 'Anna')
    await page.keyboard.press('Enter')
    expect(await getPressed(page, seedHandle('Anna'))).toBe('true')
    await expectText(page, 'Anna ausgewählt.')
    const target = await page.waitForSelector(
      byRole('button', 'Anna auf den Platz von Clara verschieben'),
    )
    await target?.focus()
    await page.keyboard.press('Enter')

    await expectParticipantNames(page, ['Bernd', 'Clara', 'Anna', 'Dieter'])
    await expectText(page, 'Anna auf Setzplatz 3 verschoben.')
    expect(await getPressed(page, seedHandle('Anna'))).toBe('false')
    await page.waitForFunction(
      (name: string) => document.activeElement?.getAttribute('aria-label') === name,
      {},
      seedHandle('Anna'),
    )
  })

  it('cancels a move with Escape or by choosing the same handle again', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)

    await clickButton(page, seedHandle('Bernd'))
    await page.keyboard.press('Escape')
    await expectText(page, 'Verschieben abgebrochen.')
    expect(await getPressed(page, seedHandle('Bernd'))).toBe('false')

    await clickButton(page, seedHandle('Bernd'))
    await clickButton(page, seedHandle('Bernd'))
    expect(await getPressed(page, seedHandle('Bernd'))).toBe('false')
    expect(await getParticipantNames(page)).toEqual(players)
  })

  it('shuffles the seeding and can undo it', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)

    await clickButton(page, 'Mischen')
    // The undo message proves that shuffling changed the seeding (it may keep the order).
    await expectText(page, 'Teilnehmer gemischt oder umsortiert')
    await clickButton(page, 'Rückgängig')

    await expectParticipantNames(page, players)
  })

  it('locks the seeding of a Swiss tournament once a result is entered', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)
    await createRound(page)
    await startRound(page)
    const [match] = await getMatches(page)
    if (!match) {
      throw new Error('Round 1 has no match')
    }
    await fillScores(page, { ...match, sets: [[11, 4]] })

    await openSection(page, 'Tabelle')

    expect(await page.$(byRole('button', seedHandle('Anna')))).toBeNull()
    expect(await page.$(byRole('button', 'Mischen'))).toBeNull()
    // A Swiss tournament still takes new participants.
    expect(await isBlocked(page, 'Spieler hinzufügen')).toBe(false)
  })
})

describe('seeding of a bracket', () => {
  it('rebuilds the bracket from the moved seeds until it starts', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)
    await useBracket(page)
    await openSection(page, 'Runden')
    await clickButton(page, 'Turnierbaum erstellen')
    await expectText(page, 'Anna')

    await openSection(page, 'Tabelle')
    await expectNoText(page, 'Der Turnierbaum bzw. die Gruppen haben begonnen')
    await clickButton(page, seedHandle('Dieter'))
    await clickButton(page, 'Dieter auf den Platz von Anna verschieben')

    await expectParticipantNames(page, ['Dieter', 'Anna', 'Bernd', 'Clara'])
    expect(await isBlocked(page, 'Spieler hinzufügen')).toBe(false)
  })

  it('explains the lock and blocks adding once the bracket has started', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)
    await useBracket(page)
    await openSection(page, 'Runden')
    await clickButton(page, 'Turnierbaum erstellen')
    await startFirstBracketRound(page)

    await openSection(page, 'Tabelle')

    const lockedNote =
      'Der Turnierbaum bzw. die Gruppen haben begonnen. Die Setzliste kann nicht mehr geändert und es können keine Teilnehmenden mehr hinzugefügt werden.'
    await expectText(page, lockedNote)
    expect(await isBlocked(page, 'Spieler hinzufügen')).toBe(true)
    const describedBy = await page.$eval(byRole('button', 'Spieler hinzufügen'), (button) => {
      const id = button.getAttribute('aria-describedby') ?? ''
      return document.getElementById(id)?.textContent
    })
    expect(describedBy).toBe(lockedNote)
    await clickButton(page, 'Spieler hinzufügen')
    expect(await page.$('dialog[open]')).toBeNull()
    expect(await page.$(byRole('button', seedHandle('Anna')))).toBeNull()
    expect(await page.$(byRole('button', 'Mischen'))).toBeNull()
  })

  it('says that the order does not matter for a randomly seeded bracket', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, players)

    await useBracket(page, 'random')
    await openSection(page, 'Tabelle')

    await expectText(
      page,
      'Die Setzung dieser Phase wird ausgelost, deshalb ändert die Reihenfolge in der Tabelle den Turnierbaum nicht.',
    )
    expect(await page.$(byRole('button', seedHandle('Anna')))).toBeNull()
    expect(await getPageText(page)).not.toContain('Mischen')
  })
})
