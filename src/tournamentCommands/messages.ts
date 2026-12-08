import { createId } from '../domain/ids'
import { addMessages } from '../domain/selfReport/messages'
import { flushPendingPersist } from '../storage'
import { selfReportUpdated } from '../tournamentSlice'
import type { TournamentCommand } from './types'

/**
 * Sends a message to the registered phones of these participants. It is bookkeeping, so undoing
 * neither takes it back nor sends it again.
 */
export const sendPlayerMessage =
  (to: string[], text: string): TournamentCommand =>
  (dispatch, getState) => {
    const section = getState().tournament.selfReport
    if (!section) {
      return
    }
    const at = new Date().toISOString()
    const next = addMessages(section, { to, text, at, createMessageId: createId })
    if (next === section) {
      return
    }
    dispatch(selfReportUpdated(next))
    // Another tab that takes over the inbox must know the message before its receipts arrive.
    flushPendingPersist()
  }
