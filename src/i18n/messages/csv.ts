// Messages of the CSV import and export. Keys are prefixed with "csv"; edit only this file for that feature.
export const csvEn = {
  csvImportFile: 'Import a CSV file',
  csvImportFileHelp:
    'Reads names from a CSV file (UTF-8 or Windows-1252). The text then appears in the field above.',
  csvReadAsCsv: 'Read the text as CSV',
  csvReadAsCsvHelp:
    'Columns: name (required) and, for teams, members separated by "|". Club and rating columns are ignored. The delimiter (; , or tab) and an optional header row are detected.',
  csvFileError: 'The file could not be read.',
  csvPreviewCount: '{count} entries will be added.',
  csvPreviewOne: '1 entry will be added.',
  csvPreviewNone: 'Nothing to add: no line with a name was found.',
  csvNoNameColumn: 'No name column found. Give the column with the names the heading "name".',
  csvSkippedLines: '{count} lines without a name are skipped.',
  csvSkippedOne: '1 line without a name is skipped.',
  csvDuplicatesInFile: 'Names that appear more than once in the text (still added): {names}.',
  csvDuplicatesExisting: 'Names that already exist in the tournament (still added): {names}.',
  csvIgnoredColumns: 'Ignored columns (not stored): {columns}.',
  csvMembersIgnored: 'Members are ignored because this tournament has individual players.',
  csvExport: 'Export CSV',
  csvExportTableTitle: 'Export the table as a CSV file',
  csvExportResultsTitle: 'Export all matches with their results as a CSV file',
  csvColumnRound: 'Round',
  csvColumnPhase: 'Phase',
  csvColumnMatch: 'Match',
  csvColumnCourt: 'Court',
  csvColumnSideA: 'Side A',
  csvColumnSideB: 'Side B',
  csvColumnResult: 'Result',
  csvColumnWalkover: 'Walkover',
  csvYes: 'yes',
} as const

export const csvDe: { [Key in keyof typeof csvEn]: string } = {
  csvImportFile: 'CSV-Datei importieren',
  csvImportFileHelp:
    'Liest Namen aus einer CSV-Datei (UTF-8 oder Windows-1252). Der Text erscheint danach im Feld darüber.',
  csvReadAsCsv: 'Text als CSV lesen',
  csvReadAsCsvHelp:
    'Spalten: Name (Pflicht) und bei Teams Mitglieder, getrennt durch „|“. Spalten für Verein und Rating werden ignoriert. Trennzeichen (; , oder Tab) und eine optionale Kopfzeile werden erkannt.',
  csvFileError: 'Die Datei konnte nicht gelesen werden.',
  csvPreviewCount: '{count} Einträge werden hinzugefügt.',
  csvPreviewOne: '1 Eintrag wird hinzugefügt.',
  csvPreviewNone: 'Nichts zu übernehmen: keine Zeile mit einem Namen gefunden.',
  csvNoNameColumn:
    'Keine Namensspalte gefunden. Gib der Spalte mit den Namen die Überschrift „Name“.',
  csvSkippedLines: '{count} Zeilen ohne Namen werden übersprungen.',
  csvSkippedOne: '1 Zeile ohne Namen wird übersprungen.',
  csvDuplicatesInFile:
    'Namen, die im Text mehrfach vorkommen (werden trotzdem hinzugefügt): {names}.',
  csvDuplicatesExisting:
    'Namen, die im Turnier bereits vorhanden sind (werden trotzdem hinzugefügt): {names}.',
  csvIgnoredColumns: 'Ignorierte Spalten (werden nicht gespeichert): {columns}.',
  csvMembersIgnored: 'Mitglieder werden ignoriert, weil dieses Turnier Einzelspieler hat.',
  csvExport: 'CSV exportieren',
  csvExportTableTitle: 'Tabelle als CSV-Datei exportieren',
  csvExportResultsTitle: 'Alle Begegnungen mit Ergebnissen als CSV-Datei exportieren',
  csvColumnRound: 'Runde',
  csvColumnPhase: 'Phase',
  csvColumnMatch: 'Begegnung',
  csvColumnCourt: 'Feld',
  csvColumnSideA: 'Seite A',
  csvColumnSideB: 'Seite B',
  csvColumnResult: 'Ergebnis',
  csvColumnWalkover: 'Kampflos',
  csvYes: 'ja',
}
