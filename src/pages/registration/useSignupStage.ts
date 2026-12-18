import { useState } from 'react'
import { getSignupClosedReason } from '../../domain/selfSignup'
import type { TournamentSnapshot } from '../../domain/types'

/** Whether the large sign-up code is on the stage of the presenter, and whether it may be. */
export const useSignupStage = (snapshot: TournamentSnapshot) => {
  const [isShown, setShown] = useState(false)
  const canShow = getSignupClosedReason(snapshot) === null
  return {
    canShow,
    isOnStage: isShown && canShow,
    show: () => setShown(true),
    hide: () => setShown(false),
  }
}
