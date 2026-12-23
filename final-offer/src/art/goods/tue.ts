import { placed } from '../art.ts'
import { hand } from '../hands.ts'
import { curve, limb, loop, oval, poly } from '../path.ts'
import { brass, hoop, rod, silver } from '../props.ts'
import type { Dye, GoodsArt, Sheet } from '../types.ts'

// ---- somebody in there waves once more

const glass: Dye = ['#eefcff', '#86c6dd']

const mirror: Sheet[] = [
  rod('walnut', [[-39, -68, 3.6], [-41, -40, 4.4], [-39, -8, 5]], 3.2),
  rod('walnut', [[39, -68, 3.6], [41, -40, 4.4], [39, -8, 5]], 3.2),
  { d: loop('-52,0! -48,-11 -36,-17 -18,-15 0,-19 18,-15 36,-17 48,-11 52,0! 36,0! 30,-6 -30,-6 -36,0!'), dye: 'walnut', rows: [{ d: curve('-37,-10 -18,-10 0,-13 18,-10 37,-10'), gap: 9.4, r: 2, shape: 'diamond' }] },
  {
    d: oval(0, -68, 27, 43), dye: glass, ink: 2.6, edge: 0.4,
    patches: [{ d: loop('-13,-54! 9,-56! 16,-18! -22,-18!'), dye: 'violet' }, { d: loop('-14,-59! 10,-61! 11,-52! -14,-50!'), dye: 'bone' }],
    lines: [{ d: curve('-20,-70 -17,-87 -8,-99'), w: 2.4, colour: '#ffffff' }],
  },
  ...placed(hand('spread', { skin: 'skin3' }), { x: -2, y: -57, turn: -82, size: 0.42 }),
  { ...hoop('madder', 0, -68, 34, 50, 8, 3.6), rows: [{ d: oval(0, -68, 30, 46), gap: 10, r: 2, shape: ['round', 'diamond'] }] },
  { d: loop('-16,-115! -20,-125 -8,-125 0,-134! 8,-125 20,-125 16,-115! 0,-119'), dye: brass, ink: 3.2, holes: [{ x: 0, y: -123, r: 3, shape: 'drop' }] },
  ...[-1, 1].map((side): Sheet => ({ d: oval(side * 38, -70, 5.6), dye: brass, ink: 3, holes: [{ x: side * 38, y: -70, r: 1.5 }] })),
]

// ---- six o'clock, whatever you do

const bellOf = (side: 1 | -1): Sheet[] => placed([
  rod('walnut', [[0, 8, 3], [0, -8, 3]]),
  { d: loop('-19,-6! -17,-19 0,-27 17,-19 19,-6! 0,-3'), dye: brass, ink: 3.6, rows: [{ d: curve('-12,-11 0,-9 12,-11'), gap: 8, r: 2, shape: 'drop' }] },
], { x: side * 25, y: -80, turn: side * 28 })

const clock: Sheet[] = [
  ...[-1, 1].map((side) => rod('walnut', [[side * 22, -14, 5], [side * 32, -1, 4]], 3.4)),
  ...bellOf(-1), ...bellOf(1),
  // what used to keep it going
  { d: limb([[34, -34, 1.7], [50, -44, 1.7], [47, -30, 1.7], [58, -28, 1.7], [66, -42, 1.7], [63, -26, 1.7], [73, -22, 1.7], [82, -36, 1.7]]), dye: silver, ink: 2.4 },
  { d: oval(0, -46, 42), dye: 'madder', rows: [{ d: oval(0, -46, 36.4), gap: 9.5, r: 1.9 }] },
  {
    d: oval(0, -46, 30), dye: ['#fffaf0', '#f3d9a6'], ink: 3, edge: 0.5,
    patches: [{ d: oval(0, -70, 5.6), dye: brass, ink: 2 }, { d: oval(0, -22, 5.6), dye: brass, ink: 2 }],
    lines: [30, 60, 90, 120, 150, 210, 240, 270, 300, 330].map((a) => {
      const x = Math.sin((a * Math.PI) / 180), y = Math.cos((a * Math.PI) / 180), from = a % 90 ? 24 : 21
      return { d: `M${x * from},${-46 - y * from}L${x * 27},${-46 - y * 27}`, w: 2.4, taper: 'none' as const }
    }),
  },
  { d: loop('-2.4,-46! -2,-62 0,-68! 2,-62 2.4,-46!'), dye: 'ink', ink: 1.6 },
  { d: loop('-3.4,-46! -5,-34 0,-27! 5,-34 3.4,-46!'), dye: 'ink', ink: 1.6 },
  { d: oval(0, -46, 5), dye: 'turquoise', ink: 2.4 },
  // a plaster, applied with love
  ...placed({ d: loop('-12,-4! 12,-4! 13,0 12,4! -12,4! -13,0'), dye: 'rose', ink: 2.4, holes: [{ x: -2, y: 0, r: 1.1 }, { x: 2, y: 0, r: 1.1 }] }, { x: 30, y: -70, turn: 46 }),
  // the hammer between the bells
  rod('walnut', [[0, -84, 2.4], [0, -98, 2.4]]), { d: oval(0, -101, 6), dye: 'indigo', ink: 3 },
]

// ---- the only rain in the bazaar falls under it

const drop = (x: number, y: number, size = 1): Sheet => ({ d: loop(`${x},${y - 8 * size}! ${x + 4 * size},${y} ${x},${y + 4 * size} ${x - 4 * size},${y}`), dye: 'turquoise', ink: 2.2 })

const umbrella: Sheet[] = [
  { d: loop('-34,-2 -20,-7 4,-6 30,-8 44,-2 30,3 0,2 -24,3'), dye: 'turquoise', ink: 3, lines: [{ d: curve('-14,-2 2,-3 16,-1'), w: 1.6 }] },
  rod('walnut', [[0, -70, 3], [0, -34, 3], [1, -14, 3.6], [10, -5, 4], [19, -12, 4], [19, -19, 3.4]], 3),
  drop(-40, -42), drop(-22, -26, 1.1), drop(-19, -52, 0.9), drop(36, -30), drop(18, -46, 1.1), drop(44, -52, 0.9),
  {
    d: loop('-66,-58! -60,-88 -34,-108 0,-112 34,-108 60,-88 66,-58! 55,-66 44,-58! 22,-68 0,-58! -22,-68 -44,-58! -55,-66'),
    dye: 'indigo',
    patches: [
      { d: loop('0,-112! -34,-96 -44,-58! -22,-68 0,-58! -14,-88'), dye: 'saffron' },
      { d: loop('0,-112! 34,-100 44,-58! 55,-66 70,-56! 64,-90 38,-108'), dye: 'saffron' },
      { d: poly('-6,-93 9,-96 12,-81 -3,-78'), dye: 'madder', ink: 2 },
    ],
    lines: [{ d: 'M-8,-89L-3,-90M-6,-82L-1,-83M7,-91L12,-92M8,-84L14,-85', w: 1.6 }],
    rows: [{ d: curve('-58,-72 -52,-76 -46,-70'), gap: 7, r: 2, shape: 'drop' }, { d: curve('-36,-72 -22,-79 -7,-71'), gap: 8, r: 2.2, shape: 'drop' }, { d: curve('6,-69 21,-77 38,-69'), gap: 8, r: 2.2, shape: 'drop' }, { d: curve('48,-69 54,-75 60,-70'), gap: 7, r: 2, shape: 'drop' }],
  },
  { d: loop('-3,-110! 0,-124! 3,-110!'), dye: brass, ink: 2.8 },
]

// ---- keep your nose out of it

const spice: Sheet[] = [
  // the heap, and the scoop that will not come out again
  { d: loop('-42,-64! -26,-84 -8,-102 2,-108 12,-100 28,-82 42,-64! 0,-58'), dye: ['#ff9a1f', '#d9401c'], rows: [{ d: curve('-25,-73 0,-68 25,-73'), gap: 10, r: 2 }, { d: curve('-14,-86 0,-82 15,-86'), gap: 9.4, r: 1.7 }], holes: [{ x: 2, y: -97, r: 1.6 }] },
  ...placed([rod('walnut', [[0, -12, 3.4], [0, -36, 4.4]], 3), { d: loop('-10,-16! 10,-16! 11,2 8,10! -8,10! -11,2'), dye: silver, ink: 3 }], { x: 24, y: -84, turn: 36 }),
  {
    d: loop('-40,-58! -52,-40 -54,-18 -46,0! -20,-2 4,0 28,-2 46,0! 54,-18 52,-40 40,-58!'), dye: ['#f0c98a', '#b9783f'],
    patches: [{ d: loop('-60,-22! 0,-14 60,-22! 60,-9! 0,-3 -60,-9!'), dye: 'turquoise' }],
    lines: [{ d: curve('-34,-52 -40,-42 -42,-32'), w: 2 }, { d: curve('32,-52 40,-40 42,-30'), w: 2 }],
    rows: [{ d: curve('-44,-14 0,-8 44,-14'), gap: 9.6, r: 2.4, shape: 'diamond' }],
  },
  { d: loop('-48,-68! -24,-62 0,-60 24,-62 48,-68! 50,-58 46,-51! 20,-47 -20,-47 -46,-51! -50,-58'), dye: 'leaf', ink: 3.6, rows: [{ d: curve('-39,-58 0,-53 39,-58'), gap: 8.8, r: 2 }] },
  // the label: a nose, and what becomes of it
  rod('walnut', [[-14, -52, 1.4], [-10, -45, 1.4]], 2),
  {
    d: loop('-28,-47! 22,-49! 33,-32 24,-14! -28,-12!'), dye: ['#fffaf0', '#f3d9a6'], ink: 3, edge: 0.4,
    patches: [{ d: loop('-32,-50! -14,-50! -11,-39 -2,-31 4,-25 0,-19 -9,-19! -12,-8! -32,-8!'), dye: 'skin2', ink: 2.8 }, { d: oval(-7, -23, 2.6, 1.8), dye: 'ink', ink: 0 }],
    lines: [{ d: 'M9,-28L17,-34M10,-23L22,-24M9,-18L17,-16', w: 2.8 }],
  },
]

// ---- three tunes, one dancer

const tutu: Sheet[] = [
  rod('skin2', [[2, 0, 3], [0, -14, 3.6], [2, -24, 4]], 2.6),
  rod('skin2', [[4, -24, 4], [18, -28, 3.4], [33, -38, 2.4]], 2.6),
  rod('skin2', [[-6, -40, 3], [-16, -50, 2.6], [-8, -62, 2.4]], 2.4),
  rod('skin2', [[6, -40, 3], [18, -46, 2.6], [30, -44, 2.2]], 2.4),
  { d: loop('-9,-44! 8,-44! 13,-34 9,-24! -8,-24! -13,-34'), dye: 'indigo', ink: 3, holes: [{ x: 0, y: -36, r: 1.6 }] },
  { d: loop('-23,-25! -12,-32 8,-32 22,-29! 18,-22 9,-24 2,-19 -6,-23 -15,-18!'), dye: 'rose', ink: 2.8 },
  { d: oval(1, -53, 9.6, 9), dye: 'skin2', ink: 3, lines: [{ d: curve('2,-56 4.5,-58 7,-56'), w: 1.6 }] },
  { d: loop('0,-51! 8,-54 14,-50 20,-53! 17,-45 9,-46 3,-46 -4,-44!'), dye: 'ink', ink: 1.6 },
  { d: loop('-9,-59! -13,-72! -5,-66! 1,-76! 7,-66! 14,-72! 10,-59! 0,-62'), dye: brass, ink: 2.6, holes: [{ x: 1, y: -65.5, r: 1.8 }] },
]

const musicbox: Sheet[] = [
  { d: loop('-48,-40! -76,-76! -28,-88! -6,-40!'), dye: 'violet', patches: [{ d: loop('-41,-42! -65,-73! -33,-81! -14,-42!'), dye: glass, ink: 2.4 }] },
  ...placed(tutu, { x: 18, y: -42, size: 1.22 }),
  rod('walnut', [[46, -22, 3], [62, -22, 3], [66, -34, 3], [72, -36, 3]], 3), { d: oval(75, -37, 6), dye: 'leaf', ink: 3 },
  { d: loop('-48,-36! 48,-36! 52,-5! -52,-5!'), dye: 'turquoise', rows: [{ d: 'M-39,-29L39,-29', gap: 9.8, r: 1.6 }], patches: [[-30, 'madder'], [0, 'turquoise'], [30, 'violet']].map(([x, dye]) => ({ d: oval(x as number, -16, 10, 8.6), dye: dye as Dye })), holes: [{ x: -30, y: -16, r: 5 }, { x: 0, y: -16, r: 6.6, shape: 'diamond' }, { x: 30, y: -16, r: 6.4, shape: 'star' }] },
  { d: loop('-54,-45! 54,-45! 52,-35! -52,-35!'), dye: brass, ink: 3.4, rows: [{ d: 'M-44,-40L44,-40', gap: 8.8, r: 1.6 }] },
  { d: loop('-58,-8! 58,-8! 54,0! -54,0!'), dye: brass, ink: 3.4 },
]

// ---- on the nose they were made for

const lens = (x: number, r: number): Sheet[] => [
  { d: oval(x, -62, r), dye: glass, ink: 2.4, edge: 0.4, lines: [{ d: curve(`${x - r * 0.5},-58 ${x - r * 0.4},${-62 - r * 0.4} ${x},${-62 - r * 0.58}`), w: 2.6, colour: '#ffffff' }] },
  { ...hoop('madder', x, -62, r + 6, r + 6, 7, 3.4), rows: [{ d: oval(x, -62, r + 2.6), gap: 9, r: 1.6 }] },
]

const glasses: Sheet[] = [
  { d: loop('-30,0! -26,-9 -8,-13 8,-13 26,-9 30,0!'), dye: 'leaf', rows: [{ d: curve('-20,-5 0,-7 20,-5'), gap: 8, r: 1.8, shape: 'diamond' }] },
  // the nose
  { d: loop('-9,-84 0,-89 9,-84 11,-60 14,-42 25,-32 24,-20 13,-16 6,-11 -6,-11 -13,-16 -24,-20 -25,-32 -14,-42 -11,-60'), dye: 'copper', lines: [{ d: curve('-17,-24 -17,-32 -12,-36'), w: 2 }, { d: curve('17,-24 17,-32 12,-36'), w: 2 }], patches: [{ d: oval(-9, -18, 4.4, 3), dye: 'ink', ink: 0 }, { d: oval(9, -18, 4.4, 3), dye: 'ink', ink: 0 }] },
  // the wires go round ears that are not there
  rod(brass, [[-60, -64, 2.2], [-72, -70, 2.2], [-79, -60, 2.2], [-77, -46, 2.6]], 2.6),
  rod(brass, [[56, -64, 2.2], [69, -70, 2.2], [76, -60, 2.2], [74, -46, 2.6]], 2.6),
  ...lens(-35, 21), ...lens(33, 17),
  rod(brass, [[-10, -66, 2.6], [0, -73, 3], [11, -66, 2.6]], 3),
  // mended
  ...placed({ d: loop('-7,-6! 7,-6! 8,0 7,6! -7,6! -8,0'), dye: 'bone', ink: 2.4, lines: [{ d: 'M-2.4,-6L-2.4,6M2.4,-6L2.4,6', w: 1.4 }] }, { x: 0, y: -72, turn: -8 }),
]

// ---- he has only gone out for a moment

const rook: Sheet = { d: loop('-13,0! -10,-8 -7,-14 -8,-32! -13,-35! -13,-48! -7,-48! -7,-43! -3,-43! -3,-48! 3,-48! 3,-43! 7,-43! 7,-48! 13,-48! 13,-35! 8,-32! 7,-14 10,-8 13,0!'), dye: 'indigo', ink: 3.4, holes: [{ x: 0, y: -22, r: 3, shape: 'drop' }] }
const queen: Sheet[] = [
  { d: loop('-15,0! -13,-8 -6,-14 -5,-42! 5,-42! 6,-14 13,-8 15,0!'), dye: 'madder', ink: 3.4, rows: [{ d: 'M0,-34L0,-12', gap: 7.4, r: [1.6, 2.4] }] },
  { d: loop('-9,-41! -14,-61! -7,-54! 0,-65! 7,-54! 14,-61! 9,-41!'), dye: 'madder', ink: 3.2, holes: [{ x: 0, y: -48, r: 2 }] },
  { d: oval(0, -67, 4), dye: brass, ink: 2.6 },
]
const knight: Sheet = {
  d: loop('-18,0! -15,-9! -18,-30 -13,-50 0,-62 4,-71! 9,-61! 19,-52 31,-40 30,-31 21,-29 10,-36! 12,-24 16,-9! 18,0!'), dye: 'madder',
  lines: [{ d: curve('-14,-9 0,-7 15,-9'), w: 2 }, { d: curve('26,-37 22,-36'), w: 1.8 }],
  patches: [{ d: oval(12, -50, 4, 3.4), dye: 'steam', ink: 1.8 }, { d: oval(13.4, -49.6, 1.7), dye: 'ink', ink: 0 }],
  rows: [{ d: curve('-11,-16 -13,-32 -8,-47 1,-57'), gap: 8, r: 2.4, shape: 'drop' }],
}
const crown: Sheet = { d: loop('-13,0! -17,-16! -8,-9! 0,-20! 8,-9! 17,-16! 13,0! 0,2'), dye: brass, ink: 3, rows: [{ d: curve('-8,-4 0,-3 8,-4'), gap: 7, r: 1.7 }] }

const chess: Sheet[] = [
  ...placed(rook, { x: -56, y: -21 }),
  ...placed(queen, { x: -24, y: -20 }),
  ...placed(knight, { x: 46, y: -20, size: 1.12 }),
  { d: loop('-74,-25! 74,-25! 82,-12! -82,-12!'), dye: ['#fff0cf', '#efc98d'], ink: 3.2, patches: [-3, -1, 1, 3].map((i) => ({ d: poly(`${i * 18.5 - 9.2},-26 ${i * 18.5 + 9.2},-26 ${i * 20.5 + 10.2},-11 ${i * 20.5 - 10.2},-11`), dye: 'ink' as const, ink: 0 })) },
  { d: loop('-84,-14! 84,-14! 80,0! -80,0!'), dye: 'walnut', rows: [{ d: 'M-70,-7L70,-7', gap: 11.6, r: 2.4, shape: ['round', 'diamond'] }] },
  ...placed(crown, { x: 6, y: -20, turn: -14 }),
]

export const goodsArt: GoodsArt[] = [
  { id: 'mirror', art: mirror },
  { id: 'clock', art: clock },
  { id: 'umbrella', art: umbrella },
  { id: 'spice', art: spice },
  { id: 'musicbox', art: musicbox },
  { id: 'glasses', art: glasses },
  { id: 'chess', art: chess },
]
