import styles from './PlayerPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { UserPlus } from 'lucide-react'
import { t, tf } from '../../i18n'
import { resumeSignup, signUp, type SignupResult } from '../../live/playerSignup'
import { getSignupServices } from './signupServices'
import { useLateSignup } from './useLateSignup'
import { getSignupClientId } from '../../live/signupClient'
import type { SignupFailure, SignupInfo } from '../../live/signupApi'
import { createSubmissionId } from '../../live/submissionId'
import { isInputFailure, signupFailureMessages } from './phoneSignupTexts'
import type { PhoneServices } from './phoneServices'

export type SignupFormProps = {
  services: PhoneServices
  /** The tournament of the scanned link. */
  tournamentId: string
  /** Called with true while the sign-up runs: the old registration must not be reported meanwhile. */
  onBusy: (isBusy: boolean) => void
  /** The phone is registered now; the page connects it. */
  onRegistered: (participantName: string, reportsEnabled: boolean) => void
  /** Who this phone is registered as for this tournament now, if anybody. */
  currentName: string | null
}

const splitLines = (text: string) => text.split('\n')

type FormProps = SignupFormProps & { info: SignupInfo }

/** What the page tells before the person types: whether the organiser has to confirm. */
const getApprovalHint = (info: SignupInfo) => {
  if (info.hasStarted) {
    return t('phoneSignupNeedsApprovalLate')
  }
  return info.needsApproval ? t('phoneSignupNeedsApproval') : null
}

/** The name field (and the members of a team) of the sign-up page. */
export function SignupForm({
  services,
  tournamentId,
  onBusy,
  onRegistered,
  currentName,
  info,
}: FormProps) {
  const nameId = useId()
  const membersId = useId()
  const failureId = useId()
  const hintId = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [members, setMembers] = useState('')
  const [failure, setFailure] = useState<SignupFailure | null>(null)
  // Waiting for a sign-up from before a reload: the form starts out busy.
  const [isResuming] = useState(
    () => getSignupServices(services).waiting?.find(tournamentId) != null,
  )
  const [isSending, setIsSending] = useState(isResuming)
  const [isAwaitingApproval, setIsAwaitingApproval] = useState(false)
  // A sign-up that timed out may still have been added; its answer is looked for later.
  const [lateSignupId, setLateSignupId] = useState<string | null>(null)
  useLateSignup(services, lateSignupId, (result) => {
    setLateSignupId(null)
    setFailure(null)
    onRegistered(result.participantName, info.reportsEnabled)
  })
  // One id per attempt, so a request that is sent twice signs up once.
  const [requestId, setRequestId] = useState(createSubmissionId)

  const hooks = { onAwaitingApproval: () => setIsAwaitingApproval(true) }

  // A reload while the organiser decides: wait on for the same sign-up instead of starting anew.
  useEffect(() => {
    if (!isResuming) {
      return undefined
    }
    // The development mode mounts twice; the first wait is stopped, so only one keeps asking.
    const controller = new AbortController()
    const resumed = resumeSignup(getSignupServices(services), tournamentId, {
      ...hooks,
      signal: controller.signal,
    })
    if (!resumed) {
      return undefined
    }
    onBusy(true)
    void resumed.then((result) => {
      if (!controller.signal.aborted) {
        finish(result)
      }
    })
    return () => controller.abort()
    // Only once per page: the services and the callbacks are stable for the life of the page.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const finish = (result: SignupResult) => {
    setIsSending(false)
    setIsAwaitingApproval(false)
    onBusy(false)
    if (result.kind === 'registered') {
      setLateSignupId(null)
      onRegistered(result.participantName, info.reportsEnabled)
      return
    }
    // A failure without an id (a typo, no connection) must not forget an earlier sign-up that
    // may still be answered.
    if (result.signupId) {
      setLateSignupId(result.signupId)
    }
    setRequestId(createSubmissionId())
    setFailure(result.kind)
    if (isInputFailure(result.kind)) {
      nameRef.current?.focus()
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSending) {
      return
    }
    setIsSending(true)
    setFailure(null)
    onBusy(true)
    const clientId = getSignupClientId(() => window.localStorage)
    const body = { tournamentId, clientId, requestId, name, members: splitLines(members) }
    finish(await signUp(getSignupServices(services), body, hooks))
  }

  const nameLabel = info.asksForTeams ? t('phoneSignupTeam') : t('phoneSignupName')
  const approvalHint = getApprovalHint(info)
  const describedBy = [approvalHint && hintId, failure && failureId].filter(Boolean).join(' ')
  const buttonText = isAwaitingApproval ? t('phoneSignupWaitingButton') : t('phoneSignupSending')
  return (
    <form className={classNames(styles, 'phone-signup')} onSubmit={submit}>
      {currentName && <p>{tf('phoneSignupReplaces', { name: currentName })}</p>}
      {approvalHint && <p id={hintId}>{approvalHint}</p>}
      <label htmlFor={nameId}>{nameLabel}</label>
      <input
        id={nameId}
        ref={nameRef}
        type="text"
        value={name}
        maxLength={80}
        // A team name is not the name of a person, so the browser must not offer one.
        autoComplete={info.asksForTeams ? 'off' : 'name'}
        required
        aria-invalid={failure !== null && isInputFailure(failure)}
        aria-describedby={describedBy || undefined}
        onChange={(event) => setName(event.target.value)}
      />
      {info.asksForTeams && (
        <>
          <label htmlFor={membersId}>{t('phoneSignupMembers')}</label>
          <textarea
            id={membersId}
            rows={4}
            value={members}
            onChange={(event) => setMembers(event.target.value)}
          />
        </>
      )}
      {/* Always rendered so screen readers announce the failure once it is filled in. */}
      <div id={failureId} role="alert" className={classNames(styles, 'phone-signup-failure')}>
        {failure && <p>{t(signupFailureMessages[failure])}</p>}
      </div>
      {/* Also always rendered, for the same reason. */}
      <output className={classNames(styles, 'phone-signup-waiting')}>
        {isAwaitingApproval && <p>{t('phoneSignupWaiting')}</p>}
      </output>
      <button
        type="submit"
        className={classNames(sharedStyles, 'button primary')}
        aria-disabled={isSending}
      >
        <UserPlus size={16} aria-hidden="true" /> {isSending ? buttonText : t('phoneSignupSubmit')}
      </button>
    </form>
  )
}
