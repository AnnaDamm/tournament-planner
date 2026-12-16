import { describe, expect, it } from 'vitest'
import { auditAccessibility } from './support/accessibilityAudit'
import { createTournament, openLibrary } from './support/library'
import { openAddress, openOrganiser, type Language } from './support/pages'
import { clickButton, defaultWaitMs, expectText } from './support/queries'
import { useE2eSession } from './support/session'
import { addParticipants, createRound } from './support/tournament'
import { waitForLiveConnection } from './support/viewers'

const session = useE2eSession()

const languages: Language[] = ['de', 'en']

type Route = {
  path: string
  /** Where the address ends up when it redirects; the address itself otherwise. */
  endsAt?: string
}

const organiserRoutes: Route[] = [
  { path: '/table' },
  { path: '/rounds' },
  { path: '/registration' },
  { path: '/share' },
  { path: '/settings' },
  { path: '/tournaments' },
  { path: '/docs', endsAt: '/docs/getting-started' },
  { path: '/docs/settings' },
  { path: '/docs/version-history' },
  { path: '/docs/no-such-page', endsAt: '/docs/getting-started' },
  { path: '/print/round/1' },
  { path: '/print/round/1?kind=sheets' },
  { path: '/', endsAt: '/table' },
  { path: '/participants', endsAt: '/table' },
  { path: '/player', endsAt: '/table' },
  { path: '/no-such-page', endsAt: '/table' },
]

const readOnlyRoutes: Route[] = [
  { path: '/table' },
  { path: '/rounds' },
  { path: '/docs', endsAt: '/docs/getting-started' },
  { path: '/settings', endsAt: '/table' },
  { path: '/tournaments', endsAt: '/table' },
  { path: '/registration', endsAt: '/table' },
  { path: '/share', endsAt: '/table' },
]

const viewerRoutes: Route[] = [
  { path: '/table' },
  { path: '/rounds' },
  { path: '/docs', endsAt: '/docs/getting-started' },
  { path: '/settings', endsAt: '/table' },
  { path: '/registration', endsAt: '/table' },
  { path: '/share', endsAt: '/table' },
  { path: '/', endsAt: '/table' },
]

type Context = Parameters<typeof openOrganiser>[0]

/** Opens the route in its own page, waits for the page and its heading and audits it. */
const visit = async (context: Context, baseUrl: string, route: Route, language: Language) => {
  const url = new URL(route.path.replace(/^\//, ''), baseUrl)
  const expected = new URL((route.endsAt ?? route.path).replace(/^\//, ''), baseUrl)
  const page = await openAddress(context, url.href, { language })
  try {
    await page.waitForFunction(
      (path: string) => location.pathname === path,
      { timeout: defaultWaitMs },
      expected.pathname,
    )
    await page.waitForSelector('h1', { visible: true, timeout: defaultWaitMs })
    return await auditAccessibility(page)
  } catch (error) {
    throw new Error(`${route.path} shows no page with a heading: ${page.url()}`, { cause: error })
  } finally {
    await page.close()
  }
}

const visitAll = async (context: Context, baseUrl: string, routes: Route[], language: Language) => {
  const problems: Record<string, Record<string, string[]>> = {}
  for (const route of routes) {
    const found = await visit(context, baseUrl, route, language)
    if (Object.keys(found).length > 0) {
      problems[route.path] = found
    }
  }
  return problems
}

/**
 * A tournament with a round next to a second tournament that is not open, and the path of the
 * settings of the second one, which are shown where that tournament is stored.
 */
const prepareTournament = async (context: Context) => {
  const german = await openOrganiser(context, session.host)
  await openLibrary(german)
  await createTournament(german, 'Zweites')
  await expectText(german, '„Zweites“ angelegt.')
  await clickButton(german, 'Tourny öffnen')
  await clickButton(german, 'Einstellungen von Zweites öffnen')
  await german.waitForSelector('#tournament-name', { visible: true, timeout: defaultWaitMs })
  const settingsPath = await german.evaluate(() => location.pathname)
  await german.close()
  // The first page already switched the automatic start off in the storage of this context.
  const tournament = await openOrganiser(context, session.host, { keepAutoStart: true })
  await addParticipants(tournament, ['Anna', 'Bernd', 'Clara', 'Dieter'])
  await createRound(tournament)
  await tournament.close()
  return settingsPath
}

describe('every route of the organiser', () => {
  it.each(languages)('loads without errors and with sound headings in %s', async (language) => {
    const settingsPath = await prepareTournament(session.context)
    const routes = [...organiserRoutes, { path: settingsPath }]

    const problems = await visitAll(session.context, session.host.organiserUrl, routes, language)

    expect(problems).toEqual({})
  })
})

describe('every route of the read-only tab', () => {
  it.each(languages)('loads without errors and with sound headings in %s', async (language) => {
    await prepareTournament(session.context)
    const routes = readOnlyRoutes.map((route) => ({
      path: `${route.path}?readonly=1`,
      endsAt: route.endsAt,
    }))

    const problems = await visitAll(session.context, session.host.organiserUrl, routes, language)

    expect(problems).toEqual({})
  })
})

describe('every route for viewers', () => {
  it.each(languages)('loads without errors and with sound headings in %s', async (language) => {
    const organiser = await openOrganiser(session.context, session.host)
    await addParticipants(organiser, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    await createRound(organiser)
    await waitForLiveConnection(organiser)
    const viewerDevice = await session.newDevice()

    const problems = await visitAll(viewerDevice, session.host.viewerUrl, viewerRoutes, language)

    expect(problems).toEqual({})
  })
})
