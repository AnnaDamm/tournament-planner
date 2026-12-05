import { en } from '../../i18n/en'
import type { I18nText } from '../types'
import { isFiniteNumber, isRecord } from './guards'

/** The title of a stored round when it is a known message; otherwise the round shows its number. */
export const parseRoundTitle = (raw: unknown): I18nText | null => {
  if (!isRecord(raw) || typeof raw.key !== 'string' || !Object.hasOwn(en, raw.key)) {
    return null
  }
  const params: Record<string, string | number> = {}
  if (isRecord(raw.params)) {
    for (const [name, param] of Object.entries(raw.params)) {
      if (typeof param === 'string' || isFiniteNumber(param)) {
        params[name] = param
      }
    }
  }
  return { key: raw.key as I18nText['key'], params }
}
