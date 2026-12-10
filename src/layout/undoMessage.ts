import { tf, type MessageKey } from '../i18n'
import type { UndoKind, UndoLabel } from '../undoHistory'

const MESSAGE_KEYS: Record<UndoKind, MessageKey> = {
  participantDeleted: 'undoParticipantDeleted',
  participantWithdrawn: 'undoParticipantWithdrawn',
  participantsReseeded: 'undoParticipantsReseeded',
  participantsSeededByRating: 'undoParticipantsSeededByRating',
  checkInWithdrawn: 'undoCheckInWithdrawn',
  roundDeleted: 'undoRoundDeleted',
  roundPaired: 'undoRoundPaired',
  roundRerolled: 'undoRoundRerolled',
  settingsSaved: 'undoSettingsSaved',
  teamsDrawn: 'undoTeamsDrawn',
  tournamentCleared: 'undoTournamentCleared',
  snapshotImported: 'undoSnapshotImported',
}

/** Id of the header button; the toast hands the focus to it when its own button disappears. */
export const UNDO_BUTTON_ID = 'undo-button'

/** The message of an action; the check-in withdrawal has a singular form for one person. */
const getMessageKey = (label: UndoLabel): MessageKey =>
  label.kind === 'checkInWithdrawn' && label.subject === 1
    ? 'undoCheckInWithdrawnOne'
    : MESSAGE_KEYS[label.kind]

export const getUndoMessage = (label: UndoLabel) =>
  tf(getMessageKey(label), { subject: label.subject ?? '' })
