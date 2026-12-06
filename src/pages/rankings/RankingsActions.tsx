import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Check, Pencil, Plus, Shuffle } from 'lucide-react'
import { TeamDrawControls } from './TeamDrawControls'
import { ExportCsvButton } from '../../shared/ExportCsvButton'
import { t } from '../../i18n'
import { shuffleParticipants } from '../../tournamentCommands'
import { useAppDispatch } from '../../storeHooks'

type Props = {
  canSeed: boolean
  canAdd: boolean
  participantLabel: string
  editing: boolean
  onEditingChange: (editing: boolean) => void
  onAdd: () => void
  onExport: () => void
}

/** The buttons next to the page title: team draw, shuffle, add, export and edit. */
export function RankingsActions({
  canSeed,
  canAdd,
  participantLabel,
  editing,
  onEditingChange,
  onAdd,
  onExport,
}: Props) {
  const dispatch = useAppDispatch()
  const addLabel = participantLabel === t('teams') ? t('addTeam') : t('add')
  return (
    <div className={classNames(sharedStyles, styles, 'page-actions')}>
      <TeamDrawControls />
      {canSeed && (
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          onClick={() => dispatch(shuffleParticipants())}
          title={t('shuffle')}
        >
          <Shuffle size={16} aria-hidden="true" /> {t('shuffle')}
        </button>
      )}
      <button
        className={classNames(sharedStyles, styles, 'button primary')}
        type="button"
        onClick={canAdd ? onAdd : undefined}
        title={canAdd ? addLabel : t('seedingLocked')}
        aria-disabled={canAdd ? undefined : true}
        aria-describedby={canAdd ? undefined : 'seeding-locked-note'}
      >
        <Plus size={17} aria-hidden="true" /> {addLabel}
      </button>
      <ExportCsvButton title={t('csvExportTableTitle')} onExport={onExport} />
      {!editing ? (
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          onClick={() => onEditingChange(true)}
          title={t('edit')}
        >
          <Pencil size={16} aria-hidden="true" /> {t('edit')}
        </button>
      ) : (
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          onClick={() => onEditingChange(false)}
          title={t('done')}
        >
          <Check size={16} aria-hidden="true" /> {t('done')}
        </button>
      )}
    </div>
  )
}
