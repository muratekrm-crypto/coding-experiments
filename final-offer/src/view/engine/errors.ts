export interface ErrorRecord {
  where: string
  message: string
  stack: string
  /** How often it happened. */
  count: number
}

export interface Errors {
  report(error: unknown, where: string): void
  list(): ErrorRecord[]
}

const limit = 100

/** Keeps what went wrong, for the test mode and for a bug report. Equal errors are counted, not repeated. */
export function createErrors(): Errors {
  const records: ErrorRecord[] = []
  return {
    report(error, where) {
      const message = error instanceof Error ? error.message : String(error)
      const known = records.find((record) => record.where === where && record.message === message)
      if (known) known.count++
      else if (records.length < limit) records.push({ where, message, stack: (error instanceof Error && error.stack) || '', count: 1 })
    },
    list: () => records.map((record) => ({ ...record })),
  }
}

/** For the case that nothing can be drawn at all: plain words on the page. */
export function writeOnPage(parent: HTMLElement, words: string): void {
  const note = document.createElement('p')
  note.textContent = words
  note.style.cssText = 'position:absolute;inset:0;margin:auto;height:fit-content;padding:0 2em;text-align:center;color:#fff0cf;font:700 20px "Alegreya Sans",sans-serif'
  parent.append(note)
}
