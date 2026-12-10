import { describe, expect, it } from 'vitest'
import { people } from '../../test/fixtures'
import { mulberry32 } from '../../test/seededRandom'
import type { Participant } from '../types'
import {
  areParticipantsTeams,
  chunk,
  dissolveTeams,
  drawTeams,
  getEffectiveTeamSize,
  getMatchesPerRound,
  getRedrawMatchesPerRound,
  hasDrawnTeams,
} from './draw'
import { canRedrawEachRound, normalizeTeamSettings, parseTeamSettings } from './settings'

const sizes = (teams: Participant[]) =>
  teams.map((team) => team.members?.length ?? 1).sort((first, second) => second - first)

describe('drawTeams', () => {
  it('forms teams of the requested size with every person exactly once', () => {
    const teams = drawTeams(people(8), 2, mulberry32(1))
    expect(sizes(teams)).toEqual([2, 2, 2, 2])
    const memberIds = teams.flatMap((team) => team.members!.map((member) => member.id))
    expect(memberIds.sort()).toEqual(
      people(8)
        .map((person) => person.id)
        .sort(),
    )
    teams.forEach((team) =>
      expect(team.name).toBe(team.members!.map((member) => member.name).join(' & ')),
    )
    expect(new Set(teams.map((team) => team.id)).size).toBe(4)
  })

  it('puts the leftover people into ONE smaller team', () => {
    expect(sizes(drawTeams(people(7), 3, mulberry32(2)))).toEqual([3, 3, 1])
    expect(sizes(drawTeams(people(9), 4, mulberry32(3)))).toEqual([4, 4, 1])
    expect(sizes(drawTeams(people(10), 3, mulberry32(4)))).toEqual([3, 3, 3, 1])
    expect(sizes(drawTeams(people(11), 4, mulberry32(5)))).toEqual([4, 4, 3])
  })

  it('always forms at least two teams', () => {
    expect(sizes(drawTeams(people(3), 4, mulberry32(1)))).toEqual([2, 1])
    expect(sizes(drawTeams(people(2), 2, mulberry32(1)))).toEqual([1, 1])
    expect(getEffectiveTeamSize(8, 2)).toBe(2)
  })

  it('is deterministic for a seed and differs between seeds', () => {
    const names = (seed: number) =>
      drawTeams(people(8), 2, mulberry32(seed)).map((team) => team.name)
    expect(names(7)).toEqual(names(7))
    expect(names(7)).not.toEqual(names(8))
  })

  it('does not draw withdrawn people and keeps them', () => {
    const all = people(5).map((person, index) =>
      index === 4 ? { ...person, withdrawn: true } : person,
    )
    const teams = drawTeams(all, 2, mulberry32(1))
    expect(teams.filter((team) => team.members)).toHaveLength(2)
    expect(teams.at(-1)).toEqual(all[4])
  })

  it('dissolves existing teams before drawing again and can be undone', () => {
    const first = drawTeams(people(6), 2, mulberry32(1))
    expect(hasDrawnTeams(first)).toBe(true)
    const again = drawTeams(first, 3, mulberry32(2))
    expect(sizes(again)).toEqual([3, 3])
    expect(
      dissolveTeams(first)
        .map((person) => person.id)
        .sort(),
    ).toEqual(people(6).map((person) => person.id))
    expect(
      dissolveTeams(first)
        .map((person) => person.name)
        .sort(),
    ).toEqual(people(6).map((person) => person.name))
  })
})

describe('chunk and match counts', () => {
  it('chunks with one smaller last chunk', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
  })

  it('counts the matches of redrawn rounds', () => {
    expect(getRedrawMatchesPerRound(8, 2)).toBe(2)
    expect(getRedrawMatchesPerRound(9, 2)).toBe(2) // 4 full teams, one person sits out
    expect(getRedrawMatchesPerRound(7, 2)).toBe(1) // 3 full teams, one sits out
    expect(getRedrawMatchesPerRound(12, 3)).toBe(2)
    const base = { players: people(8) }
    expect(
      getMatchesPerRound({ ...base, participantType: 'players', teams: parseTeamSettings({}) }),
    ).toBe(4)
    expect(
      getMatchesPerRound({
        ...base,
        participantType: 'teams',
        teams: { mode: 'drawEachRound', teamSize: 2 },
      }),
    ).toBe(2)
  })
})

describe('team settings', () => {
  it('parses settings and only allows redrawing for all-Swiss phases', () => {
    expect(parseTeamSettings(undefined)).toEqual({ mode: 'fixed', teamSize: 2 })
    expect(parseTeamSettings({ mode: 'drawEachRound', teamSize: 99 })).toEqual({
      mode: 'drawEachRound',
      teamSize: 16,
    })
    expect(parseTeamSettings({ mode: 'x', teamSize: 1 })).toEqual({ mode: 'fixed', teamSize: 2 })
    expect(canRedrawEachRound([{ mode: 'swiss' }, { mode: 'swiss' }])).toBe(true)
    expect(canRedrawEachRound([{ mode: 'swiss' }, { mode: 'singleElimination' }])).toBe(false)
    const redraw = { mode: 'drawEachRound' as const, teamSize: 3 }
    expect(normalizeTeamSettings(redraw, [{ mode: 'roundRobin' }])).toEqual({
      mode: 'drawOnce',
      teamSize: 3,
    })
    expect(normalizeTeamSettings(redraw, [{ mode: 'swiss' }])).toBe(redraw)
  })
})

describe('areParticipantsTeams', () => {
  const withMembers: Participant = { id: 't1', name: 'A & B', members: [{ id: 'a', name: 'A' }] }
  const person: Participant = { id: 'p1', name: 'Anna' }
  const state = (
    participantType: 'players' | 'teams',
    mode: 'fixed' | 'drawOnce' | 'drawEachRound',
    players: Participant[],
  ) => ({ participantType, teams: { mode, teamSize: 2 }, players })

  it('is false for single players and for new teams every round', () => {
    expect(areParticipantsTeams(state('players', 'fixed', [person]))).toBe(false)
    expect(areParticipantsTeams(state('teams', 'drawEachRound', [withMembers]))).toBe(false)
  })

  it('is true for fixed teams, also without members', () => {
    expect(areParticipantsTeams(state('teams', 'fixed', [person]))).toBe(true)
  })

  it('is true for teams drawn once only after the draw', () => {
    expect(areParticipantsTeams(state('teams', 'drawOnce', [person]))).toBe(false)
    expect(areParticipantsTeams(state('teams', 'drawOnce', [withMembers]))).toBe(true)
  })
})
