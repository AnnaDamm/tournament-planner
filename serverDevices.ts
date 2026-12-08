import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { asArray, asRecord, isRecord, isShortString, type JsonRecord } from './serverJson.js'
import type { PairingTarget } from './serverPairingCodes.js'

export type Device = PairingTarget & { deviceId: string; keyHash: string }

export type Authentication = { device: Device } | { device: null; reason: 'revoked' | 'unknown' }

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
 * The devices that may act for a participant: every one seen in an upload or paired here, minus
 * the revoked ones.
 */
export const createDeviceTable = () => {
  // Registrations are only removed by a revocation: a stale upload must not make a device unknown.
  const known = new Map<string, Device>()
  // Only ever grows: a stale upload must not make a revoked device valid again.
  const revoked = new Set<string>()

  const find = (deviceId: string) => known.get(deviceId) ?? null

  const revoke = (deviceId: string) => {
    revoked.add(deviceId)
    known.delete(deviceId)
  }

  const devicesOf = ({ tournamentId, participantId }: PairingTarget) => {
    const own = [...known.values()].filter(
      (device) => device.tournamentId === tournamentId && device.participantId === participantId,
    )
    return own.map((device) => device.deviceId)
  }

  return {
    find,
    revoke,
    publish: (snapshot: JsonRecord) => {
      if (!isShortString(snapshot.id)) {
        return
      }
      const { registrations, revokedIds } = readSelfReport(snapshot.id, snapshot)
      for (const [deviceId, device] of registrations) {
        if (!revoked.has(deviceId)) {
          known.set(deviceId, device)
        }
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
      known.set(deviceId, device)
      return { device, deviceKey, revokedDeviceIds }
    },
    /**
     * The device of an `Authorization: Bearer <deviceId>.<deviceKey>` header. A refused phone
     * learns whether its own id is revoked; ids are random, so nobody can ask about others.
     */
    authenticate: (authorization: string | undefined): Authentication => {
      const [, deviceId, deviceKey] = bearerPattern.exec(authorization ?? '') ?? []
      if (!deviceId || !deviceKey) {
        return { device: null, reason: 'unknown' }
      }
      if (revoked.has(deviceId)) {
        return { device: null, reason: 'revoked' }
      }
      const device = find(deviceId)
      if (!device || !timingSafeEqual(sha256(deviceKey), Buffer.from(device.keyHash, 'hex'))) {
        return { device: null, reason: 'unknown' }
      }
      return { device }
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
