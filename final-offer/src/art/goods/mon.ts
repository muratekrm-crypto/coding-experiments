import { curve, limb, loop, oval } from '../path.ts'
import type { Dye, GoodsArt, Sheet } from '../types.ts'

const brass: Dye = ['#ffcf3f', '#c8720f']

const lamp: Sheet[] = [
  // handle: a curl that ends in a leaf
  { d: limb([[-34, -58, 4], [-56, -78, 5], [-80, -74, 5.4], [-82, -50, 5], [-62, -40, 4.4], [-55, -52, 3.4]]), dye: brass, ink: 3.4 },
  { d: loop('-60,-76! -66,-94 -82,-104! -84,-88 -74,-74!'), dye: 'leaf', ink: 3, lines: [{ d: curve('-66,-78 -73,-88 -79,-98'), w: 1.6 }] },
  // foot and tray
  { d: loop('-34,0! 34,0! 32,-9 14,-14 8,-24 9,-36! -9,-36! -8,-24 -14,-14 -32,-9'), dye: brass, rows: [{ d: curve('-25,-6 0,-7 25,-6'), gap: 8.3, r: 1.9 }] },
  { d: loop('-43,-36! -20,-33 20,-33 43,-36! 36,-26 14,-21 -14,-21 -36,-26'), dye: 'turquoise', ink: 3.4, rows: [{ d: curve('-30,-29.5 0,-26.5 30,-29.5'), gap: 8, r: 1.9, shape: 'diamond' }] },
  // spout and flame
  { d: loop('76,-86 70,-100 77,-114 80,-132! 92,-116 98,-102 92,-88 84,-83'), dye: ['#ffd23a', '#e2521e'], ink: 3, edge: 0.6, holes: [{ x: 84, y: -98, r: 5.4, shape: 'drop' }] },
  { d: loop('16,-46! 40,-46 56,-58 68,-78 74,-89! 96,-87! 90,-70 74,-48 50,-32 20,-30!'), dye: brass, lines: [{ d: curve('70,-80 82,-77 92,-79'), w: 2 }], rows: [{ d: curve('30,-39 50,-44 66,-58 76,-72'), gap: 8.6, r: [3, 2.4, 1.8] }] },
  // belly, full of light
  {
    d: loop('-46,-56 -38,-76 -20,-84! 20,-84! 38,-76 46,-58 38,-43 18,-36 -18,-36 -38,-43'),
    dye: brass,
    rows: [
      { d: curve('-36,-59 0,-54 36,-59'), gap: 10.6, r: [3.2, 4.6, 3.2], shape: 'drop' },
      { d: curve('-32,-48 0,-43 32,-48'), gap: 9.6, r: 2.3 },
      { d: curve('-30,-72 0,-68 30,-72'), gap: 8.8, r: 1.9 },
    ],
  },
  // lid
  { d: loop('-26,-83! -20,-94 -8,-99 -5,-108! 5,-108! 8,-99 20,-94 26,-83! 0,-79'), dye: 'madder', ink: 3.4, rows: [{ d: curve('-15,-90 0,-88 15,-90'), gap: 7.6, r: 2, shape: 'diamond' }] },
  { d: oval(0, -114, 6.4), dye: brass, ink: 3 },
  // the chain that keeps lid and handle together
  ...[[-10, -117], [-19, -114], [-28, -109], [-37, -102], [-45, -94], [-52, -86]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 3.6), dye: 'saffron', ink: 2, holes: [{ x: x!, y: y!, r: 1.2 }] })),
]

export const goodsArt: GoodsArt[] = [{ id: 'lamp', art: lamp }]
