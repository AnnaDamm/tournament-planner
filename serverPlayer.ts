import type { IncomingMessage, ServerResponse } from 'node:http'
import { deviceLabel, type Device, type DeviceTable } from './serverDevices.js'
import { readJsonRequest, writeJson } from './serverHttp.js'
import type { Inbox } from './serverInbox.js'
import { asRecord, isShortString, type JsonRecord } from './serverJson.js'
import type { PairingCodes } from './serverPairingCodes.js'
import { readReportRequest } from './serverPlayerInput.js'
import type { PlayerStreams } from './serverPlayerStreams.js'
import type { Publication } from './serverPublication.js'
import { createRateLimiter } from './serverRateLimit.js'
import {
  accessRefusal,
  buildPlayerView,
  playerNames,
  reportRefusal,
  unreadMessages,
  type Refusal,
} from './serverSelfReportView.js'

const maxPlayerRequestBytes = 4 * 1024

export type PlayerOptions = {
  publication: Publication
  devices: DeviceTable
  pairingCodes: PairingCodes
  inbox: Inbox
  streams: PlayerStreams
  now: () => number
}

type PlayerContext = { device: Device; snapshot: JsonRecord }

const refuse = (response: ServerResponse, { status, reason, error }: Refusal) => {
  writeJson(response, status, { error, reason })
}

const refuseTooMany = (response: ServerResponse, retryAfterSeconds: number) => {
  response.setHeader('retry-after', String(retryAfterSeconds))
  writeJson(response, 429, { error: 'Too many requests' })
}

const sendNoContent = (response: ServerResponse) => {
  response.writeHead(204)
  response.end()
}

const deviceFields = ({ tournamentId, participantId, deviceId }: Device) => ({
  tournamentId,
  participantId,
  deviceId,
})

/** The endpoints of the paired phones. The router only offers them on the viewer listener. */
export const createPlayerEndpoints = (options: PlayerOptions) => {
  const { publication, devices, pairingCodes, inbox, streams, now } = options
  const pairingPerAddress = createRateLimiter({ perMinute: 10, now })
  const pairingOverall = createRateLimiter({ perMinute: 60, now })
  const reportLimit = createRateLimiter({ perMinute: 30, now })
  const receiptLimit = createRateLimiter({ perMinute: 60, now })

  // Just after a restart the server knows nothing until the organiser uploads again.
  const requireSnapshot = (response: ServerResponse) => {
    const snapshot = publication.latest()
    if (!snapshot) {
      response.setHeader('retry-after', '5')
      writeJson(response, 503, { error: 'The organiser is not connected yet' })
    }
    return snapshot
  }

  /** The device and the snapshot, whether or not the device may act on it at the moment. */
  const authenticate = (
    request: IncomingMessage,
    response: ServerResponse,
  ): PlayerContext | null => {
    const snapshot = requireSnapshot(response)
    if (!snapshot) {
      return null
    }
    const authentication = devices.authenticate(request.headers.authorization)
    // `in` narrows also without strict mode, which the type check of the app runs in.
    if ('reason' in authentication) {
      const { reason } = authentication
      writeJson(response, 401, { error: 'Unknown or revoked device', reason })
      return null
    }
    return { device: authentication.device, snapshot }
  }

  const authorise = (request: IncomingMessage, response: ServerResponse): PlayerContext | null => {
    const context = authenticate(request, response)
    if (!context) {
      return null
    }
    const { device, snapshot } = context
    const refusal = accessRefusal(snapshot, device)
    if (refusal) {
      refuse(response, refusal)
      return null
    }
    return context
  }

  // Only failed attempts are counted: behind a NAT all phones share one address, and a valid code
  // must never be refused for that. The address limit comes first, so one flooding phone does not
  // use up the shared one.
  const refuseGuess = (request: IncomingMessage, response: ServerResponse) => {
    const address = request.socket.remoteAddress ?? ''
    const retryAfter = pairingPerAddress.take(address) || pairingOverall.take('')
    if (retryAfter) {
      refuseTooMany(response, retryAfter)
      return
    }
    writeJson(response, 401, { error: 'Unknown, used or expired pairing code' })
  }

  const redeem = (request: IncomingMessage, response: ServerResponse, token: string) => {
    const code = pairingCodes.find(token)
    if (!code) {
      refuseGuess(request, response)
      return
    }
    const snapshot = requireSnapshot(response)
    if (!snapshot) {
      return
    }
    const refusal = accessRefusal(snapshot, code)
    if (refusal) {
      refuse(response, refusal)
      return
    }
    pairingCodes.consume(token)
    const { device, deviceKey, revokedDeviceIds } = devices.pair(code)
    revokedDeviceIds.forEach(streams.revoke)
    inbox.push({
      kind: 'paired',
      ...deviceFields(device),
      keyHash: device.keyHash,
      pairedAt: new Date(now()).toISOString(),
      label: deviceLabel(request.headers['user-agent']),
      revokedDeviceIds,
    })
    response.setHeader('cache-control', 'no-store')
    const names = playerNames(snapshot, device.participantId)
    writeJson(response, 200, { ...deviceFields(device), ...names, deviceKey })
  }

  return {
    pair: async (request: IncomingMessage, response: ServerResponse) => {
      const body = await readJsonRequest(request, response, maxPlayerRequestBytes)
      if (body === undefined) {
        return
      }
      const { token } = asRecord(body)
      if (!isShortString(token)) {
        writeJson(response, 400, { error: 'token is required' })
        return
      }
      redeem(request, response, token)
    },

    events: (request: IncomingMessage, response: ServerResponse) => {
      const context = authorise(request, response)
      if (!context) {
        return
      }
      const { device, snapshot } = context
      if (streams.isFull(device.deviceId)) {
        response.setHeader('retry-after', '5')
        writeJson(response, 503, { error: 'Too many live connections' })
        return
      }
      streams.connect(response, device, {
        state: JSON.stringify(buildPlayerView(snapshot, device)),
        lastEventId: request.headers['last-event-id']?.toString(),
      })
    },

    report: async (request: IncomingMessage, response: ServerResponse) => {
      const body = await readJsonRequest(request, response, maxPlayerRequestBytes)
      if (body === undefined) {
        return
      }
      // Authorised after the body has arrived, so a revocation in the meantime counts.
      const context = authorise(request, response)
      if (!context) {
        return
      }
      const { device, snapshot } = context
      const retryAfter = reportLimit.take(device.deviceId)
      if (retryAfter) {
        refuseTooMany(response, retryAfter)
        return
      }
      const report = readReportRequest(body)
      if (!report) {
        writeJson(response, 400, { error: 'Invalid report' })
        return
      }
      const refusal = reportRefusal(snapshot, device.participantId, report.matchId)
      if (refusal) {
        refuse(response, refusal)
        return
      }
      inbox.push({ kind: 'report', ...deviceFields(device), ...report })
      writeJson(response, 202, { status: 'queued' })
    },

    /** The phone received a message, or the player marked it as read. */
    messageReceipt: (
      request: IncomingMessage,
      response: ServerResponse,
      { messageId, kind }: { messageId: string; kind: 'delivered' | 'read' },
    ) => {
      const context = authorise(request, response)
      if (!context) {
        return
      }
      const { device, snapshot } = context
      const retryAfter = receiptLimit.take(device.deviceId)
      if (retryAfter) {
        refuseTooMany(response, retryAfter)
        return
      }
      const unread = unreadMessages(snapshot, device.participantId)
      if (unread.some((message) => message.id === messageId)) {
        inbox.push({ kind, ...deviceFields(device), messageId })
      }
      // An unknown or already read message needs no action, so a retry succeeds too.
      sendNoContent(response)
    },

    // Not `authorise`: giving up one's own device is always allowed.
    unpair: (request: IncomingMessage, response: ServerResponse) => {
      const context = authenticate(request, response)
      if (!context) {
        return
      }
      const { device } = context
      devices.revoke(device.deviceId)
      streams.revoke(device.deviceId)
      inbox.push({ kind: 'unpaired', ...deviceFields(device) })
      sendNoContent(response)
    },
  }
}

export type PlayerEndpoints = ReturnType<typeof createPlayerEndpoints>
