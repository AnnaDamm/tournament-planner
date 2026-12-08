import styles from './RegistrationPresenter.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useEffectEvent } from 'react'
import { CircleCheck, RefreshCw } from 'lucide-react'
import { t, tf } from '../../i18n'
import type { OrganiserApi } from '../../live/organiserApi'
import { PairingCodeView } from './PairingCodeView'
import type { RegistrationRowData } from './registrationRows'
import { usePairingCode } from './usePairingCode'
import { useScanDetection } from './useScanDetection'

/** How long the confirmation stays before the next code appears. */
const advanceDelayMs = 4000

type Props = {
  api: OrganiserApi
  tournamentId: string
  viewerUrl: string
  row: RegistrationRowData
  isAutoAdvancing: boolean
  hasNext: boolean
  onAdvance: () => void
}

/**
 * The code of one participant in large. Mount it with a key per participant: unmounting cancels
 * the code, so only the code on screen can ever be used.
 */
export function PresenterStage(props: Props) {
  const { api, tournamentId, viewerUrl, row, isAutoAdvancing, hasNext, onAdvance } = props
  const { state, renew } = usePairingCode(api, { tournamentId, participantId: row.id })
  const { isUsed, reset } = useScanDetection(row.status)
  const advance = useEffectEvent(onAdvance)
  const willAdvance = isUsed && isAutoAdvancing && hasNext

  useEffect(() => {
    if (!willAdvance) {
      return
    }
    const timer = window.setTimeout(() => advance(), advanceDelayMs)
    return () => window.clearTimeout(timer)
  }, [willAdvance])

  const createNewCode = () => {
    reset()
    renew()
  }

  let content = <p>{t('registrationCodeLoading')}</p>
  if (state.kind === 'failed') {
    content = <p role="alert">{t('registrationCodeFailed')}</p>
  } else if (state.kind === 'ready') {
    content = (
      <PairingCodeView code={state.code} viewerUrl={viewerUrl} name={row.name} isLarge={true} />
    )
  }
  const isReplacing = !isUsed && row.status.kind === 'registered'

  return (
    <section className={classNames(styles, 'presenter-stage')} aria-label={row.name}>
      <h3 className={classNames(styles, 'presenter-name')}>{row.name}</h3>
      {row.members && <p className={classNames(styles, 'presenter-members')}>{row.members}</p>}
      {!isUsed && <p>{t('registrationPresenterScan')}</p>}
      {isReplacing && <p>{t('registrationPresenterReplaces')}</p>}
      {/* Always rendered so screen readers announce the scan once the text is filled in. */}
      <output className={classNames(styles, 'presenter-success')}>
        {isUsed && (
          <>
            <CircleCheck aria-hidden="true" />
            {tf('registrationCodeUsed', { name: row.name })}
          </>
        )}
      </output>
      {isUsed && !hasNext && <p>{t('registrationPresenterDone')}</p>}
      {!isUsed && content}
      <button
        type="button"
        className={classNames(sharedStyles, 'button ghost')}
        onClick={createNewCode}
      >
        <RefreshCw size={16} aria-hidden="true" /> {t('registrationNewCode')}
      </button>
    </section>
  )
}
