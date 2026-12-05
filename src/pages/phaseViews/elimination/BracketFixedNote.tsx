import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import styles from './EliminationBracket.module.css'
import { t } from '../../../i18n'
import { canChangeFirstPhaseSeeding } from '../../../domain/phases/firstPhaseSeeding'
import { useAppSelector } from '../../../storeHooks'
import { selectTournamentSnapshot } from '../../../tournamentSelectors'

/** Tells whether the bracket is still rebuilt on changes or already fixed. */
export function BracketFixedNote({ phaseId }: { phaseId: string }) {
  const snapshot = useAppSelector(selectTournamentSnapshot)
  const isRebuildable = phaseId === snapshot.phases[0]?.id && canChangeFirstPhaseSeeding(snapshot)
  const messageKey = isRebuildable ? 'eliminationRebuildNote' : 'eliminationFixedNote'
  return <p className={classNames(sharedStyles, styles, 'byes')}>{t(messageKey)}</p>
}
