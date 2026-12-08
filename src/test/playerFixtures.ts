import type { PlayerRegistration } from '../live/playerSession'

export const makeRegistration = (
  tournamentId: string,
  extra: Partial<PlayerRegistration> = {},
): PlayerRegistration => ({
  tournamentId,
  participantId: 'p1',
  deviceId: `device-${tournamentId}`,
  deviceKey: 'key',
  tournamentName: `Tournament ${tournamentId}`,
  participantName: 'Anna',
  ...extra,
})

export const makeMemoryStorage = (): Storage => {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
  } as Storage
}
