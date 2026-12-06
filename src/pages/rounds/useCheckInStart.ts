import { useCallback, useState } from 'react'
import { getCheckInStartPlan } from '../../domain/checkIn'
import {
  startAfterCheckInWithdrawals,
  startUnlessCheckInIncomplete,
} from '../../tournamentCommands'
import type { TournamentCommand } from '../../tournamentCommands/types'
import { useAppDispatch, useAppStore } from '../../storeHooks'

export type PendingStart = {
  start: TournamentCommand
  names: string[]
  canWithdraw: boolean
}

/**
 * Starts the tournament, but asks first while check-in is open and someone is not checked in.
 * Reads the state when asked, so callers can stay stable while participants change.
 */
export const useCheckInStart = () => {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [pending, setPending] = useState<PendingStart | null>(null)

  const requestStart = useCallback(
    (start: TournamentCommand) => {
      const askFor = (notCheckedInIds: string[]) => {
        const state = store.getState().tournament
        const names = state.players
          .filter((player) => notCheckedInIds.includes(player.id))
          .map((player) => player.name)
        setPending({ start, names, canWithdraw: getCheckInStartPlan(state).canWithdraw })
      }
      dispatch(startUnlessCheckInIncomplete(start, askFor))
    },
    [dispatch, store],
  )
  const confirm = () => {
    if (pending) {
      dispatch(startAfterCheckInWithdrawals(pending.start))
    }
  }
  const startWithEveryone = () => {
    if (pending) {
      dispatch(pending.start)
    }
  }
  const close = () => setPending(null)
  return { pending, requestStart, confirm, startWithEveryone, close }
}
