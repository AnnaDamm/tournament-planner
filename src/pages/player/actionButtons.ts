import type { PlayerAction } from '../../domain/selfReport/machineTypes'
import type { ReportEntry } from '../../domain/types'
import type { MessageKey } from '../../i18n'
import type { PlayerMatch } from '../../live/playerView'
import type { Submission } from '../../live/reportOutbox'
import type { MatchSituation } from './matchModel'

export type ActionButton = { label: MessageKey } & (
  | { step: 'edit'; entry?: ReportEntry }
  | { step: 'review'; action: PlayerAction; entry: ReportEntry }
)

const buttonsOfSituation = (match: PlayerMatch, situation: MatchSituation): ActionButton[] => {
  const first = match.report?.first?.entry
  const correction = match.report?.correction?.entry
  if (situation === 'enter') {
    return [{ label: 'phoneEnterResult', step: 'edit' }]
  }
  if (situation === 'waitingForOpponent') {
    return [{ label: 'phoneChangeResult', step: 'edit', entry: first }]
  }
  if (situation === 'confirmOrCorrect' && first) {
    return [
      { label: 'phoneConfirmResult', step: 'review', action: 'confirm', entry: first },
      { label: 'phoneCorrectResult', step: 'edit', entry: first },
    ]
  }
  if (situation === 'acceptOrReject' && correction) {
    return [
      { label: 'phoneAcceptCorrection', step: 'review', action: 'accept', entry: correction },
      { label: 'phoneRejectCorrection', step: 'review', action: 'reject', entry: correction },
    ]
  }
  return []
}

/** Only the first report of a side may still be changed once the host has it. */
const canReplace = ({ isAccepted, kind }: Submission, situation: MatchSituation) =>
  !isAccepted || (kind === 'report' && ['enter', 'waitingForOpponent'].includes(situation))

/** What the player can do with the match now. */
export const actionButtons = (
  match: PlayerMatch,
  situation: MatchSituation,
  submission: Submission | undefined,
): ActionButton[] => {
  if (!submission) {
    return buttonsOfSituation(match, situation)
  }
  if (!canReplace(submission, situation)) {
    return []
  }
  if (submission.kind === 'report') {
    return [{ label: 'phoneChangeResult', step: 'edit', entry: submission.entry }]
  }
  return buttonsOfSituation(match, situation)
}
