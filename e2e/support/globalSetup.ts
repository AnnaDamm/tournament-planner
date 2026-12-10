import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { clearArtifacts } from './artifacts'

/**
 * Fails early with a clear hint when the production build the tests serve is missing, and
 * removes the screenshots of an earlier run.
 */
export default async function setup() {
  const indexFile = resolve('dist', 'index.html')
  if (!existsSync(indexFile)) {
    throw new Error(`${indexFile} is missing. Run \`pnpm build:host\` before \`pnpm test:e2e\`.`)
  }
  await clearArtifacts()
}
