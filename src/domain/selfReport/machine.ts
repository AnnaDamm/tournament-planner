import type { MatchReport } from '../types'
import type {
  MachineContext,
  MachineEvent,
  OrganiserEvent,
  SystemEvent,
  Transition,
} from './machineTypes'
import { organiserHandlers, systemHandlers } from './organiserEvents'
import { reducePlayerEvent } from './playerEvents'

const isOrganiserEvent = (event: MachineEvent): event is OrganiserEvent =>
  Object.hasOwn(organiserHandlers, event.type)

const isSystemEvent = (event: MachineEvent): event is SystemEvent =>
  Object.hasOwn(systemHandlers, event.type)

/**
 * The double opt-in of one match: one side reports, the other confirms or corrects once, and the
 * first side accepts the correction or the organiser is called. The organiser can step in at any
 * time. Pure and run only by the organiser; the caller stores the report and performs the effects.
 *
 * Self-reporting being switched off needs no event: reports stay as they are, player actions are
 * refused and nothing becomes overdue.
 */
export const reduceReport = (
  report: MatchReport | undefined,
  event: MachineEvent,
  context: MachineContext,
): Transition => {
  if (isOrganiserEvent(event)) {
    return organiserHandlers[event.type](report, event, context)
  }
  if (isSystemEvent(event)) {
    return systemHandlers[event.type](report, event, context)
  }
  return reducePlayerEvent(report, event, context)
}
