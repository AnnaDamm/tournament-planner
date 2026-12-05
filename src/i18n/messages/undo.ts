// Messages of the undo history. Keys are prefixed with "undo"; edit only this file for that feature.
export const undoEn = {
  undoAction: 'Undo',
  undoActionTitle: 'Undo the last change ({shortcut})',
  undoShortcutCtrl: 'Ctrl+Z',
  undoDone: 'Change undone.',
  undoParticipantDeleted: '"{subject}" deleted',
  undoParticipantWithdrawn: '"{subject}" withdrawn',
  undoParticipantsReseeded: 'Participants shuffled or reordered',
  undoCheckInWithdrawn: '{subject} participants not checked in withdrawn',
  undoRoundDeleted: 'Round {subject} deleted',
  undoRoundRerolled: 'Pairings of round {subject} recalculated',
  undoSettingsSaved: 'Settings saved and rounds regenerated',
  undoTeamsDrawn: 'Teams drawn or dissolved',
  undoTournamentCleared: 'All tournament data deleted',
  undoSnapshotImported: 'Tournament replaced by the import',
} as const

export const undoDe: { [Key in keyof typeof undoEn]: string } = {
  undoAction: 'Rückgängig',
  undoActionTitle: 'Letzte Änderung rückgängig machen ({shortcut})',
  undoShortcutCtrl: 'Strg+Z',
  undoDone: 'Änderung rückgängig gemacht.',
  undoParticipantDeleted: '„{subject}“ gelöscht',
  undoParticipantWithdrawn: '„{subject}“ zurückgezogen',
  undoParticipantsReseeded: 'Teilnehmer gemischt oder umsortiert',
  undoCheckInWithdrawn: '{subject} nicht eingecheckte Teilnehmende zurückgezogen',
  undoRoundDeleted: 'Runde {subject} gelöscht',
  undoRoundRerolled: 'Paarungen von Runde {subject} neu berechnet',
  undoSettingsSaved: 'Einstellungen gespeichert, Runden neu erstellt',
  undoTeamsDrawn: 'Teams ausgelost oder aufgelöst',
  undoTournamentCleared: 'Alle Turnierdaten gelöscht',
  undoSnapshotImported: 'Turnier durch den Import ersetzt',
}
