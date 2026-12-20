import type { ServerResponse } from 'node:http'
import { writeJson } from './serverHttp.js'
import { formatEvent, openEventStream, type ClientHub } from './serverHub.js'
import type { JsonRecord } from './serverJson.js'

/** Removes the private self-reporting section: viewers must never receive it. */
const toPublicJson = (snapshot: JsonRecord) => {
  const { selfReport: _private, ...visible } = snapshot
  return JSON.stringify(visible)
}

export type PublicationOptions = {
  viewers: ClientHub
  /** Called with the full snapshot whenever an upload differs from the previous one. */
  onChange: (snapshot: JsonRecord) => void
}

/** Keeps the latest upload: complete for the players' checks, without secrets for the viewers. */
export const createPublication = ({ viewers, onChange }: PublicationOptions) => {
  let latest: JsonRecord | null = null
  let latestJson: string | null = null
  let publicJson: string | null = null

  return {
    latest: () => latest,
    store: (snapshot: JsonRecord) => {
      const json = JSON.stringify(snapshot)
      if (json === latestJson) {
        return
      }
      latest = snapshot
      latestJson = json
      const visible = toPublicJson(snapshot)
      if (visible !== publicJson) {
        publicJson = visible
        viewers.broadcast(formatEvent({ data: visible }))
      }
      onChange(snapshot)
    },
    connectViewer: (response: ServerResponse) => {
      if (viewers.isFull()) {
        response.setHeader('retry-after', '5')
        writeJson(response, 503, { error: 'Too many live connections' })
        return
      }
      openEventStream(response)
      viewers.add(response)
      if (publicJson !== null) {
        viewers.send(response, formatEvent({ data: publicJson }))
      }
    },
  }
}

export type Publication = ReturnType<typeof createPublication>
