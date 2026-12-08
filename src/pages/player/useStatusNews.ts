import { useState } from 'react'
import type { PlayerView } from '../../live/playerView'
import { describeStatus, opponentName, type MatchProgress } from './matchTexts'

type Lines = Record<string, string>

const linesOf = (view: PlayerView, progressOf: (matchId: string) => MatchProgress) =>
  Object.fromEntries(
    view.matches.map((match) => {
      const status = describeStatus(match, view.scoring, progressOf(match.matchId))
      return [match.matchId, `${opponentName(match)}: ${status.join(' ')}`]
    }),
  )

const changedLines = (previous: Lines, next: Lines, skipped: string[]) =>
  Object.entries(next)
    .filter(([matchId, line]) => previous[matchId] !== undefined && previous[matchId] !== line)
    .filter(([matchId]) => !skipped.includes(matchId))
    .map(([, line]) => line)
    .join(' ')

/** The text of the live region: what changed about the matches since the page showed them. */
export const useStatusNews = (
  view: PlayerView,
  progressOf: (matchId: string) => MatchProgress,
  announcedElsewhere: string[],
) => {
  const lines = linesOf(view, progressOf)
  const [seen, setSeen] = useState({ lines, news: '' })
  if (JSON.stringify(seen.lines) !== JSON.stringify(lines)) {
    // Adjusting state while rendering, so the change is compared exactly once.
    setSeen({ lines, news: changedLines(seen.lines, lines, announcedElsewhere) })
  }
  return seen.news
}
