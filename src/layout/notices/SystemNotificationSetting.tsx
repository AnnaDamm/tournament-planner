import styles from './Notices.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t, type MessageKey } from '../../i18n'
import type { SystemNotifications } from './useSystemNotifications'

const getHelpKey = ({ isBlocked, isOn }: SystemNotifications): MessageKey => {
  if (isBlocked) {
    return 'noticeSystemBlocked'
  }
  return isOn ? 'noticeSystemOn' : 'noticeSystemHelp'
}

/** The opt-in for notifications of the operating system. */
export function SystemNotificationSetting({ system }: { system: SystemNotifications }) {
  const toggle = () => {
    if (system.isOn) {
      system.disable()
      return
    }
    void system.enable()
  }
  return (
    <section className={classNames(styles, 'notice-section')}>
      <output>{t(getHelpKey(system))}</output>
      {!system.isBlocked && (
        <button type="button" className={classNames(sharedStyles, 'button ghost')} onClick={toggle}>
          {t(system.isOn ? 'noticeSystemDisable' : 'noticeSystemEnable')}
        </button>
      )}
    </section>
  )
}
