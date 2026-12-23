// Shop signs for the ten themes: one thing each, cut and painted, on a rod with two chains. The hook of the bracket is at 0,0.
import { glue, placed } from './art.ts'
import { handshake } from './hands.ts'
import { curve, limb, loop, oval } from './path.ts'
import { prop } from './props.ts'
import type { Art, Dye, Sheet, ShopSignDef } from './types.ts'

/** The rod every sign hangs on; signs start at y 24 and end near 124. */
const rod: Sheet[] = [
  ...[-1, 1].map((s): Sheet => ({ d: limb([[0, 1, 1.8], [44 * s, 19, 1.8]]), dye: 'saffron', ink: 2 })),
  { d: `${oval(0, 0, 6)}${oval(0, 0, 2.6)}`, dye: 'saffron', ink: 2.4 },
  { d: limb([[-52, 21, 3.4], [52, 21, 3.4]]), dye: 'saffron', ink: 2.8 },
  ...[-1, 1].map((s): Sheet => ({ d: oval(54 * s, 21, 5.4), dye: 'madder', ink: 2.6 })),
]
/** Short straps from the rod to the thing. */
const straps = (...ends: [x: number, y: number][]): Sheet[] => ends.map(([x, y]) => ({ d: limb([[x, 21, 2.4], [x, y, 2.4]]), dye: 'walnut', ink: 2.2 }))

// Doorstep: the door is open, one slipper is already outside
const doorstep = glue(
  placed(prop('door', 'indigo'), { x: -12, y: 114, size: 0.66 }),
  { d: loop('-62,110! 62,109! 66,126! -66,127!'), dye: 'copper', rows: [{ d: 'M-52,118L52,118', gap: 11.5, r: 2.6, shape: 'diamond' }] },
  placed(prop('slipper', 'leaf'), { x: 32, y: 111, size: 0.56 }),
)

// Tea House: a glass as large as the welcome, with a spoon in it
const teahouse = glue(
  { d: limb([[2, 92, 3], [20, 50, 3], [32, 24, 3.4]]), dye: 'steam', ink: 2.8 },
  placed(prop('glass'), { x: 0, y: 118, size: 1.08 }),
  ...[[-50, 108, -8], [48, 106, 12]].map(([x, y, turn]) => placed({ d: loop('-10,-10! 10,-10! 10,9! -10,9!'), dye: 'steam', ink: 3, holes: [{ x: 0, y: 0, r: 2.6 }] }, { x: x!, y: y!, turn: turn! })),
)

// Tall Tales: the fish was this long
const folds = 6
const zigzag = (from: number, to: number, y: number, deep: number): string => Array.from({ length: folds * 2 + 1 }, (_, i) => `${from + ((to - from) * i) / (folds * 2)},${y + (i % 2 ? deep : 0)}!`).join(' ')
const talltales = glue(
  { d: loop('-48,74! -66,58 -82,46! -76,72 -84,102! -66,90'), dye: 'madder', rows: [{ d: curve('-73,60 -68,74 -73,88'), gap: 8, r: 2.4, shape: 'slit' }] },
  { d: loop('10,50! -10,34! 24,36 30,50!'), dye: 'madder', ink: 3.4 },
  { d: loop(`${zigzag(-50, 30, 50, 9)} ${zigzag(30, -50, 98, -9)}`), dye: 'saffron', lines: Array.from({ length: folds * 2 - 1 }, (_, i) => { const x = -50 + (80 * (i + 1)) / (folds * 2); return { d: `M${x},${i % 2 ? 53 : 61}L${x},${i % 2 ? 95 : 87}`, w: 1.8, taper: 'none' as const } }) },
  { d: loop('26,46! 48,42 70,56 80,72! 66,76! 76,82! 62,98 44,104 26,102! 34,74'), dye: 'turquoise', rows: [{ d: curve('38,54 44,74 38,94'), gap: 9, r: 2.8, shape: 'moon' }] },
  { d: oval(58, 64, 7), dye: 'steam', ink: 2.8, edge: 0 }, { d: oval(60, 64, 3.2), dye: 'ink', ink: 0, edge: 0 },
  placed({ d: loop('-16,0! -20,-19! -9,-10! 0,-24! 9,-10! 20,-19! 16,0!'), dye: 'saffron', ink: 3.2, rows: [{ d: 'M-10,-5L10,-5', gap: 6.6, r: 1.6 }] }, { x: 50, y: 45, turn: 12 }),
)

// The Crowd: a windowsill full of noses
const onlooker = (skin: Dye, x: number, y: number, size: number, hat: Sheet[], coat: Dye): Sheet[] => placed([
  { d: loop('-24,46! -22,24 0,16 20,24 24,46!'), dye: coat, ink: 3.4 },
  { d: loop('-18,-14 -8,-28 10,-26 16,-12! 22,-6 34,0 32,8 18,8! 20,16 12,26 -4,27 -17,14'), dye: skin, ink: 3.4, patches: [{ d: oval(4, 12, 5), dye: 'rose', ink: 0 }], lines: [{ d: curve('8,19 14,19 17,14'), w: 2 }] },
  { d: oval(9, -6, 7, 7.6), dye: 'steam', ink: 2.6, edge: 0 }, { d: oval(12, -5, 3.4), dye: 'ink', ink: 0, edge: 0 },
  ...hat,
], { x, y, size })
const crowd = glue(
  onlooker('skin4', -44, 72, 0.92, [{ d: loop('-26,-14! -20,-44 0,-50 16,-42 18,-18! -4,-22'), dye: 'leaf', ink: 3.4, rows: [{ d: curve('-18,-24 -2,-29 14,-26'), gap: 8, r: 2.2 }] }, { d: oval(0, -52, 7), dye: 'saffron', ink: 3 }], 'violet'),
  onlooker('skin1', -2, 66, 1, [{ d: loop('-34,-20! 0,-26 36,-18! 34,-10 0,-17 -34,-11!'), dye: 'indigo', ink: 3.2 }, { d: loop('-16,-22! -14,-42 14,-42 17,-21! 0,-24'), dye: 'indigo', ink: 3.2, patches: [{ d: loop('-30,-32! 30,-32! 30,-12! -30,-12!'), dye: 'saffron', ink: 2 }] }], 'madder'),
  onlooker('skin3', 40, 76, 0.94, [{ d: loop('-22,14! -26,-14 -14,-34 6,-36 18,-22! 6,-20 -6,-12 -8,6!'), dye: 'copper', ink: 3.4, rows: [{ d: curve('-17,4 -18,-12 -8,-26 8,-28'), gap: 8, r: 2.4, shape: 'moon' }] }], 'turquoise'),
  { d: loop('-74,104! 74,103! 78,120! -78,121!'), dye: 'saffron', rows: [{ d: 'M-64,112L64,112', gap: 11.6, r: 2.8, shape: 'diamond' }] },
)

// Patter: teeth that run on a key
const teeth = (y: number, way: 1 | -1): Sheet[] => [-34, -17, 0, 17, 34].map((x) => ({ d: loop(`${x - 8.5},${y}! ${x + 8.5},${y}! ${x + 8},${y + 15 * way} ${x},${y + 18 * way} ${x - 8},${y + 15 * way}`), dye: 'steam', ink: 2.8, edge: 0.4 }))
const patter = glue(
  { d: limb([[48, 78, 4], [64, 74, 4]]), dye: 'saffron', ink: 3 },
  { d: `${loop('62,74! 66,56 82,54 84,68 74,75! 84,82 82,96 66,92')}${oval(75, 64, 3.6)}${oval(75, 86, 3.6)}`, dye: 'saffron', ink: 3.2 },
  ...[[-28, 120], [16, 122]].map(([x, y]): Sheet => ({ d: loop(`${x! - 12},${y! - 10}! ${x! + 8},${y! - 10}! ${x! + 24},${y! + 2} ${x! + 22},${y! + 8}! ${x! - 14},${y! + 8}!`), dye: 'indigo', ink: 3.2 })),
  { d: loop('-50,86! 50,86! 54,102 36,114 -36,114 -54,102'), dye: 'rose', rows: [{ d: curve('-38,104 0,108 38,104'), gap: 11, r: 2.4 }] },
  teeth(88, -1),
  placed(glue({ d: loop('-52,60! -56,42 -36,28 36,28 56,42 52,60!'), dye: 'rose', rows: [{ d: curve('-38,40 0,36 38,40'), gap: 11, r: 2.4 }] }, teeth(57, 1)), { turn: -7, y: 2 }),
)

// Sob Story: these tears have a reason
const drop = (x: number, y: number, size: number): Sheet[] => placed({ d: loop('0,-20! 8,-4 11,8 0,17 -11,8 -8,-4'), dye: ['#7fe0ee', '#1f86c0'], ink: 3.4, holes: [{ x: 3, y: 5, r: 3, shape: 'moon' }] }, { x, y, size })
const sobstory = glue(
  { d: loop('-10,48! -16,34 -10,22! -2,34! 2,20! 6,34! 16,24! 12,48!'), dye: 'leaf', ink: 3.4 },
  { d: loop('-8,42 0,38 8,42 26,54 40,74 36,98 14,112 -14,112 -36,98 -40,74 -26,54'), dye: ['#d9589a', '#7a2468'], lines: ['-4,44 -26,72 -12,108', '4,44 26,72 12,108', '0,44 0,76 0,108'].map((d) => ({ d: curve(d), w: 2.2 })), rows: [{ d: curve('-33,80 0,88 33,80'), gap: 11, r: 2.6, shape: 'drop' }] },
  { d: loop('-60,104! -34,96 -14,108 0,102 16,108 38,95 62,102! 50,112 58,126! 30,120 0,127 -30,120 -58,126! -50,114'), dye: 'bone', ink: 3.6, rows: [{ d: curve('-46,117 -26,112 0,118 26,112 46,117'), gap: 9, r: 2.2, shape: 'drop' }] },
  drop(-54, 62, 1), drop(56, 54, 1.1), drop(60, 88, 0.7),
)

// Long Silence: nothing was said, and a spider had the time to move in
const silence = glue(
  { d: limb([[-34, 96, 1], [-34, 114, 1]]), dye: 'steam', ink: 1.4 },
  ...[-1, 1].flatMap((s) => [112, 117, 122].map((y): Sheet => ({ d: limb([[-34 + 3 * s, 117, 1], [-34 + 12 * s, y - 4, 1], [-34 + 15 * s, y + 4, 0.9]]), dye: 'ink', ink: 1.2 }))),
  { d: oval(-34, 118, 7, 8), dye: 'violet', ink: 2.8, holes: [{ x: -34, y: 119, r: 2.8, shape: 'diamond' }] },
  { d: loop('-66,62 -58,38 -20,30 26,31 62,42 68,64 56,86 34,92! 52,118! 14,97! -30,97 -58,86'), dye: ['#5fd0cf', '#157a90'], rows: [{ d: curve('-56,62 -50,44 -18,38 26,39 54,48 59,64 50,79 14,88 -28,89 -51,79 -56,62'), gap: 11, r: 1.6 }], holes: [-30, 0, 30].map((x) => ({ x, y: 64, r: 9.6 })) },
)

// Throw It In: the lid gave up long ago
const throwin = glue(
  placed(prop('slipper', 'leaf'), { x: 40, y: 78, turn: -52, size: 0.62 }),
  placed(prop('lamp', 'indigo'), { x: -24, y: 104, turn: 162, size: 0.58 }),
  { d: limb([[10, 90, 4], [16, 54, 4]]), dye: 'copper', ink: 3 }, { d: oval(18, 42, 11, 15), dye: 'copper', ink: 3.4, holes: [{ x: 18, y: 42, r: 5, shape: 'star' }] },
  placed(prop('coin'), { x: -50, y: 72, size: 0.42 }),
  { d: loop('-54,76! 54,75! 48,124! -48,125!'), dye: 'violet', patches: [{ d: loop('-10,60! 10,60! 10,140! -10,140!'), dye: 'saffron', ink: 2.6 }], rows: [{ d: 'M-40,102L-20,102', gap: 10, r: 3.4, shape: 'star' }, { d: 'M20,102L40,102', gap: 10, r: 3.4, shape: 'star' }] },
  { d: loop('-60,72! 60,71! 62,86! -62,87!'), dye: 'madder', ink: 3.6, rows: [{ d: 'M-50,79L50,79', gap: 10, r: 2 }] },
)

// The Grip: agreed, before anybody could think
const grip = glue(
  { d: loop(Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * 2 * Math.PI, r = i % 2 ? 42 : 51; return `${(Math.cos(a) * r).toFixed(1)},${(75 + Math.sin(a) * r).toFixed(1)}${i % 2 ? '' : '!'}` }).join(' ')), dye: 'saffron', rows: [{ d: oval(0, 75, 34), gap: 10.7, r: 3, shape: ['star', 'round'] }] },
  placed(handshake({ skin: 'skin1', sleeve: 'madder' }, { skin: 'skin4', sleeve: 'indigo' }, 82), { x: 0, y: 78, size: 0.5 }),
)

// The Cousin: whichever one you open, there he is again
const doll = (x: number, size: number): Sheet[] => placed([
  { d: loop('0,-96 22,-88 28,-68 22,-52 36,-30 34,-6 24,0! -24,0! -34,-6 -36,-30 -22,-52 -28,-68 -22,-88'), dye: 'madder', patches: [{ d: loop('-60,-26! 0,-20 60,-26! 60,10! -60,10!'), dye: 'turquoise' }, { d: loop('-40,-110! 40,-110! 40,-74! 0,-82 -40,-74!'), dye: 'saffron' }], rows: [{ d: curve('-24,-12 0,-7 24,-12'), gap: 9.6, r: 3, shape: 'diamond' }] },
  { d: oval(0, -64, 18, 15), dye: 'skin2', ink: 2.8 },
  ...[-7, 7].map((dx): Sheet => ({ d: oval(dx, -69, 2.8), dye: 'ink', ink: 0, edge: 0 })),
  { d: loop('0,-62! 10,-65 18,-58 27,-68! 26,-51 12,-50 0,-56! -12,-50 -26,-51 -27,-68! -18,-58 -10,-65'), dye: 'ink', ink: 1.4, edge: 0 },
  { d: oval(0, -39, 3.4), dye: 'saffron', ink: 2 },
], { x, y: 124, size })
const cousin = glue(doll(54, 0.56), doll(14, 0.78), doll(-36, 1.02))

const things: Record<string, [thing: Art, straps: [number, number][]]> = {
  doorstep: [doorstep, [[-44, 108], [48, 108]]],
  teahouse: [teahouse, [[-20, 32], [20, 32]]],
  talltales: [talltales, [[-40, 56], [50, 32]]],
  crowd: [crowd, [[-48, 106], [48, 106]]],
  patter: [patter, [[-30, 40], [30, 34]]],
  sobstory: [sobstory, [[0, 44]]],
  silence: [silence, [[-30, 36], [30, 36]]],
  throwin: [throwin, [[-46, 78], [46, 78]]],
  grip: [grip, [[-26, 40], [26, 40]]],
  cousin: [cousin, [[-36, 34], [14, 56], [48, 76]]],
}

export const shopSigns: ShopSignDef[] = Object.entries(things).map(([id, [thing, ends]]) => ({ id, art: glue(straps(...ends), rod, thing) }))
