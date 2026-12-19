import type { IncomingMessage, ServerResponse } from 'node:http'
import { deviceLabel } from './serverDevices.js'
import { readJsonRequest, writeJson } from './serverHttp.js'
import { refuse, refuseTooMany, requireLatestSnapshot } from './serverPlayerReplies.js'
import type { Publication } from './serverPublication.js'
import { createRateLimiter } from './serverRateLimit.js'
import { readSignupRequest } from './serverSignupInput.js'
import type { Signups } from './serverSignups.js'
import { signupInfo, signupNeedsApproval, signupRefusal } from './serverSignupView.js'

// A team with its members: up to 21 names of 80 characters, which may need four bytes each.
const maxSignupRequestBytes = 8 * 1024

export type SignupEndpointOptions = {
  publication: Publication
  signups: Signups
  now: () => number
}

/** The sign-up endpoints for phones that are not registered yet; the viewer listener only. */
export const createSignupEndpoints = ({ publication, signups, now }: SignupEndpointOptions) => {
  // Every attempt counts, also a refused one: nobody has a device yet that could be told apart.
  const perAddress = createRateLimiter({ perMinute: 20, now })
  const overall = createRateLimiter({ perMinute: 120, now })

  return {
    /** What the sign-up page shows before anything is typed. */
    signupInfo: (response: ServerResponse) => {
      const snapshot = requireLatestSnapshot(publication, response)
      if (!snapshot) {
        return
      }
      response.setHeader('cache-control', 'no-store')
      writeJson(response, 200, signupInfo(snapshot))
    },

    /** Starts a sign-up of a phone without a registration. The answer comes with `signupStatus`. */
    signup: async (request: IncomingMessage, response: ServerResponse) => {
      const body = await readJsonRequest(request, response, maxSignupRequestBytes)
      if (body === undefined) {
        return
      }
      const address = request.socket.remoteAddress ?? ''
      const retryAfter = perAddress.take(address) || overall.take('')
      if (retryAfter) {
        refuseTooMany(response, retryAfter)
        return
      }
      const input = readSignupRequest(body)
      if (!input.request) {
        writeJson(response, 400, { error: 'Invalid sign-up', reason: input.refusal })
        return
      }
      const snapshot = requireLatestSnapshot(publication, response)
      if (!snapshot) {
        return
      }
      const refusal = signupRefusal(snapshot, input.request.tournamentId)
      if (refusal) {
        refuse(response, refusal)
        return
      }
      const label = deviceLabel(request.headers['user-agent'])
      const needsApproval = signupNeedsApproval(snapshot)
      const started = signups.start({ ...input.request, label, address, needsApproval })
      if (started.kind === 'refused') {
        const isBusy = started.reason === 'busy'
        const status = isBusy ? 503 : 429
        writeJson(response, status, { error: 'Sign-up refused', reason: started.reason })
        return
      }
      response.setHeader('cache-control', 'no-store')
      writeJson(response, 202, { signupId: started.signupId })
    },

    /** The state of a sign-up. The id is random and only the phone that started it knows it. */
    signupStatus: (response: ServerResponse, signupId: string) => {
      const state = signups.find(signupId)
      if (!state) {
        writeJson(response, 404, { error: 'Unknown sign-up', reason: 'unknown' })
        return
      }
      response.setHeader('cache-control', 'no-store')
      writeJson(response, 200, state)
    },
  }
}
