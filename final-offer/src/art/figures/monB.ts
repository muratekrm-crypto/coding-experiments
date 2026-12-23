import { glue, placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, moved, oval, poly } from '../path.ts'
import { prop } from '../props.ts'
import type { Art, Dye, FigureDef, Part, Row, Sheet } from '../types.ts'

const teeth: Dye = ['#ffffff', '#ffeccb']
const throat: Dye = ['#74123a', '#3a0a1c']
const lash: Dye = ['#5a2430', '#33111c']

/** A thin thing between two places: chains, strings, wires. */
const wire = (from: readonly [number, number], to: readonly [number, number], dye: Dye = 'saffron', r = 1.5): Sheet => ({ d: limb([[...from, r], [...to, r]]), dye, ink: 1.6 })

// ---- Auntie Pockets: a round shawl, a tiny head, and half of your shop

const auntie = ((): FigureDef => {
  const skin: Dye = 'skin3'
  const hair: Dye = ['#e9dcec', '#a893b8']
  const sleeve: Dye = ['#ffc640', '#dd8110']
  const brass: Dye = ['#ffd45a', '#c9780f']
  const eye: Eye = { shape: loop('-13,2! -7,-10 4,-12 14,-1! 7,8 -6,8'), at: [13, -39], lid: ['#c4774a', '#b0683f'], pupil: 6.6 }

  const head: Sheet[] = [
    {
      d: loop('-26,-12 -31,-38 -20,-62 4,-69 23,-60 29,-48 33,-41 44,-37 49,-28 42,-20 33,-19! 36,-14 32,-9! 22,2 8,10 -12,8 -22,0'),
      dye: skin,
      span: [-70, 22],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(13, -19, 10), dye: ['#f2836f', '#dd6459'], ink: 0 }],
      rows: [{ d: oval(13, -19, 6.4), gap: 6.6, r: 1.3 }],
      holes: [{ x: 13, y: -19, r: 1.7 }],
      lines: [
        { d: curve('42,-24 37,-28 35,-23'), w: 1.8 },
        { d: curve('-2,-34 -7,-37 -10,-42'), w: 1.7, taper: 'end' },
        { d: curve('-2,-31 -8,-31 -12,-33'), w: 1.7, taper: 'end' },
      ],
    },
  ]
  const lips = (y: number) => [{ d: loop(`19,${y + 3} 27,${y - 2} 36,${y} 35,${y + 6} 28,${y + 9} 21,${y + 8}`), dye: 'madder' as const, ink: 1.5 }]
  const jawOf = (top: string, lip: number, low = '29,20 17,26 3,23'): Sheet => ({ d: loop(`${top} ${low} -7,15 -12,6 -6,-1`), dye: skin, span: [-62, 32], edge: 0.3, melt: [[-7, 6, 10], [1, -1, 8]], patches: lips(lip) })
  const jaw = {
    flat: jawOf('6,1 18,5 32,2! 36,7 31,12', 4),
    smile: jawOf('1,-8! 14,5 32,1! 37,6 31,12', 3),
    frown: jawOf('7,13! 17,4 31,4! 36,9 31,14', 5),
    grin: [{ d: loop('0,-10! 32,-7! 35,8 21,14 7,9'), dye: teeth, ink: 1.8, edge: 0.2, lines: [11, 19, 27].map((x) => ({ d: `M${x},-9L${x + 0.6},10`, w: 1.2 })) } satisfies Sheet, jawOf('0,-9! 12,9 33,9! 38,14 33,19', 11, '31,26 19,32 4,27')],
    open: [{ d: loop('5,-8! 32,-8! 37,14! 19,20 7,9'), dye: throat, ink: 2, patches: [{ d: oval(20, 15, 10, 6), dye: 'rose', ink: 1.4 }] } satisfies Sheet, jawOf('5,3! 18,15 34,13! 39,18 34,23', 15, '32,31 20,36 5,30')],
  }

  const curls: Sheet[] = [
    { d: loop('-30,-58 -44,-62 -52,-50 -46,-38 -32,-40'), dye: hair, ink: 3.2, lines: [{ d: curve('-34,-46 -42,-44 -46,-52 -40,-57 -36,-53'), w: 1.8, taper: 'end' }] },
    {
      d: loop('28,-55! 34,-68 24,-80 8,-82 -6,-86 -22,-80 -32,-68 -42,-56 -38,-42 -42,-28 -32,-14 -20,-14! -16,-28 -18,-40 -10,-52 6,-60 16,-58'),
      dye: hair,
      lines: [{ d: curve('22,-64 8,-72 -8,-68 -22,-54 -28,-36'), w: 1.8 }, { d: curve('-20,-72 -10,-76 2,-76'), w: 1.6 }],
      rows: [{ d: curve('26,-70 6,-77 -16,-72 -30,-56 -33,-34 -29,-20'), gap: 8, r: [1.4, 2.2, 1.4], shape: 'slit', turn: 60 }],
    },
  ]
  const hat: Sheet[] = [
    { d: loop('-20,2! -18,-14 -4,-20 12,-16 18,-1! 0,6'), dye: 'turquoise', ink: 3.4, rows: [{ d: curve('-14,-3 0,1 13,-5'), gap: 7, r: 1.8, shape: 'diamond' }] },
    ...placed([wire([0, 0], [0, 34], brass, 1.8), { d: oval(0, 42, 7, 10), dye: brass, ink: 2.6, lines: [{ d: curve('-3,38 -3,43 0,47'), w: 1.3 }] }], { x: 8, y: -4, turn: 152 }),
  ]

  const scallops = '-128,2! -110,16 -92,6! -72,20 -52,10! -30,23 -8,12! 14,23 36,11! 58,20 78,8! 98,15 118,3!'
  const shawl: Sheet[] = [
    { d: loop(`-122,-4! ${Array.from({ length: 27 }, (_, i) => `${-118 + i * 8.8},${33 - Math.abs(i - 13) * 0.7 + (i % 3) * 2}! ${-113.6 + i * 8.8},${19 - Math.abs(i - 13) * 0.6}!`).join(' ')} 116,-6!`), dye: sleeve, ink: 2.4 },
    {
      d: loop(`-8,-192! -46,-182 -94,-148 -126,-94 -139,-42 ${scallops} 131,-42 119,-96 88,-146 46,-180 16,-192!`),
      dye: 'madder',
      patches: [{ d: loop('-150,-26! -100,-8 -50,0 0,2 60,-2 100,-10 145,-26! 145,40! -140,40!'), dye: ['#f0a21c', '#cf6d0c'], ink: 2.4 }],
      lines: [
        { d: curve('-30,-178 -66,-138 -92,-88'), w: 2 },
        { d: curve('34,-176 66,-138 88,-92'), w: 2 },
        { d: curve('-6,-150 -14,-110 -12,-74'), w: 1.8, taper: 'end' },
      ],
      rows: [
        { d: curve('-126,-9 -72,6 0,12 62,7 118,-9'), gap: 12.4, r: 3.4, shape: ['diamond', 'round'] },
        { d: curve('-56,-166 -100,-118 -124,-58'), gap: 10, r: [1.6, 2.6, 1.6], shape: 'drop' },
        { d: curve('54,-164 94,-118 116,-60'), gap: 10, r: [1.6, 2.6, 1.6], shape: 'drop' },
      ],
    },
  ]
  /** The two ends of the shawl over each other, held by the bell from your door. */
  const wrap: Sheet[] = [
    { d: loop('26,-183! 38,-163 34,-139 14,-121! 4,-137 2,-163'), dye: ['#c5273f', '#8a1033'], ink: 3.4, rows: [{ d: curve('28,-169 26,-149 14,-133'), gap: 7.4, r: 1.7 }] },
    { d: loop('-30,-177! -14,-200 14,-200 28,-177! 30,-161 14,-145 -2,-127! -12,-145 -34,-159'), dye: 'madder', ink: 3.4, rows: [{ d: curve('-24,-167 -4,-173 18,-167'), gap: 7.4, r: 1.7 }], lines: [{ d: curve('-26,-161 -8,-159 4,-147'), w: 1.7 }] },
    { d: oval(8, -159, 3.4), dye: brass, ink: 2 },
    { d: loop('-6,-137! -3,-151 8,-157 19,-150 21,-136!'), dye: brass, ink: 2.8, holes: [{ x: 8, y: -143, r: 2.6, shape: 'drop' }] },
    { d: oval(8, -133, 3.4), dye: 'madder', ink: 2 },
  ]

  const pocket = (dye: Dye, w: number, h: number, row: Partial<Row>): Sheet[] => [
    { d: loop(`${-w},-4! ${w},-4! ${w + 3},${h * 0.5} ${w - 6},${h * 0.92} 0,${h} ${6 - w},${h * 0.92} ${-w - 3},${h * 0.5}`), dye, ink: 3.4, rows: [{ d: curve(`${5 - w},${h * 0.6} 0,${h * 0.74} ${w - 5},${h * 0.6}`), gap: 9, r: 2.6, ...row }] },
    { d: loop(`${-w - 5},-9! 0,-6 ${w + 5},-9! ${w + 4},5! 0,8 ${-w - 4},5!`), dye: 'bone', ink: 3, rows: [{ d: curve(`${2 - w},-2 0,1 ${w - 2},-2`), gap: 6.6, r: 1.3 }] },
  ]
  const pockets: Sheet[] = [
    ...placed(pocket('indigo', 22, 40, { shape: 'star', r: 3 }), { x: -50, y: -118, turn: -20 }),
    ...placed(pocket('turquoise', 21, 42, { shape: 'drop' }), { x: -102, y: -46, turn: -10 }),
    ...placed(pocket('violet', 27, 46, { shape: 'diamond', r: 3 }), { x: 12, y: -46, turn: 1 }),
    ...placed(pocket('rose', 18, 36, { shape: 'moon', r: 3 }), { x: 62, y: -112, turn: 22 }),
    ...placed(pocket('leaf', 23, 42, { shape: 'round' }), { x: 86, y: -52, turn: 12 }),
  ]

  const lamp: Sheet[] = [
    { d: limb([[0, 46, 5], [0, -18, 5]], 'flat', 'flat'), dye: brass, ink: 3 },
    { d: loop('-17,-16! 17,-16! 12,-28! -12,-28!'), dye: brass, ink: 3, rows: [{ d: 'M-10,-22L10,-22', gap: 6.6, r: 1.6 }] },
    { d: loop('-12,-27! 12,-27! 26,-42 27,-58 15,-72 9,-90! -9,-90! -15,-72 -27,-58 -26,-42'), dye: ['#35bcc4', '#0c6f8a'], rows: [{ d: 'M-20,-50L20,-50', gap: 10, r: 3.6, shape: 'diamond' }, { d: 'M-12,-68L12,-68', gap: 8, r: 2 }, { d: 'M-13,-35L13,-35', gap: 8.6, r: 1.8 }] },
    { d: loop('-12,-88! 12,-88! 7,-98 0,-108! -7,-98'), dye: brass, ink: 3 },
  ]
  const ladle: Sheet[] = [
    { d: limb([[0, 30, 4], [0, -40, 3.6], [2, -84, 3.2]]), dye: brass, ink: 3 },
    { d: loop('-6,-80! 34,-92! 36,-74 24,-60 8,-60 -4,-68'), dye: 'copper', lines: [{ d: curve('2,-74 12,-66 24,-68'), w: 1.6 }], rows: [{ d: curve('4,-78 16,-79 30,-85'), gap: 7, r: 1.5 }] },
  ]
  /** Your door handle, plate and all. */
  const doorHandle: Sheet[] = [
    { d: loop('-14,30! -14,-62! -10,-76 0,-84! 10,-76 14,-62! 14,30!'), dye: brass, holes: [{ x: 0, y: -70, r: 2.4 }, { x: 0, y: -22, r: 4.6 }, { x: 0, y: -13, r: 6, shape: 'slit', turn: 0 }], lines: [{ d: curve('-8,20 -8,-58 0,-74 8,-58 8,20'), w: 1.6 }] },
    { d: loop('10,-54 6,-62 -8,-61 -26,-56 -46,-58 -62,-66! -66,-56 -58,-46 -44,-43 -26,-43 -8,-40 6,-40 11,-46'), dye: ['#ffc640', '#b9680c'], lines: [{ d: curve('-12,-54 -28,-50 -48,-52'), w: 1.8 }] },
    { d: oval(0, -50, 5), dye: 'madder', ink: 2.4 },
  ]
  /** One of Hikmet’s glasses, still full. */
  const tea: Sheet[] = placed(prop('glass'), { y: 14, turn: -4, size: 0.68 })
  const pigeon: Sheet[] = [
    { d: loop('-20,22! -22,-8 -14,-30 -12,-46 0,-56 14,-50 18,-42! 30,-36! 18,-33 14,-26 20,-8 20,22!'), dye: ['#a9b4e8', '#5560b8'], patches: [{ d: loop('-30,-24! -10,-30 10,-28 24,-22! 24,-8! 4,-14 -30,-10!'), dye: 'turquoise', ink: 1.8 }, { d: loop('16,-44! 34,-40! 34,-30! 16,-33!'), dye: 'saffron', ink: 1.6 }], rows: [{ d: curve('-16,4 0,-2 15,3'), gap: 7, r: 2.2, shape: 'drop' }] },
    { d: oval(4, -43, 5.4), dye: teeth, ink: 2, edge: 0 },
    { d: oval(5.4, -43, 2.4), dye: 'ink', ink: 0, edge: 0 },
  ]

  const upper: Sheet = { d: limb([[0, -4, 15], [-2, 18, 16], [0, 38, 12]], 'round', 'flat'), dye: sleeve, rows: [{ d: curve('-11,6 0,12 11,6'), gap: 7, r: 1.8, shape: 'drop' }], lines: [{ d: curve('-9,30 -4,22 -6,16'), w: 1.7 }] }
  const fore: Sheet[] = [
    { d: limb([[0, -4, 9.5], [1, 16, 9.5], [0, 36, 7]]), dye: skin },
    { d: loop('-13,-10 13,-10 16,4 15,13! 6,17 -5,14 -15,16! -15,4'), dye: sleeve, ink: 3.4, rows: [{ d: curve('-10,8 0,7 11,7'), gap: 6, r: 1.3 }] },
    ...[24, 30].map((y, i): Sheet => ({ d: loop(`-10,${y - 2} 0,${y} 10,${y - 2} 10,${y + 3} 0,${y + 5} -10,${y + 3}`), dye: i ? 'leaf' : 'madder', ink: 2 })),
  ]
  const leg: Sheet[] = [
    { d: limb([[0, -14, 8], [0, 18, 7]]), dye: 'bone', patches: [{ d: poly('-12,0 12,0 12,6 -12,6'), dye: 'madder', ink: 0 }] },
    { d: loop('-10,12! 9,12! 12,20 24,24 32,32 30,36! -10,36! -13,26'), dye: 'walnut', ink: 3.6, lines: [{ d: curve('-8,30 8,31 28,31'), w: 1.6 }], rows: [{ d: curve('4,17 10,24 18,27'), gap: 5.6, r: 1.2 }] },
  ]

  return {
    id: 'auntie',
    name: 'Auntie Pockets',
    tall: 300,
    parts: [
      ...armParts({ side: 'B', at: [44, -140], upper, fore, elbow: 34, wrist: 35, skin, hand: 0.46 }),
      { id: 'legB', at: [26, -36], turn: -6, art: leg },
      { id: 'legA', at: [-20, -36], turn: 4, art: leg },
      { id: 'body', at: [0, -36], art: shawl },
      { id: 'lamp', role: 'lootA', on: 'body', at: [-62, -148], turn: -30, loose: 0.82, art: lamp },
      { id: 'handle', role: 'lootB', on: 'body', at: [-108, -50], turn: -16, loose: 0.7, art: doorHandle },
      { id: 'tea', role: 'lootE', on: 'body', at: [14, -52], turn: 5, loose: 0.66, art: tea },
      { id: 'ladle', role: 'lootC', on: 'body', at: [64, -118], turn: 27, loose: 0.84, art: ladle },
      { id: 'pigeon', role: 'lootD', on: 'body', at: [96, -58], turn: 32, loose: 0.76, late: 0.18, art: pigeon },
      { id: 'pockets', on: 'body', at: [0, 0], art: pockets, loose: 0 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [10, -196], art: head },
      { id: 'jaw', on: 'head', at: [-1, -8], art: jaw },
      { id: 'curls', on: 'head', at: [0, 0], art: curls, loose: 0 },
      { id: 'hat', on: 'head', at: [-8, -80], turn: -12, art: hat, loose: 0.5 },
      { id: 'brow', on: 'head', at: [15, -56], art: { d: loop('-13,4! -6,-4 4,-6 14,0! 4,-1 -5,1'), dye: hair, ink: 1.8 } },
      { id: 'wrap', on: 'body', at: [0, 0], art: wrap, loose: 0 },
      ...armParts({ side: 'A', at: [-16, -134], upper, fore, elbow: 34, wrist: 35, skin, hand: 0.46 }),
    ],
    moods: {
      curious: { turn: { head: 5, armA: 18, foreA: -58, handA: 24, armB: -62, foreB: -34, handB: 10 }, show: { jaw: 'smile', handA: 'away', handB: 'pinch' }, lid: 0.2, look: [0.5, -0.5] },
      tempted: { turn: { stand: 0, body: 5, head: 13, lootA: 14, lootB: 10, lootC: 12, lootD: 12, armA: -40, foreA: -66, handA: 6, armB: -44, foreB: -62, handB: -10 }, show: { handA: 'rub', handB: 'rub' }, lid: 0.3 },
      offended: { turn: { stand: 0, body: -4, head: -15, lootA: -12, lootB: -8, lootC: -12, lootD: -14, armA: 6, foreA: -112, handA: -40, armB: -40, foreB: -54 }, show: { handA: 'heart', handB: 'stop' } },
      shocked: { turn: { stand: 0, body: -4, head: -11, lootA: -10, lootB: -10, lootC: 20, lootD: 14, lootE: 12, armA: -40, foreA: -62, armB: -126, foreB: -20 }, move: { brow: [-1, -10], lootA: [-4, -30], lootB: [0, -26], lootC: [12, -30], lootD: [10, -24], lootE: [-6, -24] } },
      leaving: { turn: { stand: -2, body: -4, head: 10, lootA: 8, lootB: 6, lootC: -20, legA: 16, legB: -16, armA: 22, foreA: -84, handA: 0, armB: -100, foreB: -44, handB: 20 }, show: { jaw: 'smile', handA: 'cover', handB: 'away' }, lid: 0.55, look: [0.9, 0] },
      delighted: { turn: { stand: 0, body: 2, head: 7, lootA: -8, lootC: 14, armA: -26, foreA: -88, handA: -20, armB: -60, foreB: -62, handB: -20 }, show: { handA: 'cover', handB: 'cover' }, lid: 0.86, under: 0.24 },
    },
    acts: {
      /** Too round to bow over the counter: she sends her head and her pockets. */
      lean: {
        length: 0.9,
        beats: [{ at: 0, pose: { turn: { stand: 0, body: 6, head: 18, brow: -10, lootC: 10, lootD: 14, armB: -74, foreB: -20 }, move: { head: [10, 3] }, show: { handB: 'pinch' }, lid: 0.2, look: [1, 0.35] }, push: { lootA: 480, lootB: 360, lootC: 420 } }],
      },
      /** The near hand waves, the far one works, and everything she owns rattles. */
      pocket: {
        length: 1.5,
        beats: [
          { at: 0, pose: { turn: { head: -4, armA: -96, foreA: -40, armB: -20, foreB: -30 }, show: { handA: 'point', handB: 'pinch' }, look: [-0.9, -0.4] }, push: { lootA: 420, lootC: -420, lootE: 300 } },
          { at: 0.5, pose: { turn: { head: 4, armA: -80, foreA: -50, armB: -76, foreB: -10 }, show: { handA: 'point', handB: 'grip' }, look: [0.9, 0] } },
          { at: 0.85, pose: { turn: { head: 8, armA: 30, foreA: -84, armB: 16, foreB: -20 }, show: { handA: 'cover', handB: 'fist', jaw: 'smile' }, lid: 0.5 }, push: { lootA: -620, lootB: 480, lootC: 620, lootD: -560, lootE: 460 } },
        ],
      },
    },
  }
})()

// ---- The Kid With One Coin

const kid = ((): FigureDef => {
  const skin: Dye = 'skin4'
  const hair: Dye = ['#5d2a3a', '#2f1020']
  const gold: Dye = ['#ffcf3a', '#e08a0c']
  const eye: Eye = { shape: loop('-16,2! -9,-13 5,-15 17,0! 9,11 -8,11'), at: [8, -40], lid: ['#96583a', '#7d482f'], pupil: 8.6 }

  const head: Sheet[] = [
    {
      d: loop('-26,-6 -36,-32 -32,-58 -12,-74 14,-72 28,-56 30,-46 39,-48 47,-40 43,-30 31,-26! 35,-21 31,-16! 20,-2 4,6 -14,4'),
      dye: skin,
      span: [-74, 22],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(12, -20, 8), dye: ['#d8644a', '#b84c3e'], ink: 0 }],
      lines: [{ d: curve('40,-34 35,-37 33,-32'), w: 1.8 }],
      holes: [[7, -21], [13, -18], [15, -24]].map(([x, y]) => ({ x: x!, y: y!, r: 1.4 })),
    },
    { d: loop('-20,-42 -30,-50 -42,-44 -44,-28 -34,-16 -22,-20'), dye: skin, ink: 3.2, lines: [{ d: curve('-24,-38 -34,-42 -38,-30 -30,-24'), w: 2 }] },
  ]
  const jawOf = (top: string, low = '26,15 15,20 2,19'): Sheet => ({ d: loop(`${top} ${low} -8,12 -13,4 -7,-3`), dye: skin, span: [-66, 30], edge: 0.3, melt: [[-8, 5, 11], [1, -2, 9]] })
  const jaw = {
    flat: jawOf('6,2 18,4 29,2! 32,7 28,11'),
    smile: jawOf('4,-6! 14,3 29,0! 33,6 28,11'),
    frown: jawOf('8,10! 16,3 28,3! 33,8 29,12'),
    grin: [{ d: loop('1,-9! 30,-7! 32,7 20,12 7,8'), dye: teeth, ink: 1.8, edge: 0.2, patches: [{ d: poly('19,-10 25,-10 25,2 19,1'), dye: throat, ink: 1.2 }], lines: [{ d: 'M10,-9L11,9', w: 1.2 }] } satisfies Sheet, jawOf('1,-8! 12,7 31,7! 35,12 30,16', '28,20 17,25 3,22')],
    open: [{ d: loop('5,-8! 30,-8! 34,12! 18,17 6,8'), dye: throat, ink: 2, patches: [{ d: oval(20, 13, 9, 5), dye: 'rose', ink: 1.4 }] } satisfies Sheet, jawOf('5,2! 17,12 32,10! 36,15 31,20', '29,26 18,30 4,25')],
  }
  const mop: Sheet[] = [{
    d: loop('27,-50! 34,-62! 25,-62 28,-76! 16,-74 10,-86 16,-96! 0,-92 -8,-82 -24,-86! -22,-76 -38,-72! -34,-62 -46,-50! -36,-46 -40,-32! -26,-36 -20,-48 -8,-56 4,-62! 8,-54 16,-62!'),
    dye: hair,
    lines: [{ d: curve('4,-86 0,-78 6,-68'), w: 1.8 }, { d: curve('-16,-78 -22,-64 -22,-52'), w: 1.8 }],
    rows: [{ d: curve('-30,-44 -26,-60 -14,-72 2,-76 18,-68'), gap: 8, r: [1.3, 2, 1.3], shape: 'slit', turn: 40 }],
  }]

  const shirt: Sheet[] = [
    { d: loop('-14,-42! 10,-44! 22,-34 26,-14 24,6! -24,8! -26,-14 -24,-32'), dye: 'bone', rows: [{ d: curve('14,-36 18,-20 16,-6'), gap: 9, r: 1.8 }], lines: [{ d: curve('-20,-8 -14,-4 -10,-6'), w: 1.6 }] },
    { d: loop('-25,-6! 0,-1 25,-7! 30,10 27,30! 6,33 2,20! -2,33 -28,31! -30,10'), dye: 'leaf', rows: [{ d: curve('-24,2 0,7 25,1'), gap: 8, r: 1.6 }, { d: curve('-24,25 -14,27 -5,27'), gap: 6, r: 1.6, shape: 'diamond' }, { d: curve('8,27 16,27 25,24'), gap: 6, r: 1.6, shape: 'diamond' }], lines: [{ d: curve('14,6 17,12 24,12'), w: 1.8 }] },
    { d: limb([[-14, -2, 3.4], [-12, -24, 3.4], [-4, -44, 3.4]], 'flat', 'flat'), dye: 'leaf', ink: 2.6 },
    { d: limb([[14, -2, 3.2], [14, -24, 3.2], [6, -44, 3.2]], 'flat', 'flat'), dye: 'leaf', ink: 2.6 },
    ...[[-14, 1], [14, 1]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 3.4), dye: gold, ink: 1.8 })),
    { d: loop('-16,-44! -2,-50 12,-46! 18,-36! 6,-40 2,-34! -4,-40 -16,-34!'), dye: 'madder', ink: 2.8, rows: [{ d: curve('-10,-42 -2,-44 10,-42'), gap: 5.6, r: 1.2 }] },
  ]
  const upper: Sheet = { d: limb([[0, -2, 11], [0, 18, 11], [0, 40, 9]], 'round', 'flat'), dye: 'bone', lines: [{ d: curve('-8,30 -3,18 -5,12'), w: 1.6 }], rows: [{ d: curve('-7,3 0,7 7,3'), gap: 5.6, r: 1.4 }] }
  const fore: Sheet[] = [{ d: limb([[0, -2, 8], [1, 16, 8], [0, 38, 6]]), dye: skin }, { d: loop('-10,-6! 10,-6! 12,4! 0,7 -12,4!'), dye: 'bone', ink: 2.8 }]
  const legOf = (sock: number): Sheet[] => [
    { d: limb([[0, -14, 8], [0, 6, 7], [0, 26, 5.6]]), dye: skin, lines: [{ d: curve('-3,-1 1,2 4,-1'), w: 1.6 }] },
    { d: loop(`-8,${sock}! 8,${sock}! 7,28! -7,28!`), dye: 'madder', ink: 2.8, patches: [{ d: poly(`-10,${sock + 4} 10,${sock + 4} 10,${sock + 8} -10,${sock + 8}`), dye: 'bone', ink: 0 }] },
  ]
  const shoe: Sheet = { d: loop('-9,-8! 7,-8! 10,0 22,2 27,9 25,13! -9,13! -12,3'), dye: 'walnut', ink: 3.2, lines: [{ d: curve('-9,8 6,9 24,8'), w: 1.5 }], rows: [{ d: curve('5,-4 9,1 15,4'), gap: 5, r: 1.1 }] }

  /** `count` points round and round between two radii: a milled edge, a star. */
  const ringed = (count: number, out: number, dip: number, corner = ''): string => loop(Array.from({ length: count }, (_, i) => {
    const a = (i / count - 0.25) * 2 * Math.PI, r = i % 2 ? dip : out
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}${corner}`
  }).join(' '))
  const coinOf = (inside: Partial<Sheet>): Sheet[] => placed({
    d: ringed(68, 52, 49.6), dye: gold, ...inside,
    lines: [{ d: oval(0, 0, 39), w: 2.2, taper: 'none' }, { d: curve('-28,-20 -18,-30 -6,-34'), w: 1.8 }, ...(inside.lines ?? [])],
    rows: [{ d: oval(0, 0, 44), gap: 8.6, r: 1.9 }, ...(inside.rows ?? [])],
  }, { size: 1.18 })
  const coin = {
    front: coinOf({ rows: [{ d: oval(0, 0, 28), gap: 14.6, r: 4, shape: 'drop' }], cuts: [ringed(10, 20, 9.5, '!')] }),
    back: coinOf({ cuts: [poly('-13,22 13,22 13,14 5,14 5,-22 -3,-22 -14,-13 -10,-7 -5,-10 -5,14 -13,14')], rows: [{ d: oval(0, 0, 31), gap: 12.17, r: 2.6, shape: 'diamond' }] }),
    edge: { d: loop('-6,-58! 0,-61 6,-58! 9,-32 10,0 9,32 6,58! 0,61 -6,58! -9,32 -10,0 -9,-32'), dye: gold, rows: [{ d: 'M0,-52L0,52', gap: 7, r: 2.4, shape: 'slit' }] } satisfies Sheet,
  } satisfies Record<string, Art>

  return {
    id: 'kid',
    name: 'The Kid With One Coin',
    tall: 175,
    parts: [
      ...armParts({ side: 'B', at: [8, -34], upper, fore, elbow: 36, wrist: 36, skin, hand: 0.42 }),
      { id: 'coin', role: 'prop', on: 'handB', at: [16, 92], turn: 180, art: coin, loose: 0.3 },
      { id: 'footB', on: 'legB', at: [0, 28], art: shoe, loose: 0.2 },
      { id: 'legB', at: [12, -40], art: legOf(12) },
      { id: 'footA', on: 'legA', at: [0, 28], art: shoe, loose: 0.2 },
      { id: 'legA', at: [-12, -40], art: legOf(19) },
      { id: 'body', at: [0, -62], art: shirt },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [2, -42], art: head },
      { id: 'jaw', on: 'head', at: [-2, -8], art: jaw },
      { id: 'mop', role: 'hair', on: 'head', at: [0, 0], art: mop, loose: 0.1 },
      { id: 'brow', on: 'head', at: [10, -60], art: { d: loop('-14,4! -7,-4 4,-6 15,0! 5,0 -5,2'), dye: hair, ink: 1.8 } },
      ...armParts({ side: 'A', at: [-8, -34], upper, fore, elbow: 36, wrist: 36, skin, hand: 0.42 }),
    ],
    moods: {
      curious: { turn: { body: 0, head: -7, footA: 34, footB: 30, armA: -232, foreA: 60, handA: -4, armB: -108, foreB: -54, handB: -8 }, move: { prop: [38, -7], body: [0, -11], legA: [0, -11], legB: [0, -11] }, show: { handA: 'open', handB: 'open' }, look: [0.8, -0.5] },
      tempted: { turn: { body: 10, head: 6, legA: 6, footA: 20, armA: -74, foreA: -20, handA: -4, armB: -84, foreB: -8, handB: -4 }, move: { prop: [-12, -28], legA: [0, -7] }, show: { handA: 'open', handB: 'open' }, look: [0.9, -0.2] },
      offended: { turn: { body: -4, head: -10, armA: 34, foreA: -112, handA: 20, armB: 64, foreB: 34, handB: 10 }, move: { prop: [0, -36] }, show: { handA: 'fist', handB: 'fist' }, look: [-0.7, -0.3] },
      shocked: { turn: { armA: -78, foreA: -84, handA: 0, armB: -112, foreB: -44, prop: 24 }, move: { prop: [40, 46] }, show: { handA: 'cover', handB: 'spread', coin: 'edge' }, look: [0.5, -0.9] },
      leaving: { turn: { stand: -8, body: -4, head: 6, legA: 14, legB: -16, footA: 24, armA: -74, foreA: -34, armB: -212, foreB: -10, handB: 0 }, show: { handA: 'away', handB: 'open' }, move: { prop: [0, -26], legA: [0, -7] } },
      delighted: { turn: { body: -4, head: -12, legA: 34, legB: -30, footA: 40, footB: 6, armA: 62, foreA: -34, armB: -112, foreB: -50, handB: -8 }, move: { prop: [40, -6], body: [0, -26], legA: [0, -26], legB: [0, -24] }, show: { handA: 'spread', handB: 'open', coin: 'back' } },
    },
    acts: {
      /** Both sides of the coin. It is still one. */
      flip: {
        length: 1.3,
        beats: [
          { at: 0, pose: { move: { prop: [46, 26] }, show: { coin: 'edge' }, look: [0.4, -1] }, push: { armA: -160, armB: 160 } },
          { at: 0.16, pose: { move: { prop: [46, 44] }, show: { coin: 'back' }, look: [0.4, -1] } },
          { at: 0.32, pose: { move: { prop: [46, 26] }, show: { coin: 'edge' }, look: [0.4, -1] } },
          { at: 0.46, pose: { show: { coin: 'back' }, look: [0.4, -1] }, push: { body: 60, prop: 120 } },
        ],
      },
      /** A little taller, please. */
      tiptoe: {
        length: 1.1,
        beats: [
          { at: 0, pose: { turn: { footA: 48, footB: 46 }, move: { body: [0, -19], legA: [0, -19], legB: [0, -19] }, look: [1, -0.6] }, push: { prop: 90 } },
          { at: 0.4, push: { stand: 70, prop: -160 } },
          { at: 0.7, push: { stand: -60, prop: 130 } },
        ],
      },
    },
  }
})()

// ---- The Shy One: mostly a palm

const shy = ((): FigureDef => {
  const skin: Dye = 'skin1'
  const hair: Dye = ['#a8452a', '#5e1f1f']
  const coat: Dye = ['#ee7fa0', '#a92f60']
  const eye: Eye = { shape: loop('-17,3! -9,-13 5,-15 18,-1! 9,11 -8,11'), at: [16, -46], lid: ['#eeb088', '#dd9670'], pupil: 8 }

  const head: Sheet[] = [
    {
      d: loop('-28,-8 -36,-36 -32,-66 -10,-84 16,-82 32,-66 34,-52 44,-42 55,-34 52,-25 40,-23! 43,-18 38,-12! 24,0 6,8 -14,6'),
      dye: skin,
      span: [-84, 24],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(16, -20, 13, 11), dye: ['#ff8f9c', '#ee5f78'], ink: 0 }],
      rows: [{ d: oval(16, -20, 7.4), gap: 6.7, r: 1.4 }],
      lines: [{ d: curve('49,-28 44,-31 42,-26'), w: 1.8 }],
    },
    { d: loop('-14,-42 -24,-50 -32,-42 -30,-28 -22,-20 -14,-26'), dye: skin, ink: 3.2, lines: [{ d: curve('-18,-38 -26,-40 -26,-30 -20,-26'), w: 1.8 }] },
  ]
  const jawOf = (top: string, low = '30,16 18,22 4,20'): Sheet => ({ d: loop(`${top} ${low} -8,14 -14,5 -7,-3`), dye: skin, span: [-74, 32], edge: 0.3, melt: [[-8, 6, 12], [1, -2, 9]] })
  const jaw = {
    flat: jawOf('8,3 20,5 35,3! 38,8 33,12'),
    smile: jawOf('6,-4! 18,5 35,2! 39,8 33,12'),
    frown: jawOf('10,10! 20,3 34,4! 39,9 34,13'),
    grin: [{ d: loop('3,-8! 34,-6! 37,7 24,12 9,8'), dye: teeth, ink: 1.8, edge: 0.2 } satisfies Sheet, jawOf('3,-7! 15,7 36,7! 40,12 34,16', '32,21 20,26 5,22')],
    open: [{ d: loop('14,-8! 34,-8! 38,12! 24,16 14,8'), dye: throat, ink: 2 } satisfies Sheet, jawOf('13,3! 24,11 36,10! 40,15 35,19', '33,25 21,30 6,24')],
  }
  const mop: Sheet[] = [{
    d: loop('33,-62! 40,-78 28,-84! 30,-98 12,-96! 6,-112 -8,-100! -24,-112 -28,-94! -48,-96 -44,-78! -60,-70 -48,-58! -60,-44 -46,-36! -52,-20 -34,-16! -24,-12 -24,-34 -22,-50 -8,-64 12,-68'),
    dye: hair,
    lines: [{ d: curve('8,-98 2,-84 8,-74'), w: 1.8 }, { d: curve('-26,-92 -22,-76 -12,-68'), w: 1.8 }, { d: curve('-46,-66 -34,-60 -26,-52'), w: 1.8 }, { d: curve('-46,-40 -36,-36 -28,-36'), w: 1.8 }],
    rows: [{ d: curve('24,-78 4,-80 -18,-74 -34,-54 -38,-28'), gap: 9, r: [1.4, 2.2, 1.4], shape: 'slit', turn: 50 }],
  }]

  const gown: Sheet[] = [{
    d: loop('-16,-116! -40,-98 -48,-64 -40,-20 -44,24! -28,32 -12,24! 4,33 18,24! 32,28 38,18! 30,-20 34,-62 28,-98 12,-118!'),
    dye: coat,
    lines: [{ d: curve('10,-112 20,-80 14,-30 20,18'), w: 2 }, { d: curve('-30,18 -26,-8 -30,-30'), w: 1.8, taper: 'end' }],
    rows: [{ d: curve('-37,18 -12,16 10,18 31,13'), gap: 9, r: 2.8, shape: 'drop' }, { d: curve('-38,-86 -42,-60 -34,-24'), gap: 9, r: 2 }],
  }]
  const upper: Sheet = { d: limb([[0, -2, 16], [-2, 20, 16], [0, 42, 13]], 'round', 'flat'), dye: coat, rows: [{ d: curve('-10,5 0,10 10,5'), gap: 7, r: 1.8 }], lines: [{ d: curve('-10,34 -4,26 -6,18'), w: 1.8 }] }
  const fore: Sheet[] = [{ d: limb([[0, -4, 13], [1, 16, 12], [0, 36, 10]], 'round', 'flat'), dye: coat, lines: [{ d: curve('8,24 4,14 7,6'), w: 1.7 }] }, { d: loop('-12,30! 0,33 12,30! 13,42! 0,45 -13,42!'), dye: 'bone', ink: 2.8, rows: [{ d: curve('-8,37 0,39 8,37'), gap: 5.4, r: 1.2 }] }]
  const leg: Sheet[] = [
    { d: limb([[0, -14, 8], [0, 16, 7.4], [0, 32, 6.4]]), dye: 'bone', patches: [6, 18].map((y) => ({ d: poly(`-14,${y} 14,${y} 14,${y + 6} -14,${y + 6}`), dye: 'leaf' as const, ink: 0 })) },
    { d: loop('-10,28! 9,28! 12,36 24,38 31,45 29,50! -11,50! -14,40'), dye: 'walnut', ink: 3.6, lines: [{ d: curve('-10,45 6,46 27,45'), w: 1.6 }] },
  ]

  /** A palm leaf along +x that bends down by `droop` degrees; the leaflets are cut into its outline. */
  const frond = (length: number, droop: number, wide: number, dye: Dye): Sheet => {
    const count = 8, spine: [number, number, number][] = [[0, 0, 0]]
    for (let i = 1; i <= 24; i++) {
      const [x, y] = spine[i - 1]!, a = (droop * Math.PI * (i / 24)) / 180
      spine.push([x + (Math.cos(a) * length) / 24, y + (Math.sin(a) * length) / 24, a])
    }
    const side = (s: 1 | -1): string[] => Array.from({ length: count }, (_, i) => {
      const [x, y, a] = spine[3 + Math.round((i / count) * 20)]!
      const reach = wide * (0.62 + 0.5 * Math.sin((Math.PI * (i + 0.6)) / count)), b = a + s * (0.95 - i * 0.05)
      const [nx, ny, na] = spine[Math.min(24, 5 + Math.round((i / count) * 20))]!
      return `${x + Math.cos(b) * reach},${y + Math.sin(b) * reach}! ${nx - Math.sin(na) * s * 4},${ny + Math.cos(na) * s * 4}!`
    })
    const [tx, ty, ta] = spine[24]!
    const lower = side(1).map((pair) => pair.split(' ').reverse().join(' ')).reverse()
    return {
      d: loop(`0,-4! ${side(-1).join(' ')} ${tx + Math.cos(ta) * 14},${ty + Math.sin(ta) * 14}! ${lower.join(' ')} 0,4!`), dye, ink: 3.2,
      rows: [{ d: `M${spine.slice(4, 22).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}`, gap: 9, r: [2.2, 1.8, 1], shape: 'slit', turn: 90 }],
    }
  }
  const dark: Dye = ['#3f9a55', '#17603a'], bright: Dye = ['#6cc65a', '#2c8a48']
  const pot: Sheet[] = [
    ...[[0, -76, 12], [2, -97, 11], [-1, -118, 10.4], [1, -139, 10]].map(([x, y, r]): Sheet => ({ d: loop(`${x! - r!},${y! + 14}! ${x! - r! - 4},${y! - 10}! ${x},${y! - 6} ${x! + r! + 4},${y! - 11}! ${x! + r!},${y! + 14}!`), dye: 'walnut', ink: 3, lines: [{ d: `M${x! - 3},${y! - 1}L${x! - 2},${y! + 8}`, w: 1.4 }] })),
    { d: loop('-36,-58! 36,-58! 32,-30 22,0! -22,0! -32,-30'), dye: 'turquoise', patches: [{ d: loop('-50,-34! 0,-28 50,-34! 50,-14! 0,-8 -50,-14!'), dye: 'bone', ink: 2 }], rows: [{ d: curve('-26,-23 0,-18 26,-23'), gap: 10.4, r: 3.4, shape: 'diamond' }, { d: curve('-18,-7 0,-5 18,-7'), gap: 7, r: 1.6 }] },
    { d: loop('-42,-70! 0,-66 42,-70! 40,-54! 0,-50 -40,-54!'), dye: 'turquoise', rows: [{ d: curve('-34,-61 0,-58 34,-61'), gap: 8, r: 1.9 }] },
  ]
  /** `ahead` leaves grow towards you, the others back over the face behind them. */
  const leaf = (id: string, ahead: boolean, turn: number, length: number, droop: number, dye: Dye): Part => ({ id, role: id, on: 'pot', at: [0, -163], turn, loose: 0.8, art: placed(frond(length, droop, 32, dye), { flip: !ahead }) })
  const petal = (a: number): string => moved(loop('-3,0! -9,-13 -4,-24 0,-20! 4,-24 9,-13 3,0!'), { turn: a })
  const bloom: Sheet[] = [
    { d: limb([[0, 8, 3], [-5, -10, 3], [0, -24, 2.6]]), dye: 'leaf', ink: 2.4 },
    ...[-144, -72, 0, 72, 144].map((a): Sheet => ({ d: moved(petal(a), { y: -34 }), dye: a % 144 ? 'rose' : ['#ff9ab2', '#d04a7c'], ink: 2.8 })),
    { d: oval(0, -34, 6.5), dye: 'saffron', ink: 2.4, holes: [{ x: 0, y: -34, r: 2.4 }] },
  ]

  return {
    id: 'shy',
    name: 'The Shy One',
    tall: 375,
    parts: [
      { id: 'stand2', at: [0, 0], late: 0.14 },
      ...armParts({ side: 'B', at: [10, -98], upper, fore, elbow: 38, wrist: 38, skin, hand: 0.48 }),
      { id: 'legB', on: 'stand2', at: [-2, -50], art: leg, turn: -4 },
      { id: 'legA', on: 'stand2', at: [-30, -50], art: leg, turn: 6 },
      { id: 'body', on: 'stand2', at: [-20, -72], art: gown },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [2, -108], art: head },
      { id: 'jaw', on: 'head', at: [-2, -8], art: jaw },
      { id: 'mop', role: 'hair', on: 'head', at: [0, 0], art: mop, loose: 0.1 },
      { id: 'brow', on: 'head', at: [19, -68], art: { d: loop('-15,4! -7,-4 4,-6 16,0! 5,0 -5,2'), dye: hair, ink: 1.8 } },
      leaf('leafC', true, -98, 148, 66, dark),
      leaf('leafE', true, -14, 128, 66, dark),
      leaf('leafB', false, 46, 152, 76, dark),
      { id: 'pot', at: [50, -90], art: placed(pot, { size: 1.12 }), loose: 0.35 },
      leaf('leafD', true, -58, 146, 86, bright),
      leaf('leafF', false, 82, 134, 74, bright),
      leaf('leafA', false, -60, 122, 62, bright),
      { id: 'bloom', on: 'pot', at: [2, -166], art: { open: bloom }, show: '', loose: 0.6 },
      ...armParts({ side: 'A', at: [-12, -94], upper, fore, elbow: 38, wrist: 38, skin, hand: 0.48 }),
    ],
    moods: {
      curious: { turn: { body: 5, armA: -12, foreA: -64, handA: 4, armB: -30, foreB: -54, handB: 14 }, show: { handA: 'cover' }, pupil: 1.1, look: [0, 0.1] },
      tempted: { turn: { stand: 0, body: 12, head: 2, pot: 9, leafA: -4, leafF: 22, leafB: 26, armA: -30, foreA: -52, armB: -40, foreB: -50 }, show: { handA: 'cover' }, look: [0.35, 0.2] },
      offended: { turn: { body: -2, head: -3, pot: -11, leafA: 68, leafB: -8, leafF: -30, leafC: 40, leafD: 34, leafE: 30, armA: 2, foreA: -84, armB: -14, foreB: -78 }, move: { pot: [-6, -4] }, show: { handA: 'cover', handB: 'open' } },
      shocked: { turn: { body: -9, head: -8, pot: 5, leafA: 140, leafB: 58, leafF: 34, leafC: 8, leafD: -26, leafE: -58, armA: -10, foreA: -78, armB: -34, foreB: -66 }, move: { pot: [8, -4] }, show: { handA: 'cover', handB: 'spread' } },
      leaving: { turn: { stand: -7, body: -7, head: 2, pot: -8, leafA: 4, leafB: -10, leafC: 26, leafD: 22, leafE: 16, legA: 14, legB: -14, armA: -4, foreA: -74, armB: -24, foreB: -66 }, show: { handA: 'cover' } },
      delighted: { turn: { body: -2, head: 4, pot: 6, leafA: -4, leafB: 30, leafF: 14, leafC: -8, leafD: -14, leafE: -18, armA: -28, foreA: -72, armB: -46, foreB: -62 }, move: { pot: [2, -16] }, show: { handA: 'cover', bloom: 'open' }, lid: 0.82, under: 0.3 },
    },
    acts: {
      /** To see something from behind a plant, move the plant. */
      lean: {
        length: 0.9,
        beats: [{ at: 0, pose: { turn: { stand: 2, body: 13, head: 4, brow: -10, pot: 24, leafA: 34, leafF: 24, leafB: 28 }, move: { pot: [14, 2] }, lid: 0.12, look: [0.9, 0.35] }, push: { leafC: 160, leafD: 200 } }],
      },
      /** The plant steps aside; what is behind it follows, and wishes it had not. */
      hide: {
        length: 1.6,
        beats: [
          { at: 0, pose: { turn: { pot: 16, leafA: 86, leafF: 26, leafB: 34 }, lid: 0, look: [1, 0] }, push: { leafC: 200, leafD: 200, leafE: 220 } },
          { at: 0.7, pose: { turn: { pot: -12, body: -4, leafA: 64, leafF: -36, leafB: -10, leafC: 34, leafD: 30, leafE: 26 }, move: { pot: [-6, 0] }, lid: 0.6, look: [-0.4, 0.8] }, push: { leafA: -260, leafB: -260, leafC: 220, leafD: 260 } },
        ],
      },
    },
  }
})()

// ---- Madam Carat: cut like a diamond

const carat = ((): FigureDef => {
  const skin: Dye = 'skin5'
  const hair: Dye = ['#f6e2f2', '#c08fc4']
  const deep: Dye = ['#6a3cb4', '#3a2173'], pale: Dye = ['#b79af0', '#7d56c8'], clear: Dye = ['#ffffff', '#dccbff']
  const gold: Dye = ['#ffcf3a', '#dd8a10']
  const eye: Eye = { shape: oval(0, 0, 30), at: [27, -60], lid: ['#a06ad8', '#7648b8'], pupil: 15, iris: 'leaf' }

  /** Only as much lower lid as there is cheek to hide it in. */
  const under: Sheet = { d: loop('-33,8! 0,4 33,8! 25,24 0,34 -25,24'), dye: ['#a06ad8', '#7648b8'], ink: 3 }
  /** What the loupe has been hiding. */
  const bare: Eye = { shape: loop('-9,1! -4,-7 4,-8 10,0! 4,6 -4,6'), at: [27, -60], lid: ['#a06ad8', '#7648b8'], pupil: 3.6, mark: '2' }

  const headWith = (...cuts: string[]): Sheet[] => [{
    d: loop('-26,-6! -38,-40! -36,-84! -14,-112! 24,-112! 46,-94! 52,-62! 88,-36! 82,-28! 56,-25! 60,-18 53,-12! 24,4! -4,10!'),
    dye: skin,
    span: [-112, 30],
    cuts,
    patches: [{ d: poly('-6,-24 13,-36 32,-24 13,-12'), dye: ['#a8504a', '#8a3a3e'], ink: 0 }],
    rows: [{ d: poly('1,-24 13,-31 25,-24 13,-17'), gap: 7, r: 1.3 }],
    lines: [{ d: curve('77,-32 69,-36 66,-30'), w: 1.8 }, { d: 'M-20,-8L-8,2', w: 1.6 }],
  }]
  const head = { loupe: headWith(eyeCut(eye)), bare: headWith(eyeCut(bare)) }
  const jawOf = (top: string, low = '44,24 34,34'): Sheet => ({
    d: loop(`${top} ${low.split(' ').join('! ')}! -4,14 -14,4 -6,-4`), dye: skin, span: [-100, 42], edge: 0.3, melt: [[-8, 6, 13], [2, -2, 10]],
    patches: [{ d: loop('32,7! 48,3 54,8 47,13!'), dye: 'madder', ink: 1.6 }],
  })
  const jaw = {
    flat: jawOf('10,4 28,6 48,3! 52,9 46,14'),
    smile: jawOf('8,-5! 26,6 48,2! 53,9 46,14'),
    frown: jawOf('14,12! 28,4 46,4! 52,10 46,15'),
    grin: [{ d: loop('6,-10! 47,-8! 50,8 34,14 14,10'), dye: teeth, ink: 2, edge: 0.2 } satisfies Sheet, jawOf('5,-8! 20,8 49,8! 54,14 47,18', '45,28 34,38')],
    open: [{ d: loop('12,-10! 48,-10! 52,14! 34,20 16,10'), dye: throat, ink: 2 } satisfies Sheet, jawOf('12,4! 28,15 50,12! 55,18 48,23', '46,33 35,42')],
  }
  const strand = (d: string, w = 2) => ({ d, w, taper: 'end' as const })
  const bob: Sheet[] = [{
    d: loop('63,-76! 67,-108 60,-141! 36,-165 -4,-163 -40,-144 -62,-112! -54,-114 -64,-86 -88,-66! -68,-66 -70,-44 -98,-14! -70,-20 -60,-28! -58,-10 -74,10! -48,4 -38,-14! -34,-2 -36,8! -20,-6! -16,-46 -6,-74 14,-90 38,-92 52,-88'),
    dye: hair,
    lines: [
      strand(curve('16,-163 -22,-134 -46,-92 -62,-78')), strand(curve('16,-163 -14,-122 -38,-60 -60,-28')), strand(curve('16,-163 2,-120 -20,-62 -38,-14')),
      strand(curve('16,-163 38,-134 52,-90')), strand(curve('36,-156 54,-132 64,-94'), 1.6),
    ],
    rows: [{ d: curve('0,-150 -30,-124 -48,-74 -80,-26'), gap: 9.6, r: [1.6, 2.8, 1.6], shape: 'slit', turn: 40 }, { d: curve('30,-134 46,-114 56,-92'), gap: 8, r: 1.8, shape: 'slit', turn: 40 }],
  }]
  /** She wears the reason for the price. */
  const stone: Sheet[] = [
    wire([0, -2], [0, 12], gold),
    { d: poly('-14,12 14,12 25,24 0,50 -25,24'), dye: 'turquoise', ink: 3.2, patches: [{ d: poly('-14,12 14,12 0,24'), dye: ['#ecfffb', '#b4eee6'], ink: 1.6 }, { d: poly('-9,24 9,24 0,50'), dye: ['#8fe8e0', '#35aab4'], ink: 1.6 }], lines: [{ d: 'M-25,24L25,24', w: 1.8 }] },
    { d: oval(0, 10, 4.4), dye: gold, ink: 2.2 },
  ]
  const loupe: Sheet[] = [
    // a second lens, for a second opinion
    { d: limb([[28, -26, 4], [40, -38, 4]]), dye: gold, ink: 2.6 },
    { d: `${oval(54, -50, 20)}${oval(54, -50, 12)}`, dye: gold, ink: 3, rows: [{ d: oval(54, -50, 16), gap: 7.2, r: 1.4 }] },
    ...[[-33, 31], [-37, 39], [-39, 48], [-38, 57], [-35, 65]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 4), dye: gold, ink: 2 })),
    { d: `${oval(0, 0, 43)}${oval(0, 0, 32)}`, dye: gold, rows: [{ d: oval(0, 0, 37.6), gap: 9.1, r: 2.1 }], lines: [{ d: curve('-24,-16 -14,-27 0,-30'), w: 1.6 }] },
  ]

  const field = (spec: string, dye: Dye) => ({ d: poly(spec), dye, ink: 2.2 })
  const seam = (d: string, r = 2): Row => ({ d, gap: 11, r: [r * 0.6, r, r * 0.6] })
  const gem: Sheet[] = [
    { d: limb([[4, -150, 14], [8, -186, 12]], 'flat', 'flat'), dye: skin, lines: [{ d: 'M0,-176L4,-166', w: 1.6 }] },
    {
      d: poly('-46,-158 44,-162 120,-122 124,-106 30,34 -22,34 -114,-104 -112,-120'),
      dye: 'violet',
      patches: [
        field('-46,-158 -112,-120 -58,-120', pale), field('-46,-158 -58,-120 -4,-121', deep), field('-46,-158 44,-162 -4,-121', clear),
        field('44,-162 -4,-121 62,-121', pale), field('44,-162 62,-121 120,-122', deep),
        field('-114,-104 -62,-104 -22,34', pale), field('-62,-104 -2,-105 -22,34', deep), field('-2,-105 30,34 -22,34', clear),
        field('-2,-105 62,-105 30,34', pale), field('62,-105 124,-106 30,34', deep),
        field('-62,-104 -32,-104 -42,-62', clear), field('62,-105 92,-105 66,-60', clear),
        field('-120,-121 126,-123 126,-105 -120,-103', gold),
      ],
      rows: [
        { d: 'M-102,-112L114,-114', gap: 13, r: 3.6, shape: ['diamond', 'round'] },
        seam('M-46,-60L-28,18'), seam('M4,-92L26,22'), seam('M-8,-92L-19,20'), seam('M56,-94L34,16'), seam('M-60,-90L-30,10'),
        seam('M-48,-146L-60,-128', 1.8), seam('M-36,-150L-8,-130', 1.8), seam('M36,-152L2,-130', 1.8), seam('M48,-150L62,-130', 1.8),
      ],
      holes: [{ x: 6, y: -44, r: 7, shape: 'star' }, { x: 76, y: -72, r: 5, shape: 'diamond' }, { x: -66, y: -70, r: 5, shape: 'diamond' }, { x: 2, y: -142, r: 5, shape: 'star' }],
    },
  ]
  const collar: Sheet[] = [
    { d: loop('-34,-160! -30,-172! -14,-166! 6,-172! 26,-168! 36,-174! 40,-162! 24,-146! 6,-136! -16,-146!'), dye: gold, ink: 3.2, rows: [{ d: 'M-24,-161L6,-150L30,-161', gap: 8, r: 2, shape: 'diamond' }] },
  ]
  const upper: Sheet = { d: loop('-12,-14! 10,-16! 20,0! 15,24! 12,54! -11,54! -14,26! -20,2!'), dye: 'violet', patches: [field('-12,-14 10,-16 0,10', pale), field('0,10 13,40 -12,40', clear)], rows: [{ d: 'M-6,47L7,47', gap: 6.5, r: 1.5 }] }
  const fore: Sheet[] = [
    { d: loop('-11,-9! 11,-9! 11,18! 8,42! -8,42! -12,18!'), dye: 'violet', patches: [field('-14,-9 6,-9 -10,36', pale)] },
    { d: loop('-9,30! 0,34! 9,30! 14,42! 0,48! -14,42!'), dye: gold, ink: 2.8, rows: [{ d: 'M-7,40L0,42L7,40', gap: 5.6, r: 1.3 }] },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, -12, 7], [0, 18, 5.6]]), dye: 'bone', ink: 3 },
    { d: loop('-9,8! 8,8! 12,20! 40,32! 40,36! 10,34! -3,28! -5,36! -11,36! -13,20!'), dye: gold, ink: 3.4, lines: [{ d: 'M8,9L2,22L36,33', w: 1.6 }], holes: [{ x: 14, y: 26, r: 2, shape: 'diamond' }] },
  ]
  const spark = (x: number, y: number, size: number): Sheet => ({ d: moved(loop('0,-16! 3,-3! 16,0! 3,3! 0,16! -3,3! -16,0! -3,-3!'), { x, y, size }), dye: ['#ffffff', '#fff6d2'], ink: 2.4, edge: 0.1 })
  const sparks = {
    first: [spark(-100, -136, 1.3), spark(76, -142, 1), spark(30, -14, 1), spark(112, -76, 1.2)],
    second: [spark(-52, -40, 1), spark(108, -138, 1.2), spark(-24, -148, 0.8), spark(44, -66, 0.8)],
  }

  const beam: Sheet[] = [
    { d: `${oval(0, 0, 8)}${oval(0, 0, 4)}`, dye: gold, ink: 2.4 },
    { d: loop('-46,24! -40,14 -10,12 0,6! 10,12 40,14 46,24! 30,20 10,20 0,26! -10,20 -30,20'), dye: gold, ink: 3 },
  ]
  const pan = (load: Sheet[]): Sheet[] => [wire([0, 0], [-19, 40], gold), wire([0, 0], [19, 40], gold), ...load, { d: loop('-23,38! 0,41 23,38! 14,50 0,54 -14,50'), dye: gold, ink: 3, rows: [{ d: curve('-14,45 0,47 14,45'), gap: 6.4, r: 1.4 }] }]

  return {
    id: 'carat',
    name: 'Madam Carat',
    tall: 390,
    parts: [
      { id: 'panA', on: 'beam', at: [-43, 22], hang: true, loose: 0.85, art: pan([]) },
      { id: 'panB', on: 'beam', at: [43, 22], hang: true, loose: 0.85, art: pan([...placed(prop('coin'), { x: -5, y: 32, size: 0.24 }), ...placed(prop('coin'), { x: 7, y: 33, size: 0.2 })]) },
      { id: 'beam', on: 'handB', at: [-2, 28], hang: true, loose: 0.7, art: beam },
      ...armParts({ side: 'B', at: [36, -138], upper, fore, elbow: 46, wrist: 43, skin, hand: 0.5 }),
      { id: 'legB', at: [14, -36], art: leg },
      { id: 'legA', at: [-10, -36], art: leg },
      { id: 'body', at: [0, -62], art: gem },
      ...eyeParts(eye).map((part): Part => (part.id === 'under' ? { ...part, art: under, travel: [0, 26] } : part)),
      ...eyeParts(bare).map((part): Part => ({ ...part, art: { bare: part.art as Art }, show: '' })),
      { id: 'head', on: 'body', at: [8, -180], art: head },
      { id: 'jaw', on: 'head', at: [-2, -10], art: jaw },
      { id: 'bob', role: 'hair', on: 'head', at: [0, 0], art: bob, loose: 0.1 },
      { id: 'stone', on: 'head', at: [-30, -28], hang: true, loose: 0.9, art: stone },
      { id: 'collar', on: 'body', at: [0, 0], art: collar, loose: 0 },
      { id: 'loupe', on: 'head', at: [27, -60], art: loupe, loose: 0.1 },
      { id: 'brow', on: 'head', at: [30, -114], art: { d: loop('-20,5! 2,-7! 24,-1! 4,1!'), dye: 'ink', ink: 2 } },
      ...armParts({ side: 'A', at: [-28, -134], upper, fore, elbow: 46, wrist: 43, skin, hand: 0.5 }),
      { id: 'sparks', on: 'body', at: [0, 0], art: sparks, show: '', loose: 0 },
    ],
    moods: {
      curious: { turn: { head: 5, beam: 5, armA: 34, foreA: -112, handA: 4, armB: -76, foreB: -36 }, show: { handA: 'cover', handB: 'pinch' }, lid: 0.16 },
      tempted: { turn: { body: 6, head: 9, beam: 13, armA: -26, foreA: -86, armB: -56, foreB: -72 }, move: { head: [10, 2] }, show: { handA: 'rub', handB: 'pinch' } },
      offended: { turn: { body: -6, head: -13, beam: -24, armA: -30, foreA: -66, handA: 8, armB: -46, foreB: -34 }, show: { handA: 'stop', handB: 'pinch' }, lid: 0.5 },
      shocked: { turn: { loupe: 28, beam: 32, armA: 52, foreA: -44, armB: -96, foreB: -34 }, move: { loupe: [22, 122] }, show: { head: 'bare', white2: 'bare', pupil2: 'bare', under2: 'bare', lid2: 'bare', handA: 'spread', handB: 'pinch' } },
      leaving: { turn: { stand: -7, body: -4, beam: -9, armA: -40, foreA: -62, handA: 14, armB: -50, foreB: -8 }, show: { handA: 'away', handB: 'pinch' }, lid: 0.62 },
      delighted: { turn: { body: -3, head: -7, beam: 0, armA: 14, foreA: -118, handA: -34, armB: -122, foreB: -20 }, show: { handA: 'heart', handB: 'pinch', sparks: 'first' }, lid: 0.04, under: 0.42, pupil: 1.35 },
    },
    acts: {
      /** Turns, glitters, stops. */
      glitter: {
        length: 1.2,
        beats: [
          { at: 0, pose: { turn: { body: -8, head: 6 }, show: { sparks: 'first' } }, push: { body: -120, beam: 160 } },
          { at: 0.2, pose: { turn: { body: 6, head: -5 }, show: { sparks: 'second' } }, push: { body: 160 } },
          { at: 0.4, pose: { turn: { body: -4, head: 3 }, show: { sparks: 'first' } } },
          { at: 0.6, pose: { turn: { body: 2 }, show: { sparks: 'second' } } },
          { at: 0.78, pose: {} },
        ],
      },
    },
  }
})()

// ---- Hikmet: a tray with a man underneath

const hikmet = ((): FigureDef => {
  const skin: Dye = 'skin2'
  const hair: Dye = ['#4a2230', '#2a1220']
  const shirt: Dye = 'turquoise'
  const eye: Eye = { shape: loop('-16,3! -9,-12 5,-14 17,-1! 9,10 -8,11'), at: [8, -48], lid: ['#dc935e', '#c47a4c'], pupil: 8 }

  const head: Sheet[] = [
    { d: `${loop('-22,-66! -44,-76 -62,-60 -60,-36 -40,-22 -20,-24!')}${loop('-28,-56! -44,-62 -52,-50 -46,-34 -28,-34!')}`, dye: skin, ink: 3.6 },
    {
      d: loop('-20,2 -34,-18 -38,-46 -26,-72 0,-82 22,-74 33,-60 36,-50 48,-49 57,-56 64,-68 72,-70 75,-62 70,-46 59,-31 48,-25 38,-22! 41,-15 36,-10! 26,2 8,10'),
      dye: skin,
      span: [-84, 26],
      cuts: [eyeCut(eye)],
      patches: [
        { d: oval(14, -21, 10), dye: ['#ef7f78', '#e0606a'], ink: 0 },
        { d: loop('-44,-86! 6,-86! -4,-68 -16,-58 -18,-42 -14,-28! -24,-32 -28,-14 -44,-10!'), dye: hair, ink: 2.2 },
      ],
      rows: [{ d: oval(14, -21, 6), gap: 6.3, r: 1.4 }, { d: curve('-22,-68 -28,-50 -28,-30'), gap: 7.6, r: [1.4, 2.1, 1.4], shape: 'slit', turn: 60 }],
      lines: [{ d: curve('56,-34 49,-40 45,-34 48,-29'), w: 2 }],
    },
  ]
  const jawOf = (top: string, low = '30,16 18,22 4,20'): Sheet => ({ d: loop(`${top} ${low} -8,14 -14,5 -7,-3`), dye: skin, span: [-74, 34], edge: 0.3, melt: [[-8, 6, 12], [1, -2, 9]] })
  const jaw = {
    flat: jawOf('8,3 20,5 34,3! 37,8 32,12'),
    smile: jawOf('4,-7! 16,4 34,1! 38,7 32,12'),
    frown: jawOf('10,11! 20,3 33,4! 38,9 33,13'),
    grin: [{ d: loop('1,-10! 34,-7! 37,7 23,13 8,9'), dye: teeth, ink: 1.8, edge: 0.2, lines: [10, 18, 27].map((x) => ({ d: `M${x},-9L${x + 0.6},10`, w: 1.2 })) } satisfies Sheet, jawOf('1,-9! 13,7 35,7! 39,12 33,16', '31,21 19,26 4,22')],
    open: [{ d: loop('6,-8! 34,-8! 38,12! 22,17 8,8'), dye: throat, ink: 2 } satisfies Sheet, jawOf('6,2! 20,12 36,10! 40,15 35,20', '32,26 20,31 5,25')],
  }
  /** A pot lid for a hat; it jumps when he boils over. */
  const lid = ((): Record<string, Sheet[]> => {
    const shut: Sheet[] = [
      { d: loop('-40,3! -36,-10 -18,-21 6,-22 28,-13 38,0! 34,8! 14,11 -18,12 -36,10!'), dye: 'copper', lines: [{ d: curve('-36,-1 -8,3 34,-2'), w: 1.8 }], rows: [{ d: curve('-26,-9 -4,-12 22,-9'), gap: 8.4, r: 2.4, shape: 'drop' }] },
      { d: loop('-10,-20! -7,-26 -12,-34 -3,-41 6,-34 1,-26 4,-20!'), dye: 'madder', ink: 3, holes: [{ x: -3, y: -33, r: 1.8 }] },
    ]
    const puff = (d: string): Sheet => ({ d, dye: ['#ffffff', '#ffeccb'], ink: 2.6, edge: 0.4 })
    return { shut, steam: [puff(loop('-36,14 -54,10 -60,-6 -48,-16 -50,-32 -36,-34 -28,-20 -30,-6')), puff(loop('30,14 44,14 54,2 48,-10 54,-24 42,-34 32,-24 34,-10')), ...shut] }
  })()

  const cloth: Dye = ['#fff6df', '#f2d49c']
  const torso: Sheet[] = [
    { d: limb([[0, -92, 10], [2, -112, 8], [6, -130, 9]]), dye: skin, lines: [{ d: curve('12,-116 16,-110 11,-106'), w: 1.8 }] },
    {
      d: loop('-12,-104! -26,-92 -31,-60 -26,-26 -30,16! 0,22 22,16! 22,-24 25,-60 20,-92 14,-104!'), dye: shirt,
      lines: [{ d: curve('-24,8 -22,-12 -26,-28'), w: 1.8 }],
      rows: [{ d: curve('-24,-86 -27,-60 -23,-34'), gap: 9, r: 1.9, shape: 'diamond' }, { d: curve('-10,-98 2,-94 12,-98'), gap: 6.6, r: 1.6 }],
    },
    { d: loop('-24,-20! -46,-40 -60,-32 -50,-18! -62,-4 -46,6 -24,-12!'), dye: 'bone', ink: 3, lines: [{ d: curve('-26,-17 -40,-26 -50,-28'), w: 1.6 }, { d: curve('-26,-15 -40,-8 -48,-3'), w: 1.6 }] },
    {
      d: loop('0,-86! 18,-88! 27,-54 31,-12 34,40! 22,48 8,42! -6,50 -18,42! -12,0 -6,-46'), dye: cloth,
      lines: [{ d: curve('2,-84 6,-108 12,-110'), w: 2 }, { d: curve('4,34 8,10 4,-6'), w: 1.8, taper: 'end' }],
      rows: [{ d: curve('-12,34 6,34 28,31'), gap: 8, r: 2.6, shape: 'drop' }, { d: curve('4,-76 11,-74 18,-78'), gap: 6, r: 1.6 }],
      patches: [{ d: loop('0,2! 24,-1! 26,20 12,24 0,20'), dye: ['#ffe2a8', '#eebf78'], ink: 2 }, { d: loop('14,-40 20,-34 16,-26 10,-32'), dye: ['#e2743e', '#c4501f'], ink: 0 }],
    },
    { d: loop('-28,-22! 0,-16 29,-23! 31,-11! 0,-4 -28,-10!'), dye: 'madder', ink: 3, rows: [{ d: curve('-22,-15 0,-10 24,-16'), gap: 7.6, r: 1.8 }] },
  ]
  const towel: Sheet = {
    d: loop('-9,-6! 0,-12 10,-6! 13,20 12,58! 6,62 0,58! -6,63 -12,58! -11,22'), dye: 'bone', ink: 3.2,
    patches: [36, 46].map((y) => ({ d: poly(`-16,${y} 16,${y} 16,${y + 5} -16,${y + 5}`), dye: 'madder' as const, ink: 0 })), lines: [{ d: curve('-2,-4 1,14 -2,30'), w: 1.6 }],
  }
  const upper: Sheet[] = [{ d: limb([[0, -2, 14], [-1, 16, 14], [0, 34, 12]], 'round', 'flat'), dye: shirt, rows: [{ d: curve('-9,7 0,12 9,7'), gap: 6.6, r: 1.8, shape: 'drop' }] }, { d: loop('-15,28! 0,31 15,28! 15,42! 0,46 -15,42!'), dye: ['#35bcc4', '#0c6f8a'], ink: 3, lines: [{ d: curve('-14,35 0,38 14,35'), w: 1.6 }] }]
  const fore: Sheet = { d: limb([[0, -4, 9.4], [1, 14, 9.4], [0, 40, 6.6]]), dye: skin, lines: [curve('-5,10 -2,15'), curve('4,16 5,21')].map((d) => ({ d, w: 1.5 })) }
  const trousers: Dye = ['#2b4d9a', '#1c2a66']
  const thigh: Sheet = { d: limb([[0, -8, 15], [1, 20, 14], [0, 46, 9]]), dye: trousers, lines: [{ d: curve('6,34 8,18 4,6'), w: 1.8 }] }
  const shin: Sheet[] = [
    { d: limb([[0, 8, 6], [0, 36, 5.4]]), dye: skin },
    { d: loop('-10,-8! 10,-8! 12,8 9,19! 0,22 -9,19! -12,6'), dye: trousers, ink: 3.4, rows: [{ d: curve('-6,14 0,16 7,14'), gap: 5.6, r: 1.3 }] },
    { d: loop('-10,28! 8,28! 14,36 26,38 36,34 40,24! 47,32 42,44 32,48! -10,48! -13,38'), dye: 'madder', ink: 3.6, lines: [{ d: curve('8,29 10,37 24,41'), w: 1.7 }], rows: [{ d: curve('-7,43 10,44 28,43'), gap: 6, r: 1.2 }] },
  ]

  const glass: Art = glue(placed(prop('glass'), { size: 0.4 }))
  const chain = (x: number, y: number): Sheet[] => [wire([0, 6], [x, y], 'saffron', 1.7), ...[0.2, 0.36, 0.52, 0.68, 0.84].map((t): Sheet => ({ d: oval(x * t, 6 + (y - 6) * t, 3.2), dye: 'copper', ink: 1.8 }))]
  const tray: Sheet[] = [
    ...chain(-97, 118), ...chain(97, 118), ...chain(-4, 116),
    { d: `${oval(0, 0, 12)}${oval(0, 0, 6)}`, dye: 'saffron', ink: 2.8 },
    { d: oval(0, 14, 5), dye: 'madder', ink: 2.4 },
    ...placed(prop('teapot'), { x: -2, y: 120, size: 0.46 }),
    { d: loop('-114,106! -100,115 -50,118 50,118 100,115 114,106! 112,122 88,132 -88,132 -112,122'), dye: 'saffron', rows: [{ d: curve('-96,123 0,125 96,123'), gap: 9.6, r: 2.6, shape: ['diamond', 'round'] }] },
  ]

  return {
    id: 'hikmet',
    name: 'Hikmet',
    tall: 315,
    parts: [
      { id: 'tray', role: 'prop', on: 'handB', at: [6, 30], hang: true, loose: 0.76, art: tray },
      ...[-84, -52, 52, 84].map((x, i): Part => ({ id: `glass${i + 1}`, on: 'tray', at: [x, 116], loose: 0.24, art: glass })),
      ...armParts({ side: 'B', at: [10, -92], upper, fore, elbow: 38, wrist: 38, skin, hand: 0.48 }),
      { id: 'shinB', on: 'legB', at: [0, 42], art: shin },
      { id: 'legB', at: [6, -88], art: thigh },
      { id: 'shinA', on: 'legA', at: [0, 42], art: shin },
      { id: 'legA', at: [-10, -88], art: thigh },
      { id: 'body', at: [0, -88], art: torso },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [6, -122], art: head },
      { id: 'jaw', on: 'head', at: [-2, -8], art: jaw },
      { id: 'hat', on: 'head', at: [-3, -78], turn: -6, art: lid, show: 'shut', loose: 0.6 },
      { id: 'brow', on: 'head', at: [12, -66], art: { d: loop('-15,4! -7,-4 4,-6 16,0! 5,0 -5,2'), dye: hair, ink: 1.8 } },
      { id: 'cup', on: 'handA', at: [6, 34], hang: true, loose: 0.3, art: { glass: placed(prop('glass'), { y: 10, size: 0.62 }) }, show: '' },
      ...armParts({ side: 'A', at: [-12, -90], upper, fore, elbow: 38, wrist: 38, skin, hand: 0.48 }),
      { id: 'towel', on: 'body', at: [-14, -100], hang: true, loose: 0.8, art: towel },
    ],
    moods: {
      curious: { turn: { stand: 3, body: 5, legA: 24, shinA: 14, legB: -44, shinB: 42, armA: 44, foreA: -66, armB: -84, foreB: -60, handB: 0 }, show: { handA: 'open', handB: 'grip', jaw: 'smile' } },
      tempted: { turn: { stand: 2, body: 9, legA: 18, shinA: 6, legB: -26, shinB: 24, armA: -40, foreA: -52, handA: 0, armB: -96, foreB: -58 }, show: { handA: 'hold', handB: 'grip', cup: 'glass' } },
      offended: { turn: { body: -5, legA: 4, shinA: 0, legB: -8, shinB: 6, armA: 48, foreA: -118, handA: -20, armB: -78, foreB: -34 }, show: { handA: 'fist', handB: 'grip' } },
      shocked: { turn: { stand: -6, legA: 20, shinA: -4, legB: -34, shinB: 12, hat: -16, armA: -34, foreA: -60, armB: -98, foreB: -30 }, move: { hat: [-6, -30] }, show: { hat: 'steam', handA: 'spread', handB: 'grip' } },
      leaving: { turn: { stand: -8, body: -6, legA: -36, shinA: 34, legB: 18, shinB: 16, armA: -74, foreA: -44, armB: -80, foreB: -40 }, show: { handA: 'away', handB: 'grip', jaw: 'smile' } },
      delighted: { turn: { legA: 32, shinA: 36, legB: -30, shinB: 14, hat: 8, armA: -20, foreA: -96, armB: -112, foreB: -14 }, move: { hat: [2, -12] }, show: { handA: 'open', handB: 'grip', hat: 'steam' } },
    },
    acts: {
      /** Swings the tray to the edge of a disaster and back. Nothing is spilled. */
      swing: {
        length: 1.6,
        beats: [
          { at: 0, pose: { turn: { body: 8, armB: -112, foreB: -20 }, show: { jaw: 'grin' }, look: [1, 0.3] }, push: { tray: -620, towel: 420, hat: 260 } },
          { at: 0.45, pose: { turn: { body: -4, armB: -84, foreB: -50 }, lid: 0.7 }, push: { tray: 720, towel: -420 } },
          { at: 0.95, pose: { turn: { body: 2 }, show: { jaw: 'smile' }, lid: 0.9, under: 0.2 } },
        ],
      },
      /** Two steps on the spot: he never stands still. */
      trot: {
        length: 0.62,
        beats: [
          { at: 0, hop: 12, pose: { turn: { legA: -40, shinA: 44, legB: 20, shinB: 10 } }, push: { tray: -120, towel: 160 } },
          { at: 0.32, hop: 12, push: { tray: 130, towel: -160 } },
        ],
      },
    },
    breath: [1.1, 1.8],
  }
})()

export const figures: FigureDef[] = [auntie, kid, shy, carat, hikmet]
