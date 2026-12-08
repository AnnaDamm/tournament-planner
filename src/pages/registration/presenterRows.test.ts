import { describe, expect, it } from 'vitest'
import type { DeviceStatus } from '../../domain/selfReport/devices'
import { describeParticipantOption, getNextUnregisteredId } from './presenterRows'
import type { RegistrationRowData } from './registrationRows'
import { isNewDevice } from './useScanDetection'

const none: DeviceStatus = { kind: 'none' }
const revoked: DeviceStatus = { kind: 'revoked', since: '2026-01-01T10:00:00.000Z' }
const registered: DeviceStatus = {
  kind: 'registered',
  deviceId: 'device-1',
  since: '2026-01-01T10:00:00.000Z',
}

const row = (id: string, status: DeviceStatus, isWithdrawn = false): RegistrationRowData => ({
  id,
  name: id,
  members: '',
  isWithdrawn,
  status,
})

describe('next unregistered participant', () => {
  const rows = [row('a', none), row('b', registered), row('c', none, true), row('d', revoked)]

  it('starts at the top when nobody is shown', () => {
    expect(getNextUnregisteredId(rows, null)).toBe('a')
  })

  it('skips registered and withdrawn participants', () => {
    expect(getNextUnregisteredId(rows, 'a')).toBe('d')
  })

  it('continues at the top after the last one', () => {
    expect(getNextUnregisteredId(rows, 'd')).toBe('a')
  })

  it('never offers the current participant again', () => {
    expect(getNextUnregisteredId([row('a', none), row('b', registered)], 'a')).toBeNull()
  })

  it('has nobody left when everyone is registered', () => {
    expect(getNextUnregisteredId([row('a', registered)], null)).toBeNull()
  })
})

describe('participant list of the presenter', () => {
  it('marks registered and withdrawn participants', () => {
    expect(describeParticipantOption(row('a', none))).toBe('a')
    expect(describeParticipantOption(row('a', registered))).not.toBe('a')
    expect(describeParticipantOption(row('a', registered, true))).not.toBe('a')
  })
})

describe('scan detection', () => {
  it('reports a scan once another device is registered', () => {
    expect(isNewDevice(null, none)).toBe(false)
    expect(isNewDevice(null, registered)).toBe(true)
    expect(isNewDevice('device-0', registered)).toBe(true)
  })

  it('ignores the device that was registered before and revocations', () => {
    expect(isNewDevice('device-1', registered)).toBe(false)
    expect(isNewDevice('device-1', revoked)).toBe(false)
  })
})
