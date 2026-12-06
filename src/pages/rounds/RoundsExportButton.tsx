import styles from './RoundsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { ExportCsvButton } from '../../shared/ExportCsvButton'
import { t } from '../../i18n'
import { useTerm } from '../../i18n/useTerm'
import { downloadCsv } from '../../csvDownload'
import { isUnknownParticipantId } from '../../domain/ids'
import { useAppSelector } from '../../storeHooks'
import {
  selectEvaluationContext,
  selectParticipantNameById,
  selectPhases,
  selectRounds,
  selectTournamentName,
} from '../../tournamentSelectors'
import { getResultsCsvRows } from './resultsCsv'

/** Exports every match of the tournament with its result as a CSV file (organiser only). */
export function RoundsExportButton({ readOnly }: { readOnly: boolean }) {
  const rounds = useAppSelector(selectRounds)
  const phases = useAppSelector(selectPhases)
  const ctx = useAppSelector(selectEvaluationContext)
  const participantNames = useAppSelector(selectParticipantNameById)
  const tournamentName = useAppSelector(selectTournamentName)
  const term = useTerm()
  const onExport = () => {
    const matchLabels = new Map(
      rounds.flatMap((round) => round.matches.map((match) => [match.id, match.label ?? match.id])),
    )
    const labels = {
      name: (id: string) =>
        isUnknownParticipantId(id) ? t('notYetKnown') : (participantNames.get(id) ?? t('unknown')),
      matchLabel: (matchId: string) => matchLabels.get(matchId) ?? matchId,
    }
    const gameLabel = term('gameScore')
    downloadCsv(
      tournamentName,
      'results',
      getResultsCsvRows({ rounds, phases, ctx, labels, gameLabel }),
    )
  }
  if (readOnly || rounds.length === 0) {
    return null
  }
  return (
    <div className={classNames(sharedStyles, styles, 'page-actions')}>
      <ExportCsvButton title={t('csvExportResultsTitle')} onExport={onExport} />
    </div>
  )
}
