import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'puppeteer'
import { defaultWaitMs } from './queries'

/** A file to hand to a file input: its name and content. */
export type UploadFile = { name: string; content: string }

/**
 * Runs `openChooser` (for example a click on "Als neu importieren", whose hidden file input
 * opens the file chooser) and answers the chooser with `file`. The file is written into a new
 * temporary directory of the test process, so tests never share one. The page reacts
 * asynchronously: wait for the visible outcome afterwards.
 */
export const uploadFile = async (
  page: Page,
  openChooser: () => Promise<void>,
  file: UploadFile,
) => {
  const directory = await mkdtemp(join(tmpdir(), 'tourny-e2e-upload-'))
  const path = join(directory, file.name)
  await writeFile(path, file.content, 'utf8')
  // Promise.all keeps a failing click from leaving the chooser wait as an unhandled rejection.
  const [chooser] = await Promise.all([
    page.waitForFileChooser({ timeout: defaultWaitMs }),
    openChooser(),
  ])
  await chooser.accept([path])
}
