import { glue, placed } from '../art.ts'
import { curve, limb, loop, oval, poly } from '../path.ts'
import { brass, hoop, lit, rod } from '../props.ts'
import type { Dye, GoodsArt, Patch, Sheet } from '../types.ts'

// ---- comes with somebody who was asleep on it

const foot = (dye: Dye): Sheet => ({ d: loop('-6,10! -7,-6 -5,-22 -9,-31 -4,-37 4,-37 9,-31 7,-18 8,-4 7,10!'), dye, ink: 3, lines: [{ d: 'M-3,-36L-3,-30M1,-37L1,-31M5,-35L5,-30', w: 1.5 }] })

const carpet: Sheet[] = [
  ...placed(foot('skin3'), { x: 60, y: -40, turn: 62, size: 1.05 }),
  ...placed(foot('skin3'), { x: 58, y: -26, turn: 86, size: 1.05 }),
  // the end that cannot wait
  {
    d: loop('-40,-24! -64,-15 -80,-22 -97,-30! -103,-14! -82,-4 -60,1 -20,0!'), dye: 'turquoise', ink: 3.6,
    rows: [{ d: curve('-93,-20 -80,-13 -64,-7'), gap: 11, r: 3.2, shape: 'diamond' }],
  },
  ...[0, 1, 2, 3].map((i) => rod('bone', [[-97 - i * 1.7, -28 + i * 4.4, 1.7], [-107 - i * 1.4, -34 + i * 5.2, 1.6]], 2)),
  {
    d: loop('-44,-62! 60,-60! 68,-46 70,-30 66,-10 58,0! -44,0!'), dye: 'madder',
    patches: [
      ...[-6, 36].map((x): Patch => ({ d: loop(`${x - 9},-70! ${x + 9},-70! ${x + 14},-30 ${x + 9},8! ${x - 9},8! ${x - 4},-30`), dye: 'turquoise' })),
      { d: loop('54,-70! 90,-70! 90,10! 54,10! 61,-30'), dye: 'saffron' },
    ],
    rows: [
      ...[-6, 36].map((x) => ({ d: curve(`${x + 1},-54 ${x + 5},-30 ${x + 1},-7`), gap: 11.4, r: [2.8, 4, 2.8], shape: 'diamond' as const })),
      { d: curve('16,-53 20,-30 16,-8'), gap: 15, r: 5.4, shape: 'star' },
    ],
  },
  { d: oval(-44, -31, 25, 31), dye: 'saffron' },
  { d: oval(-44, -31, 17.5, 23), dye: 'madder', ink: 2.6 },
  { d: oval(-44, -31, 10.4, 14.6), dye: 'turquoise', ink: 2.4, holes: [{ x: -44, y: -31, r: 5.4, shape: 'star' }] },
]

// ---- gone down the sheets

const knotted = (x: number, y: number, long: number, turn: number, dye: Dye): Sheet[] => placed([
  { d: loop(`-3,0! 3,0! 7,${long * 0.5} 3,${long}! -3,${long}! -6,${long * 0.45}`), dye, ink: 2.6, lines: [{ d: curve(`0,4 2,${long * 0.5} 0,${long - 4}`), w: 1.3 }] },
  { d: oval(0, 0, 5, 4), dye, ink: 2.4 },
], { x, y, turn })

const birdcage: Sheet[] = [
  hoop(brass, 0, -121, 8, 8, 4),
  {
    d: loop('-46,-10! -46,-62 -37,-92 -15,-110 0,-114 15,-110 37,-92 46,-62 46,-10!'), dye: brass,
    cuts: [
      loop('-39,-58! -37,-74 -30,-88 -23,-95! -28,-76 -29,-58!'), loop('-23,-58! -22,-78 -14,-100! -7,-104! -11,-84 -12,-58!'),
      loop('-6,-58! -5,-86 0,-105 5,-86 6,-58!'),
      loop('23,-58! 22,-78 14,-100! 7,-104! 11,-84 12,-58!'), loop('39,-58! 37,-74 30,-88 23,-95! 28,-76 29,-58!'),
      ...[-34, -17.5].map((x) => loop(`${x - 5.4},-16! ${x - 5.4},-48! ${x + 5.4},-48! ${x + 5.4},-16!`)),
      loop('-6,-15! -6,-48! 34,-48! 34,-15!'),
    ],
  },
  { d: loop('-50,-59! 50,-59! 50,-49! -50,-49!'), dye: 'madder', ink: 3, rows: [{ d: 'M-40,-54L40,-54', gap: 9.2, r: 1.9, shape: 'diamond' }] },
  // the swing, still moving
  ...placed([rod('walnut', [[-7, 0, 1.2], [-8, 17, 1.2]], 1.8), rod('walnut', [[7, 0, 1.2], [8, 17, 1.2]], 1.8), rod('madder', [[-12, 18, 2.6], [12, 18, 2.6]], 2.4)], { x: 4, y: -49, turn: 12 }),
  // the door
  { d: loop('34,-51! 70,-60! 70,-22! 34,-13!'), dye: brass, ink: 3, cuts: [loop('41,-46! 49,-48! 49,-23! 41,-21!'), loop('55,-49.6! 63,-51.6! 63,-26.6! 55,-24.6!')] },
  { d: loop('-54,-16! 54,-16! 50,0! -50,0!'), dye: 'violet', rows: [{ d: 'M-43,-8L43,-8', gap: 9.8, r: 2.6, shape: ['round', 'diamond'] }] },
  ...knotted(68, -4, 24, -92, 'saffron'), ...knotted(44, -4, 26, -90, 'turquoise'), ...knotted(28, -19, 22, -48, 'rose'), ...knotted(26, -46, 27, -4, 'steam'),
]

// ---- the other half is in another shop, also for double

const candle = (x: number, y: number, tall = 17): Sheet[] => [
  { d: loop(`${x},${y - tall - 17}! ${x + 5},${y - tall - 5} ${x},${y - tall + 1} ${x - 5},${y - tall - 5}`), dye: ['#fff1a0', '#ff8a1e'], ink: 2.4, edge: 0.5 },
  { d: loop(`${x - 4.4},${y - tall}! ${x + 4.4},${y - tall}! ${x + 4.6},${y}! ${x - 4.6},${y}!`), dye: 'steam', ink: 2.6 },
  { d: loop(`${x - 11},${y - 3}! ${x + 11},${y - 3}! ${x + 5},${y + 6} ${x - 5},${y + 6}`), dye: 'madder', ink: 2.8 },
]
const crystal = (x: number, y: number, dye: Dye, size = 1): Sheet => ({ d: poly(`${x},${y} ${x + 5 * size},${y + 8 * size} ${x},${y + 19 * size} ${x - 5 * size},${y + 8 * size}`), dye, ink: 2.4, holes: [{ x, y: y + 8 * size, r: 1.7 * size }] })

const chandelier: Sheet[] = [
  // a stand to hang it from: one side only
  rod('walnut', [[46, -4, 5], [48, -60, 4], [46, -112, 4], [30, -130, 4], [12, -126, 3.4], [10, -116, 3]], 3.4),
  { d: loop('20,0! 24,-9 38,-13 58,-13 70,-9 74,0!'), dye: 'walnut', rows: [{ d: curve('32,-5 47,-7 62,-5'), gap: 8, r: 1.8 }] },
  hoop(brass, 11, -108, 5.4, 7.4, 3.4, 2.6),
  // arms, on the half that has some
  rod(brass, [[6, -46, 4.4], [-24, -36, 4], [-60, -42, 3.6], [-68, -58, 3.4]], 3.2),
  rod(brass, [[6, -62, 4], [-14, -54, 3.6], [-34, -60, 3.4], [-38, -72, 3]], 3.2),
  crystal(-60, -38, 'turquoise', 1.1), crystal(-38, -32, 'violet', 1.1), crystal(-17, -34, 'turquoise', 1.1),
  ...candle(-68, -62), ...candle(-38, -76),
  // the shaft, sawn through
  {
    d: loop('16,-102! 5,-101 0,-94 6,-86! -4,-80 -9,-68 0,-57! -12,-52 -20,-38 -12,-24 2,-20! 2,-12 16,-4!'), dye: brass,
    patches: [{ d: poly('20,-110 9,-104 13,-98 9,-92 13,-86 9,-80 13,-74 9,-68 13,-62 9,-56 13,-50 9,-44 13,-38 9,-32 13,-26 9,-20 13,-14 9,-8 20,0'), dye: 'steam', ink: 2 }],
    rows: [{ d: curve('-13,-37 -4,-33 5,-34'), gap: 8, r: 2.8, shape: 'drop' }, { d: curve('-3,-69 1,-67 5,-68'), gap: 7, r: 2 }],
  },
]

// ---- the moon, as shown to customers

const telescope: Sheet[] = [
  rod('walnut', [[-4, -52, 4], [-34, -2, 3.6]], 3.2), rod('walnut', [[4, -52, 4], [36, -2, 3.6]], 3.2), rod('walnut', [[0, -52, 4], [2, -1, 3.6]], 3.2),
  { d: loop('-12,-60! 12,-60! 10,-46 0,-42 -10,-46'), dye: 'leaf', ink: 3.2, holes: [{ x: 0, y: -52, r: 2.6 }] },
  ...placed([
    { d: loop('-66,-6! -56,-6! -56,6! -66,6!'), dye: 'ink', ink: 3 },
    { d: loop('-58,-8! -22,-9! -22,9! -58,8!'), dye: brass, rows: [{ d: 'M-50,0L-30,0', gap: 9, r: 2.2 }] },
    { d: loop('-26,-12! 22,-13! 22,13! -26,12!'), dye: 'madder', rows: [{ d: 'M-18,0L14,0', gap: 10.6, r: [2.8, 4, 2.8], shape: 'diamond' }] },
    { d: loop('18,-16! 60,-18! 60,18! 18,16!'), dye: 'indigo', holes: [{ x: 31, y: -5, r: 3.4, shape: 'star' }, { x: 45, y: 6, r: 4.6, shape: 'star' }, { x: 48, y: -9, r: 1.8 }, { x: 33, y: 8, r: 1.8 }] },
    { d: loop('57,-21! 66,-21! 66,21! 57,21!'), dye: brass, ink: 3.4 },
  ], { x: 0, y: -66, turn: -28 }),
  // hung from a wire
  rod('walnut', [[34, -108, 1.6], [56, -128, 1.6], [78, -126, 1.6], [82, -114, 1.6]], 2.2),
  { d: loop('86,-116! 72,-112 68,-100 74,-88 88,-86! 80,-93 78,-102 81,-111'), dye: lit, ink: 3, edge: 0.5, holes: [{ x: 73, y: -101, r: 1.5 }] },
]

// ---- hands on hips

const teaGlass = (x: number): Sheet[] => [
  { d: loop(`${x - 7},-22! ${x - 4},-12 ${x - 6},-3 ${x - 4},-1! ${x + 4},-1! ${x + 6},-3 ${x + 4},-12 ${x + 7},-22!`), dye: 'tea', ink: 2.6, patches: [{ d: loop(`${x - 9},-24! ${x + 9},-24! ${x + 9},-18! ${x - 9},-18!`), dye: 'steam', ink: 1.4 }] },
  { d: loop(`${x - 11},-3! ${x + 11},-3! ${x + 7},1 ${x - 7},1`), dye: 'madder', ink: 2.6 },
]

const samovar: Sheet[] = [
  // arms akimbo
  ...[-1, 1].map((side) => rod('walnut', [[side * 28, -72, 5], [side * 46, -65, 5.4], [side * 59, -54, 5], [side * 42, -46, 4.6], [side * 20, -41, 5]], 3.4)),
  // the pot on its head
  { d: loop('14,-112! 24,-116 32,-124! 36,-119! 28,-108 15,-103!'), dye: 'turquoise', ink: 3 },
  { d: loop('-15,-98! -21,-108 -16,-117 0,-121 16,-117 21,-108 15,-98!'), dye: 'turquoise', ink: 3.4, rows: [{ d: curve('-13,-107 0,-104 13,-107'), gap: 7, r: 1.8, shape: 'diamond' }] },
  { d: oval(0, -124, 4.4), dye: 'madder', ink: 2.8 },
  { d: loop('-24,0! -26,-8! -13,-13 -9,-28! 9,-28! 13,-13 26,-8! 24,0!'), dye: 'copper', rows: [{ d: 'M-17,-4.6L17,-4.6', gap: 8.4, r: 1.7 }] },
  {
    d: loop('-26,-94! -31,-86 -33,-70 -27,-46 -14,-28! 14,-28! 27,-46 33,-70 31,-86 26,-94!'), dye: 'copper',
    patches: [...[-13, 13].map((x): Patch => ({ d: oval(x, -70, 8, 6.4), dye: 'steam', ink: 2.2 })), ...[-10.4, 15.6].map((x): Patch => ({ d: oval(x, -70, 3.2, 3.6), dye: 'ink', ink: 0 }))],
    lines: [{ d: curve('-25,-83 -15,-82 -5,-75'), w: 4.6, taper: 'none' }, { d: curve('5,-79 14,-87 25,-85'), w: 4.6, taper: 'none' }, { d: curve('-9,-38 1,-42 10,-37'), w: 2.8 }],
  },
  { d: loop('-31,-99! 31,-99! 28,-90! -28,-90!'), dye: brass, ink: 3.2, rows: [{ d: 'M-22,-94.6L22,-94.6', gap: 7.4, r: 1.6 }] },
  // the tap is a nose
  { d: loop('-6,-63! 5,-64! 9,-56 20,-54! 22,-43! 13,-43! 11,-47 -3,-46 -9,-53'), dye: brass, ink: 3 },
  { d: loop('17.5,-42! 21,-35 17.5,-31 14,-35'), dye: 'tea', ink: 2 },
  ...teaGlass(-44), ...teaGlass(45),
]

// ---- all of it is there; none of it is where it says

const house = (x: number, y: number, dye: Dye, turn = 0, size = 1): Patch[] => glue(placed([
  { d: poly('-7,0 -7,-10 7,-10 7,0'), dye: 'bone' }, { d: poly('-10,-9 0,-19 10,-9'), dye }, { d: poly('-2.4,0 -2.4,-6 2.4,-6 2.4,0'), dye: 'ink' },
], { x, y, turn, size })).map(({ d, dye: colour }) => ({ d, dye: colour, ink: 1.8 }))
const paper: Dye = ['#fff3d2', '#ecc588']
const shade: Dye = ['#f3cf94', '#d39a5c']

const map: Sheet[] = [
  {
    d: poly('-78,-84 -40,-94 -40,-8 -78,0'), dye: paper, ink: 3.6,
    patches: [{ d: loop('-80,-90! -58,-90! -54,-64 -64,-44 -56,-22 -62,4! -80,4!'), dye: 'turquoise' }, ...house(-50, -62, 'madder', -4)],
    lines: [{ d: curve('-76,-60 -72,-63 -68,-60 -64,-63'), w: 1.6 }, { d: curve('-76,-28 -72,-31 -68,-28'), w: 1.6 }],
  },
  {
    d: poly('-40,-94 0,-84 0,0 -40,-8'), dye: shade, ink: 3.6,
    patches: [...house(-20, -26, 'violet', 4), ...house(-24, -58, 'leaf', 4)],
  },
  // the panel somebody put back the wrong way up
  { d: poly('0,-84 40,-94 40,-8 0,0'), dye: paper, ink: 3.6, patches: [...house(17, -74, 'madder', 176, 1.1), ...house(26, -36, 'turquoise', 176, 1.1)] },
  {
    d: poly('40,-94 78,-84 78,0 40,-8'), dye: shade, ink: 3.6,
    patches: [{ d: oval(60, -64, 13), dye: 'steam', ink: 2 }],
    // north is where you are not looking
    lines: [{ d: 'M60,-64L66,-54', w: 4 }, { d: 'M60,-64L54,-74', w: 2 }, { d: 'M50,-26L64,-14M63,-28L51,-12', w: 4.6, colour: '#c01f3f' }],
  },
  // the way there
  ...['-66,-14', '-56,-15', '-46,-19', '-37,-38', '-31,-44', '-10,-46', '-4,-54', '5,-58', '13,-52', '9,-43', '1,-42', '3,-18', '14,-13', '26,-14', '37,-20'].map((at): Sheet => {
    const [x, y] = at.split(',').map(Number) as [number, number]
    return { d: oval(x, y, 2.5), dye: 'madder', ink: 1 }
  }),
]

// ---- has a puppet of his own

const puppetHead: Sheet = {
  d: loop('-12,2! -15,-12 -11,-24! 11,-26! 14,-18 27,-13 28,-7 16,-6! 17,2 8,8 -4,8'), dye: 'skin2', ink: 3,
  patches: [{ d: oval(6, -14, 4.6, 3.8), dye: 'steam', ink: 1.8 }, { d: oval(7.6, -14, 1.9), dye: 'ink', ink: 0 }],
}
const beard: Sheet = { d: loop('-14,-6! -4,-4 4,-1 19,-3! 17,10 6,20 -7,15'), dye: 'ink', ink: 2, rows: [{ d: curve('-7,2 2,8 11,5'), gap: 5.6, r: 1.3 }] }
const cap: Sheet[] = [{ d: loop('-16,-21! -13,-38 -2,-46 10,-38 14,-23!'), dye: 'madder', ink: 3.2, rows: [{ d: curve('-9,-28 0,-30 8,-29'), gap: 7, r: 1.8, shape: 'drop' }] }, { d: oval(-2, -47, 4), dye: brass, ink: 2.4 }]
const pinAt = (x: number, y: number): Sheet => ({ d: oval(x, y, 3.2), dye: brass, ink: 2 })

const figure: Sheet[] = [
  { d: loop('-14,-34! 0,-34! -4,-10 -4,-6! 8,-5 10,0! -16,0!'), dye: 'saffron', ink: 3 },
  { d: loop('2,-34! 15,-34! 20,-12 20,-6! 32,-5 34,0! 9,0!'), dye: 'saffron', ink: 3 },
  {
    d: loop('-13,-76! 11,-76! 18,-58 22,-28! 2,-24 -20,-28! -18,-58'), dye: 'turquoise',
    patches: [{ d: loop('-24,-54! 24,-54! 24,-46! -24,-46!'), dye: 'madder', ink: 2 }],
    rows: [{ d: curve('-14,-33 1,-30 16,-33'), gap: 7.6, r: 2, shape: 'diamond' }, { d: curve('3,-71 5,-64 5,-58'), gap: 6.4, r: 1.7 }],
  },
  ...placed(glue(puppetHead, beard, cap), { x: 0, y: -80 }),
]

const puppet: Sheet[] = [
  // the rod that holds him, and the block it stands in
  rod('walnut', [[-2, -62, 2.4], [-62, -34, 2.4]], 2.6),
  rod('walnut', [[-62, -62, 4], [-62, -6, 4]], 3), { d: loop('-80,0! -76,-10! -48,-10! -44,0!'), dye: 'walnut', ink: 3.2, rows: [{ d: 'M-70,-5L-54,-5', gap: 8, r: 1.6 }] },
  ...figure,
  // and the one he holds
  rod('walnut', [[36, -62, 1.8], [62, -56, 1.8]], 2.2),
  ...placed(figure, { x: 66, y: -28, size: 0.46 }),
  { d: limb([[2, -68, 6], [18, -52, 5.4], [36, -61, 4.4]]), dye: 'turquoise', ink: 3 },
  { d: oval(38, -62, 5.4), dye: 'skin2', ink: 2.8 },
  pinAt(2, -67), pinAt(18, -53), pinAt(-6, -31), pinAt(9, -31),
]

export const goodsArt: GoodsArt[] = [
  { id: 'carpet', art: carpet },
  { id: 'birdcage', art: birdcage },
  { id: 'chandelier', art: chandelier },
  { id: 'telescope', art: telescope },
  { id: 'samovarset', art: samovar },
  { id: 'map', art: map },
  { id: 'puppet', art: puppet },
]
