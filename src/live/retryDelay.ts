/** Never waits longer for a host that asks for it, whatever it sends. */
const maxRetryAfterMs = 120_000

/** The delay a host asked for with `retry-after` in seconds, if it did. */
export const retryAfterOf = (response: Response) => {
  const seconds = Number(response.headers.get('retry-after'))
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return undefined
  }
  return Math.min(seconds * 1000, maxRetryAfterMs)
}

/** Doubles from `firstMs` with every failure in a row, up to `maxMs`. */
export const growingDelay = (failures: number, firstMs: number, maxMs: number) =>
  Math.min(firstMs * 2 ** (failures - 1), maxMs)

/**
 * Adds up to half of the delay at random, so phones and tabs that failed together do not come
 * back together. Never shorter than the delay, which keeps a `retry-after`.
 */
export const spreadDelay = (delayMs: number, random: () => number = Math.random) =>
  delayMs + Math.round((random() * delayMs) / 2)
