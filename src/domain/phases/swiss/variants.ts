import type { SwissConfig } from './config'
import { createAcceleratedPlan } from './accelerated'
import { createDanishPlan } from './danish'
import { createRoundPlan } from './pairing'
import { balanceSides } from './sideBalance'

export type SwissPlanner = typeof createRoundPlan

const getVariantPlanner = (config: SwissConfig): SwissPlanner => {
  if (config.variant === 'accelerated') {
    return createAcceleratedPlan(config) as SwissPlanner
  }
  if (config.variant === 'danish') {
    return createDanishPlan as SwissPlanner
  }
  return createRoundPlan
}

/** Decides only the sides of the pairs of the variant planner, never who plays whom. */
const withSideBalance =
  (planner: SwissPlanner): SwissPlanner =>
  (players, previousRounds, planned, preferredBye, ctx) => {
    const plan = planner(players, previousRounds, planned, preferredBye, ctx)
    return { ...plan, matches: balanceSides(plan.matches, previousRounds) }
  }

/** One planner per variant; unknown variants fall back to the standard planner. */
export const getSwissPlanner = (config: SwissConfig): SwissPlanner => {
  const planner = getVariantPlanner(config)
  return config.sideBalance ? withSideBalance(planner) : planner
}
