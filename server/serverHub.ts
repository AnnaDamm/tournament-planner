import type { ServerResponse } from 'node:http'

export type ServerEvent = { data: string; event?: string; id?: string }

/** One server-sent event; `data` must be a single line, as JSON.stringify produces. */
export const formatEvent = ({ data, event, id }: ServerEvent) => {
  const lines: string[] = []
  if (id !== undefined) {
    lines.push(`id: ${id}`)
  }
  if (event !== undefined) {
    lines.push(`event: ${event}`)
  }
  lines.push(`data: ${data}`)
  return `${lines.join('\n')}\n\n`
}

/**
 * Event ids are `<bootId>.<sequence>`, so a Last-Event-ID from before a restart of the server is
 * not mistaken for one of this start.
 */
export const createEventIds = (bootId: string) => {
  let latest = 0
  const prefix = `${bootId}.`
  return {
    next: () => {
      latest += 1
      return latest
    },
    format: (sequence: number) => `${prefix}${sequence}`,
    /** The sequence number of an id of this server start, otherwise null. */
    parse: (id: string | undefined) => {
      if (!id?.startsWith(prefix)) {
        return null
      }
      const sequence = Number(id.slice(prefix.length))
      return Number.isInteger(sequence) ? sequence : null
    },
  }
}

export type EventIds = ReturnType<typeof createEventIds>

export const openEventStream = (response: ServerResponse) => {
  response.writeHead(200, {
    'cache-control': 'no-cache, no-transform',
    connection: 'keep-alive',
    'content-type': 'text/event-stream; charset=utf-8',
  })
  response.write(': connected\n\n')
}

export type ClientHubOptions = {
  maxClients: number
  heartbeatIntervalMs: number
  maxBufferBytes: number
  /** Streams of one group beyond this number close the oldest one of the group. */
  maxPerGroup?: number
}

type ClientDetails = { group: string; onClose?: () => void }

// Tracks the live (SSE) connections: limits their number, drops clients that do not read their
// data and keeps idle connections alive with comments.
export const createClientHub = ({
  maxClients,
  heartbeatIntervalMs,
  maxBufferBytes,
  maxPerGroup = Number.POSITIVE_INFINITY,
}: ClientHubOptions) => {
  const clients = new Map<ServerResponse, ClientDetails>()
  // In the order of connection, so the first one of a group is its oldest.
  const groups = new Map<string, Set<ServerResponse>>()
  let heartbeatTimer: NodeJS.Timeout | null = null

  const stopHeartbeatIfIdle = () => {
    if (clients.size === 0 && heartbeatTimer !== null) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
  }

  const remove = (response: ServerResponse) => {
    const details = clients.get(response)
    if (!details) {
      return
    }
    clients.delete(response)
    const members = groups.get(details.group)
    members?.delete(response)
    if (members?.size === 0) {
      groups.delete(details.group)
    }
    stopHeartbeatIfIdle()
    details.onClose?.()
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

  const end = (response: ServerResponse, lastChunk?: string) => {
    remove(response)
    response.end(lastChunk)
  }

  // Comments keep proxies from closing idle connections and make dead peers fail a write.
  const startHeartbeat = () => {
    if (heartbeatTimer !== null) {
      return
    }
    heartbeatTimer = setInterval(() => {
      for (const response of [...clients.keys()]) {
        write(response, ': keep-alive\n\n')
      }
    }, heartbeatIntervalMs)
    heartbeatTimer.unref()
  }

  const groupMembers = (group: string) => [...(groups.get(group) ?? [])]

  return {
    isFull: () => clients.size >= maxClients,
    size: () => clients.size,
    groupSize: (group: string) => groups.get(group)?.size ?? 0,
    add: (response: ServerResponse, { group = '', onClose }: Partial<ClientDetails> = {}) => {
      clients.set(response, { group, onClose })
      const members = groups.get(group) ?? new Set<ServerResponse>()
      members.add(response)
      groups.set(group, members)
      startHeartbeat()
      response.on('close', () => remove(response))
      if (members.size > maxPerGroup) {
        const [oldest] = members
        end(oldest)
      }
    },
    send: write,
    broadcast: (chunk: string) => {
      for (const response of [...clients.keys()]) {
        write(response, chunk)
      }
    },
    sendToGroup: (group: string, chunk: string) => {
      for (const response of groupMembers(group)) {
        write(response, chunk)
      }
    },
    endGroup: (group: string, lastChunk?: string) => {
      for (const response of groupMembers(group)) {
        end(response, lastChunk)
      }
    },
    closeAll: () => {
      for (const response of [...clients.keys()]) {
        end(response)
      }
    },
  }
}

export type ClientHub = ReturnType<typeof createClientHub>
