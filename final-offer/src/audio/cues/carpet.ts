// The carpet is an instrument: every tile is a note, and one can hear with shut eyes how far away they are.
import type { Desk, Voice } from '../desk.ts'
import { doublings, hit, place, tone, type Kit } from '../kit.ts'

/** One step on the carpet: wool under a slipper, and the note of the tile. The far ones ring longer and have an edge. */
function tread(kit: Kit, tile: number, after: number, towards: boolean): void {
  const pan = place(tile)
  hit(kit, 'slipper', -13, after, { pan })
  tone(kit, 'kanun', tile, towards ? -6 : -5 + 0.4 * Math.min(5, tile), after + 0.012, { pan, hard: towards ? 0.3 : 0.9, seconds: 0.35 + 0.1 * tile, release: 0.3 })
  tone(kit, 'ud', tile, -10, after + 0.012, { pan, hard: 0.3, shift: -12, seconds: 0.4, release: 0.2 })
}

interface Itch { on: boolean; voices: Voice[] }
const itches = new WeakMap<Desk, Itch>()
/** Longer than this nobody can listen to it, however long they think. */
const patience = 14

/** One bow after the other on the note that wants to leave. It begins as a worry and sinks to a thread. */
function itch(kit: Kit): void {
  if (itches.get(kit.desk)?.on) return
  const mine: Itch = { on: true, voices: [] }
  itches.set(kit.desk, mine)
  const bow = (at: number, i: number): void => {
    if (!mine.on || i >= patience) return
    const after = at - kit.desk.ctx.currentTime
    const level = i < 2 ? -15 : Math.max(-24, -15 - 2 * (i - 1))
    const held = tone(kit, 'violin', 5, level, after, { pan: 0.55, seconds: 1.7, attack: 0.45, release: 0.6, room: 0.5, ...(i && { skip: 0.3 }) })
    // A finger that cannot keep still on the string next to it, never at the same moment.
    const nerves = kit.desk.random() < 0.6 ? 2 + Math.floor(kit.desk.random() * 3) : 0
    const from = after + 0.3 + 0.9 * kit.desk.random()
    const plucks = Array.from({ length: nerves }, (_, k) => tone(kit, 'kanun', k % 2 ? 5 : 4, level - 3 + k, from + k * 0.075, { hard: 0.3, pan: 0.5, seconds: 0.07, release: 0.1 }))
    mine.voices = [...mine.voices.slice(-6), held, ...plucks].filter((voice) => voice !== undefined)
    kit.desk.later(at + 1.45, () => bow(at + 1.45, i + 1))
  }
  bow(kit.desk.ctx.currentTime + 0.15, 0)
}

/** They have made up their mind, one way or the other. */
export function relief(kit: Kit): void {
  const now = kit.desk.ctx.currentTime
  const old = itches.get(kit.desk)
  if (!old?.on) return
  old.on = false
  for (const voice of old.voices) voice.stop(now, 0.12)
}

export const carpet = {
  /** Five numbers are stitched on, from the counter to the door. */
  runner(kit: Kit, { n = 5 }: { n?: number }) {
    for (let i = 1; i <= Math.min(7, n); i++) {
      hit(kit, 'touch', -15, i * 0.075 - 0.07, { shift: i - 3, pan: place(i) })
      tone(kit, 'kanun', i, -17, i * 0.075 - 0.066, { hard: 0.3, pan: place(i), seconds: 0.09, release: 0.1 })
    }
  },
  /** Tile by tile. `seconds` is the time for the whole walk, so that the notes meet the feet at every speed. */
  step(kit: Kit, { from, to, seconds }: { from: number; to: number; seconds?: number }) {
    if (to < from) relief(kit)
    const count = Math.min(12, Math.abs(to - from))
    const gap = (seconds ?? count * 0.14) / Math.max(1, count)
    for (let i = 1; i <= count; i++) tread(kit, from + Math.sign(to - from) * i, (i - 1) * gap, to < from)
  },
  /** They stand on the last tile, and whoever stands there leaves. The note stays until they do, or until `relief`. */
  doorstep(kit: Kit) {
    hit(kit, 'davul', -9, 0, { hard: 0.5, room: 0.4 })
    hit(kit, 'davul', -13, 0.2, { hard: 0.5, room: 0.4 })
    itch(kit)
  },
  /** The held note of the doorstep ends. Every step towards home, every homecoming and every end does this by itself. */
  relief,
  /**
   * The number of a tile (`from` 0: the hand was empty) tears off its threads and jumps into their hand. The one they had
   * drops back to its place. `to` 0: they have let go of it.
   */
  carry(kit: Kit, { from = 0, to }: { from?: number; to: number }) {
    if (from) {
      hit(kit, 'put', -14, to ? 0.16 : 0, { shift: 2, pan: place(from) })
      tone(kit, 'ud', from, -14, to ? 0.17 : 0.01, { hard: 0.3, shift: -12, pan: place(from), seconds: 0.1 })
    }
    if (!to) return
    const pan = place(to)
    hit(kit, 'stitch', -8, 0, { pan, spread: 1.2, shift: 0.6 * (to - 3) })
    // Up in an arc, a tone for the way and one for the hand that catches it.
    tone(kit, 'kanun', to + 2, -14, 0.13, { hard: 0.3, pan, seconds: 0.09 })
    tone(kit, 'kanun', to + 4, -10, 0.21, { hard: 0.9, pan, seconds: 0.4 })
    hit(kit, 'lift', -12, 0.21, { pan, shift: 2 })
  },
  /** Something holds them. A glass does it with a gulp; everybody else with a hand on the door. */
  blocked(kit: Kit, { by = '' }: { by?: string }) {
    if (by === 'glass') {
      hit(kit, 'creak', -13, 0, { pan: 0.25, shift: 3 })
      hit(kit, 'gulp', -9, 0.06, { pan: 0.2, shift: -1 })
      hit(kit, 'glass', -14, 0.24, { pan: -0.1, shift: -3 })
      return
    }
    hit(kit, 'knock', -6, 0, { pan: 0.5, shift: -3 })
    hit(kit, 'glass', -16, 0.03, { pan: 0.5 })
  },
  /**
   * All the way home: down the scale, faster and faster, onto the big drum. `x` is the multiplier. From far away the band
   * lands with them, and answers with a stinger on the beats of its new bar.
   */
  home(kit: Kit, { tile, x, seconds = 0.9 }: { tile: number; x: number; seconds?: number }) {
    relief(kit)
    const size = Math.min(3, doublings(x))
    const run = Math.max(3, Math.min(10, tile + 2))
    const land = seconds * 0.82
    for (let i = 0; i < run; i++) {
      const down = run - i
      const at = land * (i / run) ** 0.8
      tone(kit, 'kanun', down, -12 + (4 * i) / run + 1.5 * size, at, { hard: 0.9, pan: place(down), seconds: 0.3, release: 0.3 })
      tone(kit, 'ud', down, -13 + (3 * i) / run + 1.5 * size, at + 0.004, { hard: 0.9, shift: -12, pan: place(down), seconds: 0.25, release: 0.15 })
      hit(kit, 'slipper', -14, at, { pan: place(down) })
    }
    kit.desk.duck('music', 5 + 2 * size, land, 0.2)
    // From far away the tune lands with them, on the first beat of its next section.
    if (tile >= 3) kit.music.land(land)
    hit(kit, 'davul', -10 + 4.5 * size, land, { hard: size > 0.5 ? 1 : 0.5, room: 0.3, spread: 0.3 })
    hit(kit, 'dum', -9 + 3 * size, land, { hard: 1 })
    tone(kit, 'ud', 0, -8 + 2 * size, land, { hard: 0.9, shift: -24, room: 0.25 })
    tone(kit, 'kanun', 0, -10 + 2 * size, land + 0.006, { hard: 0.9, room: 0.35 })
    tone(kit, 'kanun', 4, -13 + 2 * size, land + 0.02, { hard: 0.9, room: 0.35 })
    if (size > 0.3) hit(kit, 'zil', -20 + 3 * size, land + 0.004, { pan: 0.3, room: 0.4 })
    if (size >= 1) hit(kit, 'coins', -13 + size, land + 0.09, { pan: 0.1 })
    if (tile >= 3) stinger(kit, land, size)
    if (size > 1.5) hit(kit, 'cheer', -11 + size, land + 0.16, { pan: 0.1, room: 0.45 })
  },
  /** They slap the number onto the price tag: a flat hand on hide, and the cord that holds the tag complains. */
  slap(kit: Kit, { x = 1.5 }: { x?: number }) {
    const size = Math.min(3, doublings(x))
    hit(kit, 'slap', -6 + 1.5 * size, 0, { shift: -3, spread: 1 })
    hit(kit, 'put', -7 + size, 0.002, { shift: -2 })
    hit(kit, 'creak', -17 + size, 0.09, { shift: 2 })
  },
  /**
   * The good carpet, for the `n`th time: a kick, a roll that runs to the door under everybody's feet, everybody hops, and five
   * bigger numbers pop up. Every new carpet begins a tone higher.
   */
  carpet(kit: Kit, { n = 1 }: { n?: number }) {
    const up = Math.min(4, n - 1)
    kit.desk.duck('music', 6, 1.1, 0.5)
    hit(kit, 'slipper', -5, 0, { pan: -0.5, shift: -3 })
    hit(kit, 'dum', -7, 0.01, { pan: -0.45, hard: 1 })
    hit(kit, 'unroll', -6, 0.06, { pan: 0, spread: 0.4, room: 0.2 })
    hit(kit, 'roll', -14, 0.04, { pan: 0.1, room: 0.25 })
    for (let i = 0; i < 3; i++) hit(kit, 'slipper', -11 - i, 0.98 + i * 0.025, { pan: -0.3 + 0.3 * i })
    ;[1, 2, 3, 4, 5].forEach((tile, i) => {
      const at = 1.08 + i * 0.105
      const last = i === 4
      hit(kit, 'touch', -11, at, { pan: place(tile), shift: 2 * i })
      tone(kit, 'kanun', tile + up + (last ? 2 : 0), -9 + 0.8 * i, at, { hard: 0.9, pan: place(tile), seconds: last ? 0.8 : 0.16, release: 0.3 })
      tone(kit, 'ud', tile + up + (last ? 2 : 0), -12 + 0.8 * i, at, { hard: 0.9, shift: -12, pan: place(tile), seconds: last ? 0.6 : 0.14 })
    })
    hit(kit, 'davul', -7, 1.5, { hard: 1, room: 0.3 })
  },
  /** The first half of a shake: the arms jerk toward the door, and everything that holds complains. */
  pull(kit: Kit) {
    hit(kit, 'creak', -8, 0, { pan: 0.15, spread: 1.5 })
    hit(kit, 'swish', -20, 0.02, { pan: 0.35, shift: 2 })
    hit(kit, 'slipper', -12, 0.13, { pan: 0.4 })
  },
}

/** Lute, zither and violin on the steps behind the landing, and the neighbours clap along. */
function stinger(kit: Kit, land: number, size: number): void {
  const step = kit.music.step()
  ;[4, 5, 7].forEach((tile, i) => {
    const at = land + (i + 2) * step
    tone(kit, 'kanun', tile, -13 + size, at, { hard: 0.9, room: 0.35, pan: 0.25, seconds: i === 2 ? 0.7 : 0.2 })
    tone(kit, 'violin', tile, -16 + size, at, { room: 0.4, pan: -0.2, seconds: i === 2 ? 0.5 : 0.12, release: 0.15 })
    if (i !== 1 && size > 0.5) hit(kit, 'clap', -12 + size, at, { pan: -0.35, room: 0.4 })
  })
}
