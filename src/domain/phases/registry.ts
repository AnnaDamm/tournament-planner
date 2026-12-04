import type { Phase, PhaseModeId } from '../types'
import { placementMode } from './elimination/placement'
import { doubleEliminationMode } from './elimination/double'
import { singleEliminationMode } from './elimination/single'
import { roundRobinMode } from './roundRobin'
import { swissMode } from './swiss'
import type { PhaseCapabilities, PhaseMode } from './types'

// Append-only: one import line and one entry line per mode.
// eslint-disable-next-line typescript/no-explicit-any
export const phaseModes: Partial<Record<PhaseModeId, PhaseMode<any>>> = {
  swiss: swissMode,
  singleElimination: singleEliminationMode,
  placement: placementMode,
  roundRobin: roundRobinMode,
  doubleElimination: doubleEliminationMode,
}

/** The capabilities of a phase: the mode's, adjusted for the phase config. */
export const getPhaseCapabilities = (phase: Phase): PhaseCapabilities | undefined => {
  const mode = phaseModes[phase.mode]
  if (!mode) {
    return undefined
  }
  if (!mode.getCapabilities) {
    return mode.capabilities
  }
  return mode.getCapabilities(mode.parseConfig(phase.config) ?? mode.defaultConfig())
}

export const getPhaseMode = (id: PhaseModeId): PhaseMode<any> | undefined => phaseModes[id]
