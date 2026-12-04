export type RoundRobinConfig = {
  groupCount: number
  legs: 1 | 2
  seeding: 'snake' | 'random'
}

/** Groups are labelled A-Z. */
export const MAX_GROUPS = 26

export const defaultRoundRobinConfig = (): RoundRobinConfig => ({
  groupCount: 2,
  legs: 1,
  seeding: 'snake',
})

export const parseRoundRobinConfig = (raw: unknown): RoundRobinConfig | null => {
  if (raw === undefined || raw === null) {
    return defaultRoundRobinConfig()
  }
  if (typeof raw !== 'object') {
    return null
  }
  const { groupCount = 2, legs = 1, seeding = 'snake' } = raw as Record<string, unknown>
  if (typeof groupCount !== 'number' || !Number.isFinite(groupCount)) {
    return null
  }
  if (legs !== 1 && legs !== 2) {
    return null
  }
  if (seeding !== 'snake' && seeding !== 'random') {
    return null
  }
  return {
    groupCount: Math.min(MAX_GROUPS, Math.max(1, Math.floor(groupCount))),
    legs,
    seeding,
  }
}
