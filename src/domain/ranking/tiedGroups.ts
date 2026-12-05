import type { ParticipantId } from '../types'
import type { TiedGroups } from './types'

/** Groups participants by a key; everyone in a group shares the key. */
export const groupByKey = (keys: Map<ParticipantId, string>): TiedGroups => {
  const idsByKey = new Map<string, ParticipantId[]>()
  keys.forEach((key, id) => {
    const group = idsByKey.get(key) ?? []
    group.push(id)
    idsByKey.set(key, group)
  })
  return new Map([...keys].map(([id, key]) => [id, idsByKey.get(key) ?? [id]]))
}

/** Extends every participant's key with the value of the next tie-breaker. */
export const refineKeys = (keys: Map<ParticipantId, string>, values: Map<ParticipantId, number>) =>
  new Map([...keys].map(([id, key]) => [id, `${key}|${values.get(id) ?? 0}`]))
