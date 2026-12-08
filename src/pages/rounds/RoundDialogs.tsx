import { t } from '../../i18n'
import { PlayerHistoryDialog } from '../../shared/PlayerHistoryDialog'
import { PlayerComparisonDialog } from './PlayerComparisonDialog'
import { MatchReportDialog } from './MatchReportDialog'
import { MatchSettingsDialog } from './MatchSettingsDialog'
import { RoundSettingsDialog } from './RoundSettingsDialog'
import { getSideLabel } from './sideLabel'
import type { RoundDialogsState } from './useRoundDialogs'
import type { MatchFormat, Participant, Round } from '../../tournamentTypes'
import type { EvaluationContext } from '../../tournament'
import { setMatchFormat, setRoundFormat } from '../../tournamentCommands'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import { selectScoring } from '../../tournamentSelectors'

type Props = {
  dialogs: RoundDialogsState
  players: Participant[]
  rounds: Round[]
  defaultCourtCount: number
  ctx: EvaluationContext
  name: (id: string) => string
  matchLabels: ReadonlyMap<string, string>
  readOnly: boolean
}

export function RoundDialogs({
  dialogs,
  players,
  rounds,
  defaultCourtCount,
  ctx,
  name,
  matchLabels,
  readOnly,
}: Props) {
  const dispatch = useAppDispatch()
  const scoring = useAppSelector(selectScoring)
  const sportId = scoring.sport
  const { matchForSettings, reportMatch } = dialogs
  const matchLabelContext = {
    name,
    matchLabel: (id: string) => matchLabels.get(id) ?? id,
  }
  return (
    <>
      <PlayerHistoryDialog
        player={dialogs.historyPlayer}
        players={players}
        rounds={rounds}
        defaultCourtCount={defaultCourtCount}
        ctx={ctx}
        name={name}
        onClose={dialogs.closeHistory}
      />
      <PlayerComparisonDialog
        playerIds={dialogs.comparisonSelection?.playerIds ?? null}
        roundIndex={dialogs.comparisonSelection?.roundIndex ?? null}
        players={players}
        rounds={rounds}
        ctx={ctx}
        name={name}
        onClose={dialogs.closeComparison}
      />
      {!readOnly && (
        <RoundSettingsDialog
          key={dialogs.settingsRound?.number}
          round={dialogs.settingsRound}
          sportId={sportId}
          rulesId={scoring.rules}
          defaultCourtCount={defaultCourtCount}
          onSave={(number: number, format: MatchFormat, courtCount: number) =>
            dispatch(setRoundFormat(number, format, courtCount))
          }
          onClose={dialogs.closeRoundSettings}
        />
      )}
      {!readOnly && (
        <MatchSettingsDialog
          key={`${dialogs.settingsMatch?.round}-${dialogs.settingsMatch?.match}`}
          round={dialogs.matchRound}
          match={matchForSettings}
          title={
            matchForSettings
              ? `${getSideLabel(matchForSettings, 'a', matchLabelContext)} ${t('versus')} ${getSideLabel(matchForSettings, 'b', matchLabelContext)}`
              : ''
          }
          sportId={sportId}
          rulesId={scoring.rules}
          onSave={(number, matchId, format) => dispatch(setMatchFormat(number, matchId, format))}
          onClose={dialogs.closeMatchSettings}
        />
      )}
      {!readOnly && reportMatch && (
        <MatchReportDialog
          key={reportMatch.id}
          matchId={reportMatch.id}
          names={{
            a: getSideLabel(reportMatch, 'a', matchLabelContext),
            b: getSideLabel(reportMatch, 'b', matchLabelContext),
          }}
          name={name}
          onClose={dialogs.closeReport}
        />
      )}
    </>
  )
}
