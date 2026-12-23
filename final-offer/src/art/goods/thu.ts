import { placed } from '../art.ts'
import { curve, loop, oval, poly } from '../path.ts'
import { brass, hoop, lit, rod, silver } from '../props.ts'
import type { Dye, GoodsArt, Patch, Sheet } from '../types.ts'

// ---- very old, and not dry yet

const antique: Sheet[] = [
  ...[-1, 1].map((side) => rod('ink', [[side * 10, -92, 3.6], [side * 27, -96, 3.8], [side * 33, -78, 3.6], [side * 25, -62, 3.4]], 2.6)),
  // the brush is still in it
  ...placed([rod('leaf', [[0, 0, 3], [0, -34, 2.6]], 2.8), { d: loop('-5,-32! 5,-32! 4,-24! -4,-24!'), dye: silver, ink: 2.4 }, { d: loop('-5,-32! -8,-41 0,-52! 8,-41 5,-32!'), dye: 'copper', ink: 2.6 }], { x: 2, y: -100, turn: 20 }),
  {
    d: loop('-17,0! -15,-7! -6,-12! -20,-32 -31,-54 -27,-70 -10,-80! -8,-98! 8,-98! 10,-80! 27,-70 31,-54 20,-32 6,-12! 15,-7! 17,0!'), dye: 'copper',
    patches: [
      { d: loop('-40,-76! 0,-69 40,-76! 40,-67! 0,-60 -40,-67!'), dye: 'ink' },
      { d: loop('-40,-37! 0,-30 40,-37! 40,-60! 0,-53 -40,-60! '), dye: ['#ffd28a', '#ec9a4c'], ink: 0 },
      { d: loop('-40,-37! 0,-30 40,-37! 40,10! -40,10!'), dye: 'ink' },
      // a telephone of the ancient world
      { d: loop('-12,-37! -10,-43 -5,-48! 5,-48! 10,-43 12,-37! 0,-35'), dye: 'ink', ink: 0 }, { d: oval(0, -41.6, 3.4), dye: 'saffron', ink: 0 },
      { d: loop('-15,-47! -13,-53 0,-55 13,-53 15,-47! 8,-47! 6,-50 -6,-50 -8,-47!'), dye: 'ink', ink: 0 },
    ],
    rows: [{ d: curve('-21,-69 0,-64 21,-69'), gap: 7.2, r: 2, shape: 'diamond' }, { d: curve('-18,-29 0,-24 18,-29'), gap: 8, r: 2.6, shape: 'drop' }],
    lines: [{ d: curve('29,-60! 21,-55! 25,-49! 18,-44!'), w: 2 }, { d: curve('-29,-46! -21,-49! -23,-55!'), w: 2 }],
  },
  { d: loop('-14,-104! 14,-104! 12,-95! -12,-95!'), dye: 'ink', ink: 3 },
  // wet
  { d: loop('6,-16! 10,-10 9,-3 14,0! 30,0 24,-4 14,-4'), dye: 'ink', ink: 1 },
  { d: loop('28,-24! 58,-24! 56,0! 30,0!'), dye: 'turquoise', ink: 3.4, rows: [{ d: 'M35,-8L51,-8', gap: 8, r: 1.9 }] },
  { d: loop('26,-27! 60,-27! 60,-20! 53,-20 51,-12 47,-12 46,-20 26,-20!'), dye: 'ink', ink: 2.4 },
]

// ---- the part with the low notes

const piano: Sheet[] = [
  // the lid, up on its stick
  { d: loop('-66,-66! -72,-100 -64,-122 -44,-130 -22,-124 -6,-110 14,-104 40,-106! 34,-98! 41,-91! 34,-84! 40,-66!'), dye: 'violet', patches: [{ d: loop('-58,-66! -62,-98 -55,-114 -43,-120 -26,-115 -10,-101 12,-95 50,-96! 50,-66!'), dye: 'indigo' }], rows: [{ d: curve('-52,-76 -53,-98 -43,-110 -28,-105 -12,-92 8,-86 26,-86'), gap: 10.6, r: 2.4, shape: 'drop' }] },
  rod(brass, [[-28, -60, 2.2], [-6, -100, 2.2]], 2.6),
  // the one leg that came with it, and what does for the other
  { d: loop('-60,-36! -40,-36! -44,-22 -46,-9! -54,-9! -56,-22'), dye: 'violet', ink: 3.4 }, { d: oval(-50, -5, 5), dye: brass, ink: 2.8 },
  { d: loop('6,-12! 48,-12! 48,0! 6,0!'), dye: 'leaf', ink: 3, lines: [{ d: 'M10,-6L44,-6', w: 1.4 }] },
  { d: loop('10,-23! 44,-24! 44,-12! 10,-12!'), dye: 'saffron', ink: 3, holes: [{ x: 18, y: -18, r: 1.8 }, { x: 36, y: -18, r: 1.8 }] },
  { d: loop('5,-33! 40,-33! 40,-23! 5,-23!'), dye: 'turquoise', ink: 3 },
  // the case, sawn off
  { d: loop('-72,-68! 40,-68! 34,-61! 41,-54! 34,-47! 40,-40! 34,-33! -72,-33!'), dye: 'violet', rows: [{ d: 'M-60,-39L26,-39', gap: 10.8, r: 2.2, shape: 'diamond' }] },
  {
    d: loop('-64,-61! 36,-61! 40,-54! 35,-45! -64,-45!'), dye: 'steam', ink: 2.8, edge: 0.3,
    lines: Array.from({ length: 9 }, (_, i) => ({ d: `M${-53 + i * 10.4},-61L${-53 + i * 10.4},-45`, w: 1.8, taper: 'none' as const })),
    patches: [0, 1, 3, 4, 5, 7, 8].map((i) => ({ d: poly(`${-56 + i * 10.4},-62 ${-50 + i * 10.4},-62 ${-50 + i * 10.4},-52 ${-56 + i * 10.4},-52`), dye: 'ink' as const, ink: 0 })),
  },
]

// ---- it said nothing about claws

const toes = (dye: Dye): Sheet[] => [
  { d: loop('-8,-28! 7,-28! 8,-14 18,-10 28,-7 29,0! -8,0! -11,-8'), dye, ink: 3.2, lines: [{ d: curve('-6,-10 -4,-7 -6,-4'), w: 1.6 }] },
  ...[[29, 5], [25, 3.6], [21, 3.2]].map(([x, size]): Sheet => ({ d: oval(x!, -size! - 0.6, size! * 0.9, size!), dye, ink: 2 })).reverse(),
]

const bathtub: Sheet[] = [
  ...placed(toes('skin2'), { x: -40, y: -5, turn: 17, size: 1.1 }), ...placed(toes('skin2'), { x: 32, y: -2, turn: -7, size: 1.1 }),
  ...placed([
    // foam, and who was here first
    { d: loop('-62,-66! -64,-80 -50,-86 -40,-80 -32,-92 -16,-90 -10,-80 4,-86 18,-78 22,-66!'), dye: ['#ffffff', '#cdeef2'], ink: 3.4, edge: 0.5, lines: [{ d: curve('-52,-74 -46,-79 -40,-74'), w: 1.7 }, { d: curve('-28,-80 -20,-84 -15,-77'), w: 1.7 }] },
    { d: loop('22,-68! 20,-82 30,-84 36,-88 32,-98 38,-107 50,-106 55,-97 51,-88 58,-78 56,-68!'), dye: brass, ink: 3.2, lines: [{ d: curve('28,-77 36,-73 43,-78'), w: 1.8 }], patches: [{ d: oval(47, -99, 2.2), dye: 'ink', ink: 0 }] },
    { d: loop('54,-99! 64,-97 65,-93 53,-91!'), dye: 'madder', ink: 2.6 },
    // tap
    rod(brass, [[-80, -58, 4], [-84, -84, 4], [-74, -98, 4], [-62, -90, 4.4]], 3), { d: loop('-91,-80! -77,-80! -77,-73! -91,-73!'), dye: 'madder', ink: 2.6 },
    {
      d: loop('-76,-64! 78,-64! 72,-40 58,-22 38,-16 -40,-16 -60,-22 -72,-40'), dye: 'turquoise',
      rows: [{ d: curve('-59,-46 0,-42 60,-46'), gap: 13.2, r: [3, 4.6, 3], shape: 'drop' }, { d: curve('-46,-27 0,-25 48,-27'), gap: 10, r: 2.2 }],
    },
    { d: loop('-84,-72! 86,-72! 90,-66 84,-60! -82,-60! -88,-66'), dye: 'bone', ink: 3.6 },
  ], { y: -9 }),
]

// ---- five eyes on you, and an answer

const fan = [-76, -38, 0, 38, 76]
const plumeLength = (turn: number) => (turn ? 88 : 104)
const plume = (turn: number, long: number, dye: Dye, eye: boolean): Sheet[] => placed([
  { d: loop(`-4,0! -15,${-long * 0.68} -14,${-long + 8} 0,${-long} 14,${-long + 8} 15,${-long * 0.68} 4,0!`), dye, ink: 3, rows: [{ d: `M0,-26L0,${-long + (eye ? 38 : 12)}`, gap: 8, r: 1.8, shape: 'drop' }] },
  ...(eye ? [
    { d: oval(0, -long + 18, 10.6, 10), dye: 'saffron', ink: 2.4 } satisfies Sheet,
    { d: oval(0, -long + 18, 7.6, 6.6), dye: 'steam', ink: 1.8, edge: 0.2 } satisfies Sheet,
  ] : []),
], { y: -26, turn })

const peacock: Sheet[] = [
  ...[-95, -57, -19, 19, 57, 95].flatMap((turn) => plume(turn, 72, 'turquoise', false)),
  ...fan.flatMap((turn) => plume(turn, plumeLength(turn), 'leaf', true)),
  // they all look at the customer
  ...fan.map((turn): Sheet => {
    const a = (turn * Math.PI) / 180, far = plumeLength(turn) - 18
    return { d: oval(Math.sin(a) * far + 2.6, -26 - Math.cos(a) * far + 1, 3.2), dye: 'ink', ink: 0, edge: 0 }
  }),
  rod(brass, [[-8, -12, 2.4], [-9, -2, 2.4], [0, -1, 2.2]], 2.4), rod(brass, [[8, -12, 2.4], [8, -2, 2.4], [18, -1, 2.2]], 2.4),
  ...[-6, 0, 6].map((x) => rod('saffron', [[-3 + x * 0.3, -80, 1.3], [-5 + x, -90, 1.3]], 1.8)),
  ...[-6, 0, 6].map((x): Sheet => ({ d: oval(-5 + x * 1.1, -91, 2.4), dye: 'madder', ink: 1.8 })),
  // nose in the air
  { d: loop('4,-81! 23,-86! 17,-76 6,-71!'), dye: 'saffron', ink: 2.8 },
  {
    d: loop('-14,-78 -6,-84 5,-82 10,-76 8,-68 7,-60 15,-46 20,-28 10,-12 -8,-11 -20,-24 -17,-42 -7,-58 -11,-70'), dye: 'indigo',
    lines: [{ d: curve('-4,-77 0,-73 5,-76'), w: 2.4 }],
  },
  // round his neck
  rod('walnut', [[-7, -56, 1.3], [-18, -38, 1.3]], 1.8), rod('walnut', [[8, -56, 1.3], [18, -38, 1.3]], 1.8),
  { d: loop('-25,-40! 25,-42! 26,-16! -24,-15!'), dye: ['#fffaf0', '#f3d9a6'], ink: 3, edge: 0.4, lines: [{ d: 'M-16,-20L-16,-36L-4,-20L-4,-36', w: 4.4, taper: 'none', colour: '#b5193f' }, { d: oval(9.4, -28.4, 7.2, 7.6), w: 4.4, taper: 'none', colour: '#b5193f' }] },
]

// ---- the other shop has noticed

const brick = (x: number, y: number, w: number, dye: Dye): Sheet => ({ d: loop(`${x},${y}! ${x + w},${y - 1}! ${x + w},${y - 13}! ${x},${y - 13}!`), dye, ink: 2.8 })
const course = (i: number) => (i % 2 ? 22 : 13)

const door: Sheet[] = [
  // what came along when it was taken out
  ...[0, 1, 2, 3, 4, 5].flatMap((i) => [
    brick(-36 - course(i), -13 - i * 14, course(i) + 6, i % 3 ? 'copper' : 'rose'),
    brick(30, -13 - ((i * 14 + 14) % 84), course(i + 1) + 6, i % 3 ? 'rose' : 'copper'),
  ]),
  { d: loop('-38,0! -38,-92 -28,-114 0,-124 28,-114 38,-92 38,0!'), dye: 'leaf', rows: [{ d: curve('-32.5,-8 -32.5,-91 -23,-109 0,-118 23,-109 32.5,-91 32.5,-8'), gap: 10, r: 2.1, shape: 'diamond' }] },
  {
    d: loop('-26,0! -26,-88 -20,-102 0,-110 20,-102 26,-88 26,0!'), dye: 'madder', ink: 3.4,
    patches: [{ d: loop('-17,-66! -17,-86 -12,-95 0,-99 12,-95 17,-86 17,-66!'), dye: lit }],
    rows: [{ d: loop('-16,-10! -16,-31! 16,-31! 16,-10!'), gap: 7.6, r: 1.8 }],
    holes: [{ x: 0, y: -20.5, r: 6, shape: 'star' }],
  },
  // is this still the way in?
  {
    d: loop('-14,-64! -14,-80 -8,-89 0,-91 8,-89 14,-80 14,-64!'), dye: 'skin3', ink: 2.4,
    patches: [
      { d: loop('-16,-82! -5,-85 6,-84 16,-81! 16,-96! -16,-96!'), dye: 'ink', ink: 0 },
      ...[-5.6, 5.6].flatMap((x): Patch[] => [{ d: oval(x, -75, 4.6, 4.8), dye: 'steam', ink: 1.8 }, { d: oval(x + 1.6, -74, 2), dye: 'ink', ink: 0 }]),
    ],
  },
  { d: loop('-20,-66! 20,-66! 20,-60! -20,-60!'), dye: brass, ink: 2.6 },
  ...[-13, -8, 8, 13].map((x): Sheet => ({ d: oval(x, -65, 2.8, 4.2), dye: 'skin3', ink: 1.8 })),
  // letter flap and knob
  { d: loop('-10,-50! 10,-50! 10,-42! -10,-42!'), dye: brass, ink: 2.4 }, { d: oval(20, -46, 4.4), dye: brass, ink: 2.6 },
  // the bell that rang
  rod('walnut', [[34, -100, 2.2], [48, -112, 2.2], [56, -104, 2]], 2.2),
  ...placed({ d: loop('-10,14! -7,4 0,-3 7,4 10,14! 0,17'), dye: brass, ink: 2.8, holes: [{ x: 0, y: 7, r: 2.2 }] }, { x: 56, y: -100, turn: -16 }),
]

// ---- no frame was wide enough

const portrait: Sheet[] = [
  { d: loop('-14,-112! -20,-122 -8,-122 0,-131 8,-122 20,-122 14,-112!'), dye: 'turquoise', ink: 3.2, holes: [{ x: 0, y: -121, r: 3, shape: 'star' }] },
  {
    d: loop('-48,-116! 48,-116! 44,-58 48,0! -48,0! -44,-58'), dye: brass,
    rows: [{ d: loop('-39.5,-108! 39.5,-108! 39.5,-8! -39.5,-8!'), gap: 9.6, r: 2.3, shape: ['round', 'diamond'] }],
  },
  {
    d: loop('-31,-100! 31,-100! 31,-16! -31,-16!'), dye: ['#6fd0c4', '#1c7f8c'], ink: 3, edge: 0.6,
    patches: [
      { d: loop('-34,-10! -30,-27 -14,-34 14,-34 30,-27 34,-10!'), dye: 'indigo' }, { d: poly('-10,-36 10,-36 0,-18'), dye: 'steam', ink: 2 },
      ...[-1, 1].map((side): Patch => ({ d: loop(`${side * 16},-79 ${side * 25},-75 ${side * 24},-60 ${side * 17},-56`), dye: ['#4a2433', '#1f0d18'], ink: 2 })),
      { d: loop('-19,-74 -14,-90 0,-95 14,-90 19,-74 20,-56 14,-38 0,-31 -14,-38 -20,-56'), dye: 'skin3' },
      ...[-8, 8].flatMap((x): Patch[] => [{ d: oval(x, -63, 5.4, 4.4), dye: 'steam', ink: 1.8 }, { d: oval(x + 1.8, -62.6, 2.2), dye: 'ink', ink: 0 }]),
      { d: loop('-4,-36! 4,-36! 2,-33 -2,-33!'), dye: 'madder', ink: 1.4 },
    ],
    // three hairs, and what they are asked to do
    lines: [{ d: curve('-15,-69 -8,-72 -3,-69'), w: 3 }, { d: curve('3,-70 9,-74 15,-71'), w: 3 }, ...['-20,-78 -10,-91 4,-93 17,-83', '-21,-75 -10,-87 5,-89 18,-79', '-21,-72 -9,-83 6,-85 18,-76'].map((d) => ({ d: curve(d), w: 2.2 }))],
  },
  { d: loop('0,-45! 12,-51 28,-43 46,-42 58,-50 60,-62! 70,-50 61,-34 42,-29 20,-33 0,-40! -20,-33 -42,-29 -61,-34 -70,-50 -60,-62! -58,-50 -46,-42 -28,-43 -12,-51'), dye: ['#4a2433', '#1f0d18'], ink: 3, lines: [{ d: curve('8,-43 28,-37 48,-37'), w: 1.4, colour: '#8a5a63' }, { d: curve('-8,-43 -28,-37 -48,-37'), w: 1.4, colour: '#8a5a63' }] },
  { d: loop('-4,-62! 4,-62! 9,-50 5,-44 -5,-44 -9,-50'), dye: 'skin3', ink: 2.6 },
]

// ---- locked, and then locked again

const padlock = (x: number, y: number, size: number, dye: Dye, turn: number): Sheet[] => placed([
  { ...hoop(silver, 0, -10, 8, 10, 4, 2.6) },
  { d: loop('-13,-9! 13,-9! 14,4 10,13 -10,13 -14,4'), dye, ink: 3, holes: [{ x: 0, y: -0.5, r: 3 }, { x: 0, y: 5, r: 3.6, shape: 'slit' }] },
], { x, y, turn, size })

const suitcase: Sheet[] = [
  { d: `${loop('-22,-80! -20,-100 0,-104 20,-100 22,-80!')}${loop('-13,-80! -12,-92 0,-95 12,-92 13,-80!')}`, dye: 'walnut', ink: 3.4 },
  // one sock tried to leave
  {
    d: loop('56,-48! 74,-50 84,-42 82,-22 95,-14 94,-4 80,-1 68,-8 69,-32 56,-34!'), dye: 'steam', ink: 3,
    patches: [{ d: poly('62,-60 69,-60 69,-30 62,-30'), dye: 'madder', ink: 1.6 }, { d: poly('66,-37 90,-33 90,-26 66,-30'), dye: 'madder', ink: 1.6 }, { d: poly('66,-22 90,-18 80,-12 66,-14'), dye: 'madder', ink: 1.6 }, { d: loop('86,-20! 100,-20! 100,4! 86,4! 83,-8'), dye: 'madder', ink: 1.6 }],
  },
  {
    d: loop('-60,-82! 60,-82! 65,-60 62,-2! -62,-2! -65,-60'), dye: 'copper',
    patches: [
      ...[-1, 1].flatMap((side): Patch[] => [{ d: poly(`${side * 70},-90 ${side * 40},-90 ${side * 70},-60`), dye: 'saffron' }, { d: poly(`${side * 70},6 ${side * 40},6 ${side * 70},-24`), dye: 'saffron' }]),
      { d: oval(-40, -26, 11), dye: 'turquoise' }, { d: poly('24,-28 46,-32 49,-16 27,-12'), dye: 'violet' },
    ],
    holes: [{ x: -40, y: -26, r: 6.4, shape: 'star' }, { x: 37, y: -22, r: 5.6, shape: 'moon' }],
    rows: [{ d: 'M-32,-75L32,-75', gap: 9, r: 1.7 }],
  },
  // light in the crack: something is on in there
  { d: loop('-63,-52! 0,-54 63,-52! 63,-45! 0,-43 -63,-45!'), dye: lit, ink: 2.8, edge: 0.4 },
  ...[-26, 26].map((x): Sheet => ({ d: loop(`${x - 6},-84! ${x + 6},-84! ${x + 6},0! ${x - 6},0!`), dye: 'leaf', ink: 3, rows: [{ d: `M${x},-76L${x},-8`, gap: 9.6, r: 1.7 }] })),
  ...padlock(-26, -44, 0.86, 'madder', 8), ...padlock(26, -45, 0.86, 'indigo', -10), ...padlock(0, -40, 1.36, brass, 4),
]

// ---- Friday: everything must go

const slats = [-79, -72, -65, -58]
const awning: Sheet = {
  d: loop('-60,-107! 60,-107! 76,-86! 66,-78 54,-85! 43,-77 32,-85! 21,-77 11,-85! 0,-77 -11,-85! -21,-77 -32,-85! -43,-77 -54,-85! -66,-78 -76,-86!'), dye: 'madder',
  patches: [-43, 0, 43].map((x) => ({ d: loop(`${x * 0.84 - 9},-109! ${x * 0.84 + 9},-109! ${x + 11},-85! ${x + 10},-70! ${x - 10},-70! ${x - 11},-85!`), dye: 'bone' as const })),
}
const shop: Sheet[] = [
  { d: loop('-60,-100! 60,-100! 60,0! -60,0!'), dye: 'violet', rows: [-54, 54].map((x) => ({ d: `M${x},-72L${x},-10`, gap: 11, r: 2.4, shape: 'diamond' as const })) },
  // inside, the lamp is on
  { d: loop('-47,-90! 47,-90! 47,-6! -47,-6!'), dye: lit, ink: 3, edge: 0.3 },
  // what nobody bought
  { d: loop('-35,-19! -38,-28 -33,-33 -34,-39! -22,-39! -23,-33 -18,-28 -21,-19!'), dye: 'copper', ink: 2.4 }, rod('walnut', [[-23, -35, 1.5], [-10, -41, 1.7]], 2),
  { d: loop('-6,-30! 14,-30! 10,-21 6,-19! 2,-19! -2,-21'), dye: 'turquoise', ink: 2.4 },
  { d: loop('24,-19! 28,-25 24,-31 30,-41! 36,-31 32,-25 36,-19!'), dye: 'madder', ink: 2.4, holes: [{ x: 30, y: -31, r: 2.4, shape: 'drop' }] },
  { d: loop('-52,-22! 52,-22! 52,-15! -52,-15!'), dye: brass, ink: 2.8 },
  { d: loop('-47,-16! 47,-16! 47,0! -47,0!'), dye: 'turquoise', ink: 3, rows: [{ d: 'M-38,-8.6L38,-8.6', gap: 12.6, r: 3.2, shape: ['diamond', 'round'] }] },
  // the shutter, as far down as anybody had the heart to pull it
  { d: loop('-49,-94! 49,-94! 49,-53! -49,-49!'), dye: 'indigo', ink: 3.2, lines: slats.map((y) => ({ d: `M-48,${y + 2}L48,${y}`, w: 2.4, taper: 'none' as const })) },
  { d: loop('-52,-54! 52,-58! 52,-51! -52,-47!'), dye: silver, ink: 2.8 }, hoop(silver, 0, -46, 5, 5, 2.6, 2.2),
  awning,
  { d: loop('-46,-129! 46,-129! 50,-118 46,-106! -46,-106! -50,-118'), dye: brass, rows: [{ d: 'M-37,-117.6L-16,-117.6', gap: 9.6, r: 2.4 }, { d: 'M16,-117.6L37,-117.6', gap: 9.6, r: 2.4 }], holes: [{ x: 0, y: -117.6, r: 7, shape: 'star' }] },
  { d: loop('-66,-4! 66,-4! 66,0! -66,0!'), dye: 'walnut', ink: 3 },
  // like everything else in here
  rod('walnut', [[62, -85, 1.4], [70, -69, 1.4]], 2),
  ...placed({ d: loop('0,-4! 13,6! 13,34! -13,34! -13,6!'), dye: 'madder', ink: 3, holes: [{ x: 0, y: 5, r: 2.4 }, { x: -5, y: 15, r: 2.8 }, { x: 5, y: 27, r: 2.8 }, { x: 0, y: 21, r: 6, shape: 'slit', turn: 40 }] }, { x: 70, y: -69, turn: -9 }),
]

export const goodsArt: GoodsArt[] = [
  { id: 'antique', art: antique },
  { id: 'piano', art: piano },
  { id: 'bathtub', art: bathtub },
  { id: 'peacock', art: peacock },
  { id: 'door', art: door },
  { id: 'portrait', art: portrait },
  { id: 'suitcase', art: suitcase },
  { id: 'shop', art: shop },
]
