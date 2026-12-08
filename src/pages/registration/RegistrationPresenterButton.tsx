import styles from './RegistrationPresenter.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useCallback, useState } from 'react'
import { Presentation } from 'lucide-react'
import { t } from '../../i18n'
import type { LocalMasterConfig } from '../../liveSharing'
import { RegistrationPresenter } from './RegistrationPresenter'

type Props = {
  session: LocalMasterConfig
  isAvailable?: boolean
  /** The ids of the notices that say why the view cannot be opened. */
  explanationIds?: string
}

export function RegistrationPresenterButton({
  session,
  isAvailable = true,
  explanationIds,
}: Props) {
  const [isOpen, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button
        type="button"
        className={classNames(sharedStyles, styles, 'button ghost presenter-open')}
        aria-haspopup="dialog"
        aria-disabled={!isAvailable}
        aria-describedby={explanationIds}
        onClick={() => isAvailable && setOpen(true)}
      >
        <Presentation size={16} aria-hidden="true" /> {t('registrationPresenterOpen')}
      </button>
      {isOpen && <RegistrationPresenter session={session} onClose={close} />}
    </>
  )
}
