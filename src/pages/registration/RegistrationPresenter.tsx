import styles from './RegistrationPresenter.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { t, tf } from '../../i18n'
import { createOrganiserApi } from '../../live/organiserApi'
import type { LocalMasterConfig } from '../../liveSharing'
import { Dialog } from '../../shared/Dialog'
import { useAppSelector } from '../../storeHooks'
import { selectTournamentSnapshot } from '../../tournamentSelectors'
import { PresenterControls } from './PresenterControls'
import { getNextUnregisteredId } from './presenterRows'
import { PresenterStage } from './PresenterStage'
import { SignupStage } from './SignupStage'
import { useSignupStage } from './useSignupStage'
import { SignupStageButton } from './SignupStageButton'
import { getRegistrationRows, getTeamNotice, type TeamNotice } from './registrationRows'

type Props = {
  session: LocalMasterConfig
  /** Called whenever the view closes (button or escape). Keep it stable. */
  onClose: () => void
}

/** Why no code can be shown at the moment, or null when codes are available. */
const getBlockingNotice = (isEnabled: boolean, teamNotice: TeamNotice) => {
  if (!isEnabled) {
    return t('registrationDisabled')
  }
  return teamNotice === 'drawFirst' ? t('registrationTeamsNotDrawn') : null
}

/**
 * Full screen view for a projector or tablet. It lies on top of the current page, which stays as it
 * was, and shows the code of at most one participant.
 */
export function RegistrationPresenter({ session, onClose }: Props) {
  const snapshot = useAppSelector(selectTournamentSnapshot)
  const api = useMemo(() => createOrganiserApi(session), [session])
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const stageRef = useRef<HTMLDivElement>(null)
  // Every visit gets a new number, so showing the same participant again makes a new code.
  const [shown, setShown] = useState<{ participantId: string; visit: number } | null>(null)
  const [isAutoAdvancing, setAutoAdvancing] = useState(false)
  const signupStage = useSignupStage(snapshot)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.addEventListener('close', onClose)
    return () => dialog?.removeEventListener('close', onClose)
  }, [onClose])

  const rows = getRegistrationRows(snapshot)
  const teamNotice = getTeamNotice(snapshot)
  const blockingNotice = getBlockingNotice(snapshot.selfReportingEnabled === true, teamNotice)
  const shownRow = rows.find((row) => row.id === shown?.participantId)
  const nextId = getNextUnregisteredId(rows, shownRow?.id ?? null)
  const registered = rows.filter((row) => row.status.kind === 'registered').length
  const { canShow: canShowSignup, isOnStage: isSignupOnStage } = signupStage
  const hasStage = !blockingNotice || canShowSignup
  const show = (participantId: string) => {
    signupStage.hide()
    setShown((current) => ({ participantId, visit: (current?.visit ?? 0) + 1 }))
  }

  const advance = () => {
    if (!nextId) {
      return
    }
    // The buttons of the old code disappear, so a focus on one of them moves on before they do.
    if (stageRef.current?.contains(document.activeElement)) {
      stageRef.current.focus()
    }
    show(nextId)
  }

  const showSignup = () => {
    setShown(null)
    signupStage.show()
  }

  let content = (
    <p className={classNames(styles, 'presenter-hint')}>{t('registrationPresenterIdle')}</p>
  )
  if (isSignupOnStage) {
    content = <SignupStage snapshot={snapshot} viewerUrl={session.viewerUrl} />
  } else if (shown && shownRow) {
    content = (
      <PresenterStage
        key={shown.visit}
        api={api}
        tournamentId={snapshot.id}
        viewerUrl={session.viewerUrl}
        row={shownRow}
        isAutoAdvancing={isAutoAdvancing}
        hasNext={nextId !== null}
        onAdvance={advance}
      />
    )
  }

  return (
    <Dialog
      dialogRef={dialogRef}
      labelledBy={titleId}
      className={classNames(styles, 'registration-presenter')}
    >
      {/* Fills the dialog, so no click lands on the dialog itself and closes it. */}
      <div className={classNames(styles, 'presenter-surface')}>
        {/* Not a header element: that is styled as the top bar of the app. */}
        <div className={classNames(styles, 'presenter-head')}>
          <div className={classNames(styles, 'presenter-title')}>
            <h2 id={titleId}>{t('registrationPresenterTitle')}</h2>
            <p>{tf('registrationCount', { registered, total: rows.length })}</p>
          </div>
          <button
            type="button"
            className={classNames(sharedStyles, 'button ghost')}
            onClick={() => dialogRef.current?.close()}
          >
            <X size={18} aria-hidden="true" /> {t('close')}
          </button>
        </div>
        {blockingNotice && (
          <p className={classNames(styles, 'presenter-hint')} role="alert">
            {blockingNotice}
          </p>
        )}
        {canShowSignup && <SignupStageButton isShown={isSignupOnStage} onShow={showSignup} />}
        {!blockingNotice && (
          <>
            <PresenterControls
              rows={rows}
              shownId={shownRow?.id ?? null}
              nextId={nextId}
              isAutoAdvancing={isAutoAdvancing}
              onAutoAdvanceChange={setAutoAdvancing}
              onShow={show}
            />
            {teamNotice && <p>{t('registrationTeamsHelp')}</p>}
            {/* Outside of the stage, so the change of the participant is announced. */}
            <output className={classNames(sharedStyles, 'sr-only')}>
              {shownRow ? tf('registrationPresenterShowing', { name: shownRow.name }) : ''}
            </output>
          </>
        )}
        {hasStage && (
          <div ref={stageRef} className={classNames(styles, 'presenter-frame')} tabIndex={-1}>
            {content}
          </div>
        )}
      </div>
    </Dialog>
  )
}
