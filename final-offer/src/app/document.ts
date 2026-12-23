import type { Store } from './store.ts'

/** One kind of thing that is kept: the run, the profile, the settings. */
export interface Kind<T> {
  /** Its key in the drawer; the copy before it lies under `<key>.bak`. */
  key: string
  version: number
  /** `steps[1]` turns data of version 1 into data of version 2, and so on. */
  steps?: Readonly<Record<number, (old: unknown) => unknown>>
  /** Throws or returns false if this cannot be used. */
  check(data: unknown): data is T
}

interface Sealed {
  key: string
  version: number
  sum: string
  data: unknown
}

export function seal<T>(kind: Kind<T>, data: T): string {
  const body = JSON.stringify(data)
  // Put together by hand, because the body is long and this happens after every action.
  return `{"key":"${kind.key}","version":${kind.version},"sum":"${checksum(body)}","data":${body}}`
}

/** Gives the data back in today's version, or throws and says why not. */
export function unseal<T>(kind: Kind<T>, text: string): T {
  const sealed = JSON.parse(text) as Sealed | null
  if (sealed?.key !== kind.key) throw new Error(`this is not a ${kind.key}`)
  if (sealed.sum !== checksum(JSON.stringify(sealed.data))) throw new Error('damaged')
  if (sealed.version > kind.version) throw new Error(`from a newer game (${sealed.version})`)
  let data = sealed.data
  for (let version = sealed.version; version < kind.version; version++) {
    const step = kind.steps?.[version]
    if (!step) throw new Error(`no way from version ${version}`)
    data = step(data)
  }
  if (!kind.check(data)) throw new Error('not usable')
  return data
}

export interface Drawer<T> {
  /** The first copy that is whole: those handed in, the newest, the one before it. */
  read(first?: readonly unknown[]): T | undefined
  write(data: T): void
  /** The last good text, for copying and for the next version of the page. */
  readonly text: string
  /** There was something, but nobody could read it. It is kept under `<key>.lost`. */
  readonly lost: boolean
}

export function createDrawer<T>(store: Store, kind: Kind<T>): Drawer<T> {
  const spare = `${kind.key}.bak`
  let good = ''
  let lost = false
  return {
    get text() { return good },
    get lost() { return lost },
    read(first = []) {
      const copies = [...first, store.get(kind.key), store.get(spare)].filter((text) => typeof text === 'string' && text !== '') as string[]
      for (const text of copies) {
        try {
          const data = unseal(kind, text)
          good = text
          return data
        } catch {
          continue
        }
      }
      // Nobody can read it today. Perhaps somebody can tomorrow, so the next run must not lie down on top of it.
      lost = copies.length > 0
      if (copies[0]) store.set(`${kind.key}.lost`, copies[0])
      return undefined
    },
    write(data) {
      // First the old copy, then the new one: at every moment one of the two is whole.
      if (good) store.set(spare, good)
      good = seal(kind, data)
      store.set(kind.key, good)
    },
  }
}

/** Finds torn and edited text (cyrb53); it does not stop anybody who wants to cheat at a card game. */
export function checksum(text: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
