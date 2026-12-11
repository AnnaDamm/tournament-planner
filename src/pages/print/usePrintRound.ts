import { useMemo } from 'react'
import { locale, t, tf } from '../../i18n'
import { useTerm } from '../../i18n/useTerm'
import { isUnknownParticipantId } from '../../domain/ids'
import { getRoundProgress } from '../../domain/phases/roundProgress'
import { useAppSelector } from '../../storeHooks'
import {
  selectEvaluationContext,
  selectParticipantNameById,
  selectPhases,
  selectScheduledRounds,
  selectTournamentName,
} from '../../tournamentSelectors'
import { getPhaseName } from '../phaseViews/phaseName'
import type { SheetContext } from './ScoreSheet'
import { getPrintRound } from './printSheetData'

// German nouns stay capitalised; English ones are lower case inside a sentence.
const toSentenceCase = (word: string) => (locale === 'en' ? word.toLowerCase() : word)

/** The printable data and headings of one round (null data when the round does not exist). */
export const usePrintRound = (roundNumber: number) => {
  const rounds = useAppSelector(selectScheduledRounds)
  const phases = useAppSelector(selectPhases)
  const ctx = useAppSelector(selectEvaluationContext)
  const participantNames = useAppSelector(selectParticipantNameById)
  const tournamentName = useAppSelector(selectTournamentName)
  const term = useTerm()
  const round = rounds.find((item) => item.number === roundNumber)

  const printRound = useMemo(() => {
    if (!round) {
      return null
    }
    const matchLabels = new Map(
      rounds.flatMap((item) => item.matches.map((match) => [match.id, match.label ?? match.id])),
    )
    const labels = {
      name: (id: string) =>
        isUnknownParticipantId(id) ? t('notYetKnown') : (participantNames.get(id) ?? t('unknown')),
      matchLabel: (matchId: string) => matchLabels.get(matchId) ?? matchId,
    }
    return getPrintRound(round, ctx.rules, labels)
  }, [ctx.rules, participantNames, round, rounds])

  const progress = getRoundProgress(phases, rounds).get(roundNumber)
  const displayedNumber = progress?.position ?? roundNumber
  const phase = phases.find((item) => item.id === round?.phaseId)
  const phaseName = phases.length >= 2 && phase ? getPhaseName(phase, phases) : ''
  const roundTitle = round?.title ? tf(round.title.key, round.title.params) : ''
  const roundHeading = [tf('printRound', { number: displayedNumber }), roundTitle]
    .filter(Boolean)
    .join(' · ')
  const sheetContext: SheetContext = {
    tournamentName,
    roundHeading,
    phaseName,
    gameLabel: term('gameScore'),
    gameTerms: { games: term('gamesPlural'), game: toSentenceCase(term('gameScore')) },
  }

  return { printRound, displayedNumber, phaseName, roundHeading, sheetContext }
}
