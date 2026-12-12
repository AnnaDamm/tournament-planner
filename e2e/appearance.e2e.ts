import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { emulateColorScheme, findLowContrast, hasHorizontalOverflow } from './support/appearance'
import { openLibrary, waitForHeaderName } from './support/library'
import { openSection } from './support/navigation'
import { openDisplay, openOrganiser } from './support/pages'
import { typeIntoField } from './support/rounds'
import { changeSettings, openSettings } from './support/settings'
import { useE2eSession } from './support/session'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'
import { waitForLiveConnection } from './support/viewers'

const session = useE2eSession()

describe('colour themes', () => {
  it.each(['light', 'dark'] as const)(
    'keeps the main pages readable in the %s theme',
    async (scheme) => {
      const page = await openOrganiser(session.context, session.host)
      await emulateColorScheme(page, scheme)
      // Five participants: after a round one of them has played less (shown as "(-1)").
      await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter', 'Emil'])
      await createRound(page)
      await startRound(page)
      const runningRound = await findLowContrast(page)
      for (const match of await getMatches(page)) {
        await fillScores(page, { ...match, sets: [[11, 5]] })
      }
      const playedRound = await findLowContrast(page)
      // The played round gives the table the medal ranks 1 to 3 and a trailing participant.
      await openSection(page, 'Tabelle')
      const table = await findLowContrast(page)
      await openSection(page, 'Teilen')
      const share = await findLowContrast(page)
      await openLibrary(page)
      const library = await findLowContrast(page)
      await openSettings(page)
      const settings = await findLowContrast(page)

      expect({ runningRound, playedRound, table, share, library, settings }).toEqual({
        runningRound: [],
        playedRound: [],
        table: [],
        share: [],
        library: [],
        settings: [],
      })
    },
  )

  it('follows the system theme while the page is open', async () => {
    const page = await openOrganiser(session.context, session.host)
    await emulateColorScheme(page, 'light')
    // The text of the page is dark on light in one theme and light on dark in the other.
    const readTextBrightness = () =>
      page.evaluate(() => {
        const [red = 0, green = 0, blue = 0] =
          getComputedStyle(document.body)
            .color.match(/[\d.]+/g)
            ?.map(Number) ?? []
        return (red + green + blue) / 3
      })
    const light = await readTextBrightness()

    await emulateColorScheme(page, 'dark')
    const dark = await readTextBrightness()

    expect(dark).toBeGreaterThan(light)
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme),
    ).toContain('dark')
  })
})

const phoneWidths = [320, 360, 390, 430, 600]

const longName = 'W'.repeat(80)

const readOverflowPerWidth = async (page: Page) => {
  const overflow: Record<number, boolean> = {}
  for (const width of phoneWidths) {
    await page.setViewport({ width, height: 844, isMobile: true, hasTouch: true })
    overflow[width] = await hasHorizontalOverflow(page)
  }
  return overflow
}

const noOverflow = Object.fromEntries(phoneWidths.map((width) => [width, false]))

describe('layout on a phone with a long tournament name', () => {
  it('does not scroll sideways in the organiser header and the tournament list', async () => {
    const page = await openOrganiser(session.context, session.host)
    await changeSettings(page, () => typeIntoField(page, '#tournament-name', longName))
    await waitForLiveConnection(page)

    expect(await readOverflowPerWidth(page)).toEqual(noOverflow)
    // The navigation is a menu on a phone: go to the list on a desktop screen, then shrink.
    await page.setViewport({ width: 1280, height: 900 })
    await openLibrary(page)
    expect(await readOverflowPerWidth(page)).toEqual(noOverflow)
  })

  it('does not scroll sideways for viewers', async () => {
    const organiser = await openOrganiser(session.context, session.host)
    await changeSettings(organiser, () => typeIntoField(organiser, '#tournament-name', longName))
    await addParticipants(organiser, ['Anna', 'Bernd'])
    await waitForLiveConnection(organiser)
    const viewer = await openDisplay(await session.newDevice(), session.host.viewerUrl)
    await waitForHeaderName(viewer, longName)

    expect(await readOverflowPerWidth(viewer)).toEqual(noOverflow)
  })
})
