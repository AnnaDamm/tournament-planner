import { t, tf, type MessageKey } from '../../i18n'
import type { SendProblem } from '../../live/playerApi'
import type { PlayerMatch, PlayerScoring } from '../../live/playerView'
import type { Submission } from '../../live/reportOutbox'
import type { DropReason } from '../../live/reportSender'
import { formatStartDateTime, formatStartTime } from '../rounds/formatStartTime'
import { situationOf, wasDiscarded, type MatchSituation } from './matchModel'
import type { DraftOutcome } from './resultDraft'

const situationMessages: Record<MatchSituation, MessageKey> = {
  upcoming: 'phoneStatusUpcoming',
  enter: 'phoneStatusEnter',
  waitingForOpponent: 'phoneStatusWaitingForOpponent',
  confirmOrCorrect: 'phoneStatusConfirmOrCorrect',
  waitingForAnswer: 'phoneStatusWaitingForAnswer',
  acceptOrReject: 'phoneStatusAcceptOrReject',
  agreed: 'phoneStatusAgreed',
  locked: 'phoneStatusLocked',
  organiser: 'phoneStatusOrganiser',
  organiserEntering: 'phoneStatusOrganiserEntering',
  finished: 'phoneStatusFinished',
}

const problemMessages: Record<SendProblem, MessageKey> = {
  offline: 'phoneSendOffline',
  tooMany: 'phoneSendTooMany',
  notReady: 'phoneSendNotReady',
  unknownDevice: 'phoneSendUnknownDevice',
  otherTournament: 'phoneSendOtherTournament',
  disabled: 'phoneSendDisabled',
}

const dropMessages: Record<DropReason, MessageKey> = {
  changed: 'phoneDropChanged',
  hasResult: 'phoneDropHasResult',
  locked: 'phoneDropLocked',
  rejected: 'phoneDropRejected',
  switchedOff: 'phoneDropSwitchedOff',
  notOpen: 'phoneDropNotOpen',
  invalidEntry: 'phoneDropInvalidEntry',
  staleEntry: 'phoneDropStaleEntry',
  notAllowed: 'phoneDropNotAllowed',
}

export const outcomeMessages: Record<DraftOutcome, MessageKey> = {
  win: 'phoneYouWon',
  draw: 'draw',
  loss: 'phoneYouLost',
}

export const opponentName = ({ side, names }: PlayerMatch) => {
  const opponents = side === 'a' ? names.b : names.a
  return opponents.join(' & ') || t('phoneOpponentOpen')
}

export const describeRound = ({ roundTitle, roundNumber, group }: PlayerMatch) => {
  const round = roundTitle ? tf(roundTitle.key, roundTitle.params) : `${t('round')} ${roundNumber}`
  return group ? `${round} · ${tf('phoneGroup', { group })}` : round
}

const formatWhen = (value: string) => {
  const isToday = new Date(value).toDateString() === new Date().toDateString()
  return isToday ? formatStartTime(value) : formatStartDateTime(value)
}

export const describeStart = ({ startedAt, predictedStart }: PlayerMatch) => {
  if (startedAt) {
    return tf('phoneStartedAt', { time: formatWhen(startedAt) })
  }
  if (predictedStart) {
    return tf('phoneExpectedAt', { time: formatWhen(predictedStart) })
  }
  return t('phoneStartUnknown')
}

export const describeSubmission = ({ isAccepted, problem }: Submission) => {
  if (problem) {
    return t(problemMessages[problem])
  }
  return t(isAccepted ? 'phoneSendAccepted' : 'phoneSending')
}

export type MatchProgress = { submission?: Submission; dropped?: DropReason }

/** Everything the player should know about the match right now, one sentence per entry. */
export const describeStatus = (
  match: PlayerMatch,
  scoring: PlayerScoring,
  { submission, dropped }: MatchProgress,
) => {
  const lines = [t(situationMessages[situationOf(match, scoring)])]
  if (wasDiscarded(match)) {
    lines.unshift(t('phoneStatusDiscarded'))
  }
  if (submission) {
    lines.push(describeSubmission(submission))
  }
  if (dropped) {
    lines.push(t(dropMessages[dropped]))
  }
  return lines
}
