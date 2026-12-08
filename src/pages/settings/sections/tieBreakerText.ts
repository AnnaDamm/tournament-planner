import { t } from '../../../i18n'
import { getTerm } from '../../../i18n/useTerm'
import { tieBreakers } from '../../../domain/ranking/registry'
import type { TieBreakerId } from '../../../domain/ranking/types'
import type { SportId } from '../../../domain/sports/types'

// The sport is a parameter, not the one of the open tournament: the settings may edit another one.

export const getTieBreakerLabel = (id: TieBreakerId, sport: SportId) => {
  const tieBreaker = tieBreakers[id]
  if (!tieBreaker) {
    return id
  }
  if (tieBreaker.labelTerm) {
    return getTerm(sport, tieBreaker.labelTerm)
  }
  return t(tieBreaker.labelKey)
}

export const getTieBreakerDescription = (id: TieBreakerId, sport: SportId) => {
  const tieBreaker = tieBreakers[id]
  if (!tieBreaker) {
    return ''
  }
  if (tieBreaker.descriptionTerm) {
    return getTerm(sport, tieBreaker.descriptionTerm)
  }
  return t(tieBreaker.descriptionKey)
}
