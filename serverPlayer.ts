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
  const readLimit = createRateLimiter({ perMinute: 60, now })

  // Just after a restart the server knows nothing until the organiser uploads again.
  const requireSnapshot = (response: ServerResponse) => {
    const snapshot = publication.latest()
    if (!snapshot) {
      response.setHeader('retry-after', '5')
      writeJson(response, 503, { error: 'The organiser is not connected yet' })
    }
    return snapshot
  }

  const authorise = (request: IncomingMessage, response: ServerResponse): PlayerContext | null => {
    const snapshot = requireSnapshot(response)
    if (!snapshot) {
      return null
    }
    const device = devices.authenticate(request.headers.authorization)
    if (!device) {
      writeJson(response, 401, { error: 'Unknown or revoked device' })
      return null
    }
    const refusal = accessRefusal(snapshot, device)
    if (refusal) {
      refuse(response, refusal)
      return null
    }
    return { device, snapshot }
  }

  // The address limit comes first, so one flooding phone does not use up the shared one.
  const takePairingToken = (request: IncomingMessage) =>
    pairingPerAddress.take(request.socket.remoteAddress ?? '') || pairingOverall.take('')

  const redeem = (request: IncomingMessage, response: ServerResponse, token: string) => {
    const snapshot = requireSnapshot(response)
    if (!snapshot) {
      return
    }
    const code = pairingCodes.find(token)
    if (!code) {
      writeJson(response, 401, { error: 'Unknown, used or expired pairing code' })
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
    writeJson(response, 200, { ...deviceFields(device), deviceKey })
  }

  return {
    pair: async (request: IncomingMessage, response: ServerResponse) => {
      const retryAfter = takePairingToken(request)
      if (retryAfter) {
        refuseTooMany(response, retryAfter)
        return
      }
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

    readMessage: (request: IncomingMessage, response: ServerResponse, messageId: string) => {
      const context = authorise(request, response)
      if (!context) {
        return
      }
      const { device, snapshot } = context
      const retryAfter = readLimit.take(device.deviceId)
      if (retryAfter) {
        refuseTooMany(response, retryAfter)
        return
      }
      const unread = unreadMessages(snapshot, device.participantId)
      if (unread.some((message) => message.id === messageId)) {
        inbox.push({ kind: 'read', ...deviceFields(device), messageId })
      }
      // An unknown or already read message needs no action, so a retry succeeds too.
      sendNoContent(response)
    },

    unpair: (request: IncomingMessage, response: ServerResponse) => {
      const context = authorise(request, response)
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
