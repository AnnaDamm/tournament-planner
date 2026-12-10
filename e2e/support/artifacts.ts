import { mkdir, readdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Page } from 'puppeteer'

/** Failure screenshots go here; `scripts/e2e` mounts it from the checkout. */
export const artifactsDirectory = resolve(process.env.TOURNY_E2E_ARTIFACTS ?? 'e2e-artifacts')

const toFileName = (text: string) => text.replaceAll(/[^\w-]+/g, '_').slice(0, 120)

/**
 * Empties the artifacts directory at the start of a run, so it only holds this run's failures.
 * The directory itself may be a mount point and is kept.
 */
export const clearArtifacts = async () => {
  await mkdir(artifactsDirectory, { recursive: true })
  const entries = await readdir(artifactsDirectory)
  await Promise.all(
    entries.map((entry) => rm(join(artifactsDirectory, entry), { recursive: true, force: true })),
  )
}

/** Saves a full-page screenshot of every open page as `<name>-<n>.png` in the artifacts. */
export const saveScreenshots = async (pages: Page[], name: string) => {
  await mkdir(artifactsDirectory, { recursive: true })
  const openPages = pages.filter((page) => !page.isClosed())
  for (const [index, page] of openPages.entries()) {
    const path = join(artifactsDirectory, `${toFileName(name)}-${index + 1}.png`)
    await page.screenshot({ path: path as `${string}.png`, fullPage: true })
  }
}
