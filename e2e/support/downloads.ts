import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { CDPSession, Page } from 'puppeteer'
import { defaultWaitMs } from './queries'

/** A file the page downloaded: the name the browser suggested and its bytes as text. */
export type Download = {
  fileName: string
  /** The file content decoded as UTF-8; a byte order mark stays as the first character. */
  text: string
}

type WillBegin = { guid: string; suggestedFilename: string }
type Progress = { guid: string; state: 'inProgress' | 'completed' | 'canceled' }

const waitForCompletedDownload = (session: CDPSession) =>
  new Promise<WillBegin>((resolveDownload, reject) => {
    let started: WillBegin | undefined
    const timer = setTimeout(
      () => reject(new Error('No download completed in time')),
      defaultWaitMs,
    )
    session.on('Browser.downloadWillBegin', (event: WillBegin) => {
      started = event
    })
    session.on('Browser.downloadProgress', (event: Progress) => {
      if (event.guid !== started?.guid) {
        return
      }
      if (event.state === 'canceled') {
        clearTimeout(timer)
        reject(new Error(`The download of ${started.suggestedFilename} was cancelled`))
      }
      if (event.state === 'completed') {
        clearTimeout(timer)
        resolveDownload(started)
      }
    })
  })

/**
 * Runs `action` (for example a click on "CSV exportieren") and returns the file it downloads.
 * The browser saves it into a new temporary directory of the test process, so tests never
 * share a download.
 */
export const captureDownload = async (page: Page, action: () => Promise<void>) => {
  const downloadPath = await mkdtemp(join(tmpdir(), 'tourny-e2e-download-'))
  const session = await page.browser().target().createCDPSession()
  try {
    await session.send('Browser.setDownloadBehavior', {
      behavior: 'allowAndName',
      browserContextId: page.browserContext().id,
      downloadPath,
      eventsEnabled: true,
    })
    const completed = waitForCompletedDownload(session)
    // Promise.all keeps a failing action from leaving the wait as an unhandled rejection.
    const [download] = await Promise.all([completed, action()])
    const text = await readFile(join(downloadPath, download.guid), 'utf8')
    return { fileName: download.suggestedFilename, text } satisfies Download
  } finally {
    await session.detach()
  }
}
