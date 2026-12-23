// One entry for everything that happens in a haggle. Levels are dB below the standard loudness; a cue that comes often is quiet.
import type { Desk, How, Voice } from './desk.ts'
import type { Music } from './music.ts'
import { between } from './random.ts'

export interface Kit { desk: Desk; music: Music }
type Edge = 'price' | 'charm' | 'scheme'

/** Plays a take `after` seconds from now. */
const hit = ({ desk }: Kit, name: string, level: number, after = 0, how: How = {}): Voice | undefined =>
  desk.play(name, { spread: 0.6, ...how, level, at: desk.ctx.currentTime + after })

/** A tone of the carpet on an instrument. */
const tone = (kit: Kit, instrument: string, tile: number, level: number, after = 0, how: How = {}): Voice | undefined =>
  hit(kit, instrument, level, after, { spread: 0.03, room: 0.3, ...how, note: kit.music.tile(tile) + (how.shift ?? 0), shift: 0 })

/** From the counter on the left to the door on the right. */
const place = (tile: number): number => -0.5 + 0.22 * Math.min(5, tile)

const doublings = (x: number): number => Math.log2(Math.max(1, x))

/** One step on the carpet: wool under a slipper, and the note of the tile. The far ones ring longer and have an edge. */
function tread(kit: Kit, tile: number, after: number, towards: boolean): void {
  const pan = place(tile)
  hit(kit, 'slipper', -13, after, { pan })
  tone(kit, 'kanun', tile, towards ? -6 : -5 + 0.4 * Math.min(5, tile), after + 0.012, { pan, hard: towards ? 0.3 : 0.9, seconds: 0.35 + 0.1 * tile, release: 0.3 })
  tone(kit, 'ud', tile, -10, after + 0.012, { pan, hard: 0.3, shift: -12, seconds: 0.4, release: 0.2 })
}

export const cues = {
  // The hand

  hover: (kit: Kit) => void hit(kit, 'touch', -16, 0, { spread: 2 }),
  pick: (kit: Kit) => void hit(kit, 'lift', -11, 0, { spread: 1.5 }),
  play(kit: Kit, { edge }: { edge: Edge }) {
    hit(kit, 'put', -6, 0, { spread: 1.2 })
    if (edge === 'price') {
      hit(kit, 'teeth', -13, 0.012, { spread: 1 })
      hit(kit, 'tek', -14, 0.004, { hard: 1 })
    } else if (edge === 'charm') {
      const from = Math.floor(kit.desk.random() * 3)
      tone(kit, 'kanun', [0, 3, 4][from]!, -14, 0.01, { hard: 0.3, seconds: 0.5, release: 0.4 })
      tone(kit, 'kanun', [4, 7, 7][from]!, -15, 0.075, { hard: 0.3, seconds: 0.5, release: 0.4 })
    } else {
      hit(kit, 'zip', -13, 0.008, { spread: 1.5 })
      hit(kit, 'zilshut', -21, 0.13)
    }
  },
  draw(kit: Kit, { n = 1 }: { n?: number }) {
    for (let i = 0; i < Math.min(8, n); i++) {
      hit(kit, 'slide', -12, i * 0.075, { spread: 1.5, pan: 0.3 - 0.12 * i })
      hit(kit, 'put', -16, i * 0.075 + 0.09, { spread: 2, shift: 3, pan: 0.2 - 0.12 * i })
    }
  },
  shuffle: (kit: Kit) => void hit(kit, 'shuffle', -7, 0, { pan: 0.3 }),
  swallow(kit: Kit) {
    hit(kit, 'gulp', -7, 0, { pan: -0.3, spread: 1.2 })
    hit(kit, 'slide', -19, 0.05, { shift: -4 })
  },

  // The clock

  bead(kit: Kit, { last = false, silent = false }: { last?: boolean; silent?: boolean }) {
    hit(kit, last ? 'beadlast' : 'bead', (last ? -6 : -8) - (silent ? 5 : 0), 0, { spread: 0.8, pan: -0.15 })
    if (last) hit(kit, 'knock', -17, 0.014, { shift: -2, pan: -0.15 })
  },

  // The carpet

  /** Tile by tile. `seconds` is the time for the whole walk, so that the notes meet the feet at every speed. */
  step(kit: Kit, { from, to, seconds }: { from: number; to: number; seconds?: number }) {
    const count = Math.min(12, Math.abs(to - from))
    const gap = (seconds ?? count * 0.14) / Math.max(1, count)
    for (let i = 1; i <= count; i++) tread(kit, from + Math.sign(to - from) * i, (i - 1) * gap, to < from)
  },
  /** They stand on the last tile, and whoever stands there leaves. */
  doorstep(kit: Kit) {
    hit(kit, 'davul', -9, 0, { hard: 0.5, room: 0.4 })
    hit(kit, 'davul', -13, 0.2, { hard: 0.5, room: 0.4 })
    for (let i = 0; i < 9; i++) tone(kit, 'kanun', i % 2 ? 5 : 4, -19 + 0.7 * i, 0.1 + i * 0.068, { hard: 0.3, pan: 0.5, seconds: 0.1, release: 0.12 })
    tone(kit, 'violin', 1, -15, 0.1, { pan: 0.55, seconds: 0.85, release: 0.3, attack: 0.3, room: 0.5 })
  },
  blocked(kit: Kit) {
    hit(kit, 'knock', -6, 0, { pan: 0.5, shift: -3 })
    hit(kit, 'glass', -16, 0.03, { pan: 0.5 })
  },
  /** All the way home: down the scale, faster and faster, onto the big drum. `x` is the multiplier. */
  home(kit: Kit, { tile, x, seconds = 0.9 }: { tile: number; x: number; seconds?: number }) {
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
    if (size >= 1) {
      hit(kit, 'coins', -13 + size, land + 0.09, { pan: 0.1 })
      hit(kit, 'clap', -10, land + 0.24, { pan: -0.2, room: 0.4 })
    }
    if (size > 1.5) hit(kit, 'cheer', -11 + size, land + 0.16, { pan: 0.1, room: 0.45 })
  },

  // The money

  /** The tag rolls over: more ticks and wider steps for a bigger change. */
  price(kit: Kit, { from, to, seconds }: { from: number; to: number; seconds?: number }) {
    const up = to >= from
    const size = Math.min(6, doublings(up ? to / Math.max(1, from) : from / Math.max(1, to)))
    const ticks = Math.round(3 + 2.2 * size)
    const gap = (seconds ?? 0.12 + 0.055 * size) / ticks
    for (let i = 0; i < ticks; i++) {
      const x = i / Math.max(1, ticks - 1)
      const shift = (up ? 1 : -1) * x * (3 + 2.5 * size) - (up ? 4 : 1)
      hit(kit, up ? 'coin' : 'bead', (up ? -15 : -14) + 3 * x + 0.6 * size, i * gap, { shift, spread: 0.25, pan: 0.05 })
    }
    if (!up) hit(kit, 'knock', -14, ticks * gap, { shift: -5 })
  },
  /** `amount` from 0 (one coin) to 1 (a chest). */
  coins(kit: Kit, { amount = 0.4 }: { amount?: number }) {
    hit(kit, amount < 0.15 ? 'coin' : amount < 0.7 ? 'coins' : 'hoard', -7 + 3 * amount, 0, { spread: 1.5 })
  },
  favour(kit: Kit, { n = 1 }: { n?: number }) {
    for (let i = 0; i < Math.min(5, n); i++) {
      hit(kit, 'bell', -13, i * 0.13, { shift: [0, 2, 3, 5, 7][i]!, spread: 0.05, room: 0.35, pan: 0.2 })
      tone(kit, 'kanun', [0, 2, 4, 6, 7][i]!, -11, i * 0.13, { hard: 0.3, room: 0.35, pan: 0.2 })
    }
  },

  // The tea

  tea(kit: Kit) {
    hit(kit, 'pour', -10, 0, { pan: -0.2, spread: 1 })
    hit(kit, 'glass', -14, 1.02, { pan: -0.15 })
  },
  sip: (kit: Kit) => void hit(kit, 'sip', -11, 0, { pan: 0.1, spread: 1 }),

  // The heart

  /** A soft spot is touched; `done` when it was the last touch it needed. */
  soft(kit: Kit, { done = true }: { done?: boolean }) {
    const phrase = done ? [2, 4, 7] : [2, 4]
    phrase.forEach((tile, i) => {
      const last = i === phrase.length - 1
      tone(kit, 'ney', tile, -8, i * 0.17, { pan: 0.1, seconds: last ? 0.8 : 0.17, release: last ? 0.35 : 0.05, room: 0.5, ...(i && { skip: 0.14, attack: 0.03 }) })
      tone(kit, 'ud', tile, -10, i * 0.17, { hard: 0.3, shift: -12, room: 0.35 })
    })
  },

  // The handshake

  meet(kit: Kit) {
    hit(kit, 'palm', -3, 0, { shift: -5, spread: 1 })
    hit(kit, 'dum', -5, 0.004, { hard: 1 })
    hit(kit, 'ooh', -19, 0.1, { room: 0.4 })
    kit.music.set('handshake', { rate: 1, tension: 0, now: true })
  },
  /** `n` counts from 1, `risk` is the chance that it breaks. The drummer hears both. */
  shake(kit: Kit, { n, risk = 0 }: { n: number; risk?: number }) {
    hit(kit, 'palm', -7, 0, { shift: -4, spread: 1.5 })
    hit(kit, 'dum', -6, 0.003, { hard: 1 })
    if (risk > 0) hit(kit, 'tek', -7, 0.09, { hard: 1 })
    kit.music.set('handshake', { rate: Math.min(2, 1 + 0.085 * n), tension: Math.min(1, risk * 1.2 + 0.03 * n), now: true })
  },
  break(kit: Kit) {
    kit.music.stop('dead')
    hit(kit, 'snap', 0, 0, { room: 0.35 })
    hit(kit, 'slap', -3, 0, { room: 0.3 })
    hit(kit, 'ooh', -13, 0.22, { room: 0.45, shift: -2 })
  },

  // The end

  /** Everything stops. One held breath. */
  lastcall(kit: Kit) {
    kit.music.stop('dead')
    hit(kit, 'gasp', -9, 0.12, { room: 0.5, spread: 0.3 })
  },
  /** Everything on one card. */
  flip(kit: Kit, { good }: { good: boolean }) {
    hit(kit, 'slide', -8, 0, { shift: -2 })
    hit(kit, 'put', -2, 0.13, {})
    if (good) {
      ;[0, 2, 4, 7].forEach((tile, i) => {
        tone(kit, 'kanun', tile, -7, 0.24 + i * 0.07, { hard: 0.9, room: 0.35 })
        tone(kit, 'violin', tile, -10, 0.24 + i * 0.07, { seconds: i === 3 ? 0.7 : 0.07, release: 0.1, room: 0.4, pan: 0.2 })
      })
      hit(kit, 'davul', -1, 0.45, { hard: 1, room: 0.35 })
      hit(kit, 'zil', -15, 0.455, { room: 0.4 })
      hit(kit, 'cheer', -7, 0.5, { room: 0.45 })
    } else {
      const wail = tone(kit, 'violin', 2, -9, 0.3, { seconds: 0.95, release: 0.3, room: 0.4, shift: -12 })
      wail?.source.playbackRate.linearRampToValueAtTime(wail.rate, wail.start + 0.25)
      wail?.source.playbackRate.linearRampToValueAtTime(wail.rate * 0.68, wail.start + 1.1)
      hit(kit, 'dum', -8, 1.2, { hard: 0.4, room: 0.3 })
    }
  },
  /** Stamp, till, and a cheer that grows with how many times its worth they paid. */
  sold(kit: Kit, { x = 1 }: { x?: number }) {
    const size = Math.min(6, doublings(x))
    kit.music.stop('dead')
    hit(kit, 'stamp', 0, 0, { room: 0.25, spread: 0.3 })
    hit(kit, 'davul', -8 + size, 0.002, { hard: size > 2 ? 1 : 0.5, room: 0.3 })
    hit(kit, 'till', -4, 0.24, { spread: 0.1, pan: -0.25 })
    if (size >= 2) hit(kit, size < 4 ? 'coins' : 'hoard', -8, 0.42, { pan: -0.2 })
    ;[0, 2, 4, 7, 9].slice(0, 2 + Math.round(size / 2)).forEach((tile, i) => tone(kit, 'kanun', tile, -9, 0.5 + 0.075 * i, { hard: 0.9, room: 0.35 }))
    if (size >= 1) hit(kit, size < 3.3 ? 'cheer' : 'bigcheer', -10 + 1.3 * size, 0.55, { room: 0.45 })
  },
  gone(kit: Kit) {
    for (let i = 0; i < 3; i++) hit(kit, 'slipper', -13 - 3 * i, i * 0.21, { pan: 0.5 + 0.12 * i, room: 0.3 })
    hit(kit, 'door', -6, 0.35, { pan: 0.6, room: 0.45, spread: 0.3 })
  },

  // Around the haggle

  button(kit: Kit) {
    hit(kit, 'touch', -11, 0, { shift: -3, spread: 0.8 })
    hit(kit, 'knock', -16, 0.006, { shift: 5 })
  },
  paper: (kit: Kit) => void hit(kit, 'paper', -12, 0, { spread: 1.5 }),
  tear: (kit: Kit) => void hit(kit, 'tear', -10, 0, { spread: 1 }),
  stamp: (kit: Kit) => void hit(kit, 'stamp', -3, 0, { room: 0.2 }),
  curtain(kit: Kit, { open = true }: { open?: boolean }) {
    hit(kit, 'curtain', -10, 0, { room: 0.3, shift: open ? 0 : -2 })
    hit(kit, 'davul', -14, open ? 1.05 : 0.95, { hard: 0.5, room: 0.4 })
  },
  /** The audience, from a murmur (0) to a roar (1). */
  crowd(kit: Kit, { size = 0.5 }: { size?: number }) {
    hit(kit, size < 0.35 ? 'ooh' : size < 0.75 ? 'cheer' : 'bigcheer', -13 + 9 * size, between(kit.desk.random, 0, 0.05), { room: 0.45 })
  },
} satisfies Record<string, (kit: Kit, params: never) => void>

export type CueName = keyof typeof cues
export type CueParams<K extends CueName> = Parameters<(typeof cues)[K]> extends [Kit, infer P] ? P : Record<string, never>

/** The same cue again within so many seconds is not played: thirty beads at once are one bead. */
export const pauses: Partial<Record<CueName, number>> = { hover: 0.045, bead: 0.03, price: 0.05, pick: 0.04, coins: 0.05, crowd: 0.4, doorstep: 0.8 }
