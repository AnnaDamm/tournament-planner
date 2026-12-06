import { DEFAULT_ACCELERATED_ROUNDS } from './accelerated'
import type { SwissConfig } from './config'

/**
 * The config after choosing another variant: every unrelated setting (planned rounds, side
 * balance, the stored accelerated rounds) is kept; accelerated phases get the default rounds.
 */
export const changeSwissVariant = (
  config: SwissConfig,
  variant: SwissConfig['variant'],
): SwissConfig => {
  if (variant !== 'accelerated') {
    return { ...config, variant }
  }
  return {
    ...config,
    variant,
    acceleratedRounds: config.acceleratedRounds ?? DEFAULT_ACCELERATED_ROUNDS,
  }
}
