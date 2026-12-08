/**
 * A list kept in the browser's storage. Where the browser refuses to store it, it only lasts as
 * long as the page.
 */
export const createStoredList = <Item>(
  getStorage: () => Storage,
  key: string,
  isItem: (value: unknown) => value is Item,
) => {
  let memory: Item[] = []
  let isStorageBroken = false

  const parse = (json: string | null) => {
    try {
      const value: unknown = JSON.parse(json ?? '[]')
      return Array.isArray(value) ? value.filter(isItem) : []
    } catch {
      return []
    }
  }

  const list = () => {
    if (isStorageBroken) {
      return memory
    }
    try {
      // Read every time, because another tab may have changed it.
      return parse(getStorage().getItem(key))
    } catch {
      isStorageBroken = true
      return memory
    }
  }

  /** False when the list could not be stored. */
  const write = (items: Item[]) => {
    memory = items
    try {
      getStorage().setItem(key, JSON.stringify(items))
      isStorageBroken = false
    } catch {
      isStorageBroken = true
    }
    return !isStorageBroken
  }

  return { list, write }
}
