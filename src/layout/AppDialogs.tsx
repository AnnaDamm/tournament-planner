import styles from './AppDialogs.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { X } from 'lucide-react'
import { Dialog } from '../shared/Dialog'
import { t } from '../i18n'
import { deleteAllTournamentData } from '../tournamentCommands'
import { useAppDispatch } from '../storeHooks'
import { useTournamentDialogRefs } from '../context/TournamentContext'
import { AddParticipantsDialog } from './AddParticipantsDialog'

export function AppDialogs() {
  const dispatch = useAppDispatch()
  const { confirmRef } = useTournamentDialogRefs()
  const onDeleteAll = () => {
    dispatch(deleteAllTournamentData())
    confirmRef.current?.close()
  }
  return (
    <>
      <AddParticipantsDialog />
      <Dialog
        dialogRef={confirmRef}
        labelledBy="delete-all-title"
        describedBy="delete-all-description"
      >
        <div className={classNames(sharedStyles, styles, 'dialog-head')}>
          <div>
            <h2 id="delete-all-title">{t('deleteEverything')}</h2>
            <p id="delete-all-description">{t('deleteDescription')}</p>
          </div>
          <button
            className={classNames(sharedStyles, styles, 'icon-btn')}
            type="button"
            aria-label={t('close')}
            title={t('close')}
            onClick={() => confirmRef.current?.close()}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className={classNames(sharedStyles, styles, 'dialog-actions')}>
          <button
            className={classNames(sharedStyles, styles, 'button ghost')}
            title={t('cancel')}
            onClick={() => confirmRef.current?.close()}
          >
            {t('cancel')}
          </button>
          <button
            className={classNames(sharedStyles, styles, 'button danger')}
            onClick={onDeleteAll}
            title={t('deleteAll')}
          >
            {t('deleteAll')}
          </button>
        </div>
      </Dialog>
    </>
  )
}
