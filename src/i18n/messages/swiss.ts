// Messages of the swiss feature. Keys are prefixed with "swiss"; edit only this file for that feature.
export const swissEn = {
  swissMode: 'Swiss system',
  swissVariant: 'Variant',
  swissVariantStandard: 'Standard',
  swissVariantAccelerated: 'Accelerated (Baker)',
  swissVariantDanish: 'Danish',
  swissVariantStandardHelp:
    'Participants are paired by their current ranking; rematches are avoided.',
  swissVariantAcceleratedHelp:
    'In the first rounds the upper half of the seeding gets one virtual win for the pairing only. The ranking is not affected.',
  swissVariantDanishHelp:
    'The ranking is paired from the top (1-2, 3-4, ...). Rematches are allowed. The bye goes to the lowest ranked participant without a bye.',
  swissAcceleratedRounds: 'Accelerated rounds',
  swissAcceleratedRoundsHelp: 'Number of rounds in which the virtual win counts for the pairing.',
  swissSideBalance: 'Balance sides (e.g. white/black)',
  swissSideBalanceHelp:
    'After the pairing, side A and B are distributed fairly over the rounds: whoever had fewer A matches gets A, nobody gets the same side three times in a row if avoidable. Who plays whom does not change. Byes and walkovers do not count. Has no effect when teams are drawn anew every round.',
  swissHistorySide: 'SIDE',
  swissHistorySideBalance: 'A − B',
  swissPlannedRounds: 'Planned rounds',
  swissPlannedRoundsHelp:
    'The phase is complete after this many rounds. Leave empty for an open-ended phase. You can raise the number later, but not below the rounds that exist.',
  swissPlannedRoundsOpen: 'Open-ended',
  swissPlannedRoundsSuggestion: 'Suggestion for {players} participants: {rounds} rounds.',
  swissUseSuggestion: 'Use suggestion ({rounds} rounds)',
  swissRoundOf: 'of {total}',
  swissSuggestionBelowPlayed: 'The suggestion is below the rounds that already exist.',
  swissSuggestionInUse: 'The suggestion is already set.',
  swissPlannedRoundsSuperseded: 'A later phase has started, so the planned rounds are fixed.',
} as const

export const swissDe: { [Key in keyof typeof swissEn]: string } = {
  swissMode: 'Schweizer System',
  swissVariant: 'Variante',
  swissVariantStandard: 'Standard',
  swissVariantAccelerated: 'Beschleunigt (Baker)',
  swissVariantDanish: 'Dänisch',
  swissVariantStandardHelp:
    'Die Teilnehmenden werden nach aktuellem Ranking gepaart; Wiederholungen werden vermieden.',
  swissVariantAcceleratedHelp:
    'In den ersten Runden erhält die obere Hälfte der Setzliste einen virtuellen Sieg, der nur für die Paarung zählt. Die Rangliste bleibt unberührt.',
  swissVariantDanishHelp:
    'Das Ranking wird von oben gepaart (1-2, 3-4, ...). Wiederholungen sind erlaubt. Das Freilos geht an die am schlechtesten platzierte Person ohne Freilos.',
  swissAcceleratedRounds: 'Beschleunigte Runden',
  swissAcceleratedRoundsHelp:
    'Anzahl der Runden, in denen der virtuelle Sieg für die Paarung zählt.',
  swissSideBalance: 'Seiten ausgleichen (z. B. Weiß/Schwarz)',
  swissSideBalanceHelp:
    'Nach der Paarung werden Seite A und B fair über die Runden verteilt: Wer bisher seltener A hatte, bekommt A, und niemand bekommt dreimal hintereinander dieselbe Seite, wenn es vermeidbar ist. Wer gegen wen spielt, ändert sich nicht. Freilose und kampflose Wertungen zählen nicht. Wirkt nicht, wenn die Teams jede Runde neu gelost werden.',
  swissHistorySide: 'SEITE',
  swissHistorySideBalance: 'A − B',
  swissPlannedRounds: 'Geplante Runden',
  swissPlannedRoundsHelp:
    'Die Phase ist nach dieser Rundenzahl abgeschlossen. Leer lassen für eine offene Phase. Die Zahl lässt sich später erhöhen, aber nicht unter die vorhandenen Runden senken.',
  swissPlannedRoundsOpen: 'Offen',
  swissPlannedRoundsSuggestion: 'Vorschlag für {players} Teilnehmende: {rounds} Runden.',
  swissUseSuggestion: 'Vorschlag übernehmen ({rounds} Runden)',
  swissRoundOf: 'von {total}',
  swissSuggestionBelowPlayed: 'Der Vorschlag liegt unter den bereits vorhandenen Runden.',
  swissSuggestionInUse: 'Der Vorschlag ist bereits eingetragen.',
  swissPlannedRoundsSuperseded:
    'Eine spätere Phase hat begonnen, daher sind die geplanten Runden festgelegt.',
}
