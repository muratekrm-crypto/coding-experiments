// Those who only look on: heads in the hall, onlookers in the arches, passers-by. And the small things that are thrown in.
import { placed } from '../art.ts'
import { curve, limb, loop, oval, poly } from '../path.ts'
import type { Art, Dye, Sheet } from '../types.ts'

/** Somebody in the hall, seen from behind. The neck is at 0,0. The hat is a piece of its own, because hats fly. */
export interface HallHead { art: Art; hat?: Art }

const black = (d: string, more: Partial<Sheet> = {}): Sheet => ({ d, dye: 'ink', ink: 2, edge: 0, ...more })
const shoulders = (w: number, slope = 14): Sheet => black(loop(`${-w},90! ${-w - 3},40 ${-w * 0.86},${slope} -15,-3 -12,-16! 12,-16! 15,-3 ${w * 0.86},${slope} ${w + 3},40 ${w},90!`))
const skull = (r: number, tall = 1.14, x = 0): Sheet => black(oval(x, -14 - r * tall, r, r * tall))
const ears = (r: number, size = 6): Sheet[] => [-1, 1].map((side) => black(oval(side * (r + size * 0.35), -14 - r, size * 0.72, size)))

const hallHeads: HallHead[] = [
  // two ears and nothing between them
  { art: [shoulders(46), skull(23), ...ears(23, 9), black(loop('-3,-66! -8,-76 -4,-79! 0,-68! 4,-80! 7,-74 3,-65!'))] },
  // a bun with a pin through it
  { art: [shoulders(38, 18), skull(21), black(loop('-17,-60 -20,-78 -6,-92 12,-88 19,-72 12,-58')), black(limb([[-30, -86, 1.6], [28, -64, 1.6]])), black(oval(-32, -87, 4))] },
  { art: [shoulders(44), skull(22), ...ears(22)], hat: black(loop('-27,-36! -31,-52 -22,-66 0,-71 22,-66 31,-52 27,-36! 0,-41')) },
  { art: [shoulders(40), skull(21), ...ears(21, 5)], hat: [black(loop('-20,-46! -23,-96 -21,-100! 21,-100! 23,-96 20,-46!')), black(loop('-35,-47! -30,-42 0,-39 30,-42 35,-47! 0,-51'))] },
  { art: [shoulders(38, 18), skull(21)], hat: [black(loop('-19,-46! -16,-68 0,-73 16,-68 19,-46!')), black(loop('-55,-44! -38,-52 0,-54 38,-52 55,-44! 36,-39 0,-36 -36,-39')), black(loop('14,-50! 34,-62 46,-82! 50,-62 38,-48'))] },
  // curls
  { art: [shoulders(42, 16), black(loop('-20,-10 -34,-18 -30,-30 -42,-40 -32,-50 -36,-64 -20,-68 -14,-80 0,-74 14,-81 21,-68 36,-64 32,-50 42,-40 30,-30 34,-18 20,-10'))] },
  // a scarf with its knot
  { art: [shoulders(40, 16), black(loop('-27,-6! -28,-36 -19,-62 0,-70 19,-62 28,-36 27,-6! 0,4')), black(loop('-3,-14! -18,-2 -14,14! 0,-6! 14,14! 18,-2 3,-14!'))] },
  // a child: two plaits that point away from each other
  { art: [...placed([shoulders(38, 18), skull(24, 1)], { size: 0.72 }), black(limb([[-15, -28, 4], [-30, -34, 3.6], [-40, -27, 2.4]])), black(limb([[15, -28, 4], [30, -35, 3.6], [41, -30, 2.4]])), black(oval(-43, -24, 3.6)), black(oval(44, -27, 3.6))] },
  // a moustache that is seen from behind
  { art: [shoulders(46), skull(23), ...ears(23, 6), black(limb([[-18, -26, 4], [-34, -25, 3.6], [-44, -36, 1.8]])), black(limb([[18, -26, 4], [34, -25, 3.6], [44, -36, 1.8]]))], hat: [black(loop('-22,-46! -20,-66 0,-74 20,-66 22,-46!')), black(loop('-32,-46! -26,-41 0,-39 26,-41 32,-46! 26,-51 0,-50 -26,-51'))] },
  // a turban and its feather
  { art: [shoulders(44), skull(21), ...ears(21, 5), black(loop('-26,-38 -34,-52 -24,-68 0,-74 24,-68 34,-52 26,-38 0,-34')), black(loop('4,-68! 6,-88 20,-102! 24,-86 12,-68!'))] },
  // somebody has brought their cat
  { art: [shoulders(44), skull(22), ...ears(22), black(loop('24,10! 22,-14 30,-28 28,-44! 37,-37 46,-38 54,-46! 53,-30 58,-14 54,12!')), black(limb([[52, 6, 4], [68, 0, 3.4], [70, -18, 2.6]]))] },
  // long hair, a flower
  { art: [shoulders(37, 18), black(loop('-26,22 -31,-20 -24,-54 0,-66 24,-54 31,-20 26,22 0,28')), black(loop('14,-56 20,-68 28,-62 38,-66 35,-55 42,-46 30,-45 24,-36 19,-46 8,-48'))] },
]

/** A person far behind the arches: one shape, no light. Feet on 0,0, facing +x. */
const far = (d: string): Sheet => ({ d, dye: ['#8a5a78', '#6a4068'], ink: 0, edge: 0.2 })
const coat = (w: number, tall: number): Sheet => far(loop(`${-w - 8},0! ${-w},-60 ${-w - 1},${-tall * 0.66} ${-w * 0.86},${-tall * 0.9} -11,${-tall} 11,${-tall} ${w * 0.86},${-tall * 0.9} ${w - 2},${-tall * 0.62} ${w},-60 ${w + 6},0! ${w * 0.3},-5 ${-w * 0.4},-4`))
const face = (y: number): Sheet => far(loop(`-20,${y + 6} -24,${y - 18} -14,${y - 38} 8,${y - 40} 20,${y - 26} 22,${y - 16} 34,${y - 8} 22,${y - 2} 20,${y + 8} 6,${y + 14} -8,${y + 14}`))
const arm = (...bone: [number, number, number][]): Sheet => far(limb(bone))

/** Onlookers in the arches: about 210 high, feet on 0,0. Each has a way of looking on. */
const onlookers: Art[] = [
  // cannot believe it: a hand above the eyes
  [coat(32, 156), face(-170), far(loop('-27,-200! -26,-222 0,-232 24,-222 26,-206! 42,-200! 24,-196 0,-198')), arm([24, -136, 10], [50, -152, 8], [40, -186, 6], [22, -196, 5])],
  // arms folded, has seen better
  [coat(30, 164), face(-180), far(loop('-8,-214 -34,-206 -46,-220 -38,-240 -16,-244 4,-230')), arm([-28, -138, 10], [-46, -104, 9], [6, -94, 8], [34, -108, 7]), arm([28, -136, 10], [44, -100, 9], [8, -86, 7])],
  // explains it to the others
  [coat(34, 146), face(-160), far(loop('-24,-190! -20,-246! 18,-246! 22,-190!')), far(loop('-38,-190! 38,-190! 34,-183 -34,-183!')), arm([26, -128, 10], [52, -138, 8], [62, -172, 6]), arm([62, -172, 5], [66, -190, 3])],
  // a scarf, and a basket on the arm
  [coat(30, 138), far(loop('-26,-142! -28,-176 -18,-198 4,-204 20,-192 24,-178 34,-170 24,-164 20,-142!')), far(loop('-24,-150! -46,-134 -40,-122! -18,-140!')), arm([24, -118, 10], [40, -86, 8], [58, -92, 6]), far(`${loop('34,-66! 78,-66! 70,-38 42,-38!')}${loop('40,-66! 46,-96 66,-96 72,-66! 67,-66! 62,-90 50,-90 45,-66!')}`)],
  // a child on the shoulders sees best
  [coat(34, 134), face(-148), far(loop('-24,-176 -12,-190 10,-190 22,-178 0,-172')), far(loop('-16,-180! -20,-214 -10,-228 8,-226 14,-210 14,-180!')), far(oval(0, -244, 16, 17)), arm([10, -214, 6], [26, -230, 5], [34, -248, 4]), arm([8, -184, 7], [22, -160, 6], [24, -138, 5]), far(loop('-8,-256 -22,-270 -8,-272 0,-260'))],
  // leans on a stick
  [coat(31, 150), face(-162), far(loop('-26,-156 -38,-172 -36,-198 -18,-212 6,-212 22,-198 6,-192 -12,-176')), arm([24, -128, 10], [46, -104, 8], [58, -112, 6]), arm([58, -116, 3], [62, -50, 2.6], [64, 0, 2.6])],
]

/** Passers-by in the street, about 150 high, feet on 0,0, on their way to +x. */
const passers: Art[] = [
  // a porter under a tower of baskets
  [
    far(loop('-20,0! -14,-34 -16,-60 -4,-84 14,-90 24,-78 18,-52 24,-28 34,0! 22,0! 8,-34! -6,0!')), far(oval(30, -96, 11, 12)),
    ...[0, 1, 2, 3].map((i) => far(loop(`${-38 + i * 5},${-62 - i * 27}! ${2 + i * 3},${-70 - i * 27}! ${8 + i * 2},${-92 - i * 27}! ${-42 + i * 5},${-84 - i * 27}!`))),
  ],
  // a tray on a steady head
  [far(loop('-24,0! -20,-40 -12,-70 -14,-92 0,-102 12,-94 12,-70 22,-40 26,0!')), far(oval(2, -114, 11, 13)), far(loop('-36,-130! 40,-130! 32,-124 -28,-124!')), far(loop('-22,-131! -26,-148 -10,-152 -8,-131!')), far(loop('-2,-131! 0,-158 12,-158 14,-131!')), far(loop('20,-131! 18,-143 32,-143 30,-131!'))],
  // a carpet on the way home
  [far(loop('-20,0! -12,-40 -16,-72 -4,-96 12,-98 20,-80 14,-44 24,0! 12,0! 4,-36! -8,0!')), far(oval(14, -112, 11, 13)), far(limb([[-66, -92, 11], [0, -104, 11], [70, -112, 11]], 'flat', 'flat')), far(loop('2,-124 14,-132 26,-124 28,-118 2,-118'))],
  // a donkey who knows the way, and somebody small who does not
  [
    far(loop('-60,0! -58,-40 -64,-58 -50,-70 10,-70 26,-94 34,-118! 42,-100 58,-84 60,-74 48,-72 34,-60 22,-40 24,0! 14,0! 10,-34! -40,-34! -48,0!')),
    far(loop('-46,-60! -52,-96 -20,-108 6,-94 4,-58!')), far(limb([[-60, -58, 2.4], [-72, -40, 2], [-70, -26, 3]])),
    far(loop('84,0! 80,-34 84,-56 96,-60 106,-50 104,-28 112,0! 102,0! 96,-24! 92,0!')), far(oval(97, -70, 10, 11)),
  ],
  // a balloon with a child under it
  [far(loop('-16,0! -14,-32 -10,-52 4,-56 14,-48 12,-28 18,0! 8,0! 2,-24! -6,0!')), far(oval(4, -66, 10, 11)), far(limb([[10, -48, 3], [24, -62, 2.4]])), far(limb([[24, -62, 0.9], [30, -90, 0.9], [26, -116, 0.9]])), far(loop('26,-114! 8,-134 12,-158 30,-164 48,-152 46,-130'))],
]

// ---- thrown in

const paper: Dye = ['#ffe2a8', '#e3a866']
/** Little things that lie beside the goods. Each about 26 wide, standing on 0,0. */
const extras: Art[] = [
  [{ d: loop('-13,0! -14,-18! -11,-20! 12,-21! 14,-18! 13,0!'), dye: paper, ink: 2.4 }, { d: poly('-2,-21 2,-21 2,0 -2,0'), dye: 'madder', ink: 1.4 }, { d: loop('0,-20! -10,-29 -12,-22! 0,-20! 10,-30 12,-22!'), dye: 'madder', ink: 1.8 }],
  [{ d: loop('-9,0! -12,-10 -8,-20! 8,-20! 12,-10 9,0!'), dye: 'turquoise', ink: 2.4, rows: [{ d: 'M-7,-10L7,-10', gap: 5, r: 1.6 }] }, { d: poly('-9,-25 9,-25 9,-19 -9,-19'), dye: 'saffron', ink: 2 }],
  [{ d: loop('-12,-3! -10,-14 0,-20 10,-14 12,-3!'), dye: 'saffron', ink: 2.4, rows: [{ d: curve('-7,-9 0,-11 7,-9'), gap: 5, r: 1.5, shape: 'drop' }] }, { d: poly('-14,-4 14,-4 13,0 -13,0'), dye: 'walnut', ink: 2 }, { d: oval(0, -22, 3), dye: 'madder', ink: 1.8 }],
  [{ d: loop('-13,-2 -14,-12 -4,-19 9,-18 14,-9 11,0 -4,1'), dye: 'rose', ink: 2.4, holes: [{ x: 0, y: -9, r: 3, shape: 'star' }] }],
  [{ d: loop('-7,0! -9,-16 -4,-22! 4,-22! 9,-16 7,0!'), dye: 'violet', ink: 2.4, holes: [{ x: 0, y: -10, r: 3, shape: 'moon' }] }, { d: poly('-3,-28 3,-28 4,-21 -4,-21'), dye: 'walnut', ink: 1.8 }],
  [{ d: poly('-13,-17 13,-17 12,0 -12,0'), dye: 'leaf', ink: 2.4, rows: [{ d: 'M-8,-8L8,-8', gap: 5.4, r: 1.7, shape: 'diamond' }] }, { d: poly('-15,-22 15,-22 14,-16 -14,-16'), dye: 'saffron', ink: 2 }],
]

export const people = { hallHeads, onlookers, passers, extras }
