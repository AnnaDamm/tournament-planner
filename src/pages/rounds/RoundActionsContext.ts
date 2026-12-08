import { createContext, useContext } from 'react'
import type { Match } from '../../tournamentTypes'

/**
 * Handlers shared by every round section and match row. The value is memoised in RoundsPage
 * and only changes with the name/record lookups, so consumers do not re-render while typing.
 */
export type RoundActions = {
  name: (id: string) => string
  record: (roundIndex: number, id: string) => string
  onPlayerClick: (id: string) => void
  onCompare: (firstId: string, secondId: string, roundIndex: number) => void
  onUpdate: (roundIndex: number, match: Match) => void
  onSettings: (roundNumber: number) => void
  onStart: (roundNumber: number) => void
  onFillUnknown: (roundNumber: number) => void
  onReroll: (roundNumber: number) => void
  onRerollBye: (roundNumber: number) => void
  onDelete: (roundNumber: number) => void
  onSwapPlayers: (roundIndex: number, draggedId: string, targetId: string) => void
  onMatchSettings: (roundNumber: number, matchId: string) => void
  onReport: (matchId: string) => void
  onKeyboardSwap: (roundIndex: number, participantId: string) => void
}

export const RoundActionsContext = createContext<RoundActions | null>(null)

export const useRoundActions = () => {
  const actions = useContext(RoundActionsContext)
  if (!actions) {
    throw new Error('useRoundActions needs a RoundActionsContext provider')
  }
  return actions
}
