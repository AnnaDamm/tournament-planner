import { useState } from 'react'
import type { DeviceStatus } from '../../domain/selfReport/devices'

export const getDeviceId = (status: DeviceStatus) =>
  status.kind === 'registered' ? status.deviceId : null

/** A different device than when the code was made means it was scanned. */
export const isNewDevice = (deviceIdBefore: string | null, status: DeviceStatus) => {
  const deviceId = getDeviceId(status)
  return deviceId !== null && deviceId !== deviceIdBefore
}

/** Tells whether the shown code was scanned. Call `reset` when a new code is made. */
export const useScanDetection = (status: DeviceStatus) => {
  const [deviceIdBefore, setDeviceIdBefore] = useState(() => getDeviceId(status))
  return {
    isUsed: isNewDevice(deviceIdBefore, status),
    reset: () => setDeviceIdBefore(getDeviceId(status)),
  }
}
