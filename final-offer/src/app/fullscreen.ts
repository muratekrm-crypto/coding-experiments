/** The browser only allows it right after a click, and some frames never do. */
export interface Fullscreen {
  readonly possible: boolean
  readonly on: boolean
  /** Call it straight from a click. Whether it worked is told to `watch`. */
  want(on: boolean): void
  /** Told whenever it changes, also by the browser's own key, or when it was refused. */
  watch(listener: () => void): () => void
}

export function createFullscreen(page: Document): Fullscreen {
  const listeners = new Set<() => void>()
  const tell = (): void => listeners.forEach((listener) => listener())
  page.addEventListener('fullscreenchange', tell)
  return {
    get possible() { return page.fullscreenEnabled === true },
    get on() { return page.fullscreenElement !== null },
    want(on) {
      const done = on ? page.documentElement.requestFullscreen?.() : page.exitFullscreen?.()
      if (done) done.catch(tell)
      else tell()
    },
    watch(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
