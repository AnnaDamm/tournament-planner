import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

/** A version of `CHANGELOG.md`: its heading and the number of entries per subsection. */
export type ChangelogVersion = { version: string; entryCounts: number[] }

const countEntries = (subsection: string) =>
  subsection.split('\n').filter((line) => line.startsWith('- ')).length

/** The versions of `CHANGELOG.md`, newest first; each with the entry counts of Features and Bugfixes. */
export const readChangelog = async (): Promise<ChangelogVersion[]> => {
  const text = await readFile(resolve('CHANGELOG.md'), 'utf8')
  return text
    .split(/^## /m)
    .slice(1)
    .map((block) => {
      const [version = '', ...subsections] = block.split(/^### /m)
      return { version: version.trim(), entryCounts: subsections.map(countEntries) }
    })
}
