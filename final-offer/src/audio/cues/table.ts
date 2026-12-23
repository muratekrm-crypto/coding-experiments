// The clock, the money, the tea and everything that hangs on a hook.
import { doublings, hit, tone, type Kit } from '../kit.ts'

export const table = {
  // The clock

  bead(kit: Kit, { last = false, silent = false }: { last?: boolean; silent?: boolean }) {
    hit(kit, last ? 'beadlast' : 'bead', (last ? -6 : -8) - (silent ? 5 : 0), 0, { spread: 0.8, pan: -0.15 })
    if (last) hit(kit, 'knock', -17, 0.014, { shift: -2, pan: -0.15 })
  },
  /** A new string is threaded, and its tassel falls over the edge. The last one carries two hands. */
  string(kit: Kit, { beads = 3, last = false }: { beads?: number; last?: boolean }) {
    const count = Math.min(8, beads)
    for (let i = 0; i < count; i++) hit(kit, 'bead', -15 + 0.4 * i, i * 0.055, { shift: 0.7 * i - 2, spread: 0.4, pan: -0.3 + 0.08 * i })
    hit(kit, 'tassel', -14, count * 0.055 + 0.02, { pan: 0.1 })
    if (last) for (const i of [0, 1]) hit(kit, 'palm', -15, count * 0.055 + 0.14 + 0.13 * i, { shift: -4 - i, pan: 0.05 })
  },
  /** The string gets longer: beads come on from above. Shorter: they run off. */
  beads(kit: Kit, { from, to }: { from: number; to: number }) {
    const up = to > from
    const count = Math.min(6, Math.abs(to - from))
    for (let i = 0; i < count; i++) hit(kit, 'bead', -11, i * 0.07, { shift: up ? 2 + i : -i, spread: 0.4, pan: -0.15 })
    if (up) hit(kit, 'glass', -21, count * 0.07, { shift: 3 })
    else hit(kit, 'slide', -19, 0.02, { shift: -3 })
  },
  /** Their move: the tassel lights up and one low string says that it is not your turn. */
  move(kit: Kit) {
    hit(kit, 'tassel', -10, 0, { pan: 0.1 })
    tone(kit, 'ud', 1, -12, 0.05, { hard: 0.5, shift: -24, seconds: 0.35, release: 0.25, pan: 0.2 })
  },
  /** The move does not happen. The same tassel, but the string is damped, and one's shoulders come down. */
  skipped(kit: Kit) {
    hit(kit, 'tassel', -13, 0, { pan: 0.1, shift: -3 })
    tone(kit, 'ud', 1, -12, 0.05, { hard: 0.5, shift: -24, seconds: 0.05, release: 0.03, pan: 0.2 })
    tone(kit, 'kanun', 0, -15, 0.2, { hard: 0.3, seconds: 0.4 })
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
  /** `amount` from 0 (one coin) to 1 (a chest). `size` is what falls into the landlord's palm; 1 goes into his slipper. */
  coins(kit: Kit, { amount, size }: { amount?: number; size?: number }) {
    if (size === undefined) {
      const much = amount ?? 0.4
      hit(kit, much < 0.15 ? 'coin' : much < 0.7 ? 'coins' : 'hoard', -7 + 3 * much, 0, { spread: 1.5 })
    } else if (size >= 1) {
      hit(kit, 'hoard', -9, 0, { shift: -4, pan: -0.6 })
      hit(kit, 'slipper', -12, 0.3, { shift: -3, pan: -0.6 })
    } else {
      // The fuller the hand, the duller each coin that falls on the others.
      hit(kit, size < 0.35 ? 'coin' : 'coins', -13 + 5 * size, 0, { shift: -5 * size, spread: 0.8, pan: -0.6 })
      hit(kit, 'palm', -22 + 3 * size, 0.004, { shift: -5, pan: -0.6 })
    }
  },
  /** Blue beads fly onto your string, each a note higher. */
  favour(kit: Kit, { n = 1 }: { n?: number }) {
    for (let i = 0; i < Math.min(8, n); i++) {
      hit(kit, 'bell', -13, i * 0.13, { shift: [0, 2, 3, 5, 7, 8, 10, 12][i]!, spread: 0.05, room: 0.35, pan: 0.2 })
      tone(kit, 'kanun', [0, 2, 4, 6, 7, 9, 11, 14][i]!, -11, i * 0.13, { hard: 0.3, room: 0.35, pan: 0.2 })
    }
  },
  /** Favours are spent: they roll off the string, down the scale. */
  spend(kit: Kit, { n = 1 }: { n?: number }) {
    const count = Math.min(6, n)
    for (let i = 0; i < count; i++) {
      hit(kit, 'bead', -10, i * 0.09, { shift: 3 - i, pan: 0.2 })
      tone(kit, 'kanun', Math.max(0, 4 - i), -13, i * 0.09 + 0.01, { hard: 0.3, pan: 0.2, seconds: 0.15 })
    }
    hit(kit, 'palm', -14, count * 0.09 + 0.04, { shift: -5, pan: 0.2 })
  },
  /** The price reaches a hook of the ladder: `n` is the rung above the rent, 1 for twice the rent. */
  rung(kit: Kit, { n = 1 }: { n?: number }) {
    hit(kit, 'latch', -16, 0, { shift: 4, pan: 0.1 })
    hit(kit, 'bell', -15, 0.05, { shift: Math.min(12, 2 * n), spread: 0.05, room: 0.3, pan: 0.1 })
  },
  /** The rent is paid: the notch snaps shut, and nobody can take that away again. */
  paid(kit: Kit) {
    hit(kit, 'latch', -5, 0, { spread: 0.3 })
    tone(kit, 'ud', 0, -9, 0.05, { hard: 0.9, shift: -24, seconds: 0.7, release: 0.4 })
    tone(kit, 'kanun', 0, -11, 0.055, { hard: 0.9, seconds: 0.7, release: 0.4 })
    tone(kit, 'kanun', 7, -13, 0.075, { hard: 0.9, seconds: 0.7, release: 0.4 })
    hit(kit, 'bell', -17, 0.05, { room: 0.35 })
  },
  /** One line more on the receipt. */
  print: (kit: Kit) => void hit(kit, 'print', -16, 0, { spread: 1, pan: 0.55 }),
  tear: (kit: Kit) => void hit(kit, 'tear', -10, 0, { spread: 1, pan: 0.4 }),
  stamp: (kit: Kit) => void hit(kit, 'stamp', -3, 0, { room: 0.2 }),
  /** Every coin number in the game is stamped over with a bigger one: bang, bang, BANG. */
  inflation(kit: Kit, { times = 3 }: { times?: number }) {
    const count = Math.min(4, times)
    for (let i = 0; i < count; i++) {
      const at = i * 0.42
      hit(kit, 'slide', -17, Math.max(0, at - 0.12), { pan: -0.3 + 0.3 * i })
      hit(kit, 'stamp', -6 + (4 * i) / Math.max(1, count - 1), at, { shift: -i, room: 0.2, pan: -0.3 + 0.3 * i, spread: 0.3 })
      hit(kit, 'davul', -15 + 5 * i, at + 0.002, { hard: i === count - 1 ? 1 : 0.5, room: 0.25 })
    }
    hit(kit, 'coins', -17, (count - 1) * 0.42 + 0.08, { shift: 2 })
  },

  // The tea

  tea(kit: Kit) {
    hit(kit, 'pour', -10, 0, { pan: -0.2, spread: 1 })
    hit(kit, 'glass', -14, 1.02, { pan: -0.15 })
  },
  sip: (kit: Kit) => void hit(kit, 'sip', -11, 0, { pan: 0.1, spread: 1 }),
  /** A glass is lifted and held, full to the rim; or, `full` false, set down with nothing in it. */
  glass(kit: Kit, { full = true }: { full?: boolean }) {
    if (full) {
      hit(kit, 'glass', -17, 0, { pan: -0.1, shift: -1 })
      hit(kit, 'trickle', -23, 0.06, { pan: -0.1, shift: 5 })
    } else {
      hit(kit, 'glass', -12, 0, { pan: -0.1, shift: 4 })
      hit(kit, 'knock', -19, 0.012, { pan: -0.1, shift: 4 })
      hit(kit, 'glass', -21, 0.07, { pan: -0.1, shift: 4.5 })
    }
  },
  /** Something small is thrown in for nothing. */
  extra(kit: Kit, { n = 1 }: { n?: number }) {
    for (let i = 0; i < Math.min(4, n); i++) {
      hit(kit, 'put', -13, i * 0.1, { shift: 5 + i, pan: -0.35 })
      hit(kit, 'bell', -21, i * 0.1 + 0.03, { shift: 5 + 2 * i, pan: -0.35 })
    }
  },
  /** A small sign is chalked up. */
  mark(kit: Kit) {
    hit(kit, 'touch', -11, 0, { shift: 4 })
    hit(kit, 'lift', -15, 0.05, { shift: 6 })
  },
  /** Chance decides: `got` of `n`; with `n` 0 it is yes (1) or no (0). */
  dice(kit: Kit, { n = 0, got = 1 }: { n?: number; got?: number }) {
    hit(kit, 'rattle', -8, 0, { spread: 1.5 })
    const good = n > 1 ? got / (n - 1) : got
    tone(kit, 'kanun', Math.round(1 + 6 * Math.min(1, good)), -13, 0.36, { hard: 0.9, seconds: 0.3 })
  },
  /** The sign with their habit swings on its two hooks. */
  rule(kit: Kit) {
    hit(kit, 'latch', -17, 0, { shift: -4, pan: 0.5 })
    hit(kit, 'zilshut', -24, 0.1, { shift: -7, pan: 0.5 })
  },
}
