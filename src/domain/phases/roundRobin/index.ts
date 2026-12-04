import { isRoundComplete } from '../../schedule/courts'
import { clampFormat } from '../../format'
import type { Match, Participant, Round } from '../../types'
import type { PhaseContext, PhaseMode, Placement } from '../types'
import { shuffle } from '../elimination/seeding'
import { defaultRoundRobinConfig, parseRoundRobinConfig, type RoundRobinConfig } from './config'
import { getGroupStandings, getRestingParticipants } from './groups'
import { distributeToGroups, getCircleSchedule, getGroupLabel } from './schedule'

type RoundRobin = PhaseContext<RoundRobinConfig>

/** All rounds of the phase: the groups play their round k at the same time (shared courts). */
const buildRounds = (p: RoundRobin, firstRoundNumber: number): Round[] => {
  const active = p.entrants.filter((participant: Participant) => !participant.withdrawn)
  const ids = (p.phase.config.seeding === 'random' ? shuffle(active) : active).map(
    (participant) => participant.id,
  )
  if (ids.length < 2) {
    return []
  }
  const groups = distributeToGroups(ids, p.phase.config.groupCount)
  const perGroup = groups.map((members) => getCircleSchedule(members))
  const legRounds = Math.max(...perGroup.map((schedule) => schedule.length))
  const format = clampFormat(p.phase.format ?? p.ctx.scoring.format)
  const rounds: Round[] = []
  for (let leg = 0; leg < p.phase.config.legs; leg += 1) {
    for (let index = 0; index < legRounds; index += 1) {
      const number = firstRoundNumber + rounds.length
      const perGroupMatches = perGroup.map((schedule, groupIndex): Match[] =>
        (schedule[index] ?? []).map((pairing, position) => ({
          id: `${p.phase.id}-${getGroupLabel(groupIndex)}-l${leg + 1}r${index + 1}-${position + 1}`,
          a: leg === 0 ? pairing.a : pairing.b,
          b: leg === 0 ? pairing.b : pairing.a,
          scoreA: '',
          scoreB: '',
          group: getGroupLabel(groupIndex),
        })),
      )
      // Alternate between the groups so that a limited number of courts serves all groups.
      const matches: Match[] = []
      const longest = Math.max(...perGroupMatches.map((items) => items.length))
      for (let position = 0; position < longest; position += 1) {
        perGroupMatches.forEach((items) => {
          if (items[position]) {
            matches.push(items[position])
          }
        })
      }
      rounds.push({ number, phaseId: p.phase.id, bye: null, format, matches })
    }
  }
  return rounds
}

const getPlacements = (p: RoundRobin): Placement[] =>
  getGroupStandings(p.entrants, p.rounds, p.ctx).flatMap(({ group, rows }) =>
    rows.map((row, index) => ({ participantId: row.id, place: index + 1, group })),
  )

export const roundRobinMode: PhaseMode<RoundRobinConfig> = {
  id: 'roundRobin',
  labelKey: 'groupsMode',
  capabilities: {
    manualRounds: false,
    reroll: false,
    rerollBye: false,
    swapParticipants: false,
    fillUnknown: false,
  },
  defaultConfig: defaultRoundRobinConfig,
  parseConfig: parseRoundRobinConfig,
  initPhase: buildRounds,
  // All rounds exist when the phase starts: planning a round keeps its matches.
  planRound: (_p, round) => ({ bye: null, matches: round.matches }),
  isComplete: (p) =>
    p.rounds.length > 0 && p.rounds.every((round) => isRoundComplete(p.ctx.rules, round)),
  getPlacements,
  getRoundRests: (p, round) =>
    getRestingParticipants(p.rounds, round, p.entrants).map(({ group, participantIds }) => ({
      labelKey: 'groupsResting',
      params: { group },
      participantIds,
    })),
}
