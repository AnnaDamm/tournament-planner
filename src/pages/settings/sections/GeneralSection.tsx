import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t } from '../../../i18n'
import { isAutoWalkoverEnabled } from '../../../domain/walkover'
import { isCheckInEnabled } from '../../../domain/checkIn'
import { getRatingDirection, type RatingDirection } from '../../../domain/rating'
import { getLocalMasterConfig } from '../../../liveSharing'
import type { SettingsSectionProps } from './types'

export function GeneralSection({ draft, setDraft }: SettingsSectionProps) {
  return (
    <>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="tournament-name">
          <b>{t('tournamentName')}</b>
          <small>{t('tournamentNameHelp')}</small>
        </label>
        <input
          id="tournament-name"
          type="text"
          value={draft.tournamentName}
          onChange={(event) =>
            setDraft((current) => ({ ...current, tournamentName: event.target.value }))
          }
          maxLength={80}
        />
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="participant-type">
          <b>{t('type')}</b>
          <small>{t('typeHelp')}</small>
        </label>
        <select
          id="participant-type"
          value={draft.participantType}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              participantType: event.target.value as typeof draft.participantType,
            }))
          }
        >
          <option value="players">{t('players')}</option>
          <option value="teams">{t('teams')}</option>
        </select>
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="walkover-on-withdrawal">
          <b>{t('walkoverOnWithdrawal')}</b>
          <small>{t('walkoverOnWithdrawalHelp')}</small>
        </label>
        <input
          id="walkover-on-withdrawal"
          type="checkbox"
          checked={isAutoWalkoverEnabled(draft)}
          onChange={(event) => {
            const { checked } = event.currentTarget
            setDraft((current) => ({ ...current, autoWalkoverOnWithdrawal: checked }))
          }}
        />
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="check-in-before-start">
          <b>{t('checkInBeforeStart')}</b>
          <small>{t('checkInBeforeStartHelp')}</small>
        </label>
        <input
          id="check-in-before-start"
          type="checkbox"
          checked={isCheckInEnabled(draft)}
          onChange={(event) => {
            const { checked } = event.currentTarget
            setDraft((current) => ({ ...current, checkInBeforeStart: checked }))
          }}
        />
      </div>
      {getLocalMasterConfig() && (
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
      )}
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="rating-direction">
          <b>{t('ratingDirection')}</b>
          <small>{t('ratingDirectionHelp')}</small>
        </label>
        <select
          id="rating-direction"
          value={getRatingDirection(draft)}
          onChange={(event) => {
            const ratingDirection = event.target.value as RatingDirection
            setDraft((current) => ({ ...current, ratingDirection }))
          }}
        >
          <option value="higherBetter">{t('ratingHigherBetter')}</option>
          <option value="lowerBetter">{t('ratingLowerBetter')}</option>
        </select>
      </div>
    </>
  )
}
