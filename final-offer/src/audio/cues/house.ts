// The theatre itself: buttons, curtains, shutters and the lamp.
import { hit, tone, type Kit } from '../kit.ts'

export const house = {
  button(kit: Kit) {
    hit(kit, 'touch', -11, 0, { shift: -3, spread: 0.8 })
    hit(kit, 'knock', -16, 0.006, { shift: 5 })
  },
  curtain(kit: Kit, { open = true }: { open?: boolean }) {
    hit(kit, 'curtain', -10, 0, { room: 0.3, shift: open ? 0 : -2 })
    hit(kit, 'davul', -14, open ? 1.05 : 0.95, { hard: 0.5, room: 0.4 })
  },
  /** A shop closes for good. Far away, and somebody has to do it. */
  shutter(kit: Kit) {
    hit(kit, 'shutter', -4, 0, { room: 0.5, pan: 0.3, spread: 0.6 })
    hit(kit, 'latch', -20, 1.3, { room: 0.5, pan: 0.3, shift: -5 })
  },
  /** The lamp behind the cloth: a match, and it takes. Out: one breath. */
  lamp(kit: Kit, { on = true }: { on?: boolean }) {
    if (on) hit(kit, 'match', -13, 0, { room: 0.35, spread: 0.6 })
    else hit(kit, 'flare', -17, 0, { room: 0.4, shift: -7, seconds: 0.25, release: 0.3 })
  },
  /** The lamp flares up after a long chain. */
  flare: (kit: Kit) => void hit(kit, 'flare', -6, 0, { room: 0.35, spread: 1 }),
  /** The run is over: no shop any more, or the whole week is done. */
  end(kit: Kit, { why = 'shop' }: { why?: 'shop' | 'week' }) {
    kit.music.stop(why === 'shop' ? 'fade' : 'bar')
    if (why === 'shop') {
      hit(kit, 'shutter', -7, 0, { room: 0.5 })
      tone(kit, 'ud', 0, -12, 1.35, { hard: 0.3, shift: -24, room: 0.5, seconds: 1.2, release: 0.6 })
      return
    }
    ;[0, 2, 4, 7].forEach((tile, i) => {
      tone(kit, 'kanun', tile, -9, i * 0.13, { hard: 0.9, room: 0.35, seconds: i === 3 ? 1 : 0.2, release: 0.4 })
      tone(kit, 'violin', tile, -11, i * 0.13, { room: 0.4, pan: -0.2, seconds: i === 3 ? 0.9 : 0.11, release: 0.3 })
    })
    hit(kit, 'davul', -5, 0.39, { hard: 1, room: 0.35 })
    hit(kit, 'applause', -9, 0.45, { room: 0.4 })
    hit(kit, 'bigcheer', -9, 0.5, { room: 0.45 })
  },
}
