import type { ServerResponse } from 'node:http'

const formatEvent = (snapshotJson: string) => `data: ${snapshotJson}\n\n`

export type ClientHubOptions = {
  maxClients: number
  heartbeatIntervalMs: number
  maxBufferBytes: number
}

// Tracks the live (SSE) connections: limits their number, drops clients that do not read their
// data and keeps idle connections alive with comments.
export const createClientHub = ({
  maxClients,
  heartbeatIntervalMs,
  maxBufferBytes,
}: ClientHubOptions) => {
  const clients = new Set<ServerResponse>()
  let heartbeatTimer: NodeJS.Timeout | null = null

  const stopHeartbeatIfIdle = () => {
    if (clients.size === 0 && heartbeatTimer !== null) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
  }

  const remove = (response: ServerResponse) => {
    clients.delete(response)
    stopHeartbeatIfIdle()
  }

  // A client that does not read its data would make the server buffer without limit.
  const write = (response: ServerResponse, chunk: string) => {
    if (response.writableLength > maxBufferBytes) {
      remove(response)
      response.destroy()
      return
    }
    response.write(chunk)
  }

  // Comments keep proxies from closing idle connections and make dead peers fail a write.
  const startHeartbeat = () => {
    if (heartbeatTimer !== null) {
      return
    }
    heartbeatTimer = setInterval(() => {
      for (const response of [...clients]) {
        write(response, ': keep-alive\n\n')
      }
    }, heartbeatIntervalMs)
    heartbeatTimer.unref()
  }

  return {
    isFull: () => clients.size >= maxClients,
    size: () => clients.size,
    add: (response: ServerResponse) => {
      clients.add(response)
      startHeartbeat()
      response.on('close', () => remove(response))
    },
    send: (response: ServerResponse, snapshotJson: string) => {
      write(response, formatEvent(snapshotJson))
    },
    // The event is formatted once and shared by all clients.
    broadcast: (snapshotJson: string) => {
      const event = formatEvent(snapshotJson)
      for (const response of [...clients]) {
        write(response, event)
      }
    },
    closeAll: () => {
      for (const response of [...clients]) {
        remove(response)
        response.end()
      }
    },
  }
}
