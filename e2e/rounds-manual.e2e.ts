import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openOrganiser } from './support/pages'
import { addPhase, openPhaseEditor } from './support/phases'
import { button, byRole, clickButton, defaultWaitMs, expectText } from './support/queries'
import {
  getByeNames,
  getFieldValue,
  getMatchDescriptions,
  getScoreFieldNames,
  openRoundSettings,
  swapParticipants,
  typeIntoField,
} from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings } from './support/settings'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'

const session = useE2eSession()

const fourPlayers = ['Anna', 'Bernd', 'Clara', 'Dieter']

const openWithRound = async (names = fourPlayers) => {
  const page = await openOrganiser(session.context, session.host)
  await addParticipants(page, names)
  await createRound(page)
  return page
}

const saveRoundSettings = async (page: Page) => {
  await clickButton(page, 'Speichern')
  await page.waitForSelector(byRole('dialog', 'Rundeneinstellungen'), {
    hidden: true,
    timeout: defaultWaitMs,
  })
}

const pairKey = ({ first, second }: { first: string; second: string }) =>
  [first, second].toSorted().join('–')

/** Waits until the round lists exactly these pairs, in any order and on any side. */
const waitForPairs = async (page: Page, pairs: string[]) => {
  const wanted = JSON.stringify(pairs.toSorted())
  await page.waitForFunction(
    (expected: string) => {
      const found = [...document.querySelectorAll('fieldset > legend')].flatMap((legend) => {
        const match = /^Begegnung \d+: (.+?) gegen (.+?)(?:, |$)/.exec(legend.textContent ?? '')
        return match ? [[match[1], match[2]].toSorted().join('–')] : []
      })
      return JSON.stringify(found.toSorted()) === expected
    },
    { timeout: defaultWaitMs },
    wanted,
  )
}

const waitForMatches = async (page: Page, expected: string) => {
  await page.waitForFunction(
    (wanted: string) => {
      const legends = [...document.querySelectorAll('fieldset > legend')]
      return legends.some((legend) => legend.textContent === wanted)
    },
    { timeout: defaultWaitMs },
    expected,
  )
}

describe('manual pairing changes', () => {
  it('swaps two participants of a round with the move buttons', async () => {
    const page = await openWithRound()

    await swapParticipants(page, 'Anna', 'Bernd')

    await waitForPairs(page, ['Bernd–Clara', 'Anna–Dieter'])
    expect((await getMatches(page)).map(pairKey).toSorted()).toEqual(['Anna–Dieter', 'Bernd–Clara'])
  })

  it('swaps a participant with the bye', async () => {
    const page = await openWithRound([...fourPlayers, 'Emil'])
    const [bye] = await getByeNames(page)
    const [firstMatch] = await getMatches(page)
    if (!bye || !firstMatch) {
      throw new Error('Round 1 has no bye or no match')
    }

    await swapParticipants(page, firstMatch.first, bye)

    await page.waitForFunction(
      (name: string) => document.body.innerText.includes(`Freilos: ${name}`),
      { timeout: defaultWaitMs },
      firstMatch.first,
    )
    expect(await getByeNames(page)).toEqual([firstMatch.first])
    const pairs = (await getMatches(page)).map(pairKey)
    expect(pairs).toContain(pairKey({ first: bye, second: firstMatch.second }))
  })

  it('cancels a move with Escape and keeps the pairings', async () => {
    const page = await openWithRound()
    const moveAnna = 'Teilnehmenden verschieben: Anna'

    await clickButton(page, moveAnna)
    await page.waitForSelector(`${byRole('button', moveAnna)}[aria-pressed="true"]`, {
      timeout: defaultWaitMs,
    })
    await page.keyboard.press('Escape')

    await page.waitForSelector(`${byRole('button', moveAnna)}[aria-pressed="false"]`, {
      timeout: defaultWaitMs,
    })
    expect(await getMatches(page)).toEqual([
      { first: 'Anna', second: 'Clara' },
      { first: 'Bernd', second: 'Dieter' },
    ])
  })

  it('cancels only the move with Escape while the phase editor is open', async () => {
    const page = await openWithRound()
    await openPhaseEditor(page)
    const moveAnna = 'Teilnehmenden verschieben: Anna'

    await clickButton(page, moveAnna)
    await page.waitForSelector(`${byRole('button', moveAnna)}[aria-pressed="true"]`, {
      timeout: defaultWaitMs,
    })
    await page.keyboard.press('Escape')

    await page.waitForSelector(`${byRole('button', moveAnna)}[aria-pressed="false"]`, {
      timeout: defaultWaitMs,
    })
    expect(await page.$('#phases-title')).not.toBeNull()
    expect(await page.$$eval('dialog[open]', (dialogs) => dialogs.length)).toBe(0)
  })

  it('leaves the move to the question that is open: Escape closes only the question', async () => {
    const page = await openWithRound()
    await openPhaseEditor(page)
    await addPhase(page)
    const moveAnna = 'Teilnehmenden verschieben: Anna'
    await clickButton(page, moveAnna)
    await page.waitForSelector(`${byRole('button', moveAnna)}[aria-pressed="true"]`, {
      timeout: defaultWaitMs,
    })
    const links = await page.$$('main nav a')
    const texts = await Promise.all(links.map((link) => link.evaluate((a) => a.textContent ?? '')))
    const tableIndex = texts.findIndex((text) => text.trim().startsWith('Tabelle'))
    expect(tableIndex, `no "Tabelle" link among: ${texts.join(', ')}`).toBeGreaterThanOrEqual(0)
    // A script click: the long page scrolls the link under the main area for a real one.
    await links[tableIndex]?.evaluate((link) => link.click())
    await expectText(page, 'Änderungen verwerfen?')

    await page.keyboard.press('Escape')

    await page.waitForFunction(() => document.querySelector('dialog[open]') === null)
    expect(await page.$(`${byRole('button', moveAnna)}[aria-pressed="true"]`)).not.toBeNull()
    expect(await page.$('#phases-title')).not.toBeNull()
  })

  it('keeps the participants of a match with a score in place', async () => {
    const page = await openWithRound()
    await startRound(page)

    await fillScores(page, { first: 'Bernd', second: 'Dieter', sets: [[5, 3]] })

    expect(await page.$(byRole('button', 'Teilnehmenden verschieben: Bernd'))).toBeNull()
    expect(await page.$(byRole('button', 'Teilnehmenden verschieben: Dieter'))).toBeNull()
    await button(page, 'Teilnehmenden verschieben: Anna').wait()
  })
})

describe('round settings', () => {
  it('shows the round number and the current format in its dialog', async () => {
    const page = await openWithRound()

    await openRoundSettings(page)

    await expectText(page, 'RUNDE 01')
    expect(await getFieldValue(page, 'Gewinnsätze')).toBe('1')
    expect(await getFieldValue(page, 'Spielfelder')).toBe('1')
  })

  it('plays best of three after raising the games to win of the round to 2', async () => {
    const page = await openWithRound()
    await openRoundSettings(page)

    await typeIntoField(page, 'Gewinnsätze', '2')
    await saveRoundSettings(page)

    expect(await getScoreFieldNames(page)).toEqual([
      'Satz 1: Anna',
      'Satz 1: Clara',
      'Satz 2: Anna',
      'Satz 2: Clara',
      'Satz 1: Bernd',
      'Satz 1: Dieter',
      'Satz 2: Bernd',
      'Satz 2: Dieter',
    ])
  })

  it('discards the changes of the dialog with Abbrechen', async () => {
    const page = await openWithRound()
    await openRoundSettings(page)
    await typeIntoField(page, 'Gewinnsätze', '3')

    await clickButton(page, 'Abbrechen')

    await page.waitForSelector(byRole('dialog', 'Rundeneinstellungen'), { hidden: true })
    expect(await getScoreFieldNames(page)).toHaveLength(4)
    await openRoundSettings(page)
    expect(await getFieldValue(page, 'Gewinnsätze')).toBe('1')
  })

  it('reopens a finished match when the games to win are raised afterwards', async () => {
    const page = await openWithRound()
    await startRound(page)
    await fillScores(page, { first: 'Anna', second: 'Clara', sets: [[11, 4]] })
    await openRoundSettings(page)

    await typeIntoField(page, 'Gewinnsätze', '2')
    await saveRoundSettings(page)

    // One set won of two needed: the match is open again and shows "VS" instead of a result.
    await page.waitForFunction(
      () => {
        const legend = [...document.querySelectorAll('fieldset > legend')].find((item) =>
          (item.textContent ?? '').startsWith('Begegnung 1: Anna gegen Clara'),
        )
        return legend?.parentElement?.innerText.includes('VS') === true
      },
      { timeout: defaultWaitMs },
    )
    expect(await getFieldValue(page, 'Satz 1: Anna')).toBe('11')
  })

  it('runs both matches at once when the round and the tournament have two courts', async () => {
    const page = await openWithRound()
    await changeSettings(page, () => typeIntoField(page, '#court-count', '2'))
    await openRoundSettings(page)
    await typeIntoField(page, 'Spielfelder', '2')
    await saveRoundSettings(page)

    await startRound(page)

    expect(await getMatchDescriptions(page)).toEqual([
      'Begegnung 1: Anna gegen Clara, Feld 1, Läuft gerade',
      'Begegnung 2: Bernd gegen Dieter, Feld 2, Läuft gerade',
    ])
  })

  it('applies the smaller of the round and the tournament court limits', async () => {
    const page = await openWithRound()
    await changeSettings(page, () => typeIntoField(page, '#court-count', '2'))
    await openRoundSettings(page)
    await typeIntoField(page, 'Spielfelder', '1')
    await saveRoundSettings(page)

    await startRound(page)

    expect(await getMatchDescriptions(page)).toEqual([
      'Begegnung 1: Anna gegen Clara, Feld 1, Läuft gerade',
      'Begegnung 2: Bernd gegen Dieter',
    ])
  })

  it('starts a waiting match when the tournament gets another court', async () => {
    const page = await openWithRound()
    await openRoundSettings(page)
    await typeIntoField(page, 'Spielfelder', '2')
    await saveRoundSettings(page)
    await startRound(page)
    expect(await getMatchDescriptions(page)).toEqual([
      'Begegnung 1: Anna gegen Clara, Feld 1, Läuft gerade',
      'Begegnung 2: Bernd gegen Dieter',
    ])

    await changeSettings(page, () => typeIntoField(page, '#court-count', '2'))

    await waitForMatches(page, 'Begegnung 2: Bernd gegen Dieter, Feld 2, Läuft gerade')
  })

  it('lets a later round inherit the games to win of the round before', async () => {
    const page = await openWithRound()
    await openRoundSettings(page)
    await typeIntoField(page, 'Gewinnsätze', '2')
    await saveRoundSettings(page)
    await startRound(page)
    await fillScores(page, {
      first: 'Anna',
      second: 'Clara',
      sets: [
        [11, 4],
        [11, 4],
      ],
    })
    await fillScores(page, {
      first: 'Bernd',
      second: 'Dieter',
      sets: [
        [11, 4],
        [11, 4],
      ],
    })

    await createRound(page)

    await openRoundSettings(page, 1)
    expect(await getFieldValue(page, 'Gewinnsätze')).toBe('2')
  })
})
