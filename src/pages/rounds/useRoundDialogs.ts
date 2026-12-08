import { useCallback, useState } from 'react'
import { isUnknownParticipantId } from '../../tournament'
import type { Participant, Round } from '../../tournamentTypes'

export type ComparisonSelection = {
  playerIds: [string, string]
  roundIndex: number
}

/** Open/closed state of the round-related dialogs and the entities they show. */
export const useRoundDialogs = (players: Participant[], rounds: Round[]) => {
  const [historyPlayerId, setHistoryPlayerId] = useState<string | null>(null)
  const [comparisonSelection, setComparisonSelection] = useState<ComparisonSelection | null>(null)
  const [settingsRoundNumber, setSettingsRoundNumber] = useState<number | null>(null)
  const [settingsMatch, setSettingsMatch] = useState<{ round: number; match: string } | null>(null)
  const [reportMatchId, setReportMatchId] = useState<string | null>(null)
  // Null once the match is gone, for example deleted in another tab.
  const reportMatch =
    rounds.flatMap((round) => round.matches).find((match) => match.id === reportMatchId) ?? null
  const historyPlayer = players.find((player) => player.id === historyPlayerId) ?? null
  const settingsRound = rounds.find((round) => round.number === settingsRoundNumber) ?? null
  const matchRound = rounds.find((round) => round.number === settingsMatch?.round) ?? null
  const matchForSettings =
    matchRound?.matches.find((match) => match.id === settingsMatch?.match) ?? null

  const handlePlayerClick = useCallback((id: string) => {
    if (!isUnknownParticipantId(id)) {
      setHistoryPlayerId(id)
    }
  }, [])
  const handleCompare = useCallback((firstId: string, secondId: string, roundIndex: number) => {
    setComparisonSelection({ playerIds: [firstId, secondId], roundIndex })
  }, [])
  const handleSettings = useCallback((number: number) => setSettingsRoundNumber(number), [])
  const handleMatchSettings = useCallback(
    (round: number, match: string) => setSettingsMatch({ round, match }),
    [],
  )
  const handleReport = useCallback((matchId: string) => setReportMatchId(matchId), [])
  const closeReport = useCallback(() => setReportMatchId(null), [])
  const closeHistory = useCallback(() => setHistoryPlayerId(null), [])
  const closeComparison = useCallback(() => setComparisonSelection(null), [])
  const closeRoundSettings = useCallback(() => setSettingsRoundNumber(null), [])
  const closeMatchSettings = useCallback(() => setSettingsMatch(null), [])
  return {
    historyPlayer,
    comparisonSelection,
    settingsRound,
    settingsMatch,
    matchRound,
    matchForSettings,
    handlePlayerClick,
    handleCompare,
    handleSettings,
    handleMatchSettings,
    reportMatch,
    handleReport,
    closeReport,
    closeHistory,
    closeComparison,
    closeRoundSettings,
    closeMatchSettings,
  }
}

export type RoundDialogsState = ReturnType<typeof useRoundDialogs>
