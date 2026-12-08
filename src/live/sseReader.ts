/** One server-sent event of the host. */
export type SseEvent = { id?: string; event: string; data: string }

const parseBlock = (block: string): SseEvent | null => {
  const event: SseEvent = { event: 'message', data: '' }
  const data: string[] = []
  for (const line of block.split('\n')) {
    const separator = line.indexOf(':')
    const field = line.slice(0, separator)
    const value = line.slice(separator + 1).replace(/^ /, '')
    if (field === 'data') {
      data.push(value)
    } else if (field === 'event' || field === 'id') {
      event[field] = value
    }
  }
  // Blocks without data are comments that only keep the connection open.
  return data.length > 0 ? { ...event, data: data.join('\n') } : null
}

/** Collects text chunks and returns the events each one completes. */
export const createSseParser = () => {
  let buffer = ''
  return (chunk: string) => {
    const blocks = (buffer + chunk).split('\n\n')
    buffer = blocks.pop() ?? ''
    return blocks.map(parseBlock).filter((event) => event !== null)
  }
}

/**
 * Reads an event stream fetched with `fetch`, which unlike EventSource can send headers. Resolves
 * when the host ends the stream.
 */
export const readSseStream = async (
  body: ReadableStream<Uint8Array>,
  onEvents: (events: SseEvent[]) => void,
  /** Called for every chunk, also for the comments that only keep the connection open. */
  onChunk?: () => void,
) => {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  const parse = createSseParser()
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    onChunk?.()
    const events = parse(decoder.decode(chunk.value, { stream: true }))
    if (events.length > 0) {
      onEvents(events)
    }
  }
}
