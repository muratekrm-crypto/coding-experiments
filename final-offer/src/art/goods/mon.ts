import { placed } from '../art.ts'
import { curve, limb, loop, oval, poly } from '../path.ts'
import type { Dye, GoodsArt, Patch, Sheet } from '../types.ts'

const brass: Dye = ['#ffcf3f', '#c8720f']

const lamp: Sheet[] = [
  // handle: a curl that ends in a leaf
  { d: limb([[-34, -58, 4], [-56, -78, 5], [-80, -74, 5.4], [-82, -50, 5], [-62, -40, 4.4], [-55, -52, 3.4]]), dye: brass, ink: 3.4 },
  { d: loop('-60,-76! -66,-94 -82,-104! -84,-88 -74,-74!'), dye: 'leaf', ink: 3, lines: [{ d: curve('-66,-78 -73,-88 -79,-98'), w: 1.6 }] },
  // spout and flame
  { d: loop('76,-86 70,-100 77,-114 80,-132! 92,-116 98,-102 92,-88 84,-83'), dye: ['#ffd23a', '#e2521e'], ink: 3, edge: 0.6, holes: [{ x: 84, y: -98, r: 5.4, shape: 'drop' }] },
  { d: loop('16,-46! 40,-46 56,-58 68,-78 74,-89! 96,-87! 90,-70 74,-48 50,-32 20,-30!'), dye: brass, lines: [{ d: curve('70,-80 82,-77 92,-79'), w: 2 }], rows: [{ d: curve('30,-39 50,-44 66,-58 76,-72'), gap: 8.6, r: [3, 2.4, 1.8] }] },
  // foot and tray
  { d: loop('-34,0! 34,0! 32,-9 14,-14 8,-24 9,-36! -9,-36! -8,-24 -14,-14 -32,-9'), dye: brass, rows: [{ d: curve('-25,-6 0,-7 25,-6'), gap: 8.3, r: 1.9 }] },
  { d: loop('-44,-41! -20,-38 20,-38 44,-41! 37,-29 14,-23 -14,-23 -37,-29'), dye: 'turquoise', ink: 3.4, rows: [{ d: curve('-30,-32 0,-29 30,-32'), gap: 8, r: 1.9, shape: 'diamond' }] },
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

// ---- a pot that has already boiled over

const copper: Dye = ['#ef8a45', '#9c3624']
const foam: Dye = ['#ffe6b8', '#dba25f']

const pot: Sheet[] = [
  // handle, with a loop to hang it by
  { d: limb([[22, -58, 5.4], [54, -72, 5], [92, -92, 7.4]]), dye: 'walnut', holes: [{ x: 90, y: -91, r: 3.2 }], rows: [{ d: 'M42,-67L76,-83', gap: 9, r: 1.8, shape: 'diamond' }] },
  // the foam gets out, over the lip and down
  { d: loop('-31,-70! -40,-84 -30,-96 -18,-94 -10,-108 8,-106 14,-95 30,-97 37,-84 28,-70!'), dye: foam, ink: 3.6, lines: [{ d: curve('-24,-84 -16,-89 -10,-83'), w: 1.8 }, { d: curve('4,-96 12,-92 10,-84'), w: 1.8 }], holes: [{ x: -4, y: -92, r: 3 }, { x: 21, y: -84, r: 2.4 }, { x: -14, y: -77, r: 2 }] },
  {
    d: loop('-28,-70! -46,-78! -33,-58 -23,-50 -35,-28 -39,-10 -31,0! 31,0! 39,-10 35,-28 23,-50 28,-70! 0,-66'),
    dye: copper,
    patches: [{ d: loop('-50,-22! 0,-15 50,-22! 50,-9! 0,-3 -50,-9!'), dye: 'turquoise' }],
    rows: [
      { d: curve('-27,-32 0,-26 27,-32'), gap: 10.6, r: [3, 4.6, 3], shape: 'drop' },
      { d: curve('-30,-14 0,-8 30,-14'), gap: 8.6, r: 2, shape: 'diamond' },
      { d: curve('-19,-53 0,-49 19,-53'), gap: 8, r: 1.8 },
    ],
  },
  { d: loop('-24,-74! -8,-70 8,-70! 9,-58 4,-46 7,-38 1,-31 -4,-37 -2,-47 -8,-55 -13,-50 -19,-55 -20,-64'), dye: foam, ink: 3 },
]

// ---- not a hole, not a line; what it stands on makes up for it

const bowl: Sheet[] = [
  // claw feet
  ...[-1, 1].map((side): Sheet => ({ d: loop([[24, -20], [40, -20], [47, -10], [58, -9], [61, 0], [40, 0], [34, -8]].map(([x, y]) => `${x! * side},${y}${y === 0 || y === -20 ? '!' : ''}`).join(' ')), dye: brass, ink: 3.4, holes: [{ x: 38 * side, y: -13, r: 1.8 }, { x: 52 * side, y: -4.5, r: 1.6 }] })),
  { d: loop('-9,-22! 9,-22! 6,-8 0,-1! -6,-8'), dye: 'leaf', ink: 3, holes: [{ x: 0, y: -13, r: 2.6, shape: 'drop' }] },
  { d: loop('-58,-36! 58,-36! 52,-26 44,-17! -44,-17! -52,-26'), dye: 'madder', rows: [{ d: 'M-43,-27L43,-27', gap: 10.7, r: [2.6, 4, 2.6], shape: ['diamond', 'round'] }] },
  { d: loop('-62,-44! 62,-44! 60,-34! -60,-34!'), dye: brass, ink: 3.4, rows: [{ d: 'M-52,-39L52,-39', gap: 8, r: 1.7 }] },
  { d: loop('-20,-44! -24,-54! 24,-54! 20,-44!'), dye: ['#e9d3b0', '#c79f72'], ink: 3.6 },
  { d: loop('-56,-94! 0,-91 56,-94! 50,-68 28,-51 0,-49 -28,-51 -50,-68'), dye: ['#fbeccd', '#d3aa7a'] },
]

// ---- goes on being a goose

const feather = (dye: Dye): Sheet => ({ d: loop('0,0! 7,-10 8,-24 1,-38! -8,-26 -7,-10'), dye, ink: 2.8, lines: [{ d: curve('0,4 1,-14 1,-30'), w: 1.8 }, { d: 'M1,-15L6,-20M1,-10L-5,-16', w: 1.4 }] })
const tassel = (x: number, y: number, turn: number): Sheet[] => placed([
  { d: loop('4,-4! 17,-9 26,-7! 24,0 26,7! 17,9 4,4!'), dye: brass, ink: 2.8, lines: [{ d: 'M12,-3L23,-4M12,3L23,4', w: 1.5 }] },
  { d: oval(4, 0, 5.4), dye: 'madder', ink: 2.8 },
], { x, y, turn })

const pillow: Sheet[] = [
  ...placed(feather('steam'), { x: 36, y: -68, turn: 58, size: 0.96 }),
  ...placed(feather('steam'), { x: 26, y: -72, turn: 30, size: 1.2 }),
  ...placed(feather('steam'), { x: 16, y: -74, turn: -2, size: 1.06 }),
  ...tassel(-70, -72, 215), ...tassel(-68, -11, 170), ...tassel(68, -72, -35),
  {
    d: loop('-74,-78! -44,-73 -4,-84 40,-74 73,-78! 62,-42 71,-5! 36,-7 0,0 -38,-7 -72,-4! -62,-40'),
    dye: ['#fff3dc', '#eabf90'],
    patches: [{ d: loop('-50,-90! -30,-90! -25,-40 -30,10! -50,10! -43,-40'), dye: 'turquoise' }, { d: loop('30,-90! 50,-90! 43,-40 50,10! 30,10! 25,-40'), dye: 'turquoise' }],
    lines: [{ d: curve('-68,-72 -60,-62 -52,-60'), w: 2 }, { d: curve('-66,-10 -58,-18 -52,-18'), w: 2 }, { d: curve('66,-71 58,-62 52,-60'), w: 2 }],
    rows: [
      { d: curve('-40,-70 -34,-40 -40,-12'), gap: 11, r: 2.7, shape: 'diamond' },
      { d: curve('40,-69 34,-40 40,-12'), gap: 11, r: 2.7, shape: 'diamond' },
      { d: oval(0, -40, 12), gap: 9.4, r: 3, shape: 'drop' },
      { d: oval(0, -40, 4), gap: 5, r: 1.2 },
    ],
  },
  // the egg
  { d: loop('70,-34 82,-25 87,-12 81,-2 70,1 59,-2 54,-12 58,-25'), dye: 'steam', ink: 3.4, holes: [{ x: 66, y: -21, r: 2.2 }] },
]

// ---- one of six

const silver: Dye = ['#f6f8ff', '#a9b3d6']
const places = [-50, -30, -10, 10, 30, 50]

const spoon: Sheet[] = [
  {
    d: loop('4,-30! 6,-62 2,-86 -6,-100 -13,-118 -9,-139 10,-148 29,-139 33,-118 26,-100 18,-86 14,-62 16,-30!'),
    dye: silver,
    lines: [{ d: curve('-3,-112 -1,-130 8,-139'), w: 2.2 }, { d: curve('3,-88 10,-83 17,-88'), w: 1.8 }],
    rows: [{ d: 'M10,-74L10,-46', gap: 9.3, r: [2.6, 1.9], shape: 'drop' }],
  },
  { d: loop('-66,-38! 66,-38! 62,-30! -62,-30!'), dye: brass, ink: 3.2 },
  {
    d: loop('-64,-32! 64,-32! 68,0! -68,0!'),
    dye: 'indigo',
    cuts: places.filter((x) => x !== 10).map((x) => loop(`${x},-26 ${x + 5.4},-20 ${x + 2},-13! ${x + 2},-5! ${x - 2},-5! ${x - 2},-13! ${x - 5.4},-20`)),
    patches: [{ d: oval(10, -20, 5, 6), dye: brass, ink: 2 }],
  },
]

// ---- a set for people who like to throw a seven

const spike = (x: number, from: number, to: number, dye: Dye): Patch => ({ d: poly(`${x - 7},${from} ${x + 7},${from} ${x},${to}`), dye, ink: 1.8 })
const checker = (x: number, y: number, dye: Dye): Sheet => ({ d: loop(`${x - 10},${y - 3} ${x},${y - 5.4} ${x + 10},${y - 3} ${x + 10},${y + 3} ${x},${y + 5.4} ${x - 10},${y + 3}`), dye, ink: 2.8, lines: [{ d: curve(`${x - 9},${y - 1} ${x},${y + 1.4} ${x + 9},${y - 1}`), w: 1.4 }] })
const die = (pips: [number, number][]): Sheet => ({ d: loop('-11,-11! 0,-12 11,-11! 12,0 11,11! 0,12 -11,11! -12,0'), dye: 'steam', ink: 3, patches: pips.map(([x, y]) => ({ d: oval(x, y, 2), dye: 'ink' as const, ink: 0 })) })
const rowOfSpikes = [-51, -34, -17, 17, 34, 51]

const backgammon: Sheet[] = [
  {
    d: loop('-68,-34! -64,-104! 64,-104! 68,-34!'), dye: 'walnut',
    rows: [{ d: 'M-56,-99L56,-99', gap: 9.4, r: 1.7, shape: 'diamond' }],
  },
  {
    d: loop('-60,-36! -57,-93! 57,-93! 60,-36!'), dye: ['#ffe7b4', '#eebb74'], ink: 3,
    patches: rowOfSpikes.map((x, i) => spike(x, -92, -58, i % 2 ? 'madder' : 'turquoise')),
  },
  { d: loop('-5,-100! 5,-100! 6,-34! -6,-34!'), dye: 'walnut', ink: 2.8, holes: [{ x: 0, y: -80, r: 2.4, shape: 'diamond' }, { x: 0, y: -56, r: 2.4, shape: 'diamond' }] },
  { d: loop('-68,-36! 68,-36! 78,-12! -78,-12!'), dye: ['#f3c98a', '#d99a56'], ink: 3.4, patches: rowOfSpikes.map((x, i) => spike(x * 1.08, -14, -33, i % 2 ? 'turquoise' : 'madder')) },
  { d: loop('-80,-16! 80,-16! 78,0! -78,0!'), dye: 'walnut', rows: [{ d: 'M-68,-7.6L68,-7.6', gap: 11.4, r: 2.6, shape: ['diamond', 'round'] }] },
  ...[-20, -30, -40].map((y, i) => checker(46, y, i % 2 ? 'turquoise' : 'madder')),
  // one piece was lost, and this is a biscuit
  { d: loop('36,-54 46,-57 53,-55! 50,-50 55,-47! 46,-44 36,-47'), dye: brass, ink: 2.8, holes: [{ x: 42, y: -51, r: 1.4 }, { x: 47, y: -48.5, r: 1.2 }] },
  ...placed(die([[-6, -6], [6, 6], [0, 0], [-6, 6], [6, -6]]), { x: -46, y: -25, turn: -9, size: 1.06 }),
  ...placed(die([[-6, -6], [-6, 0], [-6, 6], [6, -6], [6, 0], [6, 6], [0, 0]]), { x: -16, y: -26, turn: 12, size: 1.06 }),
]

// ---- one slipper is ready

const wool: Dye = 'madder'
const stitches = (from: number, to: number, y: number) => ({ d: curve(`${from},${y} ${(from + to) / 2},${y + 2} ${to},${y}`), gap: 8.4, r: 2.3, shape: 'drop' as const })

const readySlipper: Sheet[] = [
  {
    d: loop('-36,-50! 4,-52! 8,-38 26,-34 48,-28 57,-13 50,0! -34,0! -42,-12 -38,-30'),
    dye: wool,
    patches: [{ d: loop('22,-50! 70,-40! 70,10! 34,10! 26,-12'), dye: brass }, { d: loop('-50,-9! 70,-9! 70,10! -50,10!'), dye: 'walnut' }],
    rows: [stitches(-31, 1, -36), stitches(-33, 14, -25), stitches(-34, 20, -15), { d: curve('32,-24 42,-20 48,-13'), gap: 8, r: 2, shape: 'diamond' }],
  },
  { d: loop('-41,-68! -16,-65 9,-70! 12,-58 8,-47! -16,-43 -40,-46! -44,-57'), dye: 'bone', ink: 3.6, lines: [-32, -22, -12, -2].map((x) => ({ d: `M${x},-62L${x + 0.6},-49`, w: 1.7 })) },
  { d: loop('10,-54 16,-60 23,-58 28,-51 25,-43 17,-40 10,-45'), dye: 'turquoise', ink: 3, holes: [{ x: 18, y: -50, r: 2.4, shape: 'star' }] },
]
const needle = (d: [number, number, number][]): Sheet => ({ d: limb(d), dye: brass, ink: 2.4 })
const knob = (x: number, y: number): Sheet => ({ d: oval(x, y, 5), dye: 'turquoise', ink: 2.8 })

const slippers: Sheet[] = [
  // the other one, as far as it has got
  needle([[-20, -34, 1.4], [-50, -66, 2], [-82, -98, 2.4]]), knob(-84, -100),
  {
    d: loop('-78,-44! -70,-39 -62,-47 -54,-39 -46,-47 -38,-40 -30,-48 -18,-42! -10,-34 10,-28 18,-12 12,0! -72,0! -81,-14'),
    dye: wool,
    patches: [{ d: loop('-90,-9! 70,-9! 70,10! -90,10!'), dye: 'walnut' }],
    rows: [stitches(-70, -26, -30), stitches(-72, -20, -18)],
  },
  needle([[-80, -38, 1.4], [-52, -62, 2], [-24, -94, 2.4]]), knob(-22, -96),
  // and the wool that is left
  { d: limb([[-72, -40, 1.6], [-90, -34, 1.6], [-88, -14, 1.6]]), dye: wool, ink: 1.8 },
  { d: oval(-88, -15, 16, 15), dye: wool, lines: [{ d: curve('-102,-18 -88,-24 -75,-12'), w: 1.8 }, { d: curve('-101,-11 -88,-16 -78,-5'), w: 1.8 }, { d: curve('-94,-28 -84,-16 -88,-1'), w: 1.8 }] },
  ...placed(readySlipper, { x: 40 }),
]

export const goodsArt: GoodsArt[] = [
  { id: 'lamp', art: lamp },
  { id: 'pot', art: pot },
  { id: 'bowl', art: bowl },
  { id: 'pillow', art: pillow },
  { id: 'spoon', art: spoon },
  { id: 'backgammon', art: backgammon },
  { id: 'slippers', art: slippers },
]
