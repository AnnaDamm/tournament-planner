import type { IncomingMessage, ServerResponse } from 'node:http'
import { isJsonContentType, readBody, readJsonRequest, writeJson, type Role } from './serverHttp.js'
import type { Inbox } from './serverInbox.js'
import { asRecord, isRecord, isShortString } from './serverJson.js'
import type { PairingCodes } from './serverPairingCodes.js'
import type { PlayerStreams } from './serverPlayerStreams.js'
import type { Publication } from './serverPublication.js'
import { readSignupAnswer } from './serverSignupInput.js'
import type { Signups } from './serverSignups.js'

const maxOrganiserRequestBytes = 4 * 1024
// The organiser acknowledges in batches; this holds one batch of the longest ids of this server.
const maxAcknowledgedIds = 500
const maxAcknowledgementBytes = 20 * 1024

const isIdList = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length <= maxAcknowledgedIds &&
  value.every((id) => isShortString(id))

export type OrganiserOptions = {
  masterToken: string
  publication: Publication
  pairingCodes: PairingCodes
  inbox: Inbox
  signups: Signups
  streams: PlayerStreams
}

/** The endpoints of the organiser. The router only offers them on the master listener. */
export const createOrganiserEndpoints = (options: OrganiserOptions) => {
  const { masterToken, publication, pairingCodes, inbox, signups, streams } = options

  const isAuthorised = (request: IncomingMessage, response: ServerResponse) => {
    if (request.headers['x-tourny-master'] === masterToken) {
      return true
    }
    writeJson(response, 401, { error: 'Master authorisation required' })
    return false
  }

  const storeSnapshot = async (request: IncomingMessage, response: ServerResponse) => {
    try {
      const snapshot: unknown = JSON.parse(await readBody(request))
      if (!isRecord(snapshot)) {
        writeJson(response, 400, { error: 'Invalid snapshot' })
        return
      }
      publication.store(snapshot)
      response.writeHead(204)
      response.end()
    } catch {
      response.setHeader('connection', 'close')
      writeJson(response, 400, { error: 'Invalid snapshot' })
    }
  }

  /** The body of a pairing-code request; answers the request itself when it is refused. */
  const readPairingBody = async (request: IncomingMessage, response: ServerResponse) => {
    if (!isAuthorised(request, response)) {
      return null
    }
    const body = await readJsonRequest(request, response, maxOrganiserRequestBytes)
    return body === undefined ? null : asRecord(body)
  }

  const readCancelledToken = async (request: IncomingMessage, response: ServerResponse) => {
    const body = await readPairingBody(request, response)
    if (!body) {
      return null
    }
    const { token } = body
    if (!isShortString(token)) {
      writeJson(response, 400, { error: 'token is required' })
      return null
    }
    return token
  }

  /** The participant a new code is for; answers the request itself when invalid. */
  const readPairingTarget = async (request: IncomingMessage, response: ServerResponse) => {
    const body = await readPairingBody(request, response)
    if (!body) {
      return null
    }
    const { tournamentId, participantId } = body
    if (!isShortString(tournamentId) || !isShortString(participantId)) {
      writeJson(response, 400, { error: 'tournamentId and participantId are required' })
      return null
    }
    return { tournamentId, participantId }
  }

  return {
    // Lets the organiser's page fetch the current token after a restart of the host. The page
    // itself may come from the service worker cache and carry an outdated token.
    masterConfig: (response: ServerResponse) => {
      response.setHeader('cache-control', 'no-store')
      writeJson(response, 200, { relayToken: masterToken })
    },

    // Also routed on the viewer listener, which refuses it with an explanation.
    uploadSnapshot: async (request: IncomingMessage, response: ServerResponse, role: Role) => {
      if (role !== 'master') {
        writeJson(response, 403, { error: 'Snapshots are only accepted from the organiser' })
        return
      }
      if (!isAuthorised(request, response)) {
        return
      }
      if (!isJsonContentType(request.headers['content-type'])) {
        writeJson(response, 415, { error: 'Content-Type must be application/json' })
        return
      }
      await storeSnapshot(request, response)
    },

    createPairingCode: async (request: IncomingMessage, response: ServerResponse) => {
      const target = await readPairingTarget(request, response)
      if (!target) {
        return
      }
      response.setHeader('cache-control', 'no-store')
      writeJson(response, 200, pairingCodes.issue(target))
    },

    // A code that is no longer shown must not stay usable.
    cancelPairingCode: async (request: IncomingMessage, response: ServerResponse) => {
      const token = await readCancelledToken(request, response)
      if (token === null) {
        return
      }
      pairingCodes.cancel(token)
      response.writeHead(204)
      response.end()
    },

    events: (request: IncomingMessage, response: ServerResponse) => {
      if (!isAuthorised(request, response)) {
        return
      }
      inbox.connect(response, request.headers['last-event-id']?.toString())
    },

    // Asked for instead of taken from the inbox, so it is right after a reload and in every tab.
    presence: (request: IncomingMessage, response: ServerResponse) => {
      if (!isAuthorised(request, response)) {
        return
      }
      response.setHeader('cache-control', 'no-store')
      writeJson(response, 200, { onlineDeviceIds: streams.onlineDeviceIds() })
    },

    /** What the organiser's browser made of a sign-up; the host answers the waiting phone. */
    answerSignup: async (request: IncomingMessage, response: ServerResponse) => {
      if (!isAuthorised(request, response)) {
        return
      }
      const body = await readJsonRequest(request, response, maxOrganiserRequestBytes)
      if (body === undefined) {
        return
      }
      const answer = readSignupAnswer(body)
      if (!answer) {
        writeJson(response, 400, { error: 'Invalid sign-up answer' })
        return
      }
      const tournamentName = asRecord(publication.latest()).tournamentName
      const result = signups.answer(
        answer,
        typeof tournamentName === 'string' ? tournamentName : '',
      )
      writeJson(response, 200, { result })
    },

    acknowledgeEvents: async (request: IncomingMessage, response: ServerResponse) => {
      if (!isAuthorised(request, response)) {
        return
      }
      const body = await readJsonRequest(request, response, maxAcknowledgementBytes)
      if (body === undefined) {
        return
      }
      const { ids } = asRecord(body)
      if (!isIdList(ids)) {
        writeJson(response, 400, { error: 'ids must be a list of event ids' })
        return
      }
      inbox.acknowledge(ids)
      response.writeHead(204)
      response.end()
    },
  }
}

export type OrganiserEndpoints = ReturnType<typeof createOrganiserEndpoints>
