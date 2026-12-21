import styles from './TieBreakerListEditor.module.css'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t } from '../../../i18n'
import { TieBreakerListEditor } from './TieBreakerListEditor'
import { SettingsCard } from './SettingsCard'
import type { SettingsSectionProps } from './types'

export function TieBreakersSection({ draft, setDraft }: SettingsSectionProps) {
  return (
    <SettingsCard id="tie-breakers" title={t('tieBreakersTitle')}>
      <p className={classNames(sharedStyles, styles, 'setting-status')}>{t('tieBreakersIntro')}</p>
      <TieBreakerListEditor
        idPrefix="tie-breakers"
        sportId={draft.scoring.sport}
        value={draft.tieBreakers}
        onChange={(tieBreakers) => setDraft((current) => ({ ...current, tieBreakers }))}
      />
    </SettingsCard>
  )
}
