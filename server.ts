import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { getLanAddress } from './localNetwork.js'
import { createServerApp } from './serverApp.js'

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason)
})
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error)
})

// The organiser (master) and the viewers use separate listeners. Who is the organiser is
// decided by the listener, so the master listener must only be reachable from the organiser's
// own computer (loopback by default).
// The organiser keeps the classic port 8080 (same browser origin and stored tournaments).
const masterPort = Number(process.env.TOURNY_MASTER_PORT ?? process.env.TOURNY_PORT ?? 8080)
const viewerPort = Number(process.env.TOURNY_VIEWER_PORT ?? 8081)
const viewerHost = process.env.TOURNY_VIEWER_HOST ?? '0.0.0.0'
const masterHost = process.env.TOURNY_MASTER_HOST ?? '127.0.0.1'
const distDirectory = resolve(process.env.TOURNY_DIST_DIRECTORY ?? 'dist')
const masterToken = process.env.TOURNY_MASTER_TOKEN ?? randomBytes(32).toString('base64url')
const indexTemplate = await readFile(join(distDirectory, 'index.html'), 'utf8')
const lanAddress = getLanAddress()
const viewerUrl =
  process.env.TOURNY_VIEWER_URL || (lanAddress ? `http://${lanAddress}:${viewerPort}/` : undefined)

const { masterServer, viewerServer } = createServerApp({
  distDirectory,
  indexTemplate,
  masterToken,
  viewerPort,
  viewerUrl,
})

masterServer.listen(masterPort, masterHost, () => {
  console.log(`Tourny master: http://localhost:${masterPort}/ (${masterHost})`)
})
viewerServer.listen(viewerPort, viewerHost, () => {
  console.log(`Tourny viewers: port ${viewerPort} (${viewerHost})`)
})
