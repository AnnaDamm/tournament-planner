import styles from './RegistrationPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useCallback, useId, useMemo, useRef, useState } from 'react'
import { pickTournamentSettings } from '../../domain/settings'
import { getSignupClosedReason } from '../../domain/selfSignup'
import { t, tf } from '../../i18n'
import { createOrganiserApi } from '../../live/organiserApi'
import type { LocalMasterConfig } from '../../liveSharing'
import { PageTitle } from '../../shared/PageTitle'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import { revokeRegistration, saveTournamentSettings } from '../../tournamentCommands'
import { selectTournamentSnapshot } from '../../tournamentSelectors'
import type { PendingSignup } from '../../live/pendingSignups'
import { usePendingSignups } from '../../live/usePendingSignups'
import { PairingCodeDialog } from './PairingCodeDialog'
import { PendingSignups } from './PendingSignups'
import { useSignupDecisions } from './useSignupDecisions'
import { getRegistrationRows, getTeamNotice } from './registrationRows'
import { RegistrationPresenterButton } from './RegistrationPresenterButton'
import { RegistrationRow } from './RegistrationRow'
import { SignupPanel } from './SignupPanel'
import { useStatusAnnouncement } from './useStatusAnnouncement'

export function RegistrationPage({ session }: { session: LocalMasterConfig }) {
  const dispatch = useAppDispatch()
  const snapshot = useAppSelector(selectTournamentSnapshot)
  const api = useMemo(() => createOrganiserApi(session), [session])
  const [shownId, setShownId] = useState<string | null>(null)
  const closeCode = useCallback(() => setShownId(null), [])
  const pending = usePendingSignups(snapshot.id)
  const decisions = useSignupDecisions(api)
  const rows = getRegistrationRows(snapshot)
  const announcement = useStatusAnnouncement(rows)
  const teamNotice = getTeamNotice(snapshot)
  const isEnabled = snapshot.selfReportingEnabled === true
  const canShowCode = isEnabled && teamNotice !== 'drawFirst'
  const canShowSignup = getSignupClosedReason(snapshot) === null
  const disabledNoticeId = useId()
  const teamNoticeId = useId()
  const explanations = [!isEnabled && disabledNoticeId, teamNotice === 'drawFirst' && teamNoticeId]
  const explanationIds = explanations.filter(Boolean).join(' ') || undefined
  const shownRow = rows.find((row) => row.id === shownId)
  const registered = rows.filter((row) => row.status.kind === 'registered').length

  const participantsRef = useRef<HTMLDivElement>(null)
  const enable = () => {
    // The button disappears, so the focus moves on before it does.
    participantsRef.current?.focus()
    const settings = pickTournamentSettings(snapshot)
    dispatch(saveTournamentSettings({ ...settings, selfReportingEnabled: true }))
  }
  const enableSignup = () => {
    const settings = pickTournamentSettings(snapshot)
    dispatch(saveTournamentSettings({ ...settings, selfSignupEnabled: true }))
  }
  const keepFocusAfterLastDecision = () => {
    if (pending.length === 1) {
      participantsRef.current?.focus()
    }
  }
  const acceptSignup = (signup: PendingSignup) => {
    keepFocusAfterLastDecision()
    decisions.accept(signup)
  }
  const declineSignup = (signup: PendingSignup) => {
    keepFocusAfterLastDecision()
    decisions.decline(signup)
  }
  const revoke = (participantId: string) => {
    dispatch(revokeRegistration(participantId))
  }

  return (
    <>
      <PageTitle title={t('registrationTitle')}>
        <RegistrationPresenterButton
          session={session}
          isAvailable={(canShowCode && rows.length > 0) || canShowSignup}
          explanationIds={explanationIds}
        />
      </PageTitle>
      <p className={classNames(styles, 'registration-intro')}>{t('registrationIntro')}</p>
      <SignupPanel snapshot={snapshot} viewerUrl={session.viewerUrl} onEnable={enableSignup} />
      <PendingSignups signups={pending} onAccept={acceptSignup} onDecline={declineSignup} />
      {/* Always rendered so screen readers announce the result of a decision. */}
      <output className={classNames(styles, 'registration-decision')}>{decisions.message}</output>
      {!isEnabled && (
        <div className={classNames(styles, 'registration-notice')}>
          <p id={disabledNoticeId}>{t('registrationDisabled')}</p>
          <button
            type="button"
            className={classNames(sharedStyles, 'button primary')}
            onClick={enable}
          >
            {t('registrationEnable')}
          </button>
        </div>
      )}
      {teamNotice && (
        <p id={teamNoticeId} className={classNames(styles, 'registration-notice')}>
          {t(teamNotice === 'drawFirst' ? 'registrationTeamsNotDrawn' : 'registrationTeamsHelp')}
        </p>
      )}
      {/* Always rendered so screen readers announce the text once it is filled in. */}
      <output className={classNames(sharedStyles, 'sr-only')}>{announcement}</output>
      <section ref={participantsRef} aria-label={t('registrationListLabel')} tabIndex={-1}>
        {rows.length === 0 ? (
          <p className={classNames(sharedStyles, 'empty')}>{t('registrationEmpty')}</p>
        ) : (
          <>
            <p className={classNames(styles, 'registration-total')}>
              {tf('registrationCount', { registered, total: rows.length })}
            </p>
            <ul className={classNames(styles, 'registration-list')}>
              {rows.map((row) => (
                <RegistrationRow
                  key={row.id}
                  row={row}
                  canShowCode={canShowCode}
                  explanationIds={explanationIds}
                  onShowCode={setShownId}
                  onRevoke={revoke}
                />
              ))}
            </ul>
          </>
        )}
      </section>
      {shownRow && (
        <PairingCodeDialog
          api={api}
          tournamentId={snapshot.id}
          viewerUrl={session.viewerUrl}
          row={shownRow}
          onClose={closeCode}
        />
      )}
    </>
  )
}
