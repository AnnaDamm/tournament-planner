import type { Page } from 'puppeteer'
import { captureDownload, type Download } from './downloads'
import { clickButton, defaultWaitMs } from './queries'
import { openSettings } from './settings'
import { uploadFile, type UploadFile } from './uploads'

/** The parts of an exported tournament file the tests look at. */
export type ExportedTournament = {
  version: number
  id: string
  tournamentName: string
  courtCount: number
  players: { id: string; name: string }[]
  rounds: unknown[]
  scheduledStart?: string
}

/** A downloaded JSON export: the download and its parsed content. */
export type Export = Download & { snapshot: ExportedTournament }

const toExport = (download: Download): Export => ({
  ...download,
  snapshot: JSON.parse(download.text) as ExportedTournament,
})

/** Opens the settings of the open tournament, downloads "JSON exportieren" and closes them again. */
export const exportFromSettings = async (page: Page): Promise<Export> => {
  await openSettings(page)
  const download = await captureDownload(page, () => clickButton(page, 'JSON exportieren'))
  await clickButton(page, 'Abbrechen')
  await page.waitForSelector('#participant-type', { hidden: true, timeout: defaultWaitMs })
  return toExport(download)
}

/** Downloads the export of a tournament of the open tournament list by its name. */
export const exportFromLibrary = async (page: Page, name: string): Promise<Export> =>
  toExport(await captureDownload(page, () => clickButton(page, `${name} als JSON exportieren`)))

/** Chooses a file for "Als neu importieren" on the tournament list. */
export const importIntoLibrary = (page: Page, file: UploadFile) =>
  uploadFile(page, () => clickButton(page, 'Als neu importieren'), file)

/**
 * Opens the settings of the open tournament and chooses a file for "JSON importieren". The
 * app then asks how to import it (or shows an error for an invalid file).
 */
export const importIntoSettings = async (page: Page, file: UploadFile) => {
  await openSettings(page)
  await uploadFile(page, () => clickButton(page, 'JSON importieren'), file)
}

/** A JSON file with the serialised tournament, as another device would have exported it. */
export const toJsonFile = (name: string, content: unknown): UploadFile => ({
  name,
  content: JSON.stringify(content),
})
