// Messages of the groups feature. Keys are prefixed with "groups"; edit only this file for that feature.
export const groupsEn = {
  groupsMode: 'Group phase',
  groupsCount: 'Number of groups',
  groupsCountHelp:
    'Everybody in a group plays everybody else in the group. There are at most half as many groups as participants.',
  groupsLegs: 'Meetings per pairing',
  groupsLegsOne: 'Once (single round robin)',
  groupsLegsTwo: 'Twice (home and away)',
  groupsSeeding: 'Distribution to the groups',
  groupsSeedingSnake: 'By table order, snake (A, B, B, A, ...)',
  groupsSeedingRandom: 'Drawn randomly when the phase starts',
  groupsStartLabel: 'Create groups',
  groupsStartHelp:
    'Create the groups and all rounds when all participants are registered. The groups are fixed afterwards.',
  groupsTableCaption: 'Group {group}',
  groupsResting: 'Rests (group {group}): {names}',
  groupsBestRemaining: 'Additionally the best of the rest',
  groupsBestRemainingHelp:
    'Number of further participants who advance: first the best of the places after the qualified ones, compared by table points per match so that groups of different size are treated fairly. 0 for none.',
  groupsPosition: 'Pos.',
  groupsParticipant: 'Participant',
} as const

export const groupsDe: { [Key in keyof typeof groupsEn]: string } = {
  groupsMode: 'Gruppenphase',
  groupsCount: 'Anzahl der Gruppen',
  groupsCountHelp:
    'Jeder in einer Gruppe spielt gegen alle anderen der Gruppe. Es gibt höchstens halb so viele Gruppen wie Teilnehmende.',
  groupsLegs: 'Begegnungen pro Paarung',
  groupsLegsOne: 'Einmal (einfache Runde)',
  groupsLegsTwo: 'Zweimal (Hin- und Rückspiel)',
  groupsSeeding: 'Verteilung auf die Gruppen',
  groupsSeedingSnake: 'Nach Tabellenreihenfolge, Schlange (A, B, B, A, ...)',
  groupsSeedingRandom: 'Beim Start der Phase zufällig gelost',
  groupsStartLabel: 'Gruppen erstellen',
  groupsStartHelp:
    'Erstelle die Gruppen und alle Runden, sobald alle Teilnehmenden angemeldet sind. Die Gruppen stehen danach fest.',
  groupsTableCaption: 'Gruppe {group}',
  groupsResting: 'Spielfrei (Gruppe {group}): {names}',
  groupsBestRemaining: 'Zusätzlich die Besten der übrigen',
  groupsBestRemainingHelp:
    'Anzahl weiterer Teilnehmender, die weiterkommen: zuerst die Besten der Plätze nach den Qualifizierten, verglichen nach Tabellenpunkten pro Spiel, damit unterschiedlich große Gruppen fair behandelt werden. 0 für keine.',
  groupsPosition: 'Pos.',
  groupsParticipant: 'Teilnehmende',
}
