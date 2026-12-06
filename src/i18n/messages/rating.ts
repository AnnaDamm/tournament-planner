// Messages of the participant rating. Keys are prefixed with "rating"; edit only this file for that feature.
export const ratingEn = {
  rating: 'Rating',
  ratingEdit: 'Rating',
  ratingEditHelp: 'Optional number, for example Elo, DWZ or LK. Leave empty for unrated.',
  ratingSeed: 'Seed by rating',
  ratingSeedTitle: 'Sort the seeding by rating; unrated participants keep their order at the end',
  ratingDirection: 'Rating direction',
  ratingDirectionHelp:
    'Which ratings are strong. Elo and DWZ: higher is better. A German LK is the other way round: lower is better. Used for seeding by rating and for the rating tie-breaker.',
  ratingHigherBetter: 'Higher is better',
  ratingLowerBetter: 'Lower is better',
} as const

export const ratingDe: { [Key in keyof typeof ratingEn]: string } = {
  rating: 'Rating',
  ratingEdit: 'Rating',
  ratingEditHelp: 'Optionale Zahl, zum Beispiel Elo, DWZ oder LK. Leer lassen für ungewertet.',
  ratingSeed: 'Nach Rating setzen',
  ratingSeedTitle:
    'Setzliste nach Rating sortieren; Teilnehmende ohne Rating bleiben in ihrer Reihenfolge am Ende',
  ratingDirection: 'Rating-Richtung',
  ratingDirectionHelp:
    'Welche Ratings stark sind. Elo und DWZ: höher ist besser. Eine deutsche LK ist umgekehrt: niedriger ist besser. Gilt für das Setzen nach Rating und für den Tie-Breaker Rating.',
  ratingHigherBetter: 'Höher ist besser',
  ratingLowerBetter: 'Niedriger ist besser',
}
