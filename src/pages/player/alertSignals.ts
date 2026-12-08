import { createStoredList } from '../../live/storedList'

const isText = (value: unknown): value is string => typeof value === 'string'

export const createAlertMemory = (getStorage: () => Storage) =>
  createStoredList(getStorage, 'tourny-phone-alerts', isText)

/**
 * True when an alert is new to this browser. The current ones are remembered, so neither a reload
 * nor a second tab signals them again.
 */
export const takeNewAlerts = (memory: ReturnType<typeof createAlertMemory>, keys: string[]) => {
  const known = memory.list()
  memory.write(keys)
  return keys.some((key) => !known.includes(key))
}

type VibratingDevice = {
  vibrate?: (pattern: number[]) => boolean
  userActivation?: { hasBeenActive: boolean }
}

/** Where it works: not on iOS, and elsewhere only after the player has tapped the page once. */
export const vibrate = (device: VibratingDevice) => {
  if (!device.vibrate || device.userActivation?.hasBeenActive === false) {
    return
  }
  device.vibrate([200, 100, 200])
}

export const titleWithBadge = (title: string, count: number) =>
  count > 0 ? `(${count}) ${title}` : title
