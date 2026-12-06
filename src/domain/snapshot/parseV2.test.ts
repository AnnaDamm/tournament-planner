import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from '.'
import { MAX_COURTS, MAX_PARTICIPANTS, MAX_ROUNDS } from './shape'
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
type Parsed = ReturnType<typeof parse>
const swissPhase = (extra: Raw = {}): Raw => ({ id: 'a', mode: 'swiss', config: {}, ...extra })

describe('parseV2Snapshot check-in', () => {
  it('keeps the setting and the flag of participants', () => {
    const parsed = parse({
      checkInBeforeStart: true,
      players: [{ id: 'p', name: 'n', checkedIn: true }],
    })
    expect(parsed?.checkInBeforeStart).toBe(true)
    expect(parsed?.players[0].checkedIn).toBe(true)
  })

  it('drops invalid values instead of rejecting the file', () => {
    const parsed = parse({
      checkInBeforeStart: 'yes',
      players: [{ id: 'p', name: 'n', checkedIn: 'yes' }],
    })
    expect(parsed).not.toBeNull()
    expect(parsed?.checkInBeforeStart).toBeUndefined()
    expect(parsed?.players[0].checkedIn).toBeUndefined()
  })
})

describe('parseV2Snapshot round time limit', () => {
  it('keeps the limit and the extra minutes of a round', () => {
    const parsed = parse({ roundTimeLimitMinutes: 20, rounds: [round({ extraMinutes: 5 })] })
    expect(parsed?.roundTimeLimitMinutes).toBe(20)
    expect(parsed?.rounds[0].extraMinutes).toBe(5)
  })

  it('drops invalid values instead of rejecting the file', () => {
    const parsed = parse({
      roundTimeLimitMinutes: 0,
      rounds: [round({ extraMinutes: -5 })],
    })
    expect(parsed).not.toBeNull()
    expect(parsed?.roundTimeLimitMinutes).toBeUndefined()
    expect(parsed?.rounds[0].extraMinutes).toBeUndefined()
    expect(parse({ roundTimeLimitMinutes: 'soon' })?.roundTimeLimitMinutes).toBeUndefined()
    expect(parse({ roundTimeLimitMinutes: 2.5 })?.roundTimeLimitMinutes).toBeUndefined()
    expect(parse({ roundTimeLimitMinutes: 100_000 })?.roundTimeLimitMinutes).toBeUndefined()
  })
})

describe('parseV2Snapshot rating', () => {
  it('keeps ratings and the rating direction', () => {
    const parsed = parse({
      ratingDirection: 'lowerBetter',
      players: [{ id: 'p', name: 'n', rating: 12.5 }],
    })
    expect(parsed?.ratingDirection).toBe('lowerBetter')
    expect(parsed?.players[0].rating).toBe(12.5)
  })

  it('clamps and drops invalid values instead of rejecting the file', () => {
    const parsed = parse({
      ratingDirection: 'sideways',
      players: [
        { id: 'p', name: 'n', rating: 1e9 },
        { id: 'q', name: 'm', rating: 'high' },
      ],
    })
    expect(parsed).not.toBeNull()
    expect(parsed?.ratingDirection).toBeUndefined()
    expect(parsed?.players[0].rating).toBe(10000)
    expect(parsed?.players[1].rating).toBeUndefined()
  })
})

describe('parseV2Snapshot walkover fields', () => {
  const parseMatch = (extra: Raw) => {
    const parsed = parse({ rounds: [round({ matches: [match(extra)] })] })
    return parsed?.rounds[0].matches[0]
  }

  it('keeps a valid walkover and its automatic flag', () => {
    expect(parseMatch({ walkover: 'a', walkoverAuto: true })).toMatchObject({
      walkover: 'a',
      walkoverAuto: true,
    })
  })

  it('drops invalid walkover values instead of rejecting the file', () => {
    const dropped = parseMatch({ walkover: 'c', walkoverAuto: true })
    expect(dropped).toBeDefined()
    expect(dropped).not.toHaveProperty('walkover')
    expect(dropped).not.toHaveProperty('walkoverAuto')
    expect(parseMatch({ walkover: 'b', walkoverAuto: 'yes' })).not.toHaveProperty('walkoverAuto')
  })

  it('reads the withdrawal setting only as a boolean', () => {
    expect(parse({ autoWalkoverOnWithdrawal: false })?.autoWalkoverOnWithdrawal).toBe(false)
    expect(parse({ autoWalkoverOnWithdrawal: 'no' })).not.toHaveProperty('autoWalkoverOnWithdrawal')
  })
})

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
    ['id is a number', { id: 5 }],
    ['id is empty', { id: '' }],
    [
      'durations are not numbers',
      { expectedDurationMinutes: 'x', breakBetweenMatchesMinutes: 'x' },
    ],
    ['scheduledStart is a number', { scheduledStart: 5 }],
    ['tieBreakers mix known and unknown values', { tieBreakers: ['buchholz', 1, null] }],
  ])('does not throw and falls back to defaults: %s', (_name, patch) => {
    const parsed = parse(patch)
    expect(parsed).not.toBeNull()
    expect(parsed!.version).toBe(2)
    expect(parsed!.phases.length).toBeGreaterThan(0)
    expect(parsed!.id).toEqual(expect.any(String))
    expect(parsed!.id).not.toBe('')
    expect(parsed!.scoring.format.winningGames).toBeGreaterThan(0)
  })
})

describe('parseV2Snapshot fallbacks and normalisation', () => {
  const defaultScoring = {
    sport: 'other',
    format: { winningGames: 1, gamePoints: 21 },
    matchPoints: { win: 1, draw: 0.5, loss: 0 },
  }
  const defaultTieBreakers = ['lastLoss', 'gamesWon', 'gamesLost', 'pointsScored', 'pointsConceded']
  const defaultTeams = { mode: 'fixed', teamSize: 2 }
  const standardBracket = { seeding: 'standard', thirdPlaceMatch: false, formatByRoundFromEnd: [] }
  const phaseConfig = (parsed: Parsed) => parsed!.phases[0].config
  const roundFormat = (parsed: Parsed) => parsed!.rounds[0].format
  const roundWith = (extra: Raw) => ({ rounds: [round(extra)] })

  it.each([
    ['scoring is null', { scoring: null }, (p: Parsed) => p!.scoring, defaultScoring],
    ['scoring is a string', { scoring: 'x' }, (p: Parsed) => p!.scoring, defaultScoring],
    [
      'scoring sport is an object',
      { scoring: { sport: {} } },
      (p: Parsed) => p!.scoring,
      defaultScoring,
    ],
    [
      'scoring format is a string',
      { scoring: { format: 'x' } },
      (p: Parsed) => p!.scoring,
      defaultScoring,
    ],
    [
      'scoring rules is an object',
      { scoring: { rules: {} } },
      (p: Parsed) => p!.scoring,
      defaultScoring,
    ],
    [
      'darts without matchPoints uses the match points and format of darts',
      { scoring: { sport: 'darts', matchPoints: null } },
      (p: Parsed) => p!.scoring,
      {
        sport: 'darts',
        format: { winningGames: 3, gamePoints: 501 },
        matchPoints: { win: 1, draw: 0.5, loss: 0 },
      },
    ],
    ['teams is null', { teams: null }, (p: Parsed) => p!.teams, defaultTeams],
    ['teams is a string', { teams: 'x' }, (p: Parsed) => p!.teams, defaultTeams],
    ['teams is an array', { teams: [] }, (p: Parsed) => p!.teams, defaultTeams],
    [
      'teams contain garbage',
      { teams: { draw: 5, lineups: 'x', captains: [1] } },
      (p: Parsed) => p!.teams,
      defaultTeams,
    ],
    [
      'tieBreakers is a string',
      { tieBreakers: 'x' },
      (p: Parsed) => p!.tieBreakers,
      defaultTieBreakers,
    ],
    [
      'tieBreakers is null',
      { tieBreakers: null },
      (p: Parsed) => p!.tieBreakers,
      defaultTieBreakers,
    ],
    [
      'swiss phase config is null',
      { phases: [swissPhase({ config: null })] },
      phaseConfig,
      { variant: 'standard' },
    ],
    [
      'swiss phase has no config',
      { phases: [{ id: 'a', mode: 'swiss' }] },
      phaseConfig,
      { variant: 'standard' },
    ],
    [
      'single elimination config is null',
      { phases: [swissPhase({ mode: 'singleElimination', config: null })] },
      phaseConfig,
      standardBracket,
    ],
    [
      'placement config is null',
      { phases: [swissPhase({ mode: 'placement', config: null })] },
      phaseConfig,
      standardBracket,
    ],
    [
      'round robin config is null',
      { phases: [swissPhase({ mode: 'roundRobin', config: null })] },
      phaseConfig,
      { groupCount: 2, legs: 1, seeding: 'snake' },
    ],
    ['round format is null', roundWith({ format: null }), roundFormat, { winningGames: 1 }],
    ['round format is a string', roundWith({ format: 'x' }), roundFormat, { winningGames: 1 }],
    ['round has no format', roundWith({ format: undefined }), roundFormat, { winningGames: 1 }],
    [
      'phase entry is null',
      { phases: [swissPhase({ entry: null })] },
      (p: Parsed) => p!.phases[0].entry,
      { kind: 'all' },
    ],
    [
      'phase format is a string',
      { phases: [swissPhase({ format: 'x' })] },
      (p: Parsed) => p!.phases[0].format,
      undefined,
    ],
    [
      'phase tieBreakers is a number',
      { phases: [swissPhase({ tieBreakers: 5 })] },
      (p: Parsed) => p!.phases[0].tieBreakers,
      undefined,
    ],
    [
      'round title is null',
      roundWith({ title: null }),
      (p: Parsed) => p!.rounds[0].title,
      undefined,
    ],
    [
      'round rest has non-strings',
      roundWith({ rest: [1] }),
      (p: Parsed) => p!.rounds[0].rest,
      undefined,
    ],
  ])('falls back to the actual default: %s', (_name, patch, pick, expected) => {
    expect(pick(parse(patch))).toEqual(expected)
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
    const withNew = parse({
      phases: [swissPhase({ tieBreakers: ['headToHead', 'sonnebornBerger', 'wins', 'gone'] })],
    })
    expect(withNew!.phases[0].tieBreakers).toEqual(['headToHead', 'sonnebornBerger', 'wins'])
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
})

describe('parseV2Snapshot hostile input (#118)', () => {
  it('drops malformed round standings', () => {
    const parsed = parse({ rounds: [round({ standings: [1, null] })] })
    expect(parsed!.rounds[0].standings).toBeUndefined()
  })

  it('keeps well-formed round standings', () => {
    const standing = {
      participantId: 'p1',
      wins: 1,
      losses: 0,
      scored: 2,
      conceded: 1,
      setsWon: 2,
      setsLost: 1,
    }
    expect(parse({ rounds: [round({ standings: [standing] })] })!.rounds[0].standings).toEqual([
      standing,
    ])
  })

  it('rejects duplicate participant ids', () => {
    const players = [
      { id: 'p', name: 'A' },
      { id: 'p', name: 'B' },
    ]
    expect(parse({ players })).toBeNull()
  })

  it('rejects duplicate phase ids', () => {
    expect(parse({ phases: [swissPhase(), swissPhase()] })).toBeNull()
  })

  it.each([
    ['unknown', { key: 'noSuchMessage' }],
    ['inherited', { key: 'constructor' }],
    ['not a string', { key: 5 }],
  ])('drops a round title with a %s key', (_name, title) => {
    const parsed = parse({ rounds: [round({ title })] })
    expect(parsed!.rounds[0].title).toBeUndefined()
  })

  it('keeps a known round title and drops unusable params', () => {
    const title = { key: 'placementRound', params: { number: 2, bad: { x: 1 } } }
    const parsed = parse({ rounds: [round({ title })] })
    expect(parsed!.rounds[0].title).toEqual({ key: 'placementRound', params: { number: 2 } })
  })

  it('bounds the number of courts', () => {
    const parsed = parse({ courtCount: 1e9, rounds: [round({ courtCount: 1e12 })] })
    expect(parsed!.courtCount).toBe(MAX_COURTS)
    expect(parsed!.rounds[0].courtCount).toBe(MAX_COURTS)
  })

  it('bounds durations and games to win', () => {
    const parsed = parse({
      expectedDurationMinutes: 1e12,
      breakBetweenMatchesMinutes: 1e12,
      rounds: [round({ format: { winningGames: 1e9 } })],
    })
    expect(parsed!.expectedDurationMinutes).toBeLessThanOrEqual(24 * 60)
    expect(parsed!.breakBetweenMatchesMinutes).toBeLessThanOrEqual(24 * 60)
    expect(parsed!.rounds[0].format.winningGames).toBe(99)
  })

  it('rejects too many participants or rounds', () => {
    const players = Array.from({ length: MAX_PARTICIPANTS + 1 }, (_, i) => ({
      id: 'p' + i,
      name: 'n',
    }))
    expect(parse({ players })).toBeNull()
    const rounds = Array.from({ length: MAX_ROUNDS + 1 }, (_, i) => round({ number: i + 1 }))
    expect(parse({ rounds })).toBeNull()
  })

  it.each([
    ['malformed places', { places: [1, 'x'] }],
    ['a place range with three entries', { places: [1, 2, 3] }],
    ['a source of an unknown kind', { sourceA: { kind: 'magic' } }],
    ['a winner source without a match id', { sourceA: { kind: 'winner' } }],
    ['an unknown bracket', { bracket: 'sideways' }],
  ])('rejects a match with %s', (_name, extra) => {
    expect(parse({ rounds: [round({ matches: [match(extra)] })] })).toBeNull()
  })

  it('drops an out-of-range court but keeps the match', () => {
    const parsed = parse({ rounds: [round({ matches: [match({ court: 1e9 })] })] })
    expect(parsed!.rounds[0].matches[0].court).toBeUndefined()
  })

  it('keeps the highest allowed court', () => {
    const parsed = parse({ rounds: [round({ matches: [match({ court: MAX_COURTS })] })] })
    expect(parsed!.rounds[0].matches[0].court).toBe(MAX_COURTS)
  })

  it('clamps an absurd match format, lineup and set list', () => {
    const extra = {
      format: { winningGames: 1e9, gamePoints: 1e12 },
      lineupA: Array.from({ length: 99 }, (_, i) => 'p' + i),
      sets: Array.from({ length: 1000 }, () => ({ a: '1', b: '0' })),
    }
    const parsed = parse({ rounds: [round({ matches: [match(extra)] })] })
    const result = parsed!.rounds[0].matches[0]
    expect(result.format).toEqual({ winningGames: 99, gamePoints: 1_000_000 })
    expect(result.lineupA).toHaveLength(16)
    expect(result.sets).toHaveLength(198)
  })

  it('keeps matches with valid bracket data', () => {
    const extra = {
      bracket: 'winners',
      places: [1, 2],
      sourceA: { kind: 'seed', seed: 1 },
      sourceB: { kind: 'winner', matchId: 'm0' },
      court: 2,
    }
    expect(parse({ rounds: [round({ matches: [match(extra)] })] })).not.toBeNull()
  })

  it('bounds Swiss accelerated rounds', () => {
    const phases = [swissPhase({ config: { variant: 'accelerated', acceleratedRounds: 1e9 } })]
    const parsed = parse({ phases, rounds: [] })
    expect(parsed!.phases[0].config).toEqual({ variant: 'accelerated', acceleratedRounds: 99 })
  })
})

describe('parseTournamentSnapshot with a hostile version 1 file', () => {
  const v1 = (extra: Raw = {}): Raw => ({
    version: 1,
    tournamentName: 'Old',
    participantType: 'players',
    courtCount: 1,
    defaultWinningGames: 1,
    players: [],
    rounds: [],
    ...extra,
  })

  it('bounds the courts, games and durations of the migrated tournament', () => {
    const parsed = parseTournamentSnapshot(
      v1({ courtCount: 1e9, defaultWinningGames: 1e9, expectedDurationMinutes: 1e12 }),
    )
    expect(parsed!.courtCount).toBe(MAX_COURTS)
    expect(parsed!.expectedDurationMinutes).toBeLessThanOrEqual(24 * 60)
  })

  it('rejects duplicate participant ids', () => {
    const player = { id: 'p', name: 'A', wins: 0, losses: 0, scored: 0, conceded: 0 }
    expect(parseTournamentSnapshot(v1({ players: [player, player] }))).toBeNull()
  })
})

describe('parseTournamentSnapshot with non-object input', () => {
  it.each([null, undefined, 5, 'x', [], true])('returns null for %j', (value) => {
    expect(parseTournamentSnapshot(value)).toBeNull()
  })
})
