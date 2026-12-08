import { useEffect, useState } from 'react'
import type { OrganiserApi } from '../../live/organiserApi'

const refreshMs = 4_000

/** The connected phones; null while the host did not answer. */
export const useOnlineDevices = (api: OrganiserApi) => {
  const [deviceIds, setDeviceIds] = useState<ReadonlySet<string> | null>(null)

  useEffect(() => {
    let isActive = true
    const refresh = async () => {
      const next = await api.getOnlineDeviceIds().then(
        (ids) => new Set(ids),
        () => null,
      )
      if (isActive) {
        setDeviceIds(next)
      }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), refreshMs)
    return () => {
      isActive = false
      window.clearInterval(timer)
    }
  }, [api])

  return deviceIds
}
