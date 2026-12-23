// Who comes, who sits, who turns round; the audience; and the landlord, who says one word.
import { hit, place, stoolAt, tone, type Kit } from '../kit.ts'
import { between } from '../random.ts'
import { mumble } from '../voices.ts'
import { relief } from './carpet.ts'

/** The box of the landlord is at the far left, and dry: he sits very close. */
const near = { pan: -0.6, room: 0.04 }

export const people = {
  // Visitors and regulars

  /** The bell over the door, and steps toward the counter. */
  enter(kit: Kit) {
    hit(kit, 'doorbell', -13, 0, { pan: 0.6, room: 0.35, spread: 0.8 })
    for (let i = 0; i < 4; i++) hit(kit, 'slipper', -15 + i, 0.32 + i * 0.19, { pan: 0.55 - 0.22 * i, room: 0.25 })
  },
  /** Only the bell: morning, a letter, somebody who does not come in yet. */
  doorbell: (kit: Kit) => void hit(kit, 'doorbell', -10, 0, { pan: 0.5, room: 0.4, spread: 0.8 }),
  /** They turn away and walk to the door. */
  leave(kit: Kit, { from = 3 }: { from?: number }) {
    relief(kit)
    hit(kit, 'swish', -12, 0, { pan: place(from) })
    for (let i = 0; i < 3; i++) hit(kit, 'slipper', -12 - i, 0.24 + i * 0.2, { pan: Math.min(0.8, place(from) + 0.15 * i), room: 0.25 })
  },
  /** The door closes behind them. */
  gone(kit: Kit) {
    relief(kit)
    for (let i = 0; i < 3; i++) hit(kit, 'slipper', -13 - 3 * i, i * 0.21, { pan: 0.5 + 0.12 * i, room: 0.3 })
    hit(kit, 'door', -6, 0.35, { pan: 0.6, room: 0.45, spread: 0.3 })
  },
  /** Somebody stays: a stool is pulled up to the wall, and a small tone says that they are at home here. */
  seat(kit: Kit, { i = 0 }: { i?: number }) {
    const pan = stoolAt(i)
    hit(kit, 'stool', -10, 0, { pan, room: 0.25, spread: 1.2 })
    hit(kit, 'swish', -20, 0.38, { pan, shift: -4 })
    tone(kit, 'ud', 0, -13, 0.5, { hard: 0.3, shift: -12, pan, seconds: 0.5, release: 0.3 })
    tone(kit, 'kanun', 4, -14, 0.56, { hard: 0.3, pan, seconds: 0.6, release: 0.3 })
  },
  /** They get up again. */
  stand(kit: Kit, { i = 0 }: { i?: number }) {
    const pan = stoolAt(i)
    hit(kit, 'swish', -18, 0, { pan })
    hit(kit, 'stool', -14, 0.12, { pan, room: 0.25, shift: 3 })
  },
  /** A regular is pressed to the cloth and becomes sharp. */
  focus(kit: Kit, { i = 0 }: { i?: number }) {
    const pan = stoolAt(i)
    hit(kit, 'swish', -17, 0, { pan, shift: 5, spread: 1 })
    hit(kit, 'slipper', -11, 0.12, { pan, shift: 2 })
    hit(kit, 'bell', -21, 0.12, { pan, shift: 7, room: 0.3 })
  },
  /** A soft spot is touched; `done` when it was the last touch it needed. */
  soft(kit: Kit, { done = true }: { done?: boolean }) {
    const phrase = done ? [2, 4, 7] : [2, 4]
    phrase.forEach((tile, i) => {
      const last = i === phrase.length - 1
      tone(kit, 'ney', tile, -8, i * 0.17, { pan: 0.1, seconds: last ? 0.8 : 0.17, release: last ? 0.35 : 0.05, room: 0.5, ...(i && { skip: 0.14, attack: 0.03 }) })
      tone(kit, 'ud', tile, -10, i * 0.17, { hard: 0.3, shift: -12, room: 0.35 })
    })
  },

  // The audience

  /** From a murmur (0) to a roar (1). */
  crowd(kit: Kit, { size = 0.5 }: { size?: number }) {
    hit(kit, size < 0.35 ? 'ooh' : size < 0.75 ? 'cheer' : 'bigcheer', -13 + 9 * size, between(kit.desk.random, 0, 0.05), { room: 0.45 })
  },
  /** People stop at the shop window, or (`n` below 0) go on. */
  onlookers(kit: Kit, { n = 1 }: { n?: number }) {
    const count = Math.min(4, Math.abs(n))
    for (let i = 0; i < count; i++) hit(kit, 'slipper', -13 - i, i * 0.11, { pan: n > 0 ? 0.8 - 0.12 * i : 0.4 + 0.12 * i, room: 0.35, spread: 1.5 })
    if (n > 0) hit(kit, 'ooh', -21, 0.1, { pan: 0.55, room: 0.5, shift: 2, seconds: 0.5, release: 0.4 })
  },
  applause(kit: Kit, { size = 0.6 }: { size?: number }) {
    hit(kit, 'applause', -11 + 6 * size, 0, { room: 0.4, spread: 0.8, pan: -0.15 })
    if (size > 0.7) hit(kit, 'applause', -13 + 6 * size, 0.18, { room: 0.5, shift: -1.5, pan: 0.35 })
  },
  /** One person claps, twice, and then notices that nobody else does. */
  clap(kit: Kit) {
    hit(kit, 'palm', -9, 0, { pan: 0.4, room: 0.7, spread: 0.4 })
    hit(kit, 'palm', -12, 0.42, { pan: 0.4, room: 0.7, spread: 0.4 })
    hit(kit, 'palm', -19, 0.98, { pan: 0.4, room: 0.7, spread: 0.4 })
  },

  // The landlord. `size` from 0 to 1.

  /** A whole biscuit is 1 and the loudest dry sound of the game: no room, nothing under it. */
  crunch(kit: Kit, { size = 1 }: { size?: number }) {
    if (size >= 0.9) {
      kit.desk.duck('music', 60, 1.4, 0.8)
      hit(kit, 'crunch', 6, 0, { pan: -0.35, room: 0, spread: 0.4 })
    } else hit(kit, 'munch', -15 + 14 * size, 0, { ...near, spread: 1.2, shift: 1 - size })
  },
  /** The biscuit breaks: crick. */
  snap: (kit: Kit, { size = 1 }: { size?: number }) => void hit(kit, 'crick', -14 + 7 * size, 0, { ...near, spread: 1 }),
  /** Put down softly, touched, or (1) shaken, with crumbs on it and nothing else. */
  plate(kit: Kit, { size = 0.4 }: { size?: number }) {
    if (size >= 0.9) hit(kit, 'crumbs', -8, 0, { ...near, spread: 0.8 })
    hit(kit, 'plate', (size >= 0.9 ? -24 : -18) + 9 * size, 0, { ...near, shift: size < 0.35 ? 3 : 0, spread: 0.8 })
  },
  keys(kit: Kit, { size = 0.6 }: { size?: number }) {
    hit(kit, 'keys', -17 + 8 * size, 0, { ...near, spread: 1 })
    if (size > 0.7) hit(kit, 'keys', -19 + 8 * size, 0.19, { ...near, shift: -2 })
  },
  /** A slip of paper (0.5), a page turned (0.6), the newspaper opened with both hands (1). Without `size`: any paper. */
  paper(kit: Kit, { size = 0.5 }: { size?: number }) {
    hit(kit, 'paper', -16 + 7 * size, 0, { spread: 1.5, shift: 2 - 4 * size })
    if (size > 0.8) hit(kit, 'paper', -12, 0.13, { spread: 1, shift: -5 })
  },
  /** All he ever says. */
  mm(kit: Kit, { size = 0.8 }: { size?: number }) {
    mumble(kit.desk, kit.music.tile, 'landlord', { length: 1, mood: size < 0.6 ? 'leaving' : 'curious' })
  },
}
