import { describe, expect, it } from 'vitest'
import { openOrganiser } from './support/pages'
import { clickButton, clickLink, expectText, findByName } from './support/queries'
import { useE2eSession } from './support/session'

const session = useE2eSession()

const openDocs = async (page: Awaited<ReturnType<typeof openOrganiser>>, slug = '') => {
  await page.goto(new URL(`docs/${slug}`, session.host.organiserUrl).href, { waitUntil: 'load' })
  await page.waitForSelector('main nav a', { visible: true })
}

describe('the documentation pages about tournaments and data', () => {
  it('opens from the header and lists the pages of this area', async () => {
    const page = await openOrganiser(session.context, session.host)

    await clickButton(page, 'Dokumentation')

    await page.waitForFunction(() => location.pathname.startsWith('/docs'))
    for (const title of [
      'Mehrere Turniere',
      'Daten und Backups',
      'Installation und Offline-Nutzung',
    ]) {
      await findByName(page, title, 'link')
    }
  })

  it('explains the list of tournaments', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openDocs(page, 'tournament-library')

    await expectText(page, 'Die Turnierliste')
    await expectText(page, 'Alle geöffneten Tabs dieses Browsers folgen dem Wechsel.')
    await expectText(page, 'Wird das letzte Turnier gelöscht, entsteht ein neues, leeres.')
  })

  it('explains data and backups, including the read-only tab and the display modes', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openDocs(page, 'data-and-backups')

    for (const heading of [
      'Lokale Speicherung',
      'Read-only-Tab',
      'Anzeigemodi in Read-only',
      'JSON-Export und -Import',
      'Alles löschen',
    ]) {
      await expectText(page, heading)
    }
    await expectText(page, 'focus=1')
    await expectText(page, 'rotate=1')
  })

  it('explains installation and offline use', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openDocs(page, 'offline-use')

    await expectText(page, 'Installieren')
    await expectText(page, 'Tourny online vollständig laden.')
  })

  it('is available in English for an English browser', async () => {
    const page = await openOrganiser(session.context, session.host, {
      language: 'en',
      keepAutoStart: true,
    })
    await openDocs(page, 'tournament-library')

    await expectText(page, 'Several tournaments')
    await expectText(page, 'The tournament list')
    await clickLink(page, 'Data and backups')
    await expectText(page, 'Read-only display modes')
  })

  it('is hidden in a read-only tab', async () => {
    const page = await openOrganiser(session.context, session.host)
    await page.goto(new URL('?readonly=1', session.host.organiserUrl).href)
    await page.waitForSelector('main nav a', { visible: true })

    expect(await page.$('[aria-label="Dokumentation"]')).toBeNull()
  })
})
