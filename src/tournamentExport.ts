import { withoutDeviceData } from './domain/selfReport/section'
import type { TournamentSnapshot } from './tournamentTypes'

// German umlauts are written out, as in "Müller" -> "mueller"; other accents are dropped.
const umlauts: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }

/** A file name part from a tournament name: lower case letters and digits separated by dashes. */
export const fileSlug = (value: string) => {
  // Composed form first, so "u" plus a combining diaeresis is also an umlaut.
  const lowerCase = value.trim().normalize('NFC').toLocaleLowerCase()
  const withUmlauts = lowerCase.replace(/[äöüß]/g, (letter) => umlauts[letter] ?? letter)
  const withoutAccents = withUmlauts.normalize('NFD').replace(/\p{M}/gu, '')
  return withoutAccents.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tournament'
}

/** The JSON text of an exported tournament file, without device registrations and messages. */
export const serializeTournament = (snapshot: TournamentSnapshot) =>
  JSON.stringify(withoutDeviceData(snapshot), null, 2)

export const downloadTournament = (snapshot: TournamentSnapshot) => {
  const blob = new Blob([serializeTournament(snapshot)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${fileSlug(snapshot.tournamentName)}.json`
  link.click()
  // Some browsers start the download asynchronously; revoking at once could cancel it.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
