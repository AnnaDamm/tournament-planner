import { en } from '../../i18n/en'
import type { I18nText } from '../types'
import { isFiniteNumber, isRecord } from './guards'

/** The title of a stored round when it is a known message; otherwise the round shows its number. */
export const parseRoundTitle = (raw: unknown): I18nText | null => {
  if (!isRecord(raw) || typeof raw.key !== 'string' || !Object.hasOwn(en, raw.key)) {
    return null
  }
  const key = raw.key as I18nText['key']
  if (!isRecord(raw.params)) {
    return { key }
  }
  const params: Record<string, string | number> = {}
  for (const [name, param] of Object.entries(raw.params)) {
    if (typeof param === 'string' || isFiniteNumber(param)) {
      params[name] = param
    }
  }
  return { key, params }
}
