import { tf, type MessageKey } from '../i18n'
import type { UndoKind, UndoLabel } from '../undoHistory'

const MESSAGE_KEYS: Record<UndoKind, MessageKey> = {
  participantDeleted: 'undoParticipantDeleted',
  participantWithdrawn: 'undoParticipantWithdrawn',
  participantsReseeded: 'undoParticipantsReseeded',
  roundDeleted: 'undoRoundDeleted',
  roundRerolled: 'undoRoundRerolled',
  settingsSaved: 'undoSettingsSaved',
  teamsDrawn: 'undoTeamsDrawn',
  tournamentCleared: 'undoTournamentCleared',
  snapshotImported: 'undoSnapshotImported',
}

export const getUndoMessage = (label: UndoLabel) =>
  tf(MESSAGE_KEYS[label.kind], { subject: label.subject ?? '' })
