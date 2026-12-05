// Messages of the library feature. Keys are prefixed with "library"; edit only this file for that feature.
export const libraryEn = {
  libraryStorageWarningTitle: 'Your changes are not being saved',
  libraryStorageWarningText:
    'The browser storage is full or unavailable, so changes will be lost when you reload or close this page. Export the tournament now, then delete old tournaments you no longer need.',
  libraryStorageWarningExport: 'Export tournament (JSON)',
  libraryStorageWarningLibrary: 'Delete old tournaments',
  libraryStorageWarningLeaveConfirm:
    'Your latest changes could not be saved and will be lost if you continue. Export the tournament first if you need them. Continue anyway?',
  libraryNav: 'Tournaments',
  libraryTitle: 'Tournaments',
  libraryIntro:
    'All tournaments saved in this browser. Only the active tournament is shown and shared.',
  libraryListLabel: 'Saved tournaments',
  libraryCreateLabel: 'Name of the new tournament',
  libraryCreateButton: 'Create tournament',
  libraryCreateError: 'The tournament could not be saved. The browser storage may be full.',
  libraryActive: 'Active',
  libraryUpdated: 'Last change: {date}',
  libraryOpen: 'Open',
  libraryOpenTitle: 'Open {name}',
  libraryRename: 'Rename',
  libraryRenameTitle: 'Rename {name}',
  libraryRenameDialogTitle: 'Rename tournament',
  libraryRenameLabel: 'Tournament name',
  libraryExport: 'Export',
  libraryExportTitle: 'Export {name} as JSON',
  librarySettings: 'Settings',
  librarySettingsTitle: 'Open the settings of {name}',
  settingsStoredSaveError:
    'The settings could not be saved. The browser storage may be full: delete old tournaments and try again.',
  libraryImport: 'Import as new',
  libraryImportTitle: 'Import a JSON file as a new tournament',
  libraryImportStorageError:
    'The tournament file is valid, but it could not be saved. The browser storage may be full: delete old tournaments and try again.',
  libraryImportError:
    'This JSON file could not be imported. It is not valid JSON or not a supported tournament file.',
  libraryDelete: 'Delete',
  libraryDeleteTitle: 'Delete {name}',
  libraryDeleteDialogTitle: 'Delete tournament?',
  libraryDeleteDescription:
    '"{name}" with all participants, rounds and results will be removed from this browser. This cannot be undone.',
  libraryDeleteLastHint: 'This is the last tournament. A new empty tournament will be created.',
  libraryDeleteConfirm: 'Delete tournament',
  libraryOpened: 'Opened "{name}".',
  libraryCreated: 'Created "{name}".',
  libraryDeleted: 'Deleted "{name}".',
  libraryRenamed: 'Renamed "{from}" to "{to}".',
} as const

export const libraryDe: { [Key in keyof typeof libraryEn]: string } = {
  libraryStorageWarningTitle: 'Deine Änderungen werden nicht gespeichert',
  libraryStorageWarningText:
    'Der Browser-Speicher ist voll oder nicht verfügbar. Änderungen gehen beim Neuladen oder Schließen dieser Seite verloren. Exportiere das Turnier jetzt und lösche danach alte Turniere, die du nicht mehr brauchst.',
  libraryStorageWarningExport: 'Turnier exportieren (JSON)',
  libraryStorageWarningLibrary: 'Alte Turniere löschen',
  libraryStorageWarningLeaveConfirm:
    'Deine letzten Änderungen konnten nicht gespeichert werden und gehen verloren, wenn du fortfährst. Exportiere das Turnier vorher, wenn du sie brauchst. Trotzdem fortfahren?',
  libraryNav: 'Turniere',
  libraryTitle: 'Turniere',
  libraryIntro:
    'Alle in diesem Browser gespeicherten Turniere. Nur das aktive Turnier wird angezeigt und geteilt.',
  libraryListLabel: 'Gespeicherte Turniere',
  libraryCreateLabel: 'Name des neuen Turniers',
  libraryCreateButton: 'Turnier anlegen',
  libraryCreateError:
    'Das Turnier konnte nicht gespeichert werden. Möglicherweise ist der Browser-Speicher voll.',
  libraryActive: 'Aktiv',
  libraryUpdated: 'Letzte Änderung: {date}',
  libraryOpen: 'Öffnen',
  libraryOpenTitle: '{name} öffnen',
  libraryRename: 'Umbenennen',
  libraryRenameTitle: '{name} umbenennen',
  libraryRenameDialogTitle: 'Turnier umbenennen',
  libraryRenameLabel: 'Turniername',
  libraryExport: 'Exportieren',
  libraryExportTitle: '{name} als JSON exportieren',
  librarySettings: 'Einstellungen',
  librarySettingsTitle: 'Einstellungen von {name} öffnen',
  settingsStoredSaveError:
    'Die Einstellungen konnten nicht gespeichert werden. Möglicherweise ist der Browser-Speicher voll: Lösche alte Turniere und versuche es erneut.',
  libraryImport: 'Als neu importieren',
  libraryImportTitle: 'JSON-Datei als neues Turnier importieren',
  libraryImportStorageError:
    'Die Turnierdatei ist gültig, konnte aber nicht gespeichert werden. Möglicherweise ist der Browser-Speicher voll: Lösche alte Turniere und versuche es erneut.',
  libraryImportError:
    'Diese JSON-Datei konnte nicht importiert werden. Sie ist kein gültiges JSON oder keine unterstützte Turnierdatei.',
  libraryDelete: 'Löschen',
  libraryDeleteTitle: '{name} löschen',
  libraryDeleteDialogTitle: 'Turnier löschen?',
  libraryDeleteDescription:
    '„{name}“ wird mit allen Teilnehmenden, Runden und Ergebnissen aus diesem Browser entfernt. Das kann nicht rückgängig gemacht werden.',
  libraryDeleteLastHint: 'Das ist das letzte Turnier. Es wird ein neues, leeres Turnier angelegt.',
  libraryDeleteConfirm: 'Turnier löschen',
  libraryOpened: '„{name}“ geöffnet.',
  libraryCreated: '„{name}“ angelegt.',
  libraryDeleted: '„{name}“ gelöscht.',
  libraryRenamed: '„{from}“ in „{to}“ umbenannt.',
}
