import type { ServerResponse } from 'node:http'
import { writeJson } from './serverHttp.js'
import type { Publication } from './serverPublication.js'
import type { Refusal } from './serverSelfReportView.js'

export const refuse = (response: ServerResponse, { status, reason, error }: Refusal) => {
  writeJson(response, status, { error, reason })
}

export const refuseTooMany = (response: ServerResponse, retryAfterSeconds: number) => {
  response.setHeader('retry-after', String(retryAfterSeconds))
  writeJson(response, 429, { error: 'Too many requests' })
}

// Just after a restart the server knows nothing until the organiser uploads again.
export const requireLatestSnapshot = (publication: Publication, response: ServerResponse) => {
  const snapshot = publication.latest()
  if (!snapshot) {
    response.setHeader('retry-after', '5')
    writeJson(response, 503, { error: 'The organiser is not connected yet' })
  }
  return snapshot
}
