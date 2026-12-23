// Turns a piece into a stream of notes, a little ahead of time. Knows nothing about WebAudio: it is told what time it is
// and hands every note to a `Stage`. What the haggle asks for (layers, tension, who is still there) is heard from the next bar on.
import { barsOf, readRhythm, readTune, steps, type Note } from './notation.ts'
import { everybody, type Instrument, type PartDef, type PieceDef, type Player } from './types.ts'

export interface Wish {
  /** How close to the door, 0 (at the counter) to 1 (on the doorstep). */
  tension: number
  /** Only these parts, by name. All of them if missing. */
  layers?: string[] | undefined
  ensemble: readonly Player[]
  /** Times the written tempo. */
  rate: number
  /**
   * This player leaves now: on the next bar line everybody else falls silent, they play their farewell, one bar belongs to
   * nobody, and the others begin the next section without them.
   */
  goodbye?: Player | undefined
}

export interface Stage {
  /** `seconds` is how long the note is meant to last. */
  note(part: string, instrument: Instrument, note: Note, time: number, seconds: number): void
  /** A part comes in (gain above 0), changes its weight or goes silent. */
  weight(part: string, gain: number, time: number): void
}

const drums: Instrument[] = ['darbuka', 'frame', 'davul', 'zil', 'hands', 'tray']
const usual: Record<Player, Instrument> = { violin: 'violin', ney: 'ney', kanun: 'kanun', ud: 'ud', drums: 'darbuka', tray: 'tray' }

export const instrumentOf = (part: PartDef, player: Player): Instrument => (player === part.by[0] && part.on) || usual[player]

/** The notes of every part in every section, bar by bar. */
export function compile(piece: PieceDef): Record<string, Record<string, Note[][]>> {
  const perBar = steps(piece.metre)
  const sections = [...new Set(piece.form.split(' '))]
  return Object.fromEntries(Object.entries(piece.parts).map(([id, part]) => {
    const read = drums.includes(instrumentOf(part, part.by[0]!)) ? readRhythm : readTune
    return [id, Object.fromEntries(sections.map((section) => {
      const line = part.play[section] ?? part.play['*'] ?? ''
      const count = barsOf(line).length
      if (count && piece.bars % count) throw new Error(`${piece.id}: ${id} in ${section} has ${count} bars, which do not fill ${piece.bars}`)
      const notes = read(line, piece)
      return [section, Array.from({ length: count }, (_, bar) => notes.filter((n) => Math.floor(n.at / perBar) === bar).map((n) => ({ ...n, at: n.at - bar * perBar })))]
    }))]
  }))
}

export interface Sequencer {
  /** Writes down everything that sounds before `until`. If the game was too busy to call in time, the music waits for `now`. */
  run(until: number, now?: number): void
  wish(wish: Partial<Wish>, now?: boolean): void
  /** At this moment the next section begins, wherever the bar is: for a landing on the first beat. */
  leap(at: number): void
  /** Where the music is: bar from the beginning, and when the next one starts at the present tempo. */
  place(): { bar: number; section: string; nextBar: number }
  /** Seconds of one step at the present tempo. */
  step(): number
}

export function sequencer(piece: PieceDef, stage: Stage, start: number, first: Partial<Wish> = {}, fromBar = 0): Sequencer {
  const score = compile(piece)
  const perBar = steps(piece.metre)
  const form = piece.form.split(' ')
  const total = form.length * piece.bars
  let wanted: Wish = { tension: 0, ensemble: everybody, rate: 1, ...first }
  let heard = wanted
  let bar = fromBar
  let step = 0
  let time = start
  let landing = Infinity
  let played = -Infinity
  let leaving: { player: Player; bar: number; next: number } | undefined
  const weights: Record<string, number> = {}

  const stepSeconds = (): number => 60 / (piece.tempo * heard.rate)
  const playerOf = (part: PartDef): Player | undefined => part.by.find((player) => heard.ensemble.includes(player))

  function sayGoodbye(): void {
    const { goodbye, ensemble } = wanted
    const lines = piece.farewell === undefined ? 0 : score[piece.farewell]![form[0]!]!.length
    if (leaving) leaving.bar++
    else if (goodbye && ensemble.includes(goodbye)) leaving = { player: goodbye, bar: lines ? 0 : 1, next: lines ? (Math.floor(bar / piece.bars) + 1) * piece.bars : bar }
    if (!leaving || leaving.bar <= lines) return
    const gone = leaving.player
    bar = leaving.next
    wanted = { ...wanted, ensemble: ensemble.filter((player) => player !== gone), goodbye: undefined }
    leaving = undefined
  }

  function weigh(): void {
    heard = wanted
    for (const [id, part] of Object.entries(piece.parts)) {
      const [from, below] = part.when
      const plays = leaving || id === piece.farewell
        ? leaving !== undefined && id === piece.farewell
        : heard.tension >= from && heard.tension < below && playerOf(part) !== undefined && !(part.without && heard.ensemble.includes(part.without)) && (heard.layers?.includes(id) ?? true)
      // Whoever has just joined plays a little back; a step or two later they are fully there.
      const gain = !plays ? 0 : from === 0 ? 1 : 0.72 + 0.28 * Math.min(1, (heard.tension - from) / 0.25)
      if (gain === (weights[id] ?? 0)) continue
      weights[id] = gain
      stage.weight(id, gain, time)
    }
  }

  function playStep(): void {
    const section = form[Math.floor((bar % total) / piece.bars)]!
    for (const [id, part] of Object.entries(piece.parts)) {
      const bars = score[id]![section]!
      const player = leaving?.player ?? playerOf(part)
      if (!weights[id] || !bars.length || !player) continue
      // Behind the last bar of a farewell there is none.
      for (const note of bars[leaving?.bar ?? (bar % piece.bars) % bars.length] ?? []) {
        if (Math.floor(note.at) !== step) continue
        const at = time + (note.at - step) * stepSeconds() + (piece.lean[step] ?? 0) / 1000
        stage.note(id, instrumentOf(part, player), note, at, note.length * stepSeconds())
      }
    }
  }

  return {
    run(until, now = -Infinity) {
      if (time < now) time = now + 0.02
      while (time < until) {
        if (landing < time + stepSeconds() / 2) {
          time = Math.max(played + 0.02, landing)
          landing = Infinity
          step = 0
          bar = (Math.floor(bar / piece.bars) + 1) * piece.bars
        }
        try {
          if (step === 0) {
            sayGoodbye()
            weigh()
          }
          playStep()
        } finally {
          // A note that cannot be played must not be tried for ever.
          played = time
          time += stepSeconds()
          step = (step + 1) % perBar
          if (step === 0) bar++
        }
      }
    },
    wish(wish, now = false) {
      wanted = { ...wanted, ...wish }
      if (now) weigh()
    },
    leap(at) {
      landing = at
    },
    step: stepSeconds,
    place: () => ({ bar, section: form[Math.floor((bar % total) / piece.bars)]!, nextBar: time + ((perBar - step) % perBar) * stepSeconds() }),
  }
}
