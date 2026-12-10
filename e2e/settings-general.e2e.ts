import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { byRole, clickButton, defaultWaitMs, expectText } from './support/queries'
import { getFieldValue, getScoreFieldNames, typeIntoField } from './support/rounds'
import { useE2eSession } from './support/session'
import { changeSettings, openSettings, saveSettings, setScheduledStart } from './support/settings'
import { readTable } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'

const session = useE2eSession()

const getHeaderName = (page: Page) =>
  page.$eval('header a[href]', (link) => (link.textContent ?? '').trim())

/** Types into a settings number field and leaves it, which normalises the text. */
const typeAndLeave = async (page: Page, selector: string, value: string) => {
  await typeIntoField(page, selector, value)
  await page.keyboard.press('Tab')
}

const getTimer = (page: Page) =>
  page.$eval(byRole('timer', 'Verbleibende Zeit der Runde'), (timer) => timer.textContent ?? '')

describe('tournament name', () => {
  it('shows the saved name in the header and the browser title', async () => {
    const page = await openOrganiser(session.context, session.host)

    await changeSettings(page, () => typeIntoField(page, '#tournament-name', 'Stadtmeisterschaft'))

    await page.waitForFunction(() => document.title === 'Stadtmeisterschaft — Tournament Manager', {
      timeout: defaultWaitMs,
    })
    expect(await getHeaderName(page)).toBe('Stadtmeisterschaft')
  })

  it('falls back to Tourny for an empty name', async () => {
    const page = await openOrganiser(session.context, session.host)
    await changeSettings(page, () => typeIntoField(page, '#tournament-name', 'Vereinsturnier'))
    await page.waitForFunction(() => document.title.startsWith('Vereinsturnier'))

    await changeSettings(page, () => typeIntoField(page, '#tournament-name', '   '))

    await page.waitForFunction(() => document.title === 'Tourny — Tournament Manager', {
      timeout: defaultWaitMs,
    })
    expect(await getHeaderName(page)).toBe('Tourny')
  })

  it('takes at most 80 characters', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    await typeIntoField(page, '#tournament-name', 'x'.repeat(90))

    expect(await getFieldValue(page, '#tournament-name')).toHaveLength(80)
  })

  it('keeps the old name when the settings are cancelled', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)
    await typeIntoField(page, '#tournament-name', 'Verworfen')

    await clickButton(page, 'Abbrechen')
    await page.waitForSelector('dialog[open]', { hidden: true, timeout: defaultWaitMs })

    expect(await getHeaderName(page)).toBe('Tourny')
    await openSettings(page)
    expect(await getFieldValue(page, '#tournament-name')).toBe('Tourny')
  })
})

describe('courts', () => {
  it('raises 0 to the minimum of 1 court', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    await typeAndLeave(page, '#court-count', '0')

    expect(await getFieldValue(page, '#court-count')).toBe('1')
  })

  it('rounds decimals down and caps at 64 courts', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openSettings(page)

    await typeAndLeave(page, '#court-count', '2.7')
    expect(await getFieldValue(page, '#court-count')).toBe('2')

    await typeAndLeave(page, '#court-count', '100')
    expect(await getFieldValue(page, '#court-count')).toBe('64')
  })
})

describe('scoring defaults', () => {
  it('gives a new round the default games to win of the settings', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])

    await changeSettings(page, () => typeIntoField(page, '#default-format-winningGames', '2'))
    await createRound(page)

    expect(await getScoreFieldNames(page)).toEqual([
      'Satz 1: Anna',
      'Satz 1: Bernd',
      'Satz 2: Anna',
      'Satz 2: Bernd',
    ])
  })

  it('credits a bye with the default points per set and updates it after a change', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara'])
    await createRound(page)
    await startRound(page)
    const [match] = await getMatches(page)
    if (!match) {
      throw new Error('Round 1 has no match')
    }
    await fillScores(page, { ...match, sets: [[11, 5]] })
    await createRound(page)
    const bye = ['Anna', 'Bernd', 'Clara'].find(
      (name) => name !== match.first && name !== match.second,
    )

    await changeSettings(page, () => typeIntoField(page, '#default-format-gamePoints', '15'))

    await openSection(page, 'Tabelle')
    await page.waitForFunction(
      () => document.querySelector('main tbody')?.textContent?.includes('15:0') === true,
      { timeout: defaultWaitMs },
    )
    const rows = await readTable(page)
    expect(rows.find((row) => row['spieler'] === bye)?.['punkte']).toBe('15:0 (+15)')
  })
})

describe('round time limit', () => {
  it('shows no countdown without a limit', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await createRound(page)

    await startRound(page)

    expect(await page.$(byRole('timer', 'Verbleibende Zeit der Runde'))).toBeNull()
  })

  it('counts down the started round and adds five minutes per press', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd'])
    await changeSettings(page, () => typeIntoField(page, '#round-time-limit', '10'))
    await createRound(page)
    expect(await page.$(byRole('timer', 'Verbleibende Zeit der Runde'))).toBeNull()

    await startRound(page)

    await page.waitForSelector(byRole('timer', 'Verbleibende Zeit der Runde'), {
      timeout: defaultWaitMs,
    })
    expect(await getTimer(page)).toMatch(/^(10:00|09:5\d)$/)

    await clickButton(page, '5 Minuten zur Rundenzeit hinzufügen')

    await page.waitForFunction(
      (selector: string) =>
        /^1[45]:\d\d$/.test(document.querySelector(selector)?.textContent ?? ''),
      { timeout: defaultWaitMs },
      '[role="timer"]',
    )
  })
})

describe('scheduled start', () => {
  it('announces the automatic start of round 1 with its time', async () => {
    const page = await openOrganiser(session.context, session.host, { keepAutoStart: true })
    // The default start is the next full hour, which can pass while the test runs; a start two
    // hours ahead cannot.
    await openSettings(page)
    await setScheduledStart(page, 120)
    const scheduledStart = await getFieldValue(page, '#scheduled-start')
    await saveSettings(page)

    // The field holds the local time as YYYY-MM-DDTHH:mm; the notice names its HH:mm.
    const startTime = scheduledStart.slice('YYYY-MM-DDT'.length)
    await expectText(page, /Runde 1 startet automatisch um .+\./)
    await expectText(page, startTime)
    await page.waitForSelector(byRole('link', 'In den Einstellungen ändern'), {
      timeout: defaultWaitMs,
    })
  })

  it('waits for two participants when the start time has passed', async () => {
    const page = await openOrganiser(session.context, session.host, { keepAutoStart: true })

    await changeSettings(page, () => setScheduledStart(page, -5))

    await expectText(
      page,
      'Runde 1 startet automatisch, sobald mindestens 2 Teilnehmende angemeldet sind.',
    )
  })

  it('starts round 1 by itself once the start time has passed', async () => {
    const page = await openOrganiser(session.context, session.host, { keepAutoStart: true })
    await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])

    await openSettings(page)
    await setScheduledStart(page, -1)
    await saveSettings(page)

    await openSection(page, 'Runden')
    await expectText(page, 'AKTUELLE RUNDE')
    expect(await getMatches(page)).toHaveLength(2)
    expect(await page.$(byRole('button', 'Runde starten'))).toBeNull()
    expect(await page.evaluate(() => document.body.innerText.includes('startet automatisch'))).toBe(
      false,
    )
  })
})
