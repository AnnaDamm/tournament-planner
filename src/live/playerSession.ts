import { createStoredList } from './storedList'

/** What a phone keeps about its registration for one tournament. */
export type PlayerRegistration = {
  tournamentId: string
  participantId: string
  deviceId: string
  deviceKey: string
  tournamentName: string
  participantName: string
}

export const registrationStorageKey = 'tourny-player-registrations'
const fields = [
  'tournamentId',
  'participantId',
  'deviceId',
  'deviceKey',
  'tournamentName',
  'participantName',
] as const

export const isPlayerRegistration = (value: unknown): value is PlayerRegistration => {
  const candidate = value as Partial<PlayerRegistration> | null
  return fields.every((field) => typeof candidate?.[field] === 'string')
}

/** The registrations of this browser, one per tournament, newest first. */
export const createRegistrationStore = (getStorage: () => Storage) => {
  const { list, write } = createStoredList(getStorage, registrationStorageKey, isPlayerRegistration)

  return {
    list,
    /** Replaces the tournament's registration; false when it could not be stored. */
    save: (registration: PlayerRegistration) => {
      const others = list().filter((item) => item.tournamentId !== registration.tournamentId)
      return write([registration, ...others])
    },
    /** Changes a registration that still exists, for example after a rename. */
    update: (registration: PlayerRegistration) => {
      const replaceSame = (item: PlayerRegistration) =>
        item.deviceId === registration.deviceId ? registration : item
      write(list().map(replaceSame))
    },
    // By device, so a revoked key never takes a newer registration with it.
    remove: (deviceId: string) => {
      write(list().filter((item) => item.deviceId !== deviceId))
    },
  }
}

export type RegistrationStore = ReturnType<typeof createRegistrationStore>
