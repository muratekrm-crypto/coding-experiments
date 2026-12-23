import type { KeeperDef } from '../core/index.ts'

/** The fifth homecoming of a day is the lucky one. */
const LAMPS = 5

export const keepers: KeeperDef[] = [
  {
    id: 'rifat', name: 'Rıfat', shop: 'Lamps', signature: 'come',
    text: 'Every homecoming lights a lamp. The fifth lamp of a day pays ×2 on that homecoming, and they all go out.',
    deck: ['special', 'special', 'special', 'special', 'silly', 'silly', 'tea', 'tea', 'tea', 'sit', 'loss', 'come'],
    rule: {
      morning(w) { w.keep.lamps = 0 },
      home(h) {
        const lit = (h.keep.lamps ?? 0) + 1
        h.keep.lamps = lit % LAMPS
        if (lit < LAMPS) return
        h.acts()
        h.mul(2)
      },
    },
  },
]
