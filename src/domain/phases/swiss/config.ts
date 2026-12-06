export type SwissConfig = {
  variant: 'standard' | 'accelerated' | 'danish'
  acceleratedRounds?: number
  /** Rounds after which the phase is complete; absent means open-ended (the original behaviour). */
  plannedRounds?: number
  /** Balance side A/B (white/black, home/away) over the rounds; absent means off. */
  sideBalance?: boolean
}

const variants: SwissConfig['variant'][] = ['standard', 'accelerated', 'danish']

export const MAX_SWISS_ROUNDS = 99

const clampRounds = (value: number, max = MAX_SWISS_ROUNDS) =>
  Math.min(max, Math.max(1, Math.floor(value)))

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** Never rejects a number: 0, negative or non-numeric planned rounds mean open-ended. */
const parsePlannedRounds = (raw: unknown): number | undefined => {
  if (!isNumber(raw) || raw < 1) {
    return undefined
  }
  return clampRounds(raw)
}

export const parseSwissConfig = (raw: unknown): SwissConfig | null => {
  if (raw === undefined || raw === null) {
    return { variant: 'standard' }
  }
  if (typeof raw !== 'object') {
    return null
  }
  const {
    variant = 'standard',
    acceleratedRounds,
    plannedRounds,
    sideBalance,
  } = raw as Record<string, unknown>
  if (!variants.includes(variant as SwissConfig['variant'])) {
    return null
  }
  const config: SwissConfig = { variant: variant as SwissConfig['variant'] }
  const planned = parsePlannedRounds(plannedRounds)
  if (planned !== undefined) {
    config.plannedRounds = planned
  }
  if (sideBalance === true) {
    config.sideBalance = true
  }
  if (isNumber(acceleratedRounds)) {
    // Stored as entered: lowering and raising the planned rounds must not lose this setting.
    config.acceleratedRounds = clampRounds(acceleratedRounds)
  }
  return config
}

/** The usual number of Swiss rounds that separates a winner: ceil(log2 N), at least 1. */
export const suggestSwissRounds = (participantCount: number): number =>
  participantCount < 2 ? 1 : Math.ceil(Math.log2(participantCount))
