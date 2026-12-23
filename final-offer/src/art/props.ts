// Things that slides and figures hold. Each stands on 0,0 or hangs from it, as its comment says; about 60 to 130 units large.
import { glue, placed } from './art.ts'
import { handshake } from './hands.ts'
import { curve, limb, loop, oval, poly } from './path.ts'
import type { Art, Dye, Sheet } from './types.ts'

const ringOf = (x: number, y: number, r: number, thick: number): string => `${oval(x, y, r)}${oval(x, y, r - thick)}`

const saucer = (y: number): Sheet[] => [
  { d: loop(`-42,${y - 5}! -20,${y - 9} 20,${y - 9} 42,${y - 5}! 34,${y + 4} 14,${y + 8} -14,${y + 8} -34,${y + 4}`), dye: 'madder', ink: 3.4, rows: [{ d: curve(`-32,${y - 1} 0,${y + 3} 32,${y - 1}`), gap: 8, r: 1.9 }] },
]

const tulip = '-23,-86! -20,-66 -13,-48 -14,-38 -21,-22 -18,-8 -12,-2! 12,-2! 18,-8 21,-22 14,-38 13,-48 20,-66 23,-86! 0,-82'
const glassWith = (tea: number | undefined): Sheet[] => [
  ...saucer(0),
  {
    d: loop(tulip),
    dye: ['#ffffff', '#ffe7c2'],
    ink: 3.6,
    patches: tea === undefined ? [{ d: loop('-20,-12! 20,-12! 20,0! -20,0!'), dye: 'tea', ink: 1.4 }] : [{ d: loop(`-30,${tea}! 0,${tea + 4} 30,${tea}! 30,4! -30,4!`), dye: 'tea', ink: 2 }],
    lines: [{ d: curve('-15,-78 -13,-64 -8,-50'), w: 1.6 }],
    rows: [{ d: curve('13,-30 14,-20 11,-11'), gap: 7, r: [2.4, 1.6], shape: 'slit', turn: 80 }],
    holes: [{ x: -8, y: -58, r: 2.4 }],
  },
]

const flourish = (x: number, y: number, r: number, petals = 8) => [
  { d: oval(x, y, r), gap: (2 * Math.PI * r) / petals, r: r * 0.2, shape: 'drop' as const },
  { d: oval(x, y, r * 0.48), gap: (2 * Math.PI * r * 0.48) / petals, r: r * 0.085 },
]

const drawings = {
  /** A tulip glass full of tea, on its saucer. */
  glass: () => glassWith(-70),
  /** The same, drunk. */
  emptyglass: () => glassWith(undefined),
  /** Tea pot, spout forward; the handle is behind it at -62,-52. */
  teapot: (dye = 'copper') => [
    { d: `${loop('-34,-84 -62,-90 -80,-66 -74,-36 -44,-22!  -42,-32! -60,-42 -66,-62 -56,-76 -36,-72!')}`, dye: 'walnut', ink: 3.6 },
    { d: loop('34,-26! 52,-34 60,-54 74,-76 84,-78! 90,-68! 78,-58 72,-36 56,-12 36,-8!'), dye, ink: 4, lines: [{ d: curve('74,-72 82,-62'), w: 1.8 }] },
    {
      d: loop('-22,-98! 22,-98! 28,-84 44,-62 50,-36 40,-12 20,0! -20,0! -40,-12 -50,-36 -44,-62 -28,-84'),
      dye,
      patches: [{ d: loop('-54,-26! 0,-16 54,-26! 54,-14! 0,-5 -54,-14!'), dye: 'turquoise', ink: 2.4 }],
      rows: [...flourish(0, -52, 17), { d: curve('-40,-17 0,-9 40,-17'), gap: 9, r: 2.2, shape: 'diamond' }, { d: curve('-24,-86 0,-83 24,-86'), gap: 7, r: 1.7 }],
      lines: [{ d: curve('-30,-79 0,-75 30,-79'), w: 2 }],
    },
    { d: loop('-26,-98! -18,-112 0,-118 18,-112 26,-98! 0,-94'), dye, ink: 3.6, rows: [{ d: curve('-15,-105 0,-109 15,-105'), gap: 7, r: 1.7 }] },
    { d: loop('0,-116 8,-122 4,-132 -4,-132 -8,-122'), dye: 'madder', ink: 3 },
  ],
  /** Tea tray on three chains; hangs from its ring at 0,0. */
  tray: (dye = 'saffron') => [
    ...['M0,8L-46,92', 'M0,8L46,92', 'M0,8L6,90'].map((d): Sheet => ({ d: limbLine(d), dye, ink: 2 })),
    { d: ringOf(0, 0, 10, 5), dye, ink: 2.6 },
    ...placed(glassWith(-70), { x: -20, y: 90, size: 0.42 }),
    ...placed(glassWith(-70), { x: 22, y: 92, size: 0.42 }),
    { d: loop('-54,86! -30,90 30,90 54,86! 50,98 30,104 -30,104 -50,98'), dye, rows: [{ d: curve('-42,95 0,98 42,95'), gap: 8.4, r: 2, shape: 'diamond' }] },
  ],
  /** A coin as large as a hope; its middle is 0,0. */
  coin: (dye = 'saffron') => [{
    d: loop(Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * 2 * Math.PI, r = i % 2 ? 36 : 33; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}` }).join(' ')),
    dye,
    lines: [{ d: oval(0, 0, 26), w: 2 }],
    rows: [{ d: oval(0, 0, 29.8), gap: 7.8, r: 1.3 }, { d: oval(0, 0, 20), gap: 12.6, r: 2.2, shape: 'slit' }],
    holes: [{ x: 0, y: 0, r: 7.6, shape: 'star' }],
  }],
  /** Hanging lamp; hangs from 0,0. */
  lamp: (dye = 'turquoise') => [
    { d: limbLine('M0,0L0,30'), dye: 'saffron', ink: 2 },
    { d: loop('-10,24! 10,24! 14,36! -14,36!'), dye: 'saffron', ink: 3 },
    {
      d: loop('-13,34! 13,34! 20,46 40,64 42,86 26,106 10,116! -10,116! -26,106 -42,86 -40,64 -20,46'),
      dye,
      patches: [{ d: loop('-50,66! 50,66! 50,86! -50,86!'), dye: 'madder', ink: 2.4 }],
      rows: [{ d: 'M-32,76L32,76', gap: 12.8, r: 4.4, shape: 'diamond' }, { d: curve('-24,56 0,52 24,56'), gap: 9.6, r: 2.8, shape: 'drop' }, { d: curve('-26,97 0,101 26,97'), gap: 9, r: 2.4 }],
    },
    { d: loop('-10,115! 10,115! 5,126 0,142! -5,126'), dye: 'saffron', ink: 3 },
  ],
  /** Low stool, inlaid; stands on 0,0. */
  stool: (dye = 'walnut') => [
    {
      d: `${loop('-44,-58! 44,-58! 48,0! 36,0! 32,-16 20,-32 0,-38 -20,-32 -32,-16 -36,0! -48,0!')}`,
      dye,
      rows: [{ d: curve('-37,-8 -35,-28 -22,-44 0,-50 22,-44 35,-28 37,-8'), gap: 10, r: 2.6, shape: 'diamond' }],
    },
    { d: loop('-54,-72! 54,-72! 50,-56! -50,-56!'), dye: 'saffron', rows: [{ d: 'M-44,-64L44,-64', gap: 9.8, r: 2.4 }] },
    { d: loop('-48,-73! -44,-88 -20,-92 20,-92 44,-88 48,-73! 0,-70'), dye: 'madder', lines: [{ d: curve('-30,-74 -26,-84 -8,-90'), w: 1.8 }], rows: [{ d: curve('-36,-80 0,-84 36,-80'), gap: 9, r: 2.4, shape: 'drop' }] },
  ],
  /** One slipper, toe forward; stands on 0,0. */
  slipper: (dye = 'madder') => [
    { d: loop('-52,-22! -30,-20 -12,-19 6,-24! 4,-8 -44,-6!'), dye: 'bone', ink: 3 },
    {
      d: loop('-56,-30! -48,-18 -30,-14 -12,-18 -4,-30 12,-36 32,-27 48,-20 58,-32 54,-44! 70,-42 74,-20 58,-4 30,0 -46,0! -56,-12'),
      dye,
      lines: [{ d: curve('-8,-22 6,-13 22,-13 35,-24'), w: 2 }],
      rows: [{ d: curve('-46,-6 0,-6 44,-7'), gap: 7.4, r: 1.7 }, { d: curve('5,-24 15,-22 25,-26'), gap: 8, r: 2.4, shape: 'drop' }],
    },
    { d: loop('58,-52 66,-50 66,-42 58,-38 51,-42 51,-49'), dye: 'saffron', ink: 2.8 },
  ],
  /** An arched door standing open, light behind it; stands on 0,0. */
  door: (dye = 'violet') => [
    { d: `${loop('-52,0! -52,-92 -40,-122 0,-146! 40,-122 52,-92 52,0!')}${loop('-37,0! -37,-88 -28,-108 0,-126! 28,-108 37,-88 37,0!')}`, dye, rows: [{ d: curve('-44.5,-6 -44.5,-90 -34,-115 0,-136 34,-115 44.5,-90 44.5,-6'), gap: 11, r: 2.8, shape: 'diamond' }] },
    { d: loop('-37,0! -37,-88 -28,-108 -18,-114! -14,-60 -16,10!'), dye: 'madder', rows: [{ d: curve('-27,-90 -26,-50 -27,-12'), gap: 13, r: [2.4, 3.4, 2.4], shape: 'drop' }], holes: [{ x: -19, y: -48, r: 2 }] },
  ],
  /** A sheet somebody has written on; its middle is 0,0. */
  paper: () => [{
    d: loop('-34,-46! -10,-49 14,-45 35,-48! 33,-16 37,12 34,40! 22,37 12,45! 0,39 -10,46! -22,40 -36,44! -33,14 -37,-16'),
    dye: 'bone',
    lines: [
      { d: curve('-24,-34 -18,-38 -14,-32 -8,-37 -4,-33 6,-36'), w: 1.9 },
      { d: curve('-24,-20 -16,-23 -10,-18 0,-22 10,-19 22,-22'), w: 1.7 },
      { d: curve('-24,-8 -12,-10 -4,-6 8,-10 14,-7'), w: 1.7 },
      { d: curve('-24,4 -14,1 -6,6 4,2'), w: 1.7 },
      { d: 'M8,24L26,21M10,29L24,27', w: 2.2 },
    ],
    patches: [{ d: oval(-16, 23, 10), dye: 'madder', ink: 0 }],
    rows: [{ d: oval(-16, 23, 6), gap: 6.2, r: 1.3 }],
  }],
  /** A telephone with a will of its own; stands on 0,0, the receiver lies on top. */
  telephone: (dye = 'indigo') => [
    { d: loop('-46,0! -44,-20 -26,-40 -20,-58! 20,-58! 26,-40 44,-20 46,0!'), dye, rows: [{ d: curve('-38,-6 0,-6 38,-6'), gap: 8.4, r: 1.8 }] },
    { d: oval(0, -27, 18), dye: 'bone', ink: 3, rows: [{ d: oval(0, -27, 11.6), gap: 9.1, r: 3 }], holes: [{ x: 0, y: -27, r: 2 }] },
    { d: loop('-10,-56! 10,-56! 14,-68! -14,-68!'), dye: 'saffron', ink: 2.8 },
    ...receiver('rose'),
  ],
  /** Only the receiver, its middle at 0,-74. */
  receiver: (dye = 'rose') => receiver(dye),
  /** A long scarf in the wind; hangs from 0,0 and flies back. */
  scarf: (dye = 'madder') => [
    {
      d: loop('8,-9! -12,-14 -36,-6 -60,-12 -86,-2! -90,14 -84,24! -62,14 -36,20 -12,12 6,12!'),
      dye,
      patches: [-22, -46, -70].map((x) => ({ d: loop(`${x - 4},-24! ${x + 5},-24! ${x + 3},4 ${x + 7},30! ${x - 3},30! ${x - 6},4`), dye: 'bone' as const, ink: 1.6 })),
    },
    ...[0, 1, 2, 3].map((i): Sheet => ({ d: limb([[-85, 1 + i * 6, 2.2], [-96, 1 + i * 8, 2], [-104, -3 + i * 10, 1.6]]), dye: 'bone', ink: 2 })),
  ],
  /** Price tag on a string; hangs from 0,0. */
  tag: (dye = 'madder') => [
    { d: limbLine('M0,0C-3,12 4,20 0,34', 1.3), dye: 'saffron', ink: 1.8 },
    {
      d: loop('0,20! 15,30 34,46! 34,114! 16,118 -16,117 -34,113! -34,46! -15,30'),
      dye,
      patches: [{ d: loop('-40,98! 40,96! 40,124! -40,124!'), dye: 'saffron', ink: 2.2 }],
      rows: [{ d: 'M-24,107L24,106', gap: 9.6, r: 2.2 }],
      holes: [{ x: 0, y: 35, r: 4.4 }, { x: -13, y: 60, r: 6.6 }, { x: 13, y: 84, r: 6.6 }, { x: 0, y: 72, r: 11.5, shape: 'slit', turn: 40 }],
      lines: [{ d: oval(-13, 60, 10.5), w: 1.6 }, { d: oval(13, 84, 10.5), w: 1.6 }],
    },
  ],
  /** Purse with a drawstring; stands on 0,0. */
  purse: (dye = 'leaf') => [
    { d: loop('-14,-52! -30,-74 -14,-70 -8,-80! 0,-70 10,-80! 14,-70 30,-72 14,-52!'), dye, ink: 3.4 },
    { d: loop('-14,-52! 14,-52! 34,-36 40,-14 24,0 -24,0 -40,-14 -34,-36'), dye, rows: [['-26,-26 0,-31 26,-26', 13], ['-32,-15 0,-20 32,-15', 12.8], ['-20,-7 0,-10 20,-7', 13.4]].map(([d, gap]) => ({ d: curve(d as string), gap: gap as number, r: 2.6, shape: 'diamond' as const })), lines: [{ d: curve('-10,-48 -20,-38 -24,-26'), w: 1.8 }, { d: curve('10,-48 20,-40 26,-30'), w: 1.8 }] },
    { d: loop('-20,-58! 20,-58! 20,-49! -20,-49!'), dye: 'saffron', ink: 2.8, rows: [{ d: 'M-14,-53.5L14,-53.5', gap: 7, r: 1.6 }] },
  ],
  /** Two hands that have just agreed; they meet at 0,0. */
  handshake: () => handshake({ skin: 'skin2', sleeve: 'madder' }, { skin: 'skin4', sleeve: 'indigo' }),
  /** Counter bell; stands on 0,0. */
  bell: (dye = 'saffron') => [
    { d: oval(0, -58, 6), dye: 'madder', ink: 3 },
    { d: loop('-38,-12! -36,-34 -18,-52 0,-54 18,-52 36,-34 38,-12!'), dye, rows: [{ d: curve('-28,-22 0,-28 28,-22'), gap: 9, r: 2.6, shape: 'drop' }], lines: [{ d: curve('-26,-32 -18,-42 -8,-46'), w: 1.8 }] },
    { d: poly('-46,-12 46,-12 42,0 -42,0'), dye: 'walnut', rows: [{ d: 'M-34,-6L34,-6', gap: 8.5, r: 1.5 }] },
  ],

  // ---- The Crowd, shop signs

  /** Handbell, mouth down; the hand goes round 0,0. */
  handbell: (dye = 'saffron') => [
    { d: limb([[0, -30, 7], [0, -8, 9], [0, 22, 6]]), dye: 'walnut', lines: [{ d: 'M-8,-22L8,-22', w: 1.8 }, { d: 'M-6,14L6,14', w: 1.8 }] },
    { d: limb([[4, 70, 3], [12, 100, 3.4], [15, 112, 10]]), dye: 'walnut', ink: 3.4 },
    {
      d: loop('-13,22! 0,17 13,22! 26,34 30,58 36,80 52,94! 50,104! 0,109 -50,104! -52,94! -36,80 -30,58 -26,34'),
      dye,
      patches: [{ d: loop('-60,76! 0,82 60,76! 60,91! 0,97 -60,91!'), dye: 'madder', ink: 2.2 }],
      rows: [{ d: curve('-36,85 0,90 36,85'), gap: 10, r: 2.8, shape: 'diamond' }, { d: curve('-25,60 0,64 25,60'), gap: 10, r: [3, 4.4, 3], shape: 'drop' }, { d: curve('-19,36 0,39 19,36'), gap: 7.6, r: 1.7 }],
      lines: [{ d: curve('-20,30 -23,46 -24,54'), w: 2 }],
    },
  ],
  /** Tailor's scissors, half open, points toward +x; the screw is at 0,0 and the rings lie round -62,±20. */
  scissors: (dye = 'saffron') => [-1, 1].flatMap((s): Sheet[] => [
    {
      d: `${loop(`8,${-7 * s} -12,${-10 * s} -28,${2 * s} -34,${10 * s}! -42,${3 * s} -62,${3 * s} -82,${12 * s} -86,${26 * s} -76,${38 * s} -56,${39 * s} -40,${28 * s} -24,${13 * s} 6,${7 * s}`)}${loop(`-46,${14 * s} -62,${12 * s} -75,${19 * s} -75,${28 * s} -60,${31 * s} -47,${24 * s}`)}`,
      dye, rows: [{ d: curve(`-38,${24 * s} -26,${8 * s} -12,${0}`), gap: 7.4, r: 1.6 }],
    },
    { d: loop(`-10,${-8 * s}! 6,${-14 * s} 40,${-19 * s} 88,${-27 * s}! 60,${-9 * s} 26,${3 * s} 4,${9 * s}!`), dye: 'steam', lines: [{ d: curve(`14,${-6 * s} 44,${-13 * s} 74,${-22 * s}`), w: 1.6 }] },
    ...(s > 0 ? [{ d: oval(0, 0, 7), dye: 'madder', ink: 3, holes: [{ x: 0, y: 0, r: 3, shape: 'slit', turn: 40 }] }] satisfies Sheet[] : []),
  ]),
  /** Auctioneer's hammer: the hand holds it at 0,0, the head is at 104,0 and strikes downwards. */
  gavel: (dye = 'walnut') => [
    { d: limb([[-26, 0, 8], [10, 0, 6.4], [50, 1, 5.4], [96, 0, 7]]), dye: 'copper', lines: [{ d: 'M62,-6L62,6', w: 1.8 }, { d: 'M69,-6L69,6', w: 1.8 }] },
    {
      d: loop('78,-50! 130,-50! 134,-34 124,-26! 124,26! 134,34 130,50! 78,50! 74,34 84,26! 84,-26! 74,-34'),
      dye,
      patches: [{ d: loop('60,-26! 150,-26! 150,-13! 60,-13!'), dye: 'saffron', ink: 2.2 }, { d: loop('60,13! 150,13! 150,26! 60,26!'), dye: 'saffron', ink: 2.2 }],
      rows: [{ d: 'M90,-19.5L118,-19.5', gap: 7, r: 1.5 }, { d: 'M90,19.5L118,19.5', gap: 7, r: 1.5 }],
      holes: [{ x: 104, y: 0, r: 8, shape: 'star' }],
      lines: [{ d: 'M80,-38L128,-38', w: 1.8 }, { d: 'M80,38L128,38', w: 1.8 }],
    },
  ],
  /** Listening horn: the narrow end is at 0,0, the wide mouth opens at 150,0. */
  horn: (dye = 'saffron') => [
    {
      d: loop('-10,-8! 6,-7 30,-9 66,-14 100,-26 128,-46 148,-66! 160,-40 163,0 160,40 148,66! 128,46 100,26 66,14 30,9 6,7 -10,8!'),
      dye,
      patches: [{ d: loop('56,-40! 70,-40! 73,0 70,40! 56,40! 59,0'), dye: 'turquoise', ink: 2.2 }],
      rows: [{ d: curve('64,-10 66,0 64,10'), gap: 6.6, r: 1.9, shape: 'diamond' }, { d: curve('92,-22 97,0 92,22'), gap: 10, r: [3, 4, 3], shape: 'drop', turn: 90 }],
      lines: [{ d: 'M24,-8L24,8', w: 2 }, { d: 'M32,-8L32,8', w: 2 }, { d: curve('106,-22 122,-34 134,-46'), w: 2 }],
    },
    { d: oval(150, 0, 27, 69), dye, ink: 4, rows: [{ d: oval(150, 0, 23, 64), gap: 10, r: 1.6 }] },
    { d: oval(151, 0, 19, 58), dye: ['#6b1f3c', '#3a1030'], ink: 2.8 },
  ],
  /** Iron arm on the wall, reaching to +x: a shop sign hangs from its hook at 0,0, the wall is at -96. */
  bracket: (dye = ['#4a3350', '#2a1a34']) => [
    { d: limb([[-92, 18, 3.4], [-62, 16, 3.4], [-38, -6, 3.2], [-30, -26, 3]]), dye, ink: 3 },
    { d: limb([[-66, -26, 3], [-52, -14, 3], [-58, -2, 3], [-68, -8, 2.6], [-62, -13, 2]]), dye, ink: 3 },
    { d: loop('-102,-32! 2,-31! 12,-30 18,-36 14,-42! 26,-38 25,-25 10,-21! -102,-20!'), dye, rows: [{ d: 'M-84,-26L-6,-26', gap: 13, r: 2, shape: 'diamond' }] },
    { d: `${oval(0, -8, 9, 13)}${oval(0, -8, 4.4, 8)}`, dye, ink: 2.8 },
    { d: loop('-108,-46! -94,-46! -92,0 -94,36! -108,36!'), dye, holes: [{ x: -100, y: -37, r: 2.6 }, { x: -100, y: 27, r: 2.6 }] },
  ],
} satisfies Record<string, (dye?: Dye) => Art>

function limbLine(d: string, r = 1.6): string {
  const [x0, y0, ...rest] = d.match(/-?[\d.]+/g)!.map(Number) as [number, number, ...number[]]
  const last = rest.slice(-2) as [number, number]
  const middle = rest.length > 2 ? [[(rest[0]! + rest[2]!) / 2, (rest[1]! + rest[3]!) / 2, r] as [number, number, number]] : []
  return limb([[x0, y0, r], ...middle, [...last, r]])
}

function receiver(dye: Dye): Sheet[] {
  return [{
    d: loop('-56,-60! -52,-76 -34,-86 0,-88 34,-86 52,-76 56,-60! 44,-56 32,-60! 28,-70 10,-74 -10,-74 -28,-70 -32,-60! -44,-56'),
    dye, rows: [{ d: curve('-46,-66 -38,-65'), gap: 5, r: 1.6 }, { d: curve('38,-65 46,-66'), gap: 5, r: 1.6 }, { d: curve('-24,-79 0,-81 24,-79'), gap: 9.6, r: 2 }],
  }]
}

export type PropName = keyof typeof drawings
export const propNames = Object.keys(drawings) as PropName[]

const kept = new Map<string, Art>()

/** A thing from the library, in its usual dye or another one. */
export function prop(name: PropName, dye?: Dye): Art {
  const draw: (dye?: Dye) => Art = drawings[name]
  const key = `${name} ${dye ?? ''}`
  let art = kept.get(key)
  if (!art) kept.set(key, (art = glue(draw(dye))))
  return art
}

// ---- parts for goods: metals, sticks and hoops

export const brass: Dye = ['#ffcf3f', '#c8720f']
export const silver: Dye = ['#f6f8ff', '#a9b3d6']
/** What a window, a lens or a bulb looks like with a lamp behind it. */
export const lit: Dye = ['#fffbe0', '#ffd873']

/** A stick or a wire through points `[x, y, radius]`. */
export const rod = (dye: Dye, bone: [number, number, number][], ink = 2.8): Sheet => ({ d: limb(bone), dye, ink })

/** An upright hoop, `thick` from edge to edge. */
export const hoop = (dye: Dye, x: number, y: number, rx: number, ry: number, thick: number, ink = 3): Sheet => ({ d: `${oval(x, y, rx, ry)}${oval(x, y, rx - thick, ry - thick)}`, dye, ink })

// ---- For the slides of the Tea House and the Tall Tales

/** Light of another colour behind a whole slide; unlike a lamp it leaves hands and faces alone. Comes first in the scene. */
export const lightSheet = (top: string, bottom: string): Sheet => ({ d: loop('-120,-120! 120,-120! 120,120! -120,120!'), dye: [top, bottom], ink: 0, edge: 0 })

/** A tulip glass without its saucer, full up to `tea` (the rim is at -86, the foot at 0) or quite empty. */
export const bareGlass = (tea = 30): Sheet[] => glassWith(tea).slice(1)
