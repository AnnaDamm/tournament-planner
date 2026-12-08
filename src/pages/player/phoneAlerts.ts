import type { PlayerMatch, PlayerView } from '../../live/playerView'
import { situationOf } from './matchModel'
import { opponentName, type MatchProgress } from './matchTexts'

/** Why the phone calls for attention. */
export type PhoneAlertKind = 'confirm' | 'correction' | 'desk'

export type PhoneAlert = {
  /** The same while the occasion is the same, also after a reload. */
  key: string
  kind: PhoneAlertKind
  matchId: string
  opponent: string
}

type Occasion = { kind: PhoneAlertKind; about: unknown }

const occasionOf = (
  match: PlayerMatch,
  view: PlayerView,
  { submission }: MatchProgress,
): Occasion | null => {
  const { report, result } = match
  if (report?.state === 'conflict' && !result) {
    return { kind: 'desk', about: report.correction?.submissionId ?? report.first?.submissionId }
  }
  // An answer that is on its way needs no further reminder.
  if (submission) {
    return null
  }
  const situation = situationOf(match, view.scoring)
  if (situation === 'confirmOrCorrect') {
    return { kind: 'confirm', about: report?.first?.entry }
  }
  if (situation === 'acceptOrReject') {
    return { kind: 'correction', about: report?.correction?.entry }
  }
  return null
}

/** What waits for this player, derived from the current state of the matches. */
export const getPhoneAlerts = (
  view: PlayerView,
  progressOf: (matchId: string) => MatchProgress,
): PhoneAlert[] =>
  view.matches.flatMap((match) => {
    const { matchId } = match
    const occasion = occasionOf(match, view, progressOf(matchId))
    if (!occasion) {
      return []
    }
    const { kind, about } = occasion
    const key = [view.tournamentId, matchId, kind, JSON.stringify(about)].join('/')
    return [{ key, kind, matchId, opponent: opponentName(match) }]
  })
