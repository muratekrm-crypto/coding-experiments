// The handshake, the last call, the sale: the loud end of a haggle, and the silence in the middle of it.
import { doublings, hit, tone, type Kit } from '../kit.ts'
import { shout, type Shout } from '../voices.ts'
import { relief } from './carpet.ts'

export const ends = {
  // The handshake

  meet(kit: Kit) {
    relief(kit)
    hit(kit, 'palm', -3, 0, { shift: -5, spread: 1 })
    hit(kit, 'dum', -5, 0.004, { hard: 1 })
    hit(kit, 'ooh', -19, 0.1, { room: 0.4 })
    kit.music.set('handshake', { rate: 1, tension: 0, now: true })
  },
  /** `n` counts from 1, `risk` is the chance that it breaks. The drummer hears both. */
  shake(kit: Kit, { n, risk = 0 }: { n: number; risk?: number }) {
    const calm = risk > 0 ? 0 : 3
    hit(kit, 'palm', -7 - calm, 0, { shift: -4 + Math.min(4, 0.3 * n), spread: 1.5 })
    hit(kit, 'dum', -6 - calm, 0.003, { hard: 1, spread: 1 })
    if (risk > 0) hit(kit, 'tek', -7, 0.09, { hard: 1 })
    kit.music.set('handshake', { rate: Math.min(2, 1 + 0.085 * n), tension: Math.min(1, risk * 1.2 + 0.03 * n), now: true })
  },
  /** It holds: the clasp gets tighter, and the gain is a tone higher than the last one. */
  hold(kit: Kit, { n = 1, risky = true }: { n?: number; risky?: boolean }) {
    const tile = Math.min(9, n)
    tone(kit, 'kanun', tile, risky ? -9 : -14, 0.02, { hard: 0.9, seconds: 0.3, release: 0.2 })
    if (!risky) return
    hit(kit, 'creak', -14, 0, { shift: 5, spread: 1 })
    tone(kit, 'kanun', tile + 2, -10, 0.09, { hard: 0.9, seconds: 0.4, release: 0.2 })
    hit(kit, 'palm', -13, 0.01, { shift: -7 })
  },
  break(kit: Kit) {
    kit.music.stop('dead')
    hit(kit, 'snap', 0, 0, { room: 0.35 })
    hit(kit, 'slap', -3, 0, { room: 0.3 })
    hit(kit, 'ooh', -13, 0.22, { room: 0.45, shift: -2 })
  },
  /** The hands slide apart, one finger after the other, and the last one takes its time. */
  fingers(kit: Kit, { seconds = 1.1 }: { seconds?: number }) {
    ;[0, 0.24, 0.43, 0.6, 1].forEach((x, i) => hit(kit, 'slip', -11 - (i === 4 ? 0 : 1.2 * i), x * seconds, { shift: 1.6 * i - 2, spread: 0.5, room: 0.25, pan: 0.05 * i }))
  },
  /** It would have broken, but somebody holds on with both hands. */
  saved(kit: Kit) {
    hit(kit, 'slip', -9, 0, { spread: 0.5 })
    hit(kit, 'slip', -11, 0.11, { shift: 2 })
    hit(kit, 'palm', -4, 0.27, { shift: -6 })
    hit(kit, 'dum', -5, 0.273, { hard: 1 })
    hit(kit, 'creak', -13, 0.3, { shift: 3 })
    ;[2, 4].forEach((tile, i) => tone(kit, 'kanun', tile, -10, 0.36 + 0.09 * i, { hard: 0.9, seconds: 0.4 }))
  },

  // The last call

  /** Everything stops. One held breath. */
  lastcall(kit: Kit) {
    relief(kit)
    kit.music.stop('dead')
    hit(kit, 'gasp', -9, 0.12, { room: 0.5, spread: 0.3 })
  },
  /** Over the counter and out into the street. What comes back is the street, twice, and then nothing. */
  shout(kit: Kit, { way = 'full', who = 'rifat' }: { way?: Shout; who?: string }) {
    kit.music.stop('dead')
    hit(kit, 'palm', -18, 0, { shift: -6, pan: -0.45 })
    shout(kit.desk, who, way)
  },
  /** The dark figure turns round. For `half` a little too quickly, with one bent string; else colour comes back into it. */
  turn(kit: Kit, { half = false }: { half?: boolean }) {
    hit(kit, 'swish', -9, 0, { pan: 0.55, room: 0.35, shift: half ? 4 : 0 })
    hit(kit, 'slipper', -12, half ? 0.12 : 0.24, { pan: 0.5, room: 0.3 })
    if (half) {
      const bent = tone(kit, 'violin', 4, -11, 0.26, { seconds: 0.6, release: 0.3, room: 0.4, shift: -12 })
      bent?.source.playbackRate.linearRampToValueAtTime(bent.rate, bent.start + 0.3)
      bent?.source.playbackRate.linearRampToValueAtTime(bent.rate * 0.84, bent.start + 0.62)
      return
    }
    ;[0, 2, 4, 7].forEach((tile, i) => tone(kit, 'ney', tile, -15 + 2 * i, 0.14 + i * 0.13, { pan: 0.5 - 0.15 * i, room: 0.5, seconds: i === 3 ? 0.6 : 0.13, release: 0.12, ...(i && { skip: 0.14, attack: 0.03 }) }))
  },
  /** A trick is turned over. In a handshake just that; everything on one card if `good` is said. */
  flip(kit: Kit, { good }: { good?: boolean }) {
    if (good === undefined) {
      hit(kit, 'slide', -14, 0, { shift: 1 })
      hit(kit, 'put', -11, 0.07, { shift: 1 })
      return
    }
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
  /** Ninety-nine tricks later they have to sit down. */
  dizzy(kit: Kit) {
    const whirl = tone(kit, 'violin', 5, -12, 0, { seconds: 1.1, release: 0.3, room: 0.45 })
    for (let i = 1; i <= 12; i++) whirl?.source.playbackRate.linearRampToValueAtTime(whirl.rate * 2 ** (((i % 2 ? 1.4 : -1.4) - i * 0.8) / 12), whirl.start + i * 0.1)
    ;[7, 5, 6, 4, 5, 3, 1].forEach((tile, i) => tone(kit, 'kanun', tile, -15, i * 0.12, { hard: 0.3, pan: 0.5 * Math.sin(i * 1.7), seconds: 0.3 }))
    hit(kit, 'stool', -9, 0.95, { spread: 1 })
  },

  // The sale

  /** Stamp, till, and a cheer that grows with how many times its worth they paid. */
  sold(kit: Kit, { x = 1 }: { x?: number }) {
    relief(kit)
    const size = Math.min(6, doublings(x))
    kit.music.stop('dead')
    hit(kit, 'stamp', 0, 0, { room: 0.25, spread: 0.3 })
    hit(kit, 'davul', -8 + size, 0.002, { hard: size > 2 ? 1 : 0.5, room: 0.3 })
    hit(kit, 'till', -4, 0.24, { spread: 0.1, pan: -0.25 })
    if (size >= 2) hit(kit, size < 4 ? 'coins' : 'hoard', -8, 0.42, { pan: -0.2 })
    ;[0, 2, 4, 7, 9].slice(0, 2 + Math.round(size / 2)).forEach((tile, i) => tone(kit, 'kanun', tile, -9, 0.5 + 0.075 * i, { hard: 0.9, room: 0.35 }))
    if (size >= 1) hit(kit, size < 3.3 ? 'cheer' : 'bigcheer', -10 + 1.3 * size, 0.55, { room: 0.45 })
  },
  /** One of the best three sales of a run: the whole band stands up for one bar of the tune, and lands. `rank` 1 is the best. */
  record(kit: Kit, { rank = 1 }: { rank?: number }) {
    const step = Math.min(0.2, kit.music.step())
    const loud = 1.5 * (3 - Math.min(3, rank))
    for (const [at, tile, long] of [[0, 4, 1], [2, 4, 1], [3, 3, 1], [4, 2, 1], [5, 3, 1], [6, 4, 2.5], [9, 7, 5]] as const) {
      const how = { hard: 0.9, room: 0.3, seconds: long * step * 0.9, release: 0.2 }
      tone(kit, 'kanun', tile, -12 + loud, at * step, { ...how, pan: 0.3 })
      tone(kit, 'violin', tile, -13 + loud, at * step, { ...how, room: 0.4, pan: -0.25 })
      tone(kit, 'ud', tile, -12 + loud, at * step, { ...how, shift: -12, pan: -0.1 })
      if (at === 0 || at === 6 || at === 9) hit(kit, 'davul', -10 + loud + (at === 9 ? 2 : 0), at * step, { hard: 1, room: 0.3 })
      else hit(kit, 'dum', -14 + loud, at * step, { hard: 1 })
    }
    hit(kit, 'zil', -19 + loud, 9 * step, { room: 0.4, pan: 0.4 })
    hit(kit, 'applause', -12 + loud, 9 * step + 0.06, { room: 0.4, pan: -0.1 })
    if (rank === 1) hit(kit, 'bigcheer', -9, 9 * step + 0.1, { room: 0.45, pan: 0.15 })
  },
}
