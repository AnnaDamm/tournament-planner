// Reading of untrusted JSON. The server has no domain imports, so it only checks what it uses.

export type JsonRecord = Record<string, unknown>

export const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const asRecord = (value: unknown): JsonRecord => (isRecord(value) ? value : {})

export const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

/** A non-empty string of at most `maxLength` characters. */
export const isShortString = (value: unknown, maxLength = 100): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= maxLength
