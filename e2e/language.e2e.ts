import { describe, expect, it } from 'vitest'
import { openLibrary, readLibraryNames } from './support/library'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { byRole, clickButton, expectText, fillLabelled, findByName } from './support/queries'
import { useE2eSession } from './support/session'
import { uploadFile } from './support/uploads'

const session = useE2eSession()

// The helper that switches off the automatic start clicks German buttons, so the tests in other
// languages leave it as it is. Without participants it never starts anything.
const englishOptions = { language: 'en', keepAutoStart: true } as const

describe('the language of the app', () => {
  it('is German for a German browser and sets the language of the page', async () => {
    const page = await openOrganiser(session.context, session.host, { language: 'de' })

    await expectText(page, 'Turnierrangliste')
    expect(await page.$eval('html', (html) => html.lang)).toBe('de')
  })

  it('is English for an English browser and sets the language of the page', async () => {
    const page = await openOrganiser(session.context, session.host, englishOptions)

    await expectText(page, 'Tournament ranking')
    await expectText(page, 'Table')
    expect(await page.$eval('html', (html) => html.lang)).toBe('en')
    await findByName(page, 'Live connection active', 'status')
  })

  it('is German for every browser language that starts with de', async () => {
    const page = await openOrganiser(session.context, session.host, { locale: 'de-AT' })

    await expectText(page, 'Turnierrangliste')
    expect(await page.$eval('html', (html) => html.lang)).toBe('de')
  })

  it('is English for all other browser languages', async () => {
    const page = await openOrganiser(session.context, session.host, {
      locale: 'fr-FR',
      keepAutoStart: true,
    })

    await expectText(page, 'Tournament ranking')
    expect(await page.$eval('html', (html) => html.lang)).toBe('en')
  })

  it('shows the dates of the tournament list in the language of the browser', async () => {
    const english = await openOrganiser(session.context, session.host, englishOptions)
    await openSection(english, 'Tournaments')
    // 12/31/2026, 11:59:59 PM
    await expectText(english, /Last change: \d{1,2}\/\d{1,2}\/\d{4}, \d{1,2}:\d{2}:\d{2}\s?(AM|PM)/)

    const german = await openOrganiser(await session.newDevice(), session.host)
    await openLibrary(german)
    // 31.12.2026, 23:59:59
    await expectText(german, /Letzte Änderung: \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}:\d{2}/)
  })
})

describe('the tournament list in English', () => {
  it('names the controls and announces every change in English', async () => {
    const page = await openOrganiser(session.context, session.host, englishOptions)
    await openSection(page, 'Tournaments')
    await expectText(page, 'All tournaments saved in this browser.')

    await fillLabelled(page, 'Name of the new tournament', 'Summer Cup')
    await clickButton(page, 'Create tournament')
    await expectText(page, 'Created "Summer Cup".')

    await clickButton(page, 'Open Tourny')
    await expectText(page, 'Opened "Tourny".')
    await clickButton(page, 'Rename Summer Cup')
    await fillLabelled(page, 'Tournament name', 'Winter Cup')
    await clickButton(page, 'Rename')
    await expectText(page, 'Renamed "Summer Cup" to "Winter Cup".')
    await clickButton(page, 'Delete Winter Cup')
    await expectText(
      page,
      '"Winter Cup" with all participants, rounds and results will be removed from this browser.',
    )
    await clickButton(page, 'Delete tournament')
    await expectText(page, 'Deleted "Winter Cup".')
    expect(await readLibraryNames(page)).toEqual(['Tourny'])
    expect(await page.$(byRole('button', 'Export Tourny as JSON'))).not.toBeNull()
    expect(await page.$(byRole('button', 'Open the settings of Tourny'))).not.toBeNull()
  })

  it('explains an invalid import file in English', async () => {
    const page = await openOrganiser(session.context, session.host, {
      ...englishOptions,
      knownErrors: ['The import file could not be read'],
    })
    await openSection(page, 'Tournaments')

    await uploadFile(page, () => clickButton(page, 'Import as new'), {
      name: 'broken.json',
      content: 'not json',
    })

    await expectText(
      page,
      'This JSON file could not be imported. It is not valid JSON or not a supported tournament file.',
    )
  })
})
