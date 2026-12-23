// Tricks: picked up, played, swallowed, blown away. They come all the time, so they are quiet and never the same twice.
import { hit, tone, type Kit } from '../kit.ts'
import { pick } from '../random.ts'

type Edge = 'price' | 'charm' | 'scheme'

/** What a slide does in front of the lamp: madder slaps on the table, turquoise is poured, violet rattles in a closed hand. */
const slides: Record<Edge, (kit: Kit, quiet: number) => void> = {
  price(kit, quiet) {
    hit(kit, 'slap', -8 - quiet, 0.012, { spread: 1.5 })
    hit(kit, 'dum', -15 - quiet, 0.014, { hard: 0.4, shift: 3, spread: 1 })
  },
  charm(kit, quiet) {
    hit(kit, 'trickle', -9 - quiet, 0.012, { spread: 1.5 })
    const [low, high] = pick(kit.desk.random, [[0, 4], [2, 4], [3, 7], [4, 7]] as const)
    tone(kit, 'kanun', low, -20 - quiet, 0.03, { hard: 0.3, seconds: 0.5, release: 0.4 })
    tone(kit, 'kanun', high, -21 - quiet, 0.11, { hard: 0.3, seconds: 0.5, release: 0.4 })
  },
  scheme(kit, quiet) {
    hit(kit, 'rattle', -9 - quiet, 0.008, { spread: 2 })
    hit(kit, 'tassel', -19 - quiet, 0.06, { shift: -3 })
  },
}

export const hand = {
  hover: (kit: Kit) => void hit(kit, 'touch', -16, 0, { spread: 2 }),
  pick: (kit: Kit) => void hit(kit, 'lift', -11, 0, { spread: 1.5 }),
  /** `also`: the second colour of a trick that has two. */
  play(kit: Kit, { edge, also }: { edge: Edge; also?: Edge }) {
    hit(kit, 'put', -8, 0, { spread: 1.2 })
    slides[edge](kit, 0)
    if (also && also !== edge) slides[also](kit, 4)
  },
  /** A trick happens again: the lens clicks round once more, each time a tone higher. The first time needs no sound of its own. */
  again(kit: Kit, { n = 2 }: { n?: number }) {
    hit(kit, 'latch', -20, 0, { shift: 7, spread: 1 })
    const from = Math.min(6, n - 1)
    tone(kit, 'kanun', from, -14, 0.03, { hard: 0.3, seconds: 0.2 })
    tone(kit, 'kanun', from + 2, -13, 0.1, { hard: 0.3, seconds: 0.4 })
  },
  /** Somebody has struck the trick down: a dead string and a flat hand. */
  struck(kit: Kit) {
    hit(kit, 'put', -7, 0, { shift: -5 })
    tone(kit, 'ud', 1, -9, 0.004, { hard: 0.9, shift: -24, seconds: 0.05, release: 0.03 })
    hit(kit, 'slide', -15, 0.07, { shift: -6 })
  },
  /** Not now, later: tucked away under the edge of the counter. */
  kept(kit: Kit) {
    hit(kit, 'slide', -13, 0, { shift: -2 })
    hit(kit, 'touch', -13, 0.12, { shift: -5 })
  },
  draw(kit: Kit, { n = 1 }: { n?: number }) {
    for (let i = 0; i < Math.min(8, n); i++) {
      hit(kit, 'slide', -12, i * 0.075, { spread: 1.5, pan: 0.3 - 0.12 * i })
      hit(kit, 'put', -16, i * 0.075 + 0.09, { spread: 2, shift: 3, pan: 0.2 - 0.12 * i })
    }
  },
  shuffle: (kit: Kit) => void hit(kit, 'shuffle', -7, 0, { pan: 0.3 }),
  /** One word less, and a glass of water. Up in the arches a pigeon has seen it, but only now and then. */
  swallow(kit: Kit) {
    hit(kit, 'gulp', -7, 0, { pan: -0.3, spread: 1.2 })
    hit(kit, 'slide', -19, 0.05, { shift: -4 })
    if (kit.desk.random() < 0.18) hit(kit, 'coo', -19, 0.55, { pan: 0.35, room: 0.8, spread: 1 })
  },
  /** A trick moves without being played. */
  card(kit: Kit, { to = 'discard' }: { to?: 'hand' | 'pile' | 'discard' | 'gone' | 'pocket' }) {
    if (to === 'gone') {
      hit(kit, 'tear', -13, 0, { shift: 2 })
      hit(kit, 'flare', -17, 0.12, { shift: 5 })
    } else if (to === 'pocket') {
      hit(kit, 'tassel', -14, 0, { shift: -5, pan: 0.2 })
      hit(kit, 'lift', -13, 0.09, { pan: 0.25 })
    } else {
      hit(kit, 'slide', -13, 0, { spread: 1.5, pan: 0.2 })
      hit(kit, 'put', -16, 0.09, { spread: 2, shift: to === 'hand' ? 3 : -2, pan: to === 'hand' ? 0 : 0.35 })
    }
  },
  /** A trick is worth more from now on. */
  grow(kit: Kit, { n = 1 }: { n?: number }) {
    const from = Math.min(5, n)
    tone(kit, 'kanun', from, -14, 0, { hard: 0.3, seconds: 0.12 })
    tone(kit, 'kanun', from + 1, -13, 0.065, { hard: 0.3, seconds: 0.12 })
    tone(kit, 'kanun', from + 3, -12, 0.13, { hard: 0.3, seconds: 0.45 })
  },
  /** The top of the pile, fanned out. */
  look(kit: Kit, { n = 3 }: { n?: number }) {
    for (let i = 0; i < Math.min(6, n); i++) hit(kit, 'lift', -14 + 0.5 * i, i * 0.06, { spread: 1, shift: i, pan: 0.35 - 0.08 * i })
  },
  /** The wind has read your tricks and takes one along. */
  draught(kit: Kit) {
    hit(kit, 'gust', -9, 0, { pan: 0.3, room: 0.3 })
    hit(kit, 'slide', -15, 0.32, { pan: 0.45, shift: 2 })
    hit(kit, 'slide', -19, 0.47, { pan: 0.75, shift: 4 })
  },
  /** The numbers in the hand turn over to their new values, all at once. */
  numbers(kit: Kit, { n = 5 }: { n?: number }) {
    for (let i = 0; i < Math.min(5, n) * 2; i++) hit(kit, i % 2 ? 'touch' : 'bead', -20 + 0.5 * i, i * 0.032, { shift: -4 + 1.1 * i, spread: 0.4, pan: -0.4 + 0.08 * i })
  },
}
