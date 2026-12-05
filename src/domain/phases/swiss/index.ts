import { expectDefined } from '../../expectDefined'
import { rankParticipants } from '../../ranking/rank'
import { isRoundComplete } from '../../schedule/courts'
import type { PhaseContext, PhaseMode, Placement } from '../types'
import { parseSwissConfig, type SwissConfig } from './config'
import { fillUnknownRound, rerollBye } from './pairing'
import { fillDanishUnknown } from './danish'
import { getVirtualWins } from './accelerated'
import { getSwissPlanner } from './variants'
import type { Round } from '../../types'
import { planTeamRound } from '../../teams/lineups'

type Swiss = PhaseContext<SwissConfig>

const hasAllPlannedRounds = (p: Swiss) => {
  const planned = p.phase.config.plannedRounds
  return planned !== undefined && p.rounds.length >= planned
}

const previousRounds = (p: Swiss, round: Round) =>
  p.rounds.filter((item) => item.number < round.number)

const getPlanner = (p: Swiss) => getSwissPlanner(p.phase.config)

export const swissMode: PhaseMode<SwissConfig> = {
  id: 'swiss',
  labelKey: 'swissMode',
  capabilities: {
    manualRounds: true,
    reroll: true,
    rerollBye: true,
    swapParticipants: true,
    fillUnknown: true,
  },
  getCapabilities: (config) =>
    // The Danish bye is deterministic: rerolling it cannot yield another valid bye.
    config.variant === 'danish'
      ? { ...swissMode.capabilities, rerollBye: false }
      : swissMode.capabilities,
  defaultConfig: () => ({ variant: 'standard' }),
  parseConfig: parseSwissConfig,
  initPhase: () => [],
  canCreateRound: (p) => !hasAllPlannedRounds(p),
  getPlannedRounds: (config) => config.plannedRounds,
  mergeLockedConfig: (stored, draft, playedRounds) => {
    const planned = draft.plannedRounds
    if (planned === stored.plannedRounds || (planned !== undefined && planned < playedRounds)) {
      return stored
    }
    const { plannedRounds: _previous, ...rest } = stored
    const merged = planned === undefined ? rest : { ...rest, plannedRounds: planned }
    return parseSwissConfig(merged) ?? stored
  },
  createRound: (p, number) => {
    if (hasAllPlannedRounds(p)) {
      return null
    }
    const previous = p.rounds.at(-1)
    return {
      number,
      phaseId: p.phase.id,
      bye: null,
      // Note: round.format.gamePoints is informational only; the bye credit always uses
      // ctx.defaultFormat (the tournament default), as before.
      format: previous?.format ?? p.phase.format ?? p.ctx.scoring.format,
      matches: [],
    }
  },
  planRound: (p, round, opts) => {
    const previous = previousRounds(p, round)
    // Teams redrawn every round: individual ranking, random pairing of the drawn teams.
    if (p.teams?.mode === 'drawEachRound') {
      return planTeamRound(p.entrants, previous, round.number, p.teams.teamSize, p.ctx)
    }
    return getPlanner(p)(
      p.entrants,
      previous,
      { roundNumber: round.number, isFirstRound: previous.length === 0 },
      opts?.preferredBye,
      p.ctx,
    )
  },
  fillUnknown: (p, round) =>
    (p.phase.config.variant === 'danish' ? fillDanishUnknown : fillUnknownRound)(
      round,
      p.entrants,
      previousRounds(p, round),
      p.ctx,
    ),
  rerollBye: (p, round) => {
    const rounds = [...previousRounds(p, round), round]
    // The Danish bye rule is deterministic: there is no other valid candidate to reroll to.
    if (p.phase.config.variant === 'danish') {
      return round
    }
    const virtualWins =
      p.phase.config.variant === 'accelerated'
        ? getVirtualWins(p.entrants, previousRounds(p, round).length, p.phase.config)
        : undefined
    const rerolled = rerollBye(p.entrants, rounds, round.number, p.ctx, { virtualWins })
    return expectDefined(rerolled.at(-1), 'the rerolled round')
  },
  isComplete: (p) =>
    p.rounds.length > 0 &&
    (p.phase.config.plannedRounds === undefined || hasAllPlannedRounds(p)) &&
    p.rounds.every((round) => isRoundComplete(p.ctx.rules, round)),
  getPlacements: (p): Placement[] =>
    rankParticipants(p.entrants, p.rounds, p.ctx).map((player, index) => ({
      participantId: player.id,
      place: index + 1,
    })),
}
