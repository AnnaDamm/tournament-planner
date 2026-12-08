import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { asArray, asRecord, isRecord, isShortString, type JsonRecord } from './serverJson.js'
import type { PairingTarget } from './serverPairingCodes.js'

export type Device = PairingTarget & { deviceId: string; keyHash: string }

const sha256Hex = /^[0-9a-f]{64}$/
const bearerPattern = /^Bearer ([^.\s]+)\.(\S+)$/

const sha256 = (value: string) => createHash('sha256').update(value).digest()

const readRegistration = (value: unknown, target: PairingTarget): Device | null => {
  const { deviceId, keyHash } = asRecord(value)
  if (!isShortString(deviceId) || typeof keyHash !== 'string' || !sha256Hex.test(keyHash)) {
    return null
  }
  return { ...target, deviceId, keyHash }
}

/** The registrations of a snapshot, and the ids it marks or lists as revoked. */
const readSelfReport = (tournamentId: string, snapshot: JsonRecord) => {
  const selfReport = asRecord(snapshot.selfReport)
  const registrations = new Map<string, Device>()
  const revokedIds = asArray(selfReport.revokedDeviceIds).filter((id) => isShortString(id))
  for (const [participantId, list] of Object.entries(asRecord(selfReport.devices))) {
    for (const entry of asArray(list).filter(isRecord)) {
      const device = readRegistration(entry, { tournamentId, participantId })
      if (!device) {
        continue
      }
      registrations.set(device.deviceId, device)
      if (entry.revokedAt) {
        revokedIds.push(device.deviceId)
      }
    }
  }
  return { registrations, revokedIds }
}

/**
 * The devices that may act for a participant: those of the uploaded snapshots, plus the ones
 * paired here that the organiser has not uploaded yet.
 */
export const createDeviceTable = () => {
  const published = new Map<string, Map<string, Device>>()
  const pending = new Map<string, Device>()
  // Only ever grows: a stale upload must not make a revoked device valid again.
  const revoked = new Set<string>()

  const find = (deviceId: string) => {
    if (revoked.has(deviceId)) {
      return null
    }
    const waiting = pending.get(deviceId)
    if (waiting) {
      return waiting
    }
    for (const registrations of published.values()) {
      const device = registrations.get(deviceId)
      if (device) {
        return device
      }
    }
    return null
  }

  const revoke = (deviceId: string) => {
    revoked.add(deviceId)
    pending.delete(deviceId)
  }

  const devicesOf = ({ tournamentId, participantId }: PairingTarget) => {
    const known = [...(published.get(tournamentId)?.values() ?? []), ...pending.values()]
    const own = known.filter(
      (device) =>
        device.tournamentId === tournamentId &&
        device.participantId === participantId &&
        !revoked.has(device.deviceId),
    )
    return own.map((device) => device.deviceId)
  }

  return {
    find,
    revoke,
    isRevoked: (deviceId: string) => revoked.has(deviceId),
    publish: (snapshot: JsonRecord) => {
      if (!isShortString(snapshot.id)) {
        return
      }
      const { registrations, revokedIds } = readSelfReport(snapshot.id, snapshot)
      published.set(snapshot.id, registrations)
      for (const deviceId of registrations.keys()) {
        pending.delete(deviceId)
      }
      revokedIds.forEach(revoke)
    },
    /** Registers a new device and revokes the participant's previous ones at once. */
    pair: ({ tournamentId, participantId }: PairingTarget) => {
      const revokedDeviceIds = devicesOf({ tournamentId, participantId })
      revokedDeviceIds.forEach(revoke)
      const deviceId = randomBytes(16).toString('base64url')
      const deviceKey = randomBytes(32).toString('base64url')
      const keyHash = sha256(deviceKey).toString('hex')
      const device = { tournamentId, participantId, deviceId, keyHash }
      pending.set(deviceId, device)
      return { device, deviceKey, revokedDeviceIds }
    },
    /** The device of an `Authorization: Bearer <deviceId>.<deviceKey>` header. */
    authenticate: (authorization: string | undefined) => {
      const [, deviceId, deviceKey] = bearerPattern.exec(authorization ?? '') ?? []
      if (!deviceId || !deviceKey) {
        return null
      }
      const device = find(deviceId)
      if (!device || !timingSafeEqual(sha256(deviceKey), Buffer.from(device.keyHash, 'hex'))) {
        return null
      }
      return device
    },
  }
}

export type DeviceTable = ReturnType<typeof createDeviceTable>

const platforms = ['iPhone', 'iPad', 'Android', 'Windows', 'Macintosh', 'Linux']
// Checked in this order, because most browsers also name Chrome and Safari.
const browsers = [
  ['Firefox', 'Firefox'],
  ['FxiOS', 'Firefox'],
  ['Edg', 'Edge'],
  ['SamsungBrowser', 'Samsung Internet'],
  ['CriOS', 'Chrome'],
  ['Chrome', 'Chrome'],
  ['Safari', 'Safari'],
]

/** A short description of the browser, so the organiser can tell devices apart. */
export const deviceLabel = (userAgent = '') => {
  const platform = platforms.find((name) => userAgent.includes(name))
  const browser = browsers.find(([marker]) => userAgent.includes(marker))?.[1]
  const label = [platform, browser].filter(Boolean).join(', ')
  return label || undefined
}
