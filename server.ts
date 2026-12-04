import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { createServerApp } from './serverApp.js'

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason)
})
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error)
})

const port = Number(process.env.TOURNY_PORT ?? 8080)
const distDirectory = resolve(process.env.TOURNY_DIST_DIRECTORY ?? 'dist')
const masterToken = process.env.TOURNY_MASTER_TOKEN ?? randomBytes(32).toString('base64url')
const indexTemplate = await readFile(join(distDirectory, 'index.html'), 'utf8')

const server = createServerApp({
  distDirectory,
  indexTemplate,
  masterToken,
  port,
  viewerUrl: process.env.TOURNY_VIEWER_URL,
})

server.listen(port, '0.0.0.0', () => {
  console.log(`Tourny master: http://localhost:${port}/`)
})
