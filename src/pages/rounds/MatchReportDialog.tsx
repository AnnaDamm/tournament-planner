import styles from './MatchReportDialog.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { buildMachineContext } from '../../domain/selfReport/machineContext'
import { isMatchOpenForReports } from '../../domain/selfReport/playerEvents'
import type { MatchReport, TournamentSnapshot } from '../../domain/types'
import { t, tf, type MessageKey } from '../../i18n'
import { lightDismissProps, useBackdropClickFallback } from '../../shared/lightDismiss'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import { overrideReport, type ReportOverride } from '../../tournamentCommands'
import { ReportActions } from './ReportActions'
import { ReportedEntries } from './ReportedEntries'
import { ReportLog } from './ReportLog'
import { describeReportStatus } from './reportStatus'
import type { SideNames } from './reportTexts'

type Props = {
  matchId: string
  names: SideNames
  name: (id: string) => string
  onClose: () => void
}

const canPlayersReport = (snapshot: TournamentSnapshot, matchId: string) => {
  const { pairing } = buildMachineContext(snapshot, matchId)
  return pairing !== undefined && isMatchOpenForReports(pairing)
}

type HintInput = { report: MatchReport | undefined; isEnabled: boolean; isMatchOpen: boolean }

/** What the current state means for the players and what the organiser can do about it. */
const getHintKey = ({ report, isEnabled, isMatchOpen }: HintInput): MessageKey => {
  if (!isEnabled) {
    return 'reportHintDisabled'
  }
  if (report?.state === 'conflict') {
    return 'reportHintConflict'
  }
  if (report?.locked) {
    return 'reportHintLocked'
  }
  if (report?.state === 'confirmed' || report?.state === 'accepted') {
    return 'reportHintAgreed'
  }
  return isMatchOpen ? 'reportHintOpen' : 'reportHintClosed'
}

/** The reports of one match, with the organiser's actions and the log. */
export function MatchReportDialog({ matchId, names, name, onClose }: Props) {
  const dispatch = useAppDispatch()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const report = useAppSelector((state) => state.tournament.selfReport?.reports[matchId])
  const log = useAppSelector((state) => state.tournament.selfReport?.log)
  const isEnabled = useAppSelector((state) => state.tournament.selfReportingEnabled === true)
  const isMatchOpen = useAppSelector((state) => canPlayersReport(state.tournament, matchId))
  const close = () => dialogRef.current?.close()

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal()
    }
  }, [])
  useBackdropClickFallback(dialogRef, close)

  const override = (type: ReportOverride) => {
    // The discard button disappears with the report; keep the focus inside the dialog.
    if (type === 'discard') {
      closeRef.current?.focus()
    }
    dispatch(overrideReport(matchId, type))
  }
  const entries = log?.filter((entry) => entry.matchId === matchId) ?? []

  return (
    <dialog
      ref={dialogRef}
      className={classNames(sharedStyles, styles, 'dialog report-dialog')}
      aria-labelledby="match-report-title"
      aria-describedby="match-report-match"
      onClose={onClose}
      {...lightDismissProps}
    >
      <div className={classNames(sharedStyles, styles, 'dialog-head')}>
        <div>
          <h2 id="match-report-title">{t('reportTitle')}</h2>
          <p id="match-report-match">
            {names.a} {t('versus')} {names.b}
          </p>
        </div>
        <button
          ref={closeRef}
          className={classNames(sharedStyles, styles, 'icon-btn')}
          type="button"
          onClick={close}
          aria-label={t('close')}
          title={t('close')}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <output className={classNames(sharedStyles, styles, 'report-state')}>
        {tf('reportStateLine', { status: describeReportStatus(report) })}
      </output>
      <p>{t(getHintKey({ report, isEnabled, isMatchOpen }))}</p>
      <ReportedEntries report={report} names={names} name={name} />
      <ReportActions report={report} onOverride={override} />
      <ReportLog entries={entries} name={name} />
    </dialog>
  )
}
