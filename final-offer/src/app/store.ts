/** `missing`: this browser keeps nothing. `full`: it has no room left. */
export type Trouble = 'missing' | 'full'

/** A drawer with names. It never throws; what it cannot keep for good it keeps as long as the page is open. */
export interface Store {
  get(key: string): string | null
  /** False if it will be gone with the page. */
  set(key: string, text: string): boolean
  /** Heard once, at the first thing that could not be kept. */
  readonly trouble: Trouble | undefined
}

/** `open` is a function because in some frames the mere word `localStorage` throws. */
export function createStore(open: () => Storage | undefined, onTrouble: (trouble: Trouble) => void = () => undefined): Store {
  const pocket = new Map<string, string>()
  const drawer = attempt(open)
  let trouble: Trouble | undefined

  function fail(what: Trouble): false {
    if (!trouble) {
      trouble = what
      onTrouble(what)
    }
    return false
  }

  return {
    get trouble() { return trouble },
    get: (key) => pocket.get(key) ?? attempt(() => drawer?.getItem(key)) ?? null,
    set(key, text) {
      try {
        if (!drawer) throw new Error('no drawer')
        drawer.setItem(key, text)
        pocket.delete(key)
        return true
      } catch {
        pocket.set(key, text)
        return fail(drawer && attempt(() => drawer.length) !== undefined ? 'full' : 'missing')
      }
    },
  }
}

function attempt<T>(work: () => T): T | undefined {
  try {
    return work()
  } catch {
    return undefined
  }
}
