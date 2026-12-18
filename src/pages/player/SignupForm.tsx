import styles from './PlayerPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useId, useRef, useState, type FormEvent } from 'react'
import { UserPlus } from 'lucide-react'
import { t, tf } from '../../i18n'
import { signUp } from '../../live/playerSignup'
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
  onRegistered: (participantName: string) => void
  /** Who this phone is registered as for this tournament now, if anybody. */
  currentName: string | null
}

const wait = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs))

const splitLines = (text: string) => text.split('\n')

type FormProps = SignupFormProps & { info: SignupInfo }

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
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [members, setMembers] = useState('')
  const [failure, setFailure] = useState<SignupFailure | null>(null)
  const [isSending, setIsSending] = useState(false)
  // One id per attempt, so a request that is sent twice signs up once.
  const [requestId, setRequestId] = useState(createSubmissionId)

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
    const signupServices = { ...services, wait, now: Date.now }
    const result = await signUp(signupServices, body)
    setIsSending(false)
    onBusy(false)
    if (result.kind === 'registered') {
      onRegistered(result.participantName)
      return
    }
    setRequestId(createSubmissionId())
    setFailure(result.kind)
    if (isInputFailure(result.kind)) {
      nameRef.current?.focus()
    }
  }

  const nameLabel = info.asksForTeams ? t('phoneSignupTeam') : t('phoneSignupName')
  return (
    <form className={classNames(styles, 'phone-signup')} onSubmit={submit}>
      {currentName && <p>{tf('phoneSignupReplaces', { name: currentName })}</p>}
      <label htmlFor={nameId}>{nameLabel}</label>
      <input
        id={nameId}
        ref={nameRef}
        type="text"
        value={name}
        maxLength={80}
        autoComplete="name"
        required
        aria-invalid={failure !== null && isInputFailure(failure)}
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
      <div role="alert" className={classNames(styles, 'phone-signup-failure')}>
        {failure && <p>{t(signupFailureMessages[failure])}</p>}
      </div>
      <button
        type="submit"
        className={classNames(sharedStyles, 'button primary')}
        aria-disabled={isSending}
      >
        <UserPlus size={16} aria-hidden="true" />{' '}
        {isSending ? t('phoneSignupSending') : t('phoneSignupSubmit')}
      </button>
    </form>
  )
}
