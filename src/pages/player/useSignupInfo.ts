import { useEffect, useState } from 'react'
import type { SignupInfo } from '../../live/signupApi'
import type { PhoneServices } from './phoneServices'

export type SignupInfoState =
  { kind: 'loading' } | { kind: 'info'; info: SignupInfo } | { kind: 'failed' }

const retryMs = 3_000

/** What the host says about signing up, asked again until it answers. */
export const useSignupInfo = (services: PhoneServices) => {
  const [state, setState] = useState<SignupInfoState>({ kind: 'loading' })
  useEffect(() => {
    let isCancelled = false
    let timer: number | undefined
    const load = async () => {
      const answer = await services.api.signupInfo()
      if (isCancelled) {
        return
      }
      if (answer.kind === 'info') {
        setState({ kind: 'info', info: answer.info })
        return
      }
      setState({ kind: 'failed' })
      timer = window.setTimeout(() => void load(), retryMs)
    }
    void load()
    return () => {
      isCancelled = true
      window.clearTimeout(timer)
    }
  }, [services])
  return state
}
