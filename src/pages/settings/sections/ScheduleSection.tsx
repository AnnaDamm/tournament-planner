import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t } from '../../../i18n'
import { NumberField } from '../../../shared/form/NumberField'
import { MAX_COURTS, MAX_MINUTES } from '../../../domain/snapshot/shape'
import { getLocalMasterConfig } from '../../../liveSharing'
import { SelfReportFields } from './SelfReportFields'
import { SettingsCard } from './SettingsCard'
import type { SettingsSectionProps } from './types'

export function ScheduleSection(props: SettingsSectionProps) {
  const { draft, setDraft } = props
  return (
    <SettingsCard id="schedule" title={t('settingsSectionSchedule')}>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="scheduled-start">
          <b>{t('scheduledStart')}</b>
          <small>{t('scheduledStartHelp')}</small>
        </label>
        <input
          id="scheduled-start"
          type="datetime-local"
          value={draft.scheduledStart}
          onChange={(event) =>
            setDraft((current) => ({ ...current, scheduledStart: event.target.value }))
          }
        />
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="expected-duration">
          <b>{t('expectedDuration')}</b>
          <small>{t('expectedDurationHelp')}</small>
        </label>
        <NumberField
          id="expected-duration"
          value={draft.expectedDurationMinutes}
          onChange={(value) =>
            setDraft((current) => ({ ...current, expectedDurationMinutes: value }))
          }
        />
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="break-between-matches">
          <b>{t('breakBetweenMatches')}</b>
          <small>{t('breakBetweenMatchesHelp')}</small>
        </label>
        <NumberField
          id="break-between-matches"
          min={0}
          value={draft.breakBetweenMatchesMinutes}
          onChange={(value) =>
            setDraft((current) => ({ ...current, breakBetweenMatchesMinutes: value }))
          }
        />
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="round-time-limit">
          <b>{t('roundTimeLimit')}</b>
          <small>{t('roundTimeLimitHelp')}</small>
        </label>
        <NumberField
          id="round-time-limit"
          min={0}
          max={MAX_MINUTES}
          value={draft.roundTimeLimitMinutes ?? 0}
          onChange={(value) =>
            setDraft((current) => ({
              ...current,
              roundTimeLimitMinutes: value > 0 ? value : undefined,
            }))
          }
        />
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="court-count">
          <b>{t('courts')}</b>
          <small>{t('courtsHelp')}</small>
        </label>
        <NumberField
          id="court-count"
          max={MAX_COURTS}
          value={draft.courtCount}
          onChange={(value) => setDraft((current) => ({ ...current, courtCount: value }))}
        />
      </div>
      {getLocalMasterConfig() && <SelfReportFields {...props} />}
    </SettingsCard>
  )
}
