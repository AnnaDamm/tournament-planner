import { randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { Socket } from 'node:net'
import { resolve } from 'node:path'
import { createDeviceTable } from './serverDevices.js'
import { createPageRenderer, securityHeaders, writeJson, type Role } from './serverHttp.js'
import { createClientHub, createEventIds } from './serverHub.js'
import { createInbox } from './serverInbox.js'
import type { JsonRecord } from './serverJson.js'
import { createOrganiserEndpoints } from './serverOrganiser.js'
import { createPairingCodes } from './serverPairingCodes.js'
import { createPlayerEndpoints } from './serverPlayer.js'
import { createPlayerStreams, maxStreamsPerDevice } from './serverPlayerStreams.js'
import { createPublication } from './serverPublication.js'
import { createSignups } from './serverSignups.js'
import { canonicalHost, createRequestHandler } from './serverRoutes.js'
import { accessRefusal, buildPlayerView } from './serverSelfReportView.js'

export type ServerAppOptions = {
  distDirectory: string
  indexTemplate: string
  masterToken: string
  /** Port of the viewer listener; used to build a fallback viewer URL and the player hosts. */
  viewerPort: number
  viewerUrl?: string
  /** Address of this computer in the LAN; players may use it besides the viewer URL. */
  lanAddress?: string
  /** Maximum number of simultaneous viewer event streams, over both listeners. Default 200. */
  maxSseClients?: number
  /** Maximum number of simultaneous player event streams. Default 400. */
  maxPlayerStreams?: number
  /** Interval of the SSE keep-alive comment in milliseconds. Default 25000. */
  heartbeatIntervalMs?: number
  /** A viewer or organiser stream with more unsent bytes than this is dropped. */
  maxClientBufferBytes?: number
  /** Time a client of the viewer listener has to send a whole request. Default 15000. */
  viewerRequestTimeoutMs?: number
  /** The clock of pairing codes, rate limits and event times. */
  now?: () => number
}

export type ServerApp = {
  /** Serves the organiser: master config, snapshot uploads and the inbox. Loopback only. */
  masterServer: Server
  /** Serves viewers and paired players; snapshot uploads are always refused. */
  viewerServer: Server
  /** Number of currently connected viewer event streams across both listeners. */
  clientCount: () => number
  /** Ends all live clients, stops the heartbeats and closes both listeners. */
  close: () => Promise<void>
}

const defaultMaxSseClients = 200
const defaultMaxPlayerStreams = 400
const maxOrganiserStreams = 4
const defaultHeartbeatIntervalMs = 25_000
// Larger than the biggest public snapshot, so one slow write is tolerated but a backlog is not.
const defaultMaxClientBufferBytes = 4_000_000
// Player views are small, and there may be hundreds of phones.
const maxPlayerBufferBytes = 128 * 1024
// Viewer and player requests are tiny, so a slow one is only holding a connection open.
const defaultViewerRequestTimeoutMs = 15_000
const maxTimeoutCheckIntervalMs = 5000

// Limits receiving a request, not sending the response, so event streams stay open.
const requestLimits = (timeoutMs: number) => ({
  requestTimeout: timeoutMs,
  headersTimeout: timeoutMs,
  connectionsCheckingInterval: Math.min(timeoutMs, maxTimeoutCheckIntervalMs),
})

const createHubs = (options: ServerAppOptions) => {
  const heartbeatIntervalMs = options.heartbeatIntervalMs ?? defaultHeartbeatIntervalMs
  const maxBufferBytes = options.maxClientBufferBytes ?? defaultMaxClientBufferBytes
  return {
    viewers: createClientHub({
      maxClients: options.maxSseClients ?? defaultMaxSseClients,
      heartbeatIntervalMs,
      maxBufferBytes,
    }),
    players: createClientHub({
      maxClients: options.maxPlayerStreams ?? defaultMaxPlayerStreams,
      maxPerGroup: maxStreamsPerDevice,
      heartbeatIntervalMs,
      maxBufferBytes: maxPlayerBufferBytes,
    }),
    organiser: createClientHub({
      maxClients: maxOrganiserStreams,
      maxPerGroup: maxOrganiserStreams,
      heartbeatIntervalMs,
      maxBufferBytes,
    }),
  }
}

/** Everything behind the endpoints: the published snapshot, devices, inbox and player streams. */
const createServices = (options: ServerAppOptions) => {
  const now = options.now ?? Date.now
  const hubs = createHubs(options)
  const ids = createEventIds(randomBytes(8).toString('base64url'))
  const devices = createDeviceTable()
  const pairingCodes = createPairingCodes(now)
  const inbox = createInbox({ hub: hubs.organiser, ids, now })
  const signups = createSignups({ inbox, devices, now })
  const streams = createPlayerStreams({
    hub: hubs.players,
    ids,
    onPresence: ({ tournamentId, participantId, deviceId }, online) => {
      inbox.push({ kind: 'presence', tournamentId, participantId, deviceId, online })
    },
  })

  const refreshPlayer = (snapshot: JsonRecord, deviceId: string) => {
    const device = devices.find(deviceId)
    // Devices are only forgotten by a revocation.
    if (!device) {
      streams.revoke(deviceId)
      return
    }
    if (accessRefusal(snapshot, device)) {
      streams.disconnect(deviceId)
      return
    }
    streams.publish(deviceId, JSON.stringify(buildPlayerView(snapshot, device)))
  }

  const publication = createPublication({
    viewers: hubs.viewers,
    onChange: (snapshot) => {
      devices.publish(snapshot)
      for (const deviceId of streams.knownDeviceIds()) {
        refreshPlayer(snapshot, deviceId)
      }
    },
  })

  return { now, hubs, devices, pairingCodes, inbox, signups, streams, publication }
}

const hostOfUrl = (url: string) => (URL.canParse(url) ? new URL(url).host : undefined)

const playerHostsOf = ({ lanAddress, viewerPort }: ServerAppOptions, viewerUrl: string) => {
  const candidates = [hostOfUrl(viewerUrl)]
  if (lanAddress) {
    candidates.push(`${lanAddress}:${viewerPort}`)
  }
  return new Set(candidates.map(canonicalHost).filter((host) => host !== null))
}

export const createServerApp = (options: ServerAppOptions): ServerApp => {
  const { indexTemplate, masterToken, viewerPort } = options
  const services = createServices(options)
  const listeners: Server[] = []

  // Never derived from the Host header: on the master listener it would point at the master port.
  const viewerUrl = options.viewerUrl || `http://127.0.0.1:${viewerPort}/`

  const handleRequest = createRequestHandler({
    publication: services.publication,
    organiser: createOrganiserEndpoints({ masterToken, ...services }),
    player: createPlayerEndpoints(services),
    renderPage: createPageRenderer({ indexTemplate, masterToken, viewerUrl }),
    distDirectory: resolve(options.distDirectory),
    playerHosts: playerHostsOf(options, viewerUrl),
  })

  const viewerRequestTimeoutMs = options.viewerRequestTimeoutMs ?? defaultViewerRequestTimeoutMs

  const createListener = (role: Role) => {
    // The organiser uploads large snapshots over loopback and keeps the default limits.
    const limits = role === 'viewer' ? requestLimits(viewerRequestTimeoutMs) : {}
    const server = createServer(limits, (request, response) => {
      for (const [name, value] of Object.entries(securityHeaders)) {
        response.setHeader(name, value)
      }
      handleRequest(request, response, role).catch((error: unknown) => {
        console.error('Request failed:', error)
        if (!response.headersSent) {
          try {
            writeJson(response, 500, { error: 'Internal server error' })
          } catch (writeError) {
            console.error('Could not send error response:', writeError)
            response.destroy()
          }
        } else {
          response.destroy()
        }
      })
    })

    server.on('clientError', (_error, socket) => {
      // Browsers open spare connections ahead of time. An answer on one that never sent anything
      // would be taken as the answer to the next request, so it is only closed.
      const hasSentRequest = (socket as Socket).bytesRead > 0
      if (hasSentRequest && socket.writable) {
        socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')
      } else {
        socket.destroy()
      }
    })

    listeners.push(server)
    return server
  }

  const closeServer = (server: Server) =>
    new Promise<void>((resolveClose) => {
      server.close(() => resolveClose())
      server.closeIdleConnections()
    })

  const close = async () => {
    // Players first: their disconnects are still reported to the organiser's stream.
    services.hubs.players.closeAll()
    services.hubs.organiser.closeAll()
    services.hubs.viewers.closeAll()
    services.signups.stop()
    await Promise.all(listeners.map(closeServer))
  }

  return {
    masterServer: createListener('master'),
    viewerServer: createListener('viewer'),
    clientCount: services.hubs.viewers.size,
    close,
  }
}
