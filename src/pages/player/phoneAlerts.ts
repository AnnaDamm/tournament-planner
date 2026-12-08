import type { PlayerMatch, PlayerView } from '../../live/playerView'
import { situationOf } from './matchModel'
import { opponentName, type MatchProgress } from './matchTexts'

/** Why the phone calls for attention. */
export type PhoneAlertKind = 'confirm' | 'correction' | 'reminder' | 'desk'

export type PhoneAlert = {
  /** The same while the occasion is the same, also after a reload. */
  key: string
  kind: PhoneAlertKind
  matchId: string
  opponent: string
}

type Occasion = { kind: PhoneAlertKind; about: unknown }

/** The answer the player owes the opponent, if any. */
const requestedAnswer = (match: PlayerMatch, view: PlayerView): Occasion | null => {
  const { report } = match
  const situation = situationOf(match, view.scoring)
  if (situation !== 'confirmOrCorrect' && situation !== 'acceptOrReject') {
    return null
  }
  const isConfirmation = situation === 'confirmOrCorrect'
  const entry = isConfirmation ? report?.first?.entry : report?.correction?.entry
  if (report?.overdueNotifiedAt) {
    // A new key, so the phone signals the reminder like a new alert, and again for changed values.
    return { kind: 'reminder', about: [report.overdueNotifiedAt, entry] }
  }
  return { kind: isConfirmation ? 'confirm' : 'correction', about: entry }
}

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
  return requestedAnswer(match, view)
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
