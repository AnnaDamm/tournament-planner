import { getDefaultScheduledStart } from './domain/snapshot'
import type { V1Participant, V1Round } from './domain/snapshot/v1'
import { readJson, storagePrefix } from './storageCore'

const legacyStorageKeys = [
  'players',
  'rounds',
  'participantType',
  'courtCount',
  'defaultWinningGames',
  'defaultSetPoints',
  'tournamentName',
  'expectedDurationMinutes',
  'breakBetweenMatchesMinutes',
  'scheduledStart',
] as const

const readLegacy = <T>(key: (typeof legacyStorageKeys)[number], fallback: T): T => {
  const prefixedKey = `${storagePrefix}${key}`
  const prefixedValue = localStorage.getItem(prefixedKey)
  if (prefixedValue !== null) {
    return readJson(prefixedKey, fallback)
  }

  if (import.meta.env.BASE_URL.includes('/previews/')) {
    return fallback
  }
  const legacyValue = localStorage.getItem(key)
  if (legacyValue === null) {
    return fallback
  }

  if (localStorage.getItem(prefixedKey) === null) {
    localStorage.setItem(prefixedKey, legacyValue)
  }
  localStorage.removeItem(key)
  return readJson(prefixedKey, fallback)
}

const loadLegacyParticipants = () => readLegacy<V1Participant[]>('players', [])
const loadLegacyRounds = () => readLegacy<V1Round[]>('rounds', [])
const loadLegacyCourtCount = () => {
  const value = readLegacy<number>('courtCount', 1)
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1
}
const loadLegacyWinningGames = () => {
  const value = readLegacy<number>('defaultWinningGames', 1)
  return Number.isFinite(value) ? Math.min(99, Math.max(1, Math.floor(value))) : 1
}
const loadLegacySetPoints = () => {
  const value = readLegacy<number>('defaultSetPoints', 21)
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 21
}
const loadLegacyTournamentName = () => {
  const value = readLegacy<unknown>('tournamentName', 'Tourny')
  return typeof value === 'string' && value.trim() ? value.trim() : 'Tourny'
}
const loadLegacyParticipantType = (): 'players' | 'teams' =>
  readLegacy<unknown>('participantType', 'players') === 'teams' ? 'teams' : 'players'
const loadLegacyExpectedDuration = () => {
  const value = readLegacy<number>('expectedDurationMinutes', 25)
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 25
}
const loadLegacyBreak = () => {
  const value = readLegacy<number>('breakBetweenMatchesMinutes', 5)
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 5
}
const loadLegacyScheduledStart = () => {
  const value = readLegacy<unknown>('scheduledStart', '')
  return typeof value === 'string' ? value : ''
}

export const createLegacySnapshot = () => {
  const rounds = loadLegacyRounds()
  const scheduledStart = loadLegacyScheduledStart()
  return {
    version: 1,
    tournamentName: loadLegacyTournamentName(),
    players: loadLegacyParticipants(),
    rounds,
    participantType: loadLegacyParticipantType(),
    courtCount: loadLegacyCourtCount(),
    defaultWinningGames: loadLegacyWinningGames(),
    defaultSetPoints: loadLegacySetPoints(),
    expectedDurationMinutes: loadLegacyExpectedDuration(),
    breakBetweenMatchesMinutes: loadLegacyBreak(),
    scheduledStart:
      scheduledStart || rounds.some((round) => round.startedAt)
        ? scheduledStart
        : getDefaultScheduledStart(),
  }
}

export const removeLegacyKeys = () => {
  for (const key of legacyStorageKeys) {
    localStorage.removeItem(`${storagePrefix}${key}`)
    if (!import.meta.env.BASE_URL.includes('/previews/')) {
      localStorage.removeItem(key)
    }
  }
}
