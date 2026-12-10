import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { Server } from 'node:http'
import { createServer, type AddressInfo } from 'node:net'
import { join, resolve } from 'node:path'
import { createServerApp } from '../../serverApp'

/** A running Tourny host: the organiser's (master) and the phones' (viewer) address. */
export type TestHost = {
  /** The organiser's page, served by the loopback-only master listener. */
  organiserUrl: string
  /** The viewer listener, which serves viewers and paired phones. */
  viewerUrl: string
  /** The token the master page uses to publish snapshots. */
  masterToken: string
  /** Ends all live connections and closes both listeners. */
  close: () => Promise<void>
}

const loopback = '127.0.0.1'

// The viewer URL must be known before the server is created (it is baked into the organiser's
// page and the allowed player hosts), so a free port is reserved and released first. Another
// process could take it in between; that is unlikely because the test files run one at a time
// (`fileParallelism: false` in vitest.e2e.config.ts) and nothing else binds ports in the run.
const reserveFreePort = () =>
  new Promise<number>((resolvePort, reject) => {
    const probe = createServer()
    probe.on('error', reject)
    probe.listen(0, loopback, () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => resolvePort(port))
    })
  })

const listen = (server: Server, port: number) =>
  new Promise<void>((resolveListen, reject) => {
    server.once('error', reject)
    server.listen(port, loopback, () => resolveListen())
  })

/**
 * Starts the real Tourny server in this process, serving the production build in `dist`
 * (`pnpm build:host`). Both listeners bind to 127.0.0.1 on free ports. Start one host per test
 * file (in `beforeAll`) so no state leaks between files, and close it in `afterAll`.
 */
export const startHost = async (): Promise<TestHost> => {
  const distDirectory = resolve('dist')
  const indexTemplate = await readFile(join(distDirectory, 'index.html'), 'utf8')
  const masterToken = randomBytes(32).toString('base64url')
  const viewerPort = await reserveFreePort()
  const viewerUrl = `http://${loopback}:${viewerPort}/`

  const app = createServerApp({ distDirectory, indexTemplate, masterToken, viewerPort, viewerUrl })
  await listen(app.viewerServer, viewerPort)
  await listen(app.masterServer, 0)
  const { port: masterPort } = app.masterServer.address() as AddressInfo

  return {
    organiserUrl: `http://${loopback}:${masterPort}/`,
    viewerUrl,
    masterToken,
    close: app.close,
  }
}
