import { hasEnteredScore } from '../../tournament'
import type { Match } from '../../tournamentTypes'
import { canAwardWalkover } from '../../domain/walkover'

type PermissionInput = {
  match: Match
  readOnly: boolean
  scoresLocked: boolean
  canSwap: boolean
  keyboardMoveActive: boolean
  selectedParticipantId: string | null
}

/** What can be done with a match: enter scores, reorder its sides, edit its format. */
export const getMatchPermissions = ({
  match,
  readOnly,
  scoresLocked,
  canSwap,
  keyboardMoveActive,
  selectedParticipantId,
}: PermissionInput) => {
  const unplayed = !hasEnteredScore(match)
  const canDropOn = (id: string) =>
    keyboardMoveActive && selectedParticipantId !== null && selectedParticipantId !== id
  return {
    entryLocked: readOnly || scoresLocked,
    canReorder: canSwap && !readOnly && unplayed,
    canEditFormat: !readOnly && unplayed,
    // The organiser has priority: locking and discarding work in every state of a match.
    canManageReport: !readOnly,
    canAwardWalkover: !readOnly && !scoresLocked && canAwardWalkover(match),
    canKeyboardDropA: canDropOn(match.a),
    canKeyboardDropB: canDropOn(match.b),
  }
}
