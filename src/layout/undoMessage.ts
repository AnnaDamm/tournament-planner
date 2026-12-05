import { tf, type MessageKey } from '../i18n'
import type { UndoKind, UndoLabel } from '../undoHistory'

const MESSAGE_KEYS: Record<UndoKind, MessageKey> = {
  participantDeleted: 'undoParticipantDeleted',
  participantWithdrawn: 'undoParticipantWithdrawn',
  participantsReseeded: 'undoParticipantsReseeded',
  checkInWithdrawn: 'undoCheckInWithdrawn',
  roundDeleted: 'undoRoundDeleted',
  roundRerolled: 'undoRoundRerolled',
  settingsSaved: 'undoSettingsSaved',
  teamsDrawn: 'undoTeamsDrawn',
  tournamentCleared: 'undoTournamentCleared',
  snapshotImported: 'undoSnapshotImported',
}

/** Id of the header button; the toast hands the focus to it when its own button disappears. */
export const UNDO_BUTTON_ID = 'undo-button'

export const getUndoMessage = (label: UndoLabel) =>
  tf(MESSAGE_KEYS[label.kind], { subject: label.subject ?? '' })
