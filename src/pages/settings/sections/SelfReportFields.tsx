import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t } from '../../../i18n'
import { isSelfSignupEnabled } from '../../../domain/selfSignup'
import { NumberField } from '../../../shared/form/NumberField'
import { MAX_MINUTES } from '../../../domain/snapshot/shape'
import type { SettingsSectionProps } from './types'

/** Player self-reporting: whether it is on, and after how long an unanswered report is overdue. */
export function SelfReportFields({ draft, setDraft }: SettingsSectionProps) {
  return (
    <>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="self-reporting">
          <b>{t('selfReportingSetting')}</b>
          <small>{t('selfReportingSettingHelp')}</small>
        </label>
        <input
          id="self-reporting"
          type="checkbox"
          checked={draft.selfReportingEnabled === true}
          onChange={(event) => {
            const { checked } = event.currentTarget
            setDraft((current) => ({ ...current, selfReportingEnabled: checked }))
          }}
        />
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="self-signup">
          <b>{t('selfSignupSetting')}</b>
          <small>{t('selfSignupSettingHelp')}</small>
        </label>
        <input
          id="self-signup"
          type="checkbox"
          checked={isSelfSignupEnabled(draft)}
          onChange={(event) => {
            const { checked } = event.currentTarget
            setDraft((current) => ({ ...current, selfSignupEnabled: checked }))
          }}
        />
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="report-overdue">
          <b>{t('selfReportingOverdue')}</b>
          <small>{t('selfReportingOverdueHelp')}</small>
        </label>
        <NumberField
          id="report-overdue"
          min={0}
          max={MAX_MINUTES}
          value={draft.reportOverdueMinutes ?? 0}
          onChange={(value) =>
            setDraft((current) => ({
              ...current,
              reportOverdueMinutes: value > 0 ? value : undefined,
            }))
          }
        />
      </div>
    </>
  )
}
