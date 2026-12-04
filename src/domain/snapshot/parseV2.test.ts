import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from '.'
import { parseV2Snapshot } from './v2'

type Raw = Record<string, unknown>

const valid = (): Raw => JSON.parse(JSON.stringify(createEmptyTournamentSnapshot())) as Raw
const phaseId = () => (valid().phases as Array<{ id: string }>)[0].id
const match = (extra: Raw = {}): Raw => ({
  id: 'm1',
  a: 'p1',
  b: 'p2',
  scoreA: '',
  scoreB: '',
  ...extra,
})
const round = (extra: Raw = {}): Raw => ({
  number: 1,
  phaseId: phaseId(),
  format: { winningGames: 1 },
  matches: [],
  ...extra,
})
const parse = (patch: Raw) => parseV2Snapshot({ ...valid(), ...patch })
const swissPhase = (extra: Raw = {}): Raw => ({ id: 'a', mode: 'swiss', config: {}, ...extra })

describe('parseV2Snapshot with malformed input', () => {
  it('parses the unmodified empty tournament', () => {
    expect(parseV2Snapshot(valid())).not.toBeNull()
  })

  it.each([
    ['players is null', { players: null }],
    ['rounds is an object', { rounds: {} }],
    ['round is null', { rounds: [null] }],
    ['round is a string', { rounds: ['x'] }],
    ['round number is a string', { rounds: [round({ number: '1' })] }],
    ['match list contains null', { rounds: [round({ matches: [null] })] }],
    ['match is empty', { rounds: [round({ matches: [{}] })] }],
    ['match sets is a string', { rounds: [round({ matches: [match({ sets: 'x' })] })] }],
    ['match sets contains null', { rounds: [round({ matches: [match({ sets: [null] })] })] }],
    ['match outcome is unknown', { rounds: [round({ matches: [match({ outcome: 'x' })] })] }],
    ['courtCount is a string', { courtCount: '2' }],
    ['courtCount is null', { courtCount: null }],
    ['phases is an object', { phases: {} }],
    ['phases is null', { phases: null }],
    ['phases is empty', { phases: [] }],
    ['phase is null', { phases: [null] }],
    ['phase mode is unknown', { phases: [swissPhase({ mode: 'nope' })] }],
    ['phase config is a string', { phases: [swissPhase({ config: 'x' })] }],
    [
      'double elimination config is a string',
      { phases: [swissPhase({ mode: 'doubleElimination', config: 'x' })] },
    ],
    ['a player is null', { players: [null] }],
    [
      'a player has a non-boolean withdrawn flag',
      { players: [{ id: 'p', name: 'n', withdrawn: 'yes' }] },
    ],
    ['a player has malformed members', { players: [{ id: 'p', name: 'n', members: [1] }] }],
    ['tournament name is a number', { tournamentName: 5 }],
    ['tournament name is blank', { tournamentName: '   ' }],
  ])('rejects: %s', (_name, patch) => {
    expect(parse(patch)).toBeNull()
  })

  it.each([
    ['round format is null', { rounds: [round({ format: null })] }],
    ['round format is a string', { rounds: [round({ format: 'x' })] }],
    ['round has no format', { rounds: [round({ format: undefined })] }],
    ['round title is null', { rounds: [round({ title: null })] }],
    ['round rest has non-strings', { rounds: [round({ rest: [1] })] }],
    ['phase config is null', { phases: [swissPhase({ config: null })] }],
    ['swiss phase has no config', { phases: [{ id: 'a', mode: 'swiss' }] }],
    [
      'single elimination config is null',
      { phases: [swissPhase({ mode: 'singleElimination', config: null })] },
    ],
    ['round robin config is null', { phases: [swissPhase({ mode: 'roundRobin', config: null })] }],
    ['placement config is null', { phases: [swissPhase({ mode: 'placement', config: null })] }],
    ['phase entry is null', { phases: [swissPhase({ entry: null })] }],
    [
      'phase entry count is a string',
      { phases: [swissPhase({ entry: { kind: 'topN', count: 'x' } })] },
    ],
    ['phase format is a string', { phases: [swissPhase({ format: 'x' })] }],
    ['phase tieBreakers is a number', { phases: [swissPhase({ tieBreakers: 5 })] }],
    ['scoring is null', { scoring: null }],
    ['scoring is a string', { scoring: 'x' }],
    ['scoring sport is an object', { scoring: { sport: {} } }],
    ['scoring matchPoints is null', { scoring: { sport: 'darts', matchPoints: null } }],
    ['scoring format is a string', { scoring: { format: 'x' } }],
    ['scoring rules is an object', { scoring: { rules: {} } }],
    ['teams is a string', { teams: 'x' }],
    ['teams is null', { teams: null }],
    ['teams is an array', { teams: [] }],
    ['teams contain garbage', { teams: { draw: 5, lineups: 'x', captains: [1] } }],
    ['tieBreakers is a string', { tieBreakers: 'x' }],
    ['tieBreakers is null', { tieBreakers: null }],
    ['tieBreakers mix known and unknown values', { tieBreakers: ['buchholz', 1, null] }],
    ['id is a number', { id: 5 }],
    ['id is empty', { id: '' }],
    [
      'durations are not numbers',
      { expectedDurationMinutes: 'x', breakBetweenMatchesMinutes: 'x' },
    ],
    ['scheduledStart is a number', { scheduledStart: 5 }],
  ])('does not throw and falls back to defaults: %s', (_name, patch) => {
    const parsed = parse(patch)
    expect(parsed).not.toBeNull()
    expect(parsed!.version).toBe(2)
    expect(parsed!.phases.length).toBeGreaterThan(0)
    expect(parsed!.id).toEqual(expect.any(String))
    expect(parsed!.id).not.toBe('')
    expect(parsed!.scoring.format.winningGames).toBeGreaterThan(0)
  })

  it('clamps numbers into their valid range', () => {
    expect(parse({ courtCount: 0 })!.courtCount).toBe(1)
    expect(parse({ courtCount: -3.7 })!.courtCount).toBe(1)
    expect(parse({ courtCount: 2.9 })!.courtCount).toBe(2)
    expect(parse({ expectedDurationMinutes: 0 })!.expectedDurationMinutes).toBe(1)
    expect(parse({ breakBetweenMatchesMinutes: -5 })!.breakBetweenMatchesMinutes).toBe(0)
    expect(parse({ expectedDurationMinutes: 'x' })!.expectedDurationMinutes).toBe(25)
    expect(parse({ breakBetweenMatchesMinutes: 'x' })!.breakBetweenMatchesMinutes).toBe(5)
    expect(parse({ scheduledStart: 5 })!.scheduledStart).toBe('')
  })

  it('does not take over unknown properties such as __proto__', () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true},"extra":1}') as Raw
    const parsed = parse(polluted) as unknown as Record<string, unknown>
    expect(parsed.extra).toBeUndefined()
    expect(parsed.polluted).toBeUndefined()
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('drops unknown tie-breaker ids of a phase', () => {
    const parsed = parse({ phases: [swissPhase({ tieBreakers: ['buchholz', 'nope'] })] })
    expect(parsed!.phases[0].tieBreakers).toEqual(['buchholz'])
  })

  it('falls back to the default tie-breakers when only unknown ids are given', () => {
    expect(parse({ tieBreakers: ['nope'] })!.tieBreakers.length).toBeGreaterThan(0)
  })

  it('normalises the entry rule of a phase', () => {
    const entryOf = (entry: unknown) => parse({ phases: [swissPhase({ entry })] })!.phases[0].entry
    expect(entryOf({ kind: 'topN', count: 1 })).toEqual({ kind: 'topN', count: 2 })
    expect(entryOf({ kind: 'topNPerGroup', count: 0 })).toEqual({ kind: 'topNPerGroup', count: 1 })
    expect(entryOf({ kind: 'topN', count: 'x' })).toEqual({ kind: 'all' })
    expect(entryOf({ kind: 'bogus', count: 3 })).toEqual({ kind: 'all' })
    expect(entryOf(null)).toEqual({ kind: 'all' })
  })

  it('assigns rounds without a phase id to the first phase', () => {
    const parsed = parse({ rounds: [round({ phaseId: undefined })] })
    expect(parsed!.rounds[0].phaseId).toBe(parsed!.phases[0].id)
  })

  it('rejects a round of a phase that does not exist', () => {
    expect(parse({ rounds: [round({ phaseId: 'ghost' })] })).toBeNull()
  })

  // Current behaviour, not a requirement: malformed data inside these fields is passed through
  // unchecked and may crash later code that reads it (see #118).
  it('passes round standings through without validating the entries (current behaviour)', () => {
    const parsed = parse({ rounds: [round({ standings: [1, null] })] })
    expect(parsed).not.toBeNull()
    expect(parsed!.rounds[0].standings).toEqual([1, null])
  })

  it.fails('should reject or sanitise malformed round standings (#118)', () => {
    const parsed = parse({ rounds: [round({ standings: [1, null] })] })
    expect(parsed === null || parsed.rounds[0].standings === undefined).toBe(true)
  })

  it('keeps duplicate participant ids (current behaviour)', () => {
    const parsed = parse({
      players: [
        { id: 'p', name: 'A' },
        { id: 'p', name: 'B' },
      ],
    })
    expect(parsed!.players).toHaveLength(2)
  })

  it.fails('should reject duplicate participant ids (#118)', () => {
    const parsed = parse({
      players: [
        { id: 'p', name: 'A' },
        { id: 'p', name: 'B' },
      ],
    })
    expect(parsed).toBeNull()
  })

  it('keeps duplicate phase ids (current behaviour)', () => {
    const parsed = parse({ phases: [swissPhase(), swissPhase()] })
    expect(parsed!.phases).toHaveLength(2)
  })

  it.fails('should reject duplicate phase ids (#118)', () => {
    expect(parse({ phases: [swissPhase(), swissPhase()] })).toBeNull()
  })
})

describe('parseTournamentSnapshot with non-object input', () => {
  it.each([null, undefined, 5, 'x', [], true])('returns null for %j', (value) => {
    expect(parseTournamentSnapshot(value)).toBeNull()
  })
})
