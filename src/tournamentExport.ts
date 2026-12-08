import { withoutDeviceData } from './domain/selfReport/section'
import type { TournamentSnapshot } from './tournamentTypes'

export const fileSlug = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'tournament'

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
