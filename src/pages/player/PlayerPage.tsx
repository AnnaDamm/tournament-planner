import styles from './PlayerPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { t } from '../../i18n'
import { linkStatusMessages } from './phoneMessages'
import { getPhoneNotices } from './phoneNotices'
import { isAnyRunning, showsLinkStatus } from './phoneVisibility'
import { PhoneRegistration } from './PhoneRegistration'
import { SignupSection } from './SignupSection'
import { PhoneAlerts } from './PhoneAlerts'
import { PhoneMessages } from './PhoneMessages'
import { PlayerMatches } from './PlayerMatches'
import type { PhoneServices } from './phoneServices'
import { UnregisterPhone } from './UnregisterPhone'
import { useSignupState } from './useSignupState'
import { useMatchProgress } from './useMatchProgress'
import { usePhoneAlerts } from './usePhoneAlerts'
import { usePhoneConnection } from './usePhoneConnection'
import { usePhoneMessages } from './usePhoneMessages'
import { usePhonePairing } from './usePhonePairing'

type Props = {
  services: PhoneServices
  /** The code of the scanned link, already removed from the address bar. */
  initialToken: string | null
  /** The tournament of a scanned sign-up link, or null. */
  signupTournamentId: string | null
  /** Changes with every sign-up link opened in this tab. */
  signupVisit: number
}

/** The page of a player's phone. It deliberately has none of the tournament navigation. */
export function PlayerPage({ services, initialToken, signupTournamentId, signupVisit }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const pairing = usePhonePairing(services, initialToken)
  // The request that was current when the phone was unregistered; a newer one hides the notice.
  const [unregistered, setUnregistered] = useState<{ count: number; request: string | null }>({
    count: 0,
    request: null,
  })
  const [isUnregistering, setIsUnregistering] = useState(false)
  const focusHeading = () => headingRef.current?.focus()
  const signup = useSignupState(focusHeading, signupVisit)
  const connection = usePhoneConnection(services, {
    isPaused: isAnyRunning(pairing.isPairing, isUnregistering, signup.isSigningUp),
    revision: `${pairing.request} ${unregistered.count} ${signup.count}`,
  })
  const { registration, status, ended, view } = connection
  // Matches of a switched-off or closed tournament would invite actions the host refuses.
  const showsMatches = status !== 'disabled' && status !== 'otherTournament'
  // The confirmation of a sign-up already says that reporting is off.
  const showsStatusLine = showsLinkStatus(registration !== null, signup.signedUp !== null, status)
  const tournamentName = registration?.tournamentName
  // Here, so that waiting entries are looked after also while no matches are shown.
  const progressOf = useMatchProgress(services, connection)

  const shownView = registration && showsMatches ? view : null
  const messages = usePhoneMessages({ services, registration, view: shownView })
  const messageIds = messages.unread.map((message) => message.id)
  const alerts = usePhoneAlerts({ view: shownView, progressOf, tournamentName, messageIds })

  const notices = getPhoneNotices({
    isPairing: pairing.isPairing,
    result: pairing.result,
    ended,
    wasUnregistered: unregistered.count > 0 && unregistered.request === pairing.request,
  })
  const failure = pairing.result && pairing.result.kind !== 'paired' ? pairing.result.kind : null
  // A refused code stays refused, so trying it again would not help.
  const canRetry = failure !== null && failure !== 'badCode'

  const handleUnregistered = () => {
    if (registration) {
      services.sender.forget(registration.tournamentId)
    }
    setUnregistered(({ count }) => ({ count: count + 1, request: pairing.request }))
    // The button disappears with the registration.
    focusHeading()
  }

  return (
    <main className={classNames(styles, 'phone-page')}>
      <h1 ref={headingRef} tabIndex={-1}>
        {t('phoneTitle')}
      </h1>
      <PhoneMessages
        messages={messages.unread}
        onRead={messages.markRead}
        onFocusLost={focusHeading}
      />
      <PhoneAlerts alerts={alerts} onFocusLost={focusHeading} />
      {/* Both are always rendered so screen readers announce their changes. */}
      <output className={classNames(styles, 'phone-notices')}>
        {notices.map((notice) => (
          <p key={notice}>{notice}</p>
        ))}
      </output>
      <SignupSection
        key={signupVisit}
        services={services}
        tournamentId={signupTournamentId}
        onBusy={signup.setIsSigningUp}
        onRegistered={signup.handleSignedUp}
        registration={registration}
        signedUp={signup.signedUp}
      />
      {canRetry && (
        <button
          type="button"
          className={classNames(sharedStyles, 'button primary')}
          onClick={pairing.retry}
        >
          <RefreshCw size={16} aria-hidden="true" /> {t('phoneRetry')}
        </button>
      )}
      <output className={classNames(styles, `phone-link is-${status}`)}>
        {showsStatusLine && t(linkStatusMessages[status])}
      </output>
      {registration && shownView && (
        <PlayerMatches
          key={registration.deviceId}
          services={services}
          progressOf={progressOf}
          registration={registration}
          view={shownView}
          alertedMatchIds={alerts.map((alert) => alert.matchId)}
          onFocusLost={focusHeading}
        />
      )}
      {registration ? (
        <>
          <PhoneRegistration registration={registration} />
          <UnregisterPhone
            key={registration.deviceId}
            services={services}
            registration={registration}
            onAsking={setIsUnregistering}
            onUnregistered={handleUnregistered}
          />
        </>
      ) : (
        <p className={classNames(styles, 'phone-hint')}>{t('phoneNotRegistered')}</p>
      )}
    </main>
  )
}
