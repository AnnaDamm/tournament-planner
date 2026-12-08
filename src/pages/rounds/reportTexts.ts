import type { ReportAction, ReportActor, ReportEntry } from '../../domain/types'
import { t, tf, type MessageKey } from '../../i18n'

export const reportActionKeys: Record<ReportAction, MessageKey> = {
  report: 'reportActionReport',
  correct: 'reportActionCorrect',
  confirm: 'reportActionConfirm',
  accept: 'reportActionAccept',
  reject: 'reportActionReject',
  overdue: 'reportActionOverdue',
  blocked: 'reportActionBlocked',
  organiserResult: 'reportActionOrganiserResult',
  discard: 'reportActionDiscard',
  lock: 'reportActionLock',
  unlock: 'reportActionUnlock',
  pairingChanged: 'reportActionPairingChanged',
}

export type SideNames = { a: string; b: string }

/** Reported values with side A first, as in the match row. */
export const describeEntry = ({ sets, outcome }: ReportEntry, names: SideNames) => {
  if (outcome === 'draw') {
    return t('reportDraw')
  }
  if (outcome) {
    return tf('reportWinner', { name: names[outcome] })
  }
  return (sets ?? []).map((game) => `${game.a}:${game.b}`).join(', ')
}

export const describeActor = (actor: ReportActor, name: (id: string) => string) => {
  if (actor.kind === 'player') {
    return name(actor.id)
  }
  return t(actor.kind === 'organiser' ? 'reportActorOrganiser' : 'reportActorSystem')
}
