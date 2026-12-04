import styles from './TeamsSection.module.css'
import settingsStyles from '../SettingsPage.module.css'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t } from '../../../i18n'
import { NumberField } from '../../../shared/form/NumberField'
import { useAppSelector } from '../../../storeHooks'
import { selectPlayers } from '../../../tournamentSelectors'
import { hasDrawnTeams } from '../../../domain/teams/draw'
import { canRedrawEachRound, MAX_TEAM_SIZE, MIN_TEAM_SIZE } from '../../../domain/teams/settings'
import type { TeamSettings } from '../../../domain/types'
import type { SettingsSectionProps } from './types'

const helpKeys = {
  fixed: 'teamsModeFixedHelp',
  drawOnce: 'teamsModeDrawOnceHelp',
  drawEachRound: 'teamsModeDrawEachRoundHelp',
} as const

export function TeamsSection({ draft, setDraft, started }: SettingsSectionProps) {
  const hasTeams = hasDrawnTeams(useAppSelector(selectPlayers))
  if (draft.participantType !== 'teams') {
    return null
  }
  const { mode, teamSize } = draft.teams
  const redrawAllowed = canRedrawEachRound(draft.phases)
  const update = (patch: Partial<TeamSettings>) =>
    setDraft((current) => ({ ...current, teams: { ...current.teams, ...patch } }))

  return (
    <section
      className={classNames(sharedStyles, styles, 'teams-section')}
      aria-labelledby="teams-title"
    >
      <h2 id="teams-title">{t('teamsTitle')}</h2>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="teams-mode">
          <b>{t('teamsMode')}</b>
          <small id="teams-mode-help">{t(helpKeys[mode])}</small>
        </label>
        <select
          id="teams-mode"
          value={mode}
          disabled={started}
          aria-describedby="teams-mode-help"
          onChange={(event) => update({ mode: event.target.value as TeamSettings['mode'] })}
        >
          <option value="fixed">{t('teamsModeFixed')}</option>
          <option value="drawOnce">{t('teamsModeDrawOnce')}</option>
          <option value="drawEachRound" disabled={!redrawAllowed && mode !== 'drawEachRound'}>
            {t('teamsModeDrawEachRound')}
          </option>
        </select>
      </div>
      {mode === 'drawEachRound' && !redrawAllowed && (
        <p
          className={classNames(sharedStyles, settingsStyles, 'setting-status error')}
          role="alert"
        >
          {t(started ? 'teamsDrawEachRoundStartedNeedsSwiss' : 'teamsDrawEachRoundNeedsSwiss')}
        </p>
      )}
      {mode === 'drawEachRound' && !started && hasTeams && (
        <p className={classNames(sharedStyles, settingsStyles, 'setting-status')}>
          {t('teamsDissolveWarning')}
        </p>
      )}
      {!redrawAllowed && mode !== 'drawEachRound' && (
        <p className={classNames(sharedStyles, settingsStyles, 'setting-status')}>
          {t('teamsDrawEachRoundUnavailable')}
        </p>
      )}
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor="teams-size">
          <b>{t('teamsSize')}</b>
          <small>{t(mode === 'fixed' ? 'teamsSizeFixedHelp' : 'teamsSizeHelp')}</small>
        </label>
        <NumberField
          id="teams-size"
          min={MIN_TEAM_SIZE}
          max={MAX_TEAM_SIZE}
          value={teamSize}
          disabled={started}
          onChange={(value) => update({ teamSize: value })}
        />
      </div>
    </section>
  )
}
