// Messages of the placement feature. Keys are prefixed with "placement"; edit only this file for that feature.
export const placementEn = {
  placementMode: 'Placement bracket',
  placementRound: 'Round {number}',
  placementPlaces: 'Places {places}',
  placementBracket: 'Placement bracket',
  placementByes: 'Walkover into the upper places: {names}',
  placementLastRound: 'Last round',
  placementSecondLastRound: 'Second to last round',
  placementThirdLastRound: 'Third to last round',
  placementFormats: 'Format of the last rounds',
  placementFormatsHelp:
    'Give the last three rounds their own value for "{term}". All other rounds use the format of the phase.',
  placementStartLabel: 'Create placement bracket',
  placementStartHelp:
    'Create the placement bracket when all participants are registered. The seeding is fixed afterwards. Every participant plays in every round until the exact place is decided.',
  placementPlacements: 'Placements of the placement bracket',
} as const

export const placementDe: { [Key in keyof typeof placementEn]: string } = {
  placementMode: 'Platzierungsturnier',
  placementRound: 'Runde {number}',
  placementPlaces: 'Plätze {places}',
  placementBracket: 'Platzierungsturnier',
  placementByes: 'Freilos in die oberen Plätze: {names}',
  placementLastRound: 'Letzte Runde',
  placementSecondLastRound: 'Vorletzte Runde',
  placementThirdLastRound: 'Drittletzte Runde',
  placementFormats: 'Format der letzten Runden',
  placementFormatsHelp:
    'Die letzten drei Runden erhalten einen eigenen Wert für „{term}“. Alle anderen Runden nutzen das Format der Phase.',
  placementStartLabel: 'Platzierungsturnier erstellen',
  placementStartHelp:
    'Erstelle das Platzierungsturnier, sobald alle Teilnehmenden angemeldet sind. Die Setzung steht danach fest. Jede Person spielt in jeder Runde, bis der genaue Platz feststeht.',
  placementPlacements: 'Platzierungen des Platzierungsturniers',
}
