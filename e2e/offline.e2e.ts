import type { Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import { expectText, findByName } from './support/queries'
import { useE2eSession } from './support/session'
import { addParticipants } from './support/tournament'
import { expectParticipantNames } from './support/participants'
import { waitForLiveConnection } from './support/viewers'

const session = useE2eSession()

// Without a network the browser logs every failed request of the live connection.
const offlineErrors = ['ERR_INTERNET_DISCONNECTED']

const openOfflineReady = async (options: { knownErrors?: string[] } = {}) => {
  const page = await openOrganiser(session.context, session.host, options)
  // The worker takes control of the page as soon as it is active.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  return page
}

const readCachedAddresses = (page: Page) =>
  page.evaluate(async () => {
    const addresses: string[] = []
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      const requests = await cache.keys()
      addresses.push(...requests.map((request) => new URL(request.url).pathname))
    }
    return addresses.toSorted()
  })

const reloadOffline = async (page: Page) => {
  await page.setOfflineMode(true)
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('main table', { visible: true })
}

describe('installing and working without a network', () => {
  it('registers a service worker that keeps the app shell for offline use', async () => {
    const page = await openOfflineReady()

    const registration = await page.evaluate(async () => {
      const worker = await navigator.serviceWorker.ready
      return { scope: new URL(worker.scope).pathname, state: worker.active?.state }
    })

    expect(registration).toEqual({ scope: '/', state: 'activated' })
    expect(await readCachedAddresses(page)).toEqual([
      '/',
      '/icon.svg',
      '/index.html',
      '/manifest.webmanifest',
    ])
  })

  it('offers an installable manifest', async () => {
    const page = await openOfflineReady()

    const manifest = await page.evaluate(async () => {
      const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
      const response = await fetch(link?.href ?? '')
      const content = (await response.json()) as {
        name?: string
        display?: string
        start_url?: string
        icons?: { src: string }[]
      }
      const iconResponse = await fetch(new URL(content.icons?.[0]?.src ?? '', link?.href))
      return { ...content, iconStatus: iconResponse.status }
    })

    expect(manifest.name).toBeTruthy()
    expect(manifest.display).toMatch(/standalone|fullscreen|minimal-ui/)
    expect(manifest.start_url).toBeTruthy()
    expect(manifest.iconStatus).toBe(200)
  })

  it('opens again without a network and still shows the tournament', async () => {
    const page = await openOfflineReady({ knownErrors: offlineErrors })
    await addParticipants(page, ['Anna', 'Bernd'])
    await waitForLiveConnection(page)

    await reloadOffline(page)

    await expectParticipantNames(page, ['Anna', 'Bernd'])
    await findByName(page, 'Nicht live — erneuter Verbindungsversuch', 'status')
  })

  it('opens a deep link of the app without a network', async () => {
    const page = await openOfflineReady({ knownErrors: offlineErrors })
    await openSection(page, 'Runden')
    await page.setOfflineMode(true)

    await page.reload({ waitUntil: 'load' })

    await page.waitForFunction(() => location.pathname === '/rounds')
    await expectText(page, 'Noch keine Runden')
  })

  it('keeps saving changes made without a network and goes live again afterwards', async () => {
    const page = await openOfflineReady({ knownErrors: offlineErrors })
    await waitForLiveConnection(page)
    await page.setOfflineMode(true)
    await findByName(page, 'Nicht live — erneuter Verbindungsversuch', 'status')

    await addParticipants(page, ['Clara'])
    await page.setOfflineMode(false)

    await waitForLiveConnection(page)
    await page.reload({ waitUntil: 'load' })
    await page.waitForSelector('main table', { visible: true })
    await expectParticipantNames(page, ['Clara'])
  })

  it('never keeps the live data of the host in the cache', async () => {
    const page = await openOfflineReady()
    await addParticipants(page, ['Anna'])
    await waitForLiveConnection(page)
    await page.reload({ waitUntil: 'load' })
    await waitForLiveConnection(page)

    const addresses = await readCachedAddresses(page)

    expect(addresses.filter((address) => address.startsWith('/api/'))).toEqual([])
  })
})
