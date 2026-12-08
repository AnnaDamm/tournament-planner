import { t } from '../../i18n'
import type { Pairing } from '../../domain/selfReport/machineTypes'
import type { PlayerMatch, PlayerSubmissionView } from '../../live/playerView'
import type { Submission } from '../../live/reportOutbox'
import { ResultSummary } from './ResultSummary'

type Props = {
  match: PlayerMatch
  pairing: Pairing
  submission: Submission | undefined
}

/** What has been reported so far, and what is still on its way. */
export function ReportedValues({ match, pairing, submission }: Props) {
  const { side, report } = match
  const titleOf = (sent: PlayerSubmissionView) =>
    t(sent.side === side ? 'phoneYourReport' : 'phoneOpponentReport')
  const reported = [report?.first, report?.correction].filter((sent) => sent !== undefined)
  const pendingEntry = submission?.kind === 'report' ? submission.entry : undefined

  return (
    <>
      {reported.map((sent) => (
        <ResultSummary
          key={sent.submissionId}
          title={titleOf(sent)}
          pairing={pairing}
          entry={sent.entry}
          side={side}
        />
      ))}
      {pendingEntry && (
        <ResultSummary
          title={t('phoneYouSent')}
          pairing={pairing}
          entry={pendingEntry}
          side={side}
        />
      )}
    </>
  )
}
