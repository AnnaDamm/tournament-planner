const minuteMs = 60_000
const maxIdleBuckets = 1000

type Bucket = { tokens: number; updatedAt: number }

export type RateLimiterOptions = {
  perMinute: number
  now: () => number
}

/** Token buckets: `perMinute` requests per key at once, refilled evenly over a minute. */
export const createRateLimiter = ({ perMinute, now }: RateLimiterOptions) => {
  const buckets = new Map<string, Bucket>()

  // A bucket nobody used for a minute is full again and need not be remembered.
  const forgetIdleBuckets = (time: number) => {
    if (buckets.size <= maxIdleBuckets) {
      return
    }
    for (const [key, bucket] of buckets) {
      if (time - bucket.updatedAt >= minuteMs) {
        buckets.delete(key)
      }
    }
  }

  const tokensAt = (bucket: Bucket | undefined, time: number) => {
    if (!bucket) {
      return perMinute
    }
    const refilled = ((time - bucket.updatedAt) / minuteMs) * perMinute
    return Math.min(perMinute, bucket.tokens + refilled)
  }

  return {
    /** Takes one token. Returns 0 when allowed, otherwise the seconds to wait. */
    take: (key: string) => {
      const time = now()
      forgetIdleBuckets(time)
      const tokens = tokensAt(buckets.get(key), time)
      if (tokens < 1) {
        const secondsPerToken = minuteMs / perMinute / 1000
        return Math.ceil((1 - tokens) * secondsPerToken)
      }
      buckets.set(key, { tokens: tokens - 1, updatedAt: time })
      return 0
    },
  }
}
