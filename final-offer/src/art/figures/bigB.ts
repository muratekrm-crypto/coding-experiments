import { glue, placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { hand } from '../hands.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, oval } from '../path.ts'
import type { Art, Dye, FigureDef, Hole, Ink, Part, Row, Sheet } from '../types.ts'

const teeth: Dye = ['#ffffff', '#ffeccb']
const throat: Dye = ['#74123a', '#3a0a1c']

interface Chin {
  skin: Dye
  span: [number, number]
  size?: number
  /** The line under the mouth, from front to back. */
  low?: [number, number][]
  lips?: Dye
}

/** The five mouths. Every face brings its own chin. */
function jaws({ skin, span, size = 1, low = [[38, 26], [26, 34], [0, 31]], lips }: Chin): Record<'flat' | 'smile' | 'frown' | 'grin' | 'open', Sheet[]> {
  const jaw = (top: string, lip: number, drop = 0): Sheet => ({
    d: loop(`${top} ${low.map(([x, y]) => `${x},${y + drop}`).join(' ')} -15,21 -19,8 -9,-2`),
    dye: skin, span: [span[0] / size, span[1] / size], edge: 0.3, melt: [[-13, 8, 15], [2, 0, 11]],
    ...(lips && { patches: [{ d: loop(`22,${lip + 4} 31,${lip - 1} 45,${lip + 1} 43,${lip + 8} 34,${lip + 10} 25,${lip + 8}`), dye: lips, ink: 1.6 }] }),
  })
  const mouths = {
    flat: [jaw('10,4 25,6 40,3! 45,9 40,13', 3)],
    smile: [jaw('6,-8! 19,5 41,2! 46,8 41,12', 2)],
    frown: [jaw('11,16! 22,5 39,3! 44,10 40,14', 4)],
    grin: [
      { d: loop('4,-10! 42,-7! 46,9 30,17 13,11'), dye: teeth, ink: 2.2, edge: 0.2, lines: [14, 24, 34].map((x) => ({ d: `M${x},-9L${x},15`, w: 1.3 })) } satisfies Sheet,
      jaw('3,-9! 16,10 42,10! 47,15 42,19', 10, 6),
    ],
    open: [
      { d: loop('8,-10! 41,-10! 47,17! 26,23 9,10'), dye: throat, ink: 2.4, patches: [{ d: oval(28, 18, 13, 7), dye: 'rose', ink: 1.6 }] } satisfies Sheet,
      jaw('8,2! 24,19 44,14! 49,21 43,26', 15, 17),
    ],
  }
  return Object.fromEntries(Object.entries(mouths).map(([name, art]) => [name, placed(art, { size })])) as typeof mouths
}

const fine = (specs: string[], w = 1.7, taper: Ink['taper'] = 'both'): Ink[] => specs.map((d) => ({ d: curve(d), w, taper }))

// ---- The Duchess and the Small Dog: the same hair, the same bow, and one opinion, which is his.
//
// They are two figures, `duchess` (her) and `duchess2` (him), so that they can stand on two tiles. Each has an end of the leash
// as a part called `leash`: hers hangs from the loop in her hand, his from the ring of his collar. To tie them together, hide
// both ends with `rig.swap('leash', '')` and draw one long strap in `strap`, 5 pixels wide, from `rig.find('leash')` of one rig
// to that of the other: the pivot (e, f of the matrix) is where the strap begins. Give both the same moods and acts at the same
// time: her head is `late`, so his opinion is on his face a moment before it is on hers.

const strap: Dye = ['#e23a52', '#a0163e']
const wool: Dye = ['#fffaf0', '#f4dcb8']
/** The strings underneath, where the lamp does not reach so well. */
const shade: Dye = ['#e4cde4', '#b190bb']

type Bone = [x: number, y: number]
/** One string of the mop, twisted, from its root to its tip. */
function string(width: number, ...[a, b, c]: [Bone, Bone, Bone]): Sheet {
  const count = Math.max(2, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 11))
  const twist = Array.from({ length: count }, (_, i): Ink => {
    const t = (i + 1) / (count + 0.6)
    const at = (k: 0 | 1) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * (2 * b[k] - (a[k] + c[k]) / 2) + t * t * c[k]
    return { d: `M${at(0) - width * 0.75},${at(1) + width * 0.4}L${at(0) + width * 0.7},${at(1) - width * 0.45}`, w: 1.4 }
  })
  return { d: limb([[...a, width * 0.8], [...b, width], [...c, width * 0.94]]), dye: wool, ink: 2.7, span: [-90, 90], lines: twist }
}

/** The strings on top, tied up with a bow. Hers and his came from the same ribbon. */
const topknot: Sheet[] = [
  ...([[-46, -2], [44, -1], [-43, -24], [41, -23], [-28, -40], [27, -40]] as Bone[]).map(([x, y]) => string(6.8, [x * 0.1, -8], [x * 0.56, y - 23 + Math.abs(x) * 0.2], [x, y])),
  { d: loop('0,-10! -16,-24 -30,-20! -26,-8 -31,4! -14,4'), dye: 'madder', ink: 3, lines: fine(['-6,-9 -14,-11 -21,-9'], 1.6) },
  { d: loop('0,-10! 16,-22 31,-17! 26,-6 30,6! 13,4'), dye: 'madder', ink: 3, lines: fine(['6,-8 14,-9 21,-6'], 1.6) },
  { d: oval(0, -9, 6, 7), dye: 'madder', ink: 2.8, holes: [{ x: 1, y: -10, r: 2 }] },
]

const paw = (x: number, y: number, r: number, turn = 0): Hole[] => {
  const a = (turn * Math.PI) / 180
  return ([[0, 0.5, 0.95], [-1.25, -0.5, 0.42], [-0.45, -1.15, 0.46], [0.5, -1.15, 0.46], [1.3, -0.45, 0.42]] as const).map(([px, py, size]) => ({
    x: x + (px * Math.cos(a) - py * Math.sin(a)) * r, y: y + (px * Math.sin(a) + py * Math.cos(a)) * r, r: size * r,
  }))
}

const duchess = ((): FigureDef => {
  const skin: Dye = 'skin2'
  const silk: Dye = ['#f284a6', '#b52f66']
  const night: Dye = ['#6a2a5e', '#33132f']
  const lace: Dye = ['#fffaf0', '#f6dcb4']
  const eye: Eye = { shape: loop('-17,2! -10,-10 4,-13 18,-3! 10,9 -8,10'), at: [17, -49], lid: ['#c65a92', '#8d3274'], pupil: 7.4 }

  const head: Sheet[] = [{
    d: loop('-28,-54 -26,-86 -6,-100 16,-98 32,-84 36,-66 35,-50! 47,-49 59,-59 67,-55! 66,-42 56,-32 39,-28! 43,-22 38,-12! 32,8 14,22 -12,22 -24,6 -30,-22'),
    dye: skin,
    span: [-100, 26],
    cuts: [eyeCut(eye)],
    patches: [{ d: oval(14, -20, 10, 8), dye: ['#f3837d', '#db6470'], ink: 0 }],
    holes: [{ x: 30, y: -24, r: 1.9 }],
    lines: [{ d: curve('58,-42 51,-46 47,-39'), w: 1.9 }, { d: curve('4,-34 14,-31 24,-35'), w: 1.7 }],
  }]
  const jaw = jaws({ skin, span: [-96, 30], size: 0.84, low: [[37, 26], [28, 40], [12, 42], [0, 32]], lips: 'madder' })
  /** Falls down behind her as his does all round. */
  const back: Sheet[] = ([[14, 46], [-48, 34], [2, 56], [-37, 50], [-11, 62], [-25, 60]] as Bone[]).map(([x, y]) => ({ ...string(8, [x * 0.4 - 8, -36], [x * 0.95 - 8, 0], [x, y]), dye: shade }))
  const fringe: Sheet[] = [
    { d: loop('-34,-34! -44,-66 -30,-94 0,-107 28,-98 43,-76! 20,-76 -6,-74 -18,-40'), dye: wool, ink: 3.2, span: [-120, 30] },
    ...([[-40, -14, -32], [-29, -7, -26], [-18, -12, -19], [45, -73, 26], [-14, -26, -14], [34, -79, 18], [23, -84, 10], [-9, -48, -7], [12, -84, 3], [2, -76, -3]] as const).map(([x, y, root]) => string(6.8, [root, -92], [(root + x) / 2 + (x - root) * 0.35, (y - 92) / 2 - 6], [x, y])),
  ]
  const biscuit: Sheet[] = [
    { d: limb([[0, 0, 1.4], [0, 9, 1.4]]), dye: 'saffron', ink: 1.6 },
    { d: loop('-5,12 -9,8 -13,13 -8,17! -8,29! -13,33 -8,38 -4,34! 0,34! 5,38 10,33 5,29! 5,17! 10,13 5,8 1,12!'), dye: 'saffron', ink: 2.6, holes: [{ x: -1.5, y: 20, r: 1.7 }, { x: -1.5, y: 27, r: 1.7 }] },
  ]

  /** One feather of the collar, standing up from 0,0. */
  const feather: Sheet = {
    d: loop('-7,8! -9,-30 -17,-70 -27,-104 -25,-130 -14,-140! -10,-150 0,-154 10,-150 14,-140! 25,-130 27,-104 17,-70 9,-30 7,8!'), dye: night, ink: 3.6,
    patches: [{ d: loop('0,-82! 17,-104 14,-126 0,-134 -14,-126 -17,-104'), dye: silk, ink: 2.4 }, { d: oval(0, -112, 9, 11), dye: 'saffron', ink: 2 }],
    holes: [{ x: 0, y: -111, r: 4.6 }],
    rows: [{ d: curve('-14,-72 -21,-104 -18,-128 0,-144 18,-128 21,-104 14,-72'), gap: 8.5, r: 1.7 }, { d: 'M0,-26L0,-76', gap: 9, r: [1.4, 2.6], shape: 'drop' }],
  }

  const bodice: Sheet[] = [
    {
      d: loop('-20,-98! 22,-98! 33,-66 38,-34 44,4! 22,14 0,8 -22,14 -46,4! -40,-34 -34,-66'), dye: silk,
      patches: [{ d: loop('4,-110! 40,-110! 60,20! 14,20! 6,-50'), dye: lace, ink: 2.2 }],
      lines: fine(['10,-66 22,-60 33,-66', '10,-46 24,-39 37,-46', '11,-26 26,-18 41,-26', '-30,-20 -22,-28 -20,-40'], 1.7),
      rows: [{ d: curve('12,-56 23,-51 33,-56'), gap: 6, r: 1.4 }, { d: curve('12,-36 25,-29 37,-36'), gap: 6, r: 1.4 }, { d: curve('13,-16 27,-8 40,-15'), gap: 6, r: 1.4 }, { d: curve('-38,4 -22,9 0,3 8,5'), gap: 7, r: 1.7 }],
    },
    { d: loop('-25,-94! -14,-104 6,-107 24,-102 30,-92! 16,-84 -8,-83'), dye: lace, ink: 3, rows: [{ d: curve('-19,-93 4,-91 24,-94'), gap: 6, r: 1.6 }] },
  ]
  /** One tier of the skirt, from `top` to `low`, with `count` scallops along its hem and a lace edge under them. */
  const tier = (dye: Dye, [topWidth, top]: Bone, [lowWidth, low]: Bone, count: number, holes: Hole[], hem?: Row): Sheet[] => {
    const edge = (drop: number, wide: number) => Array.from({ length: count }, (_, i) => {
      const at = (t: number) => (1 - (2 * t) / count) * (lowWidth + wide)
      return `${at(i + 0.5)},${low + drop + 9} ${at(i + 1)},${low + drop}!`
    }).join(' ')
    const outline = (drop: number, wide: number) => loop(`${-topWidth},${top}! ${topWidth},${top}! ${(topWidth + lowWidth) / 2 - 3},${(top + low) / 2} ${lowWidth + wide},${low + drop}! ${edge(drop, wide)} ${-(topWidth + lowWidth) / 2 + 3},${(top + low) / 2}`)
    return [
      { d: outline(9, 3), dye: lace, ink: 2.8, rows: [{ d: `M${lowWidth * (1 / count - 1)},${low + 11}L${lowWidth * (1 - 1 / count)},${low + 11}`, gap: (lowWidth * 2) / count, r: 2.2, shape: 'drop' }] },
      {
        d: outline(0, 0), dye, holes, rows: hem ? [hem] : [], ink: 3.6,
        lines: Array.from({ length: count - 1 }, (_, i) => {
          const t = 1 - (2 * (i + 1)) / count
          return { d: `M${t * lowWidth},${low}L${t * (lowWidth * 0.8 + topWidth * 0.2)},${low - (low - top) * 0.38}`, w: 1.9, taper: 'end' as const }
        }),
      },
    ]
  }
  const skirt: Sheet[] = [
    ...tier(night, [70, 60], [116, 106], 11, [], { d: curve('-88,92 0,96 88,92'), gap: 13, r: [3, 4, 3], shape: ['round', 'diamond'] }),
    ...tier(['#c23a72', '#8f2459'], [46, 20], [94, 70], 7, [-54, -27, 0, 27, 54].flatMap((x, i) => paw(x, 59 + (i % 2) * 3, 4.8, [-14, 10, -4, 16, -8][i]))),
    ...tier(['#ea6a98', '#bb3a6e'], [36, -18], [66, 28], 5, [], { d: curve('-54,16 0,20 54,16'), gap: 9, r: [1.8, 2.6, 1.8] }),
  ]
  const shoe: Sheet[] = [
    { d: limb([[0, -14, 6], [0, 24, 5.4]]), dye: lace, ink: 3 },
    { d: loop('-9,18! 8,19! 18,27 33,30! 24,38! 2,38! 0,34 -4,38! -10,38!'), dye: 'madder', ink: 3.2, holes: [{ x: 8, y: 28, r: 1.8 }] },
  ]

  const upper: Sheet[] = [
    { d: limb([[0, 14, 9.4], [0, 46, 9]], 'flat', 'round'), dye: night, ink: 3 },
    { d: loop('-10,-13 4,-18 18,-10 25,8 21,26 8,35! 0,31 -10,35! -21,24 -24,6 -20,-8'), dye: silk, lines: fine(['-10,30 -13,14 -9,2', '1,29 2,14 0,2', '11,29 14,14 11,3'], 1.7, 'end'), rows: [{ d: curve('-15,26 0,24 15,26'), gap: 6.4, r: 1.6 }] },
  ]
  const fore: Sheet[] = [
    { d: limb([[0, 14, 7], [0, 45, 5.6]]), dye: skin },
    { d: limb([[0, -1, 9], [0, 18, 8]]), dye: night, ink: 3, holes: [{ x: 0, y: 6, r: 1.8 }] },
    { d: loop('-9,12! 9,12! 13,20 22,32! 11,36 4,31! -3,37 -10,31! -20,30! -12,20'), dye: lace, ink: 3, rows: [{ d: curve('-13,26 0,28 15,28'), gap: 6, r: 1.5 }] },
  ]
  /** The leash goes round her fingers twice. She calls it holding him. */
  const handle: Sheet = { d: `${loop('-9,2 -8,16 0,21 9,17 10,3 0,-3')}${loop('-4,5 -4,14 1,16 5,14 5,5 0,2')}`, dye: strap, ink: 2.4 }
  const leash: Sheet[] = [{ d: limb([[0, 0, 2.6], [-3, 24, 2.4], [2, 50, 2.6], [8, 62, 2.4], [15, 58, 2.2]]), dye: strap, ink: 2.2 }]

  const rest = (i: number) => -108 + i * 23
  /** The collar with its middle feather at `mid` degrees and `step` degrees from each to the next. */
  const collar = (mid: number, step: number) => Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`feather${i + 1}`, mid + (i - 3) * step - rest(i)]))

  return {
    id: 'duchess',
    name: 'The Duchess',
    tall: 385,
    parts: [
      ...Array.from({ length: 7 }, (_, i): Part => ({ id: `feather${i + 1}`, on: 'body', at: [-6 + i * 1.5, -84], turn: rest(i), art: feather, loose: 0.35 })),
      ...armParts({ side: 'B', at: [18, -76], upper, fore, elbow: 42, wrist: 42, skin, hand: 0.44 }),
      { id: 'legB', at: [18, -39], art: shoe },
      { id: 'legA', at: [-16, -39], art: shoe },
      { id: 'skirt', on: 'body', at: [0, 0], art: skirt, hang: true, loose: 0.4 },
      { id: 'body', at: [0, -132], art: bodice },
      { id: 'hair', on: 'head', at: [-10, -40], art: back, hang: true, loose: 0.5 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [2, -100], turn: -4, art: head, late: 0.35 },
      { id: 'jaw', on: 'head', at: [-3, -4], art: jaw },
      { id: 'fringe', on: 'head', at: [0, 0], art: fringe, loose: 0 },
      { id: 'brow', on: 'head', at: [18, -72], art: { d: loop('-17,4! -5,-6 10,-6 20,3! 8,0 -4,1'), dye: 'ink', ink: 1.8 } },
      { id: 'topknot', role: 'hat', on: 'head', at: [-4, -102], turn: -8, art: topknot },
      { id: 'earring', on: 'head', at: [-14, -34], art: biscuit, hang: true, loose: 0.9 },
      { id: 'handle', on: 'handA', at: [-2, 13], art: handle, loose: 0.2 },
      { id: 'leash', on: 'handA', at: [4, 30], art: { end: leash }, hang: true, loose: 0.7 },
      ...armParts({ side: 'A', at: [-16, -76], upper, fore, elbow: 42, wrist: 42, skin, hand: 0.44 }),
    ],
    moods: {
      curious: { turn: { stand: 0, body: 2, head: 0, ...collar(-47, 22), armA: -34, foreA: -44, armB: -26, foreB: -92 }, show: { handA: 'grip', handB: 'open' }, lid: 0.34 },
      tempted: { turn: { stand: 2, body: 7, head: 8, ...collar(-34, 27), armA: -50, foreA: -30, armB: -30, foreB: -118 }, show: { handA: 'grip', handB: 'rub' } },
      offended: { turn: { stand: -2, body: -6, head: -16, ...collar(-52, 14), armA: 10, foreA: -92, armB: -62, foreB: -20 }, show: { handA: 'grip', handB: 'away' }, lid: 0.58 },
      shocked: { turn: { stand: -4, body: -7, head: -5, hat: -14, ...collar(-128, 4), armA: -70, foreA: -40, armB: -96, foreB: -74 }, show: { handA: 'grip', handB: 'spread' } },
      leaving: { turn: { stand: -8, body: -8, head: -4, legA: 16, legB: -22, ...collar(-60, 18), armA: 34, foreA: -14, armB: -66, foreB: -50 }, show: { handA: 'grip', handB: 'away' }, lid: 0.55 },
      delighted: { turn: { stand: 0, body: -3, head: -6, ...collar(-36, 31), armA: -44, foreA: -46, armB: -34, foreB: -92 }, show: { handA: 'grip', handB: 'open' } },
    },
    acts: {
      /** She was about to say something about deciding for herself. The leash was faster. */
      own: {
        length: 2,
        beats: [
          { at: 0, pose: { turn: { stand: -2, body: -6, head: -14, armA: -30, foreA: -50, armB: -70, foreB: -84 }, show: { handA: 'grip', handB: 'point', jaw: 'smile' }, lid: 0.8 } },
          { at: 0.45, hop: 16, pose: { turn: { stand: 11, body: 19, head: -8, armA: -82, foreA: -4, armB: 84, foreB: -16, ...collar(-84, 12), legA: 30, legB: -26 }, show: { handA: 'grip', handB: 'spread', jaw: 'open' }, lid: 0, pupil: 0.6 }, push: { hair: 420, hat: -420, earring: 500, skirt: 160 } },
          { at: 0.8, hop: 12, pose: { turn: { stand: 9, body: 15, head: -4, armA: -82, foreA: -4, armB: 104, foreB: -30, ...collar(-88, 11), legA: -26, legB: 30 }, show: { handA: 'grip', handB: 'spread', jaw: 'frown' }, lid: 0.1, pupil: 0.7 }, push: { hair: 300, skirt: -160 } },
          { at: 1.25, pose: { turn: { stand: -3, body: -7, head: -15, armA: -40, foreA: -40, armB: -34, foreB: -92, ...collar(-39, 25) }, show: { handA: 'grip', handB: 'open', jaw: 'smile' }, lid: 0.85 }, push: { hat: 260, hair: -260 } },
        ],
      },
      /** The collar opens like a curtain. He has been in the shop for some time. */
      enter: {
        length: 2.1,
        beats: [
          { at: 0, pose: { turn: { stand: 6, body: 12, head: 10, ...collar(-112, 5), armA: -74, foreA: -10, armB: 24, foreB: -40 }, show: { handA: 'grip', jaw: 'flat' }, lid: 0.3, look: [0.9, 0.9] } },
          { at: 0.6, pose: { turn: { stand: 0, body: -4, head: -10, ...collar(-70, 17), armA: -40, foreA: -40, armB: -20, foreB: -110 }, show: { handA: 'grip', handB: 'away', jaw: 'flat' }, lid: 0.9 }, push: { hat: 200 } },
          { at: 1, pose: { turn: { stand: -2, body: -7, head: -13, ...collar(-36, 33), armA: -40, foreA: -40, armB: -92, foreB: -16 }, show: { handA: 'grip', handB: 'open', jaw: 'smile' }, lid: 0.75 }, push: { feather1: -260, feather2: -180, feather3: -90, feather5: 90, feather6: 180, feather7: 260, earring: 300 } },
        ],
      },
    },
  }
})()

/** The dog. He has never said what he wants with anybody else's shop, but he always gets it. */
const duchess2 = ((): FigureDef => {
  const fluff: Dye = ['#fffaf0', '#f3d9b2']
  const eye: Eye = { shape: loop('-13,1 -8,-12 4,-14 14,-4 11,9 0,13 -10,10'), at: [20, -32], lid: ['#f0cfa0', '#dcae78'], pupil: 8 }
  const face: Sheet[] = [
    {
      d: loop('-28,-20 -30,-48 -10,-66 16,-64 34,-48 38,-31! 54,-32 67,-22 64,-9 44,-3 10,4 -16,4'), dye: fluff, span: [-70, 20], cuts: [eyeCut(eye)],
      holes: [[46, -15], [52, -10], [44, -8]].map(([x, y]) => ({ x: x!, y: y!, r: 1.5 })),
      lines: fine(['63,-15 56,-7 42,-4 30,-8'], 2),
    },
    { d: loop('55,-32 63,-41 74,-39 79,-29 71,-20 59,-22'), dye: 'ink', ink: 2.4, holes: [{ x: 67, y: -33, r: 2.6 }] },
  ]
  /** His beard is his lower jaw. */
  const beard = (drop: number) => ([[0, 26], [12, 33], [45, 22], [23, 36], [35, 31]] as Bone[]).map(([x, y]) => string(5.8, [x * 0.8 + 4, -4 + drop], [x * 0.96 + 1, y / 2 + drop], [x, y + drop * 0.6]))
  const tongue: Sheet = { d: loop('30,-6! 48,-8! 53,10 52,30 43,37 35,28 34,10'), dye: ['#ff8ea4', '#e2476f'], ink: 2.8, lines: fine(['42,-4 44,10 43,24'], 1.6) }
  const mouth: Record<string, Art> = {
    flat: beard(0),
    smile: [...beard(0), placed(tongue, { x: 18, y: -2, size: 0.62 })].flat(),
    frown: [...beard(4), { d: loop('18,-8! 52,-14! 52,-6! 48,2 45,-5! 41,4 37,-3! 33,4 29,-3! 24,3 21,-3!'), dye: teeth, ink: 2, edge: 0.2 }],
    grin: [{ d: loop('10,-10! 52,-14! 50,14 30,18 14,8'), dye: throat, ink: 2.4 }, ...beard(12), tongue],
    open: [{ d: loop('8,-10! 53,-14! 54,18 32,26 12,14'), dye: throat, ink: 2.4, patches: [{ d: oval(34, 16, 14, 7), dye: 'rose', ink: 1.6 }] }, ...beard(21)],
  }

  // The coat: strings down to the floor in three rows. In a fright, every one of them goes its own way.
  const trunk: Sheet = { d: loop('-24,-8 -38,-34 -22,-64 14,-72 52,-68 72,-48 74,-20 60,-6'), dye: shade, ink: 3.2 }
  const row = (y: number, root: number, xs: number[], dye: Dye = wool) => xs.map((x, i): Sheet => ({
    ...string(7.6, [22 + (x - 22) * 0.6, root + Math.abs(x - 22) * 0.2], [22 + (x - 22) * 1.1 + (i % 3) * 3 - 3, (root + y) / 2 - 4], [x, y + [0, 9, 3, 12, 5][i % 5]!]), dye,
  }))
  const coat: Record<string, Art> = {
    calm: [...row(0, -44, [-46, 90, -34, 77, -20, 63, -6, 49, 8, 35, 21], shade), ...row(-22, -56, [-46, 88, -28, 70, -10, 52, 6, 36, 21]), ...row(-48, -66, [-34, 74, -15, 56, 3, 38, 20])],
    fright: ([[1, 19, shade], [0.74, 15, wool], [0.46, 10, wool]] as const).flatMap(([size, count, dye], k) => Array.from({ length: count }, (_, i): Sheet => {
      const a = ((-210 + (i + (k % 2) * 0.4) * (240 / (count - 1))) * Math.PI) / 180
      const at = (far: number): Bone => [22 + Math.cos(a) * far * 1.16, -20 + Math.sin(a) * far]
      return { ...string(7, at(size * 12), at(50 * size), at((i % 2 ? 84 : 92) * size)), dye }
    })),
  }
  const foot = (dye: Dye): Sheet => ({ d: loop('-10,-16! 9,-16! 12,-2 22,4 21,12! -11,12! -12,0'), dye, ink: 3, lines: fine(['8,4 9,11', '14,5 15,11'], 1.6) })
  const tail: Sheet[] = [
    { d: limb([[2, 4, 7], [-6, -22, 6.4], [-2, -50, 5.6]]), dye: wool, ink: 3, lines: fine(['-6,-6 6,-12', '-11,-20 1,-26', '-10,-34 3,-39'], 1.5) },
    ...([[-28, -34], [21, -36], [-20, -54], [14, -54]] as Bone[]).map(([x, y]) => string(5.4, [-2, -46], [x * 0.6, y - 18], [x, y])),
  ]
  const band: Sheet[] = [
    { d: limb([[-17, -13, 5.4], [-6, 3, 5.8], [14, 12, 5.8], [33, 7, 5]]), dye: strap, ink: 2.8, rows: [{ d: curve('-14,-9 -6,3 14,12 30,8'), gap: 9, r: 1.8, shape: ['round', 'star'] }] },
    { d: loop('5,14! 10,12 16,14! 24,24 20,36 10,40 1,35 -1,24'), dye: 'saffron', ink: 2.6, holes: paw(11, 27, 4.4) },
  ]
  const leash: Sheet[] = [{ d: limb([[0, 0, 2.6], [-14, 6, 2.4], [-23, 26, 2.6], [-20, 50, 2.4], [-29, 56, 2.2]]), dye: strap, ink: 2.2 }]

  return {
    id: 'duchess2',
    name: 'The Small Dog',
    tall: 165,
    parts: [
      { id: 'tail', on: 'body', at: [-30, -46], turn: -24, art: tail, loose: 0.7 },
      { id: 'legB', on: 'body', at: [62, 12], art: foot(['#e8c696', '#cfa26c']) },
      { id: 'legB2', at: [-24, -12], art: foot(['#e8c696', '#cfa26c']) },
      { id: 'body', at: [-34, -22], art: trunk },
      { id: 'legA', on: 'body', at: [44, 12], art: foot(fluff) },
      { id: 'legA2', at: [-46, -12], art: foot(fluff) },
      { id: 'coat', on: 'body', at: [0, 0], art: coat, loose: 0.3 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [68, -54], art: face },
      { id: 'jaw', on: 'head', at: [0, 0], art: mouth },
      { id: 'ear', role: 'hair', on: 'head', at: [-14, -50], art: ([[-26, 46], [12, 44], [-14, 54], [0, 52]] as Bone[]).map(([x, y]) => string(6.6, [x * 0.3, 0], [x * 1.1, y * 0.5], [x, y])), hang: true, loose: 0.7 },
      { id: 'fringe', role: 'brow', on: 'head', at: [2, -60], art: ([[-18, 24], [42, 18], [-6, 22], [32, 21], [6, 17], [19, 18]] as Bone[]).map(([x, y]) => string(6, [x * 0.35, -2], [x * 0.86, 2], [x, y])), loose: 0.3 },
      { id: 'topknot', role: 'hat', on: 'head', at: [2, -62], turn: 6, art: placed(topknot, { size: 0.8 }) },
      { id: 'collar', on: 'body', at: [54, -48], art: band, loose: 0.2 },
      { id: 'leash', on: 'collar', at: [-17, -13], art: { end: leash }, hang: true, loose: 0.7 },
    ],
    moods: {
      curious: { turn: { stand: 0, body: 0, head: -8, brow: -10, tail: 0, legA: 0, legB: 0 }, move: { brow: [0, -5] }, show: { coat: 'calm' } },
      tempted: { turn: { stand: 2, body: 3, head: 6, brow: -18, tail: 26, legA: 0, legB: -12 }, move: { brow: [0, -8] }, show: { jaw: 'smile' } },
      offended: { turn: { stand: -2, body: -3, head: -14, brow: 8, tail: -46, legA: 6, legB: -6 }, move: { brow: [0, -4] }, show: { jaw: 'frown' }, lid: 0.5, look: [0.9, 0.1] },
      shocked: { turn: { stand: -3, body: -10, head: -8, brow: -58, hat: -8, tail: 24, legA: -30, legB: -44 }, move: { brow: [-6, -12], body: [0, -13] }, show: { coat: 'fright', jaw: 'open' } },
      leaving: { turn: { stand: 0, body: 3, head: 30, brow: -14, tail: 22, legA: 24, legB: -26 }, show: { jaw: 'flat' }, lid: 0.35, look: [0.9, 0.6] },
      delighted: { turn: { stand: 0, body: -30, head: 14, brow: -26, coat: 14, tail: -30, legA: -52, legB: -70 }, move: { brow: [0, -9], body: [0, -12] }, show: { jaw: 'grin' } },
    },
    acts: {
      /** He has remembered something. There he goes. No, the other thing. */
      own: {
        length: 2,
        beats: [
          { at: 0, pose: { turn: { stand: -2, body: -6, head: -18, brow: -26, tail: 26 }, move: { brow: [0, -8] }, show: { jaw: 'flat' }, lid: 0, look: [0.2, -0.8] }, push: { hat: 300, hair: 260 } },
          { at: 0.35, hop: 14, pose: { turn: { stand: 5, body: 9, head: -2, brow: -40, tail: -50, legA: -46, legA2: 40, legB: 40, legB2: -46 }, show: { jaw: 'smile' }, lid: 0.1 }, push: { hat: -500, hair: 700, coat: -140, tail: -500 } },
          { at: 0.7, hop: 12, pose: { turn: { stand: 3, body: 5, head: -4, brow: -36, tail: -46, legA: 40, legA2: -46, legB: -46, legB2: 40 }, show: { jaw: 'grin' }, lid: 0.1 }, push: { hair: 500, coat: 140, leash: 400 } },
          { at: 1.1, pose: { turn: { stand: 0, body: -14, head: -16, brow: 4, tail: -20, legA: 10, legB: 10 }, move: { body: [0, -4] }, show: { jaw: 'flat' }, lid: 0.3, look: [-1, -0.2] }, push: { tail: 700, head: -200 } },
          { at: 1.45, push: { tail: -700 } },
          { at: 1.65, push: { tail: 700 } },
        ],
      },
      /** Nose first. The rest of him is hair. */
      enter: {
        length: 2.1,
        beats: [
          { at: 0, hop: 8, pose: { turn: { stand: 0, body: 8, head: 30, brow: -10, tail: 20, legA: -26, legA2: 26, legB: 26, legB2: -26 }, show: { jaw: 'flat' }, look: [0.9, 0.7] }, push: { hair: 300 } },
          { at: 0.5, pose: { turn: { body: -8, head: -20, brow: -20, tail: 10 }, move: { brow: [0, -7] }, show: { jaw: 'smile' }, lid: 0 }, push: { hat: 260, tail: 500 } },
          { at: 1, pose: { turn: { body: 0, head: -6, brow: -30 }, show: { jaw: 'open' }, look: [1, 0] }, push: { head: -300, hat: -300 } },
          { at: 1.25, pose: { turn: { body: 0, head: -10, brow: -12, tail: 14 }, show: { jaw: 'smile' }, look: [1, 0] }, push: { tail: 600 } },
          { at: 1.6, push: { tail: -600 } },
        ],
      },
    },
  }
})()

// ---- The Retired Admiral: there is a sea, it is only not here at the moment. He stands on it anyway.

const admiral = ((): FigureDef => {
  const skin: Dye = 'skin4'
  const navy: Dye = ['#4a58cc', '#262a74']
  const canvas: Dye = ['#fffaec', '#f3dcae']
  const gold: Dye = 'saffron'
  const foam: Dye = ['#ffffff', '#e3f2ee']
  const eye: Eye = { shape: loop('-16,1! -8,-11 5,-12 17,-1! 9,9 -7,10'), at: [12, -46], lid: ['#8d5232', '#784428'], pupil: 7.4 }

  const head: Sheet[] = [
    {
      d: loop('-34,-40 -30,-76 -6,-90 18,-88 32,-74 35,-58! 46,-60 57,-50 56,-37 46,-30 37,-33! 40,-18 34,2 14,16 -14,16 -30,0'), dye: skin, span: [-92, 22], cuts: [eyeCut(eye)],
      patches: [{ d: oval(51, -44, 9, 9), dye: ['#cf6a55', '#b14c46'], ink: 0 }, { d: oval(16, -20, 11, 8), dye: ['#c4614c', '#a84c40'], ink: 0 }],
      lines: fine(['50,-36 44,-39 41,-33', '4,-30 14,-28 24,-32', '-8,-46 -15,-50 -19,-55', '-8,-41 -16,-41 -21,-43'], 1.8),
    },
    { d: loop('-24,-42 -15,-47 -7,-38 -10,-25 -17,-17 -26,-20 -30,-31'), dye: skin, ink: 3.2, lines: fine(['-22,-33 -15,-40 -11,-33 -15,-25']) },
    { d: `${oval(-19, -10, 6.5, 7.5)}${oval(-19, -10, 3.2, 4)}`, dye: gold, ink: 2.2 },
  ]
  const jaw = jaws({ skin, span: [-88, 26], size: 0.88, low: [[38, 24], [30, 36], [14, 38], [0, 30]] })

  /** A wave that grows on a chin, falls, and rises again to break in front of him. */
  const wave = (dye: Dye, size: number): Sheet[] => placed([
    {
      d: loop('-26,-18! 0,2 30,6! 40,30 42,52 54,58 66,46 62,34 52,34! 58,20 78,20 94,36 98,60 84,88 52,108 16,106 -16,86 -34,50 -36,12'), dye, ink: 4,
      lines: fine(['-22,8 -20,44 4,76 40,88 70,74', '-6,16 -2,44 20,66 46,72', '10,18 14,36 28,52'], 2.2),
      rows: [{ d: curve('-28,28 -20,62 10,90 46,97 78,78'), gap: 10, r: [1.4, 3, 1.6], shape: 'drop' }],
    },
    ...([[88, 78, 7], [97, 62, 9], [96, 43, 10], [85, 27, 11], [68, 19, 10], [54, 25, 8], [49, 36, 5.6]] as const).map(([x, y, r]): Sheet => ({ d: oval(x, y, r), dye: foam, ink: 2.6, holes: r > 8 ? [{ x: x + 2, y: y - 2, r: 2 }] : [] })),
  ], { size })
  const moustache: Sheet[] = [
    { d: loop('6,-8! -4,6 -16,10 -28,4! -24,20 -4,22 16,8! 34,16 52,12 62,0 60,-12 52,-14! 52,-4 44,-3 34,-12 20,-14'), dye: foam, ink: 3.2, lines: fine(['8,-2 26,2 46,6', '8,2 -6,14 -18,14']) },
  ]
  /** It was a pond. This is all that is left of the fleet. */
  const duck: Sheet[] = [
    { d: loop('-20,-12! -8,-12 0,-16! -3,-30 8,-37 19,-30 18,-18 16,-14 20,-4 8,4 -10,4 -20,-4'), dye: ['#ffd23e', '#f0a01c'], ink: 2.8, lines: fine(['-10,-8 -3,-3 6,-8'], 1.7), holes: [{ x: 10, y: -27, r: 2.2 }] },
    { d: loop('17,-29! 28,-27 27,-22 17,-20!'), dye: 'tea', ink: 2.2 },
  ]

  /** Other admirals have a cocked hat. His has a keel. */
  const hull: Sheet[] = [
    { d: limb([[62, -30, 3.6], [92, -46, 3], [112, -54, 2]]), dye: 'walnut', ink: 2.6 },
    { d: loop('-64,-18! -78,-14 -80,12! -66,16! -58,2!'), dye: 'walnut', ink: 2.8, holes: [{ x: -71, y: 1, r: 2 }] },
    {
      d: loop('-70,-42! -40,-32 0,-28 40,-31 88,-52! 80,-26 62,-2 40,12! 4,6 -38,11! -56,4 -64,-14'), dye: navy,
      patches: [{ d: loop('-80,-46! -40,-32 0,-28 40,-31 96,-58! 92,-38! 44,-17 0,-14 -44,-18 -80,-27!'), dye: gold, ink: 2.6 }],
      rows: [{ d: curve('-62,-33 -40,-25 0,-21 40,-24 78,-39'), gap: 11, r: 2 }], lines: fine(['-60,2 0,-4 60,-2'], 1.7),
      holes: [-40, -16, 9, 34].map((x) => ({ x, y: -6, r: 4 })),
    },
  ]
  const mast: Sheet[] = [
    { d: limb([[0, 0, 4], [1, -50, 3.4], [0, -98, 2.6]]), dye: 'walnut', ink: 2.6 },
    { d: oval(0, -100, 4.4), dye: gold, ink: 2.4 },
  ]
  const pennant: Sheet = { d: loop('0,-7! 22,-3 44,-8! 36,0! 45,7! 22,5 0,7!'), dye: 'madder', ink: 2.6, holes: [{ x: 13, y: 0, r: 2 }, { x: 25, y: 0, r: 1.7 }] }
  const cloth = (d: string, seams: string[], hem: string): Sheet => ({ d: loop(d), dye: canvas, ink: 3.4, lines: fine(seams, 1.8), rows: [{ d: curve(hem), gap: 7, r: 1.6 }], holes: [] })
  const sail: Record<string, Art> = {
    full: { ...cloth('0,-92! 0,-8! 28,-12 54,-6! 66,-26 58,-56 32,-82', ['2,-66 30,-60 58,-54', '2,-38 34,-34 63,-30'], '4,-14 28,-18 50,-13'), holes: [{ x: 27, y: -47, r: 7, shape: 'star' }] },
    back: { ...cloth('0,-92! 0,-8! -28,-12 -54,-6! -66,-26 -58,-56 -32,-82', ['-2,-66 -30,-60 -58,-54', '-2,-38 -34,-34 -63,-30'], '-4,-14 -28,-18 -50,-13'), holes: [{ x: -27, y: -47, r: 7, shape: 'star' }] },
    slack: { ...cloth('0,-92! 0,-8! 8,-2 22,-6! 16,-24 26,-44 14,-66', ['3,-70 10,-52 8,-22', '6,-46 16,-34 14,-14'], '3,-12 10,-8 18,-10'), holes: [{ x: 9, y: -56, r: 3.6, shape: 'star' }] },
    down: { ...cloth('-34,-10! -30,-22 -14,-28 2,-24 18,-30 34,-20 40,-8! 24,-3 10,-7 -8,-2 -22,-6', ['-20,-22 -14,-12 -18,-6', '2,-23 6,-14 0,-6', '20,-26 20,-16 26,-6'], '-26,-10 0,-9 30,-10') },
  }

  const tails: Sheet = { d: loop('-14,-22! -26,4 -46,28 -74,40! -46,56 -18,48! -12,56 6,50! 22,20 26,-18!'), dye: ['#3c46ae', '#20235f'], ink: 3.8, rows: [{ d: curve('-62,40 -42,46 -20,38'), gap: 7, r: 1.7 }], lines: fine(['-6,-8 -14,18 -17,42']) }
  const coat: Sheet[] = [
    {
      d: loop('-18,-134! 20,-134! 46,-116 58,-84 60,-46 48,-8 34,10! -38,10! -52,-20 -54,-64 -46,-110'), dye: navy,
      patches: [{ d: loop('4,-144! 40,-144! 74,-90 72,-30 50,24! 20,24! 26,-40 18,-90'), dye: canvas, ink: 2.4 }],
      rows: [{ d: curve('9,-110 17,-70 14,-20 10,4'), gap: 19, r: 4.4 }, { d: curve('-45,-18 -47,-60 -40,-102'), gap: 8, r: 1.6 }],
      lines: fine(['-24,-30 -14,-22 -10,-10', '-34,-94 -24,-90 -16,-94', '34,-60 46,-54 54,-58']),
    },
    { d: loop('-26,-128! -16,-142 6,-146 24,-140 32,-126! 10,-120 -12,-120'), dye: gold, ink: 3, rows: [{ d: curve('-18,-130 4,-128 24,-130'), gap: 7, r: 1.7 }] },
  ]
  // In case the floor gives way.
  const belt = (y: number, front: boolean): Sheet[] => {
    const half = (rx: number, ry: number, lift: number) => Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI
      return `${(-Math.cos(a) * rx).toFixed(1)},${(y + (front ? 1 : -1) * Math.sin(a) * ry + lift).toFixed(1)}`
    })
    const d = loop(`${half(78, 26, 17).join(' ')} ${half(80, 24, -17).reverse().join(' ')}`)
    return [{
      d, dye: 'madder', ink: 3.8,
      patches: [-66, -22, 24, 66].map((x) => ({ d: loop(`${x - 13},${y - 50}! ${x + 11},${y - 50}! ${x * 0.9 + 14},${y + 70}! ${x * 0.9 - 12},${y + 70}!`), dye: canvas, ink: 2.4 })),
      ...(front && { rows: [{ d: curve(`-70,${y + 2} -40,${y + 20} 0,${y + 26} 40,${y + 20} 70,${y + 2}`), gap: 11, r: 2.2 }] }),
    }]
  }

  const upper: Sheet = { d: limb([[0, -6, 17], [-2, 24, 15], [0, 50, 13]], 'round', 'flat'), dye: ['#5a69dc', '#2f358a'], lines: fine(['-12,38 -4,32 4,36', '8,-14 13,2 11,18']) }
  const fore: Sheet[] = [
    { d: limb([[0, 28, 8], [0, 46, 7]]), dye: skin },
    { d: limb([[0, -2, 13], [1, 18, 13], [0, 38, 15]], 'round', 'flat'), dye: ['#5a69dc', '#2f358a'], patches: [10, 19, 28].map((y) => ({ d: loop(`-20,${y}! 0,${y + 2} 20,${y}! 20,${y + 5}! 0,${y + 7} -20,${y + 5}!`), dye: gold, ink: 1.4 })) },
  ]
  /** Rolled up. The water is lower than it was, but one never knows. */
  const leg: Sheet[] = [
    { d: limb([[0, 14, 8], [2, 34, 8.6], [0, 60, 6]]), dye: skin, lines: fine(['8,34 11,38', '6,41 9,45'], 1.4) },
    { d: limb([[0, -16, 17], [0, 10, 16], [0, 28, 17]], 'round', 'flat'), dye: canvas, patches: [-9, 5].map((x) => ({ d: `M${x},-40L${x + 6},-40L${x + 6},40L${x},40Z`, dye: 'turquoise' as const, ink: 1.4 })) },
    { d: limb([[-15, 26, 6], [0, 29, 6.4], [15, 26, 6]]), dye: canvas, ink: 3, lines: fine(['-12,26 0,29 13,26'], 1.5) },
  ]
  const shoe: Sheet[] = [
    { d: loop('-13,-10! 10,-10! 20,0 38,4 42,14! -15,14! -16,2'), dye: ['#3a3f8f', '#1d1c50'], ink: 3.4, lines: fine(['-12,8 14,9 38,9']) },
    { d: loop('6,-9! 20,-8! 22,4! 9,3!'), dye: gold, ink: 2.4, holes: [{ x: 14, y: -2, r: 2.6 }] },
  ]
  /** Held at 0,0; the eye belongs at its left end. */
  const telescope: Record<string, Art> = {
    long: [
      { d: loop('44,-6! 82,-8! 82,8! 44,6!'), dye: gold, ink: 2.8 }, { d: loop('14,-8! 50,-9! 50,9! 14,8!'), dye: 'turquoise', ink: 3 },
      { d: loop('-26,-11! 20,-11! 20,11! -26,11!'), dye: gold, ink: 3.2, rows: [{ d: 'M-20,0L14,0', gap: 8, r: 2, shape: 'diamond' }] }, { d: loop('78,-11! 88,-11! 88,11! 78,11!'), dye: gold, ink: 2.8 },
    ],
    short: [{ d: loop('-26,-11! 24,-11! 24,11! -26,11!'), dye: gold, ink: 3.2, rows: [{ d: 'M-20,0L16,0', gap: 8, r: 2, shape: 'diamond' }] }, { d: loop('20,-13! 32,-13! 32,13! 20,13!'), dye: gold, ink: 3 }],
  }

  /** Everything he has in one straight line, and that line at an angle. */
  const list = (lean: number) => ({ stand: 0, body: lean, legA: lean + 7, legB: lean - 9 })
  return {
    id: 'admiral',
    name: 'The Retired Admiral',
    tall: 390,
    breath: [0.22, 3],
    parts: [
      { id: 'telescope', role: 'prop', on: 'handB', at: [0, 16], art: telescope, show: 'long', hang: true, loose: 0.2 },
      ...armParts({ side: 'B', at: [30, -104], upper, fore, elbow: 46, wrist: 44, skin, hand: 0.5 }),
      ...(['B', 'A'] as const).flatMap((side): Part[] => [
        { id: `foot${side}`, on: `leg${side}`, at: [0, 60], art: shoe, hang: true, loose: 0.15 },
        { id: `leg${side}`, at: [side === 'A' ? -26 : 24, -74], art: leg },
      ]),
      { id: 'tails', on: 'body', at: [-26, -2], art: tails, hang: true, loose: 0.5 },
      { id: 'beltback', on: 'body', at: [0, 0], art: belt(-18, false), loose: 0.3 },
      { id: 'body', at: [0, -76], art: coat },
      { id: 'belt', on: 'body', at: [0, 0], art: belt(-18, true), loose: 0.3 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [6, -132], art: head },
      { id: 'jaw', on: 'head', at: [0, -8], art: jaw },
      { id: 'brow', on: 'head', at: [16, -63], art: { d: loop('-20,6! -16,-6 -2,-11 12,-9 24,-2 26,6! 16,3 12,8! 4,3 -4,8! -10,4'), dye: foam, ink: 2.6 } },
      { id: 'waveA', on: 'jaw', at: [0, 14], art: wave(['#3a55c4', '#1f2f86'], 1), loose: 0.55 },
      { id: 'duck', on: 'waveA', at: [84, 20], art: duck, hang: true, loose: 0.6 },
      { id: 'waveB', on: 'jaw', at: [0, 16], art: wave(['#2bb6c0', '#0d6b86'], 0.74), loose: 0.62 },
      { id: 'waveC', on: 'jaw', at: [2, 18], art: wave(['#a5e6dc', '#4fb9bd'], 0.5), loose: 0.7 },
      { id: 'moustache', on: 'head', at: [16, -18], art: moustache, loose: 0.3 },
      { id: 'mast', on: 'hat', at: [0, -22], art: mast, loose: 0.3 },
      { id: 'pennant', on: 'mast', at: [0, -93], art: pennant, loose: 0.8 },
      { id: 'sail', on: 'mast', at: [0, 0], art: sail, loose: 0.3 },
      { id: 'hat', on: 'head', at: [0, -83], turn: -3, art: hull, loose: 0.5 },
      ...armParts({ side: 'A', at: [-30, -102], upper, fore, elbow: 46, wrist: 44, skin, hand: 0.5 }),
    ],
    moods: {
      curious: { turn: { ...list(-12), head: 10, waveA: 0, armA: 4, foreA: -70, armB: -92, foreB: -30, telescope: -6 }, show: { sail: 'full', handA: 'open', handB: 'grip' } },
      tempted: { turn: { ...list(13), head: -6, armA: -30, foreA: -80, armB: -72, foreB: -36, telescope: 20 }, show: { sail: 'full', handA: 'rub', handB: 'grip', telescope: 'short' } },
      offended: { turn: { ...list(-16), head: 2, waveA: -16, waveB: -26, waveC: -10, armA: 34, foreA: -96, armB: -20, foreB: -40, telescope: 50, pennant: 60 }, show: { sail: 'slack', handA: 'fist', handB: 'grip', telescope: 'short' } },
      shocked: { turn: { ...list(-20), head: 4, waveA: -34, waveB: -48, waveC: -24, hat: -12, duck: -150, armA: 46, foreA: 22, armB: -60, foreB: -10, telescope: 66, pennant: 180 }, move: { hat: [0, -14], duck: [44, -40] }, show: { sail: 'back', handA: 'spread', handB: 'grip' } },
      leaving: { turn: { ...list(-24), legB: -40, head: 16, waveA: 8, waveB: 14, armA: 20, foreA: -30, armB: -100, foreB: 6, telescope: -20, pennant: 180 }, show: { sail: 'back', handA: 'away', handB: 'grip' } },
      delighted: { turn: { ...list(5), head: -8, waveA: -6, armA: -112, foreA: -110, armB: -12, foreB: -76, telescope: 14, pennant: 70 }, show: { sail: 'down', handA: 'cover', handB: 'grip', telescope: 'short' } },
    },
    acts: {
      /** The shop rolls. Nobody else has noticed. He has got used to that. */
      own: {
        length: 2.2,
        beats: [
          { at: 0, pose: { turn: { ...list(-6), head: 2, armA: 40, foreA: -30, armB: -70, foreB: -20, telescope: 10 }, show: { sail: 'slack', handA: 'spread', handB: 'grip', jaw: 'flat' }, lid: 0, look: [0, 0.9] } },
          { at: 0.3, hop: 7, pose: { turn: { ...list(-27), head: 14, legB: -44, waveA: -34, waveB: -44, waveC: -20, duck: -30, armA: -20, foreA: -50, armB: -130, foreB: -20, telescope: -50, pennant: 180 }, show: { sail: 'back', handA: 'spread', handB: 'grip', jaw: 'open' }, lid: 0, pupil: 0.6 }, push: { mast: -300, belt: 160 } },
          { at: 0.85, hop: 9, pose: { turn: { ...list(25), head: -16, legA: 42, waveA: 14, waveB: 24, waveC: 20, duck: 24, armA: 50, foreA: -40, armB: -60, foreB: -20, telescope: 40 }, show: { sail: 'full', handA: 'spread', handB: 'grip', jaw: 'open' }, lid: 0.05, pupil: 0.7 }, push: { mast: 340, belt: -160, tails: 300 } },
          { at: 1.4, pose: { turn: { ...list(-13), head: 6, armA: -112, foreA: -110, armB: -40, foreB: -50, telescope: 30 }, show: { sail: 'full', handA: 'cover', handB: 'grip', jaw: 'smile' }, lid: 0.55 }, push: { mast: -200, handA: 200 } },
        ],
      },
      /** Land! It is a doormat. */
      enter: {
        length: 2.3,
        beats: [
          { at: 0, pose: { turn: { ...list(-26), head: 18, waveA: -10, armA: 40, foreA: -40, armB: -104, foreB: -10, telescope: -24, pennant: 0 }, show: { sail: 'full', handA: 'spread', handB: 'grip', jaw: 'flat' }, lid: 0.1, look: [1, -0.4] }, push: { mast: 200 } },
          { at: 0.55, hop: 10, pose: { turn: { ...list(18), head: -8, waveA: -30, waveB: -40, armA: -40, foreA: -50, armB: -96, foreB: 0, telescope: 4 }, show: { sail: 'full', handA: 'spread', handB: 'grip', jaw: 'open' }, lid: 0, look: [1, 0.2] }, push: { mast: 300, duck: 400, tails: 400 } },
          { at: 1.2, pose: { turn: { ...list(-11), head: 0, armA: -112, foreA: -110, armB: -30, foreB: -50, telescope: 40, pennant: 70 }, show: { sail: 'down', handA: 'cover', handB: 'grip', telescope: 'short', jaw: 'smile' }, lid: 0.3 }, push: { mast: -260, handA: 260, belt: 120 } },
        ],
      },
    },
  }
})()

// ---- The Philosopher: a very large question on two bare feet. The pigeon knows more than it says.

const philosopher = ((): FigureDef => {
  const skin: Dye = 'skin3'
  const sheet: Dye = ['#fffaf0', '#f8e6cc']
  const violet: Dye = ['#8a58d0', '#4b2c8c']
  const hair: Dye = ['#f2e6f6', '#b9a2cf']
  const lamp: Dye = ['#fffef6', '#ffedb8']
  const eye: Eye = { shape: loop('-17,2! -9,-13 5,-14 18,-1! 10,11 -8,12'), at: [14, -46], lid: ['#bd7348', '#a4603c'], pupil: 7.4 }

  const head: Sheet[] = [
    {
      d: loop('-24,-20 -40,-52 -54,-90 -56,-132 -38,-166 2,-180 40,-168 62,-136 63,-100 54,-76 42,-62! 57,-50 68,-32 64,-20! 52,-16 41,-18! 45,-8 39,2! 32,14 12,22 -12,20 -24,6'), dye: skin, span: [-180, 24], cuts: [eyeCut(eye)],
      patches: [{ d: oval(18, -16, 11, 8), dye: ['#e08a68', '#c96a52'], ink: 0 }],
      lines: fine(['-34,-104 6,-92 58,-104', '-26,-90 8,-80 48,-91', '58,-27 51,-31 47,-24', '4,-29 14,-26 26,-30', '-6,-46 -13,-49 -17,-54', '-6,-41 -14,-40 -19,-42'], 2),
    },
    { d: loop('-26,-48 -16,-54 -8,-44 -11,-30 -18,-21 -27,-25 -32,-37'), dye: skin, ink: 3.2, lines: fine(['-24,-39 -17,-46 -12,-39 -16,-30']) },
  ]
  /** The big questions are all outside. So is his hair. */
  const curls: Sheet[] = ([[-52, -92, 13], [-58, -72, 15], [-40, -78, 13], [-55, -48, 16], [-38, -56, 12], [-46, -24, 15], [-33, -4, 12]] as const).map(([x, y, r]) => ({ d: oval(x, y, r, r * 0.92), dye: hair, ink: 3, lines: fine([`${x - r * 0.5},${y + r * 0.2} ${x},${y - r * 0.5} ${x + r * 0.4},${y + r * 0.1} ${x},${y + r * 0.3}`], 1.5) }))
  /** What goes on behind the forehead, seen against the lamp. */
  const seen = (d: string): Sheet => ({ d, dye: lamp, ink: 2.8, edge: 0.15 })
  const thought: Record<string, Sheet> = {
    ask: seen(`${limb([[-19, -20, 5], [-10, -36, 6.4], [9, -38, 6.8], [18, -22, 6.6], [6, -7, 5.6], [2, 5, 4.6]])}${oval(2, 21, 6.4)}`),
    maze: seen(limb([[0, 0, 3.6], [8, -5, 4], [4, -13, 4], [-9, -11, 4.2], [-13, 4, 4.4], [2, 14, 4.6], [21, 6, 4.8], [23, -16, 4.8], [4, -29, 5], [-22, -22, 5], [-32, 0, 5], [-24, 22, 4.6], [-2, 30, 4]])),
    dots: seen([-24, 0, 24].map((x, i) => oval(x, 2 - i * 3, 5 + i)).join('')),
    yes: seen(`${limb([[4, -36, 7.4], [1, -4, 4.4]])}${oval(-1, 17, 6.6)}`),
  }
  const jaw = jaws({ skin, span: [-176, 28], size: 0.9, low: [[37, 24], [27, 34], [10, 36], [-2, 30]] })
  const beard: Sheet = { d: loop('-22,-10! 0,2 20,2 34,-4! 38,14 30,34 36,52! 20,46 12,60! 2,44 -8,48! -12,26 -22,14'), dye: hair, ink: 3.2, lines: fine(['-10,2 -2,24 2,42', '6,6 12,26 13,52', '20,6 24,24 30,44']) }

  const pigeon: Sheet[] = placed([
    { d: loop('-20,-30! -58,-24 -78,-12! -76,-2 -52,-4! -24,-10'), dye: ['#9a8fd0', '#5e5299'], ink: 3, lines: fine(['-30,-20 -52,-15 -68,-10', '-30,-15 -50,-10 -66,-5'], 1.6) },
    {
      d: loop('-34,-26 -14,-40 10,-46! 20,-60 32,-56 34,-40 28,-18 8,-4 -16,-4 -34,-12'), dye: ['#d8d0f0', '#968bcb'], ink: 3.6,
      patches: [{ d: loop('6,-70! 44,-70! 44,-34! 32,-28 20,-34 6,-40!'), dye: 'turquoise', ink: 2 }], rows: [{ d: curve('12,-42 22,-38 33,-41'), gap: 6, r: 1.6, shape: 'drop' }],
    },
  ], { size: 0.84 })
  const claws: Sheet = { d: `${limb([[-5, -8, 2.6], [-6, 4, 2.4], [3, 6, 2]])}${limb([[7, -8, 2.6], [8, 4, 2.4], [17, 6, 2]])}`, dye: 'madder', ink: 2.2 }
  const quills = fine(['-36,-8 -16,-2 4,-6', '-30,-2 -14,4 2,0'], 1.6)
  const wing: Record<string, Sheet> = {
    shut: { d: loop('10,-14! 20,0 10,12 -14,14 -46,4! -40,-6 -16,-16'), dye: ['#b9aee2', '#7568b4'], ink: 3, lines: quills, rows: [{ d: curve('-2,-8 6,2 0,9'), gap: 6, r: 1.8 }] },
    out: { d: loop('10,-12! 20,2 8,16 -14,17! -20,30 -34,28 -34,15! -44,26 -58,20 -54,8! -68,14 -78,4 -70,-6! -84,-6 -90,-18 -78,-26! -44,-28 -12,-22'), dye: ['#b9aee2', '#7568b4'], ink: 3, lines: fine(['-6,0 -20,6 -31,14', '-8,-6 -32,-2 -51,7', '-10,-12 -40,-11 -67,-7'], 1.6), rows: [{ d: curve('4,-14 11,0 3,12'), gap: 6, r: 1.8 }] },
  }
  /** One look for every occasion. */
  const pigeonHead = (kind: 'calm' | 'wide' | 'shut' | 'cross'): Sheet[] => placed([
    { d: loop('17,-13! 32,-8 31,-3 17,-4!'), dye: 'copper', ink: 2.2, lines: [{ d: 'M18,-8L28,-6', w: 1.2 }] },
    { d: loop('-11,8! -14,-10 -4,-23 11,-22 19,-12 17,0 12,10! 0,14'), dye: ['#c4badf', '#8d82c4'], ink: 3.2, melt: [[0, 13, 9]] },
    { d: oval(16, -14, 3.4, 2.6), dye: 'steam', ink: 1.6 },
    ...(kind === 'shut'
      ? [{ d: limb([[-2, -9, 0.8], [3, -6, 1], [8, -9, 0.8]]), dye: 'ink', ink: 1 } satisfies Sheet]
      : [
          { d: oval(4, -10, kind === 'wide' ? 8.6 : 6.4), dye: 'saffron', ink: 2.2, edge: 0.2 } satisfies Sheet,
          { d: oval(kind === 'wide' ? 4 : 5, -10, kind === 'wide' ? 2.4 : 3.2), dye: 'ink', ink: 0, edge: 0 } satisfies Sheet,
        ]),
    ...(kind === 'cross' ? [{ d: loop('-6,-20! 13,-14! 13,-9! -5,-14!'), dye: ['#a196cd', '#7a6eb0'] as Dye, ink: 2 }] : []),
  ], { size: 0.92 })

  const robe: Sheet[] = [
    {
      d: loop('-20,-98! 18,-100! 38,-84 42,-52 40,-10 49,28! 30,36 14,26! -4,38 -20,28! -36,38 -50,26! -42,-10 -44,-56 -38,-84'), dye: sheet,
      lines: fine(['22,-40 20,0 26,28', '34,-30 34,4 40,26', '6,10 4,20 8,26'], 1.9), rows: [{ d: curve('-44,22 -20,21 14,20 44,21'), gap: 9, r: 1.8 }],
    },
    {
      d: loop('-34,-92! -20,-102 -2,-99! 18,-60 46,-26! 50,-2 46,16! 10,24 -26,22 -54,8! -46,-20 -46,-64'), dye: violet,
      lines: fine(['-22,-88 -14,-40 30,-6', '-32,-74 -28,-26 10,8', '-38,-48 -38,-16 -16,10', '-10,-86 6,-50 40,-20'], 2), rows: [{ d: curve('-48,4 -26,14 10,16 42,9'), gap: 10, r: [2.4, 3], shape: ['diamond', 'round'] }],
    },
  ]
  /** It was on the line. He was thinking. The peg came too. */
  const peg: Sheet[] = [{ d: loop('-7,-20! 0,-23 7,-20! 6,14! 1,14! 0,0! -1,14! -6,14!'), dye: 'saffron', ink: 2.6, lines: [{ d: 'M-7,-5L7,-5', w: 2 }] }]
  const trail: Sheet[] = [{ d: loop('-13,-8! 12,-8! 18,26 14,56 24,86! 8,80 -2,92! -10,80 -24,84! -16,50 -20,20'), dye: violet, lines: fine(['-4,0 -6,40 -8,76', '6,0 6,40 10,74'], 1.8), rows: [{ d: curve('-17,72 -2,78 17,74'), gap: 7, r: 1.8 }] }]

  const upper: Sheet[] = [
    { d: limb([[0, 0, 11], [-2, 24, 11.5], [0, 52, 8]]), dye: skin, lines: fine(['-6,42 0,46 5,42'], 1.5) },
    { d: loop('-15,-12 0,-18 15,-11 18,8 22,22! 8,27 -8,22! -20,24 -18,6'), dye: sheet, ink: 3.4, rows: [{ d: curve('-14,17 0,17 15,18'), gap: 6.4, r: 1.5 }] },
  ]
  const fore: Sheet = { d: limb([[0, -2, 8.6], [3, 14, 9], [0, 46, 6]]), dye: skin, lines: fine(['-4,-4 -7,0 -5,5'], 1.4) }
  const thigh: Sheet = { d: limb([[0, -14, 12], [0, 14, 10.5], [0, 30, 9.4]]), dye: skin }
  const shin: Sheet[] = [
    { d: limb([[0, -1, 9], [-3, 12, 8.4], [0, 30, 6.4]]), dye: skin, lines: fine(['3,-5 7,0 3,5'], 1.5) },
  ]
  const foot: Sheet[] = [
    ...([[44, 9, 4.6], [39, 4, 4.6], [33, 1, 4.6]] as const).map(([x, y, r]): Sheet => ({ d: oval(x, y, r + 1, r), dye: skin, ink: 2.6 })),
    { d: loop('-9,-10! 8,-11! 18,-2 34,2 42,10 40,15! 20,14 8,11 -4,16! -15,13 -15,2'), dye: skin, ink: 3.4, lines: fine(['-10,-3 -12,3 -8,7'], 1.5) },
    { d: oval(44, 8, 7.4, 7), dye: skin, ink: 3, patches: [{ d: oval(47, 5, 3.6, 2.8), dye: 'steam', ink: 1.2 }] },
  ]

  /** He has never needed two. */
  const two = glue(placed({ d: limb([[24, -8, 7.4], [58, -34, 7.4], [90, -56, 6]], 'flat'), dye: skin, span: [-52, 48], ink: 3.6 }, { size: 0.56, turn: 90 }), hand('point', { skin, size: 0.56, turn: 90 }))
  const withTwo = (part: Part): Part => (part.id === 'handB' ? { ...part, art: { ...(part.art as Record<string, Art>), two } } : part)

  return {
    id: 'philosopher',
    name: 'The Philosopher',
    tall: 390,
    breath: [0.2, 1.2],
    parts: [
      ...armParts({ side: 'B', at: [24, -80], upper, fore, elbow: 50, wrist: 46, skin, hand: 0.56 }).map(withTwo),
      { id: 'footB', on: 'shinB', at: [0, 30], art: foot, loose: 0.4 },
      { id: 'shinB', on: 'legB', at: [0, 28], art: shin, loose: 0.3 },
      { id: 'legB', at: [16, -72], art: thigh, loose: 0.3 },
      { id: 'footA', on: 'shinA', at: [0, 30], art: foot, hang: true, loose: 0.1 },
      { id: 'shinA', on: 'legA', at: [0, 28], art: shin, loose: 0.1 },
      { id: 'legA', at: [-14, -72], art: thigh, loose: 0.2 },
      { id: 'body', at: [0, -70], art: robe },
      { id: 'curls', role: 'hair', on: 'head', at: [0, 0], art: curls, loose: 0.2 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [2, -96], art: head, loose: 0.4 },
      { id: 'thought', on: 'head', at: [5, -119], art: Object.fromEntries(Object.entries(thought).map(([name, art]) => [name, placed(art, { size: 0.9 })])), loose: 0.15 },
      { id: 'jaw', on: 'head', at: [-2, -4], art: jaw },
      { id: 'beard', on: 'jaw', at: [6, 24], art: beard, loose: 0.6 },
      { id: 'brow', on: 'head', at: [18, -68], art: { d: loop('-24,8! -20,-5 -4,-11 12,-10 28,-2 34,8! 22,3 16,9! 6,2 -4,8! -12,4'), dye: hair, ink: 2.8, lines: fine(['-10,-6 -6,-2 -6,3', '8,-7 10,-2 8,3'], 1.4) } },
      { id: 'claws', on: 'head', at: [0, -178], art: { grip: claws }, loose: 0.1, late: 0.35 },
      { id: 'pigeon', on: 'claws', at: [0, 1], art: pigeon, loose: 0.35 },
      { id: 'wing', on: 'pigeon', at: [2, -20], art: Object.fromEntries(Object.entries(wing).map(([name, art]) => [name, placed(art, { size: 0.84 })])), loose: 0.4 },
      { id: 'pigeonhead', role: 'bird', on: 'pigeon', at: [22, -46], art: { calm: pigeonHead('calm'), wide: pigeonHead('wide'), shut: pigeonHead('shut'), cross: pigeonHead('cross') }, loose: 0.3 },
      { id: 'trail', on: 'body', at: [-28, -78], art: trail, hang: true, loose: 0.6 },
      { id: 'peg', on: 'body', at: [38, -34], turn: 34, art: peg, loose: 0.3 },
      ...armParts({ side: 'A', at: [-22, -78], upper, fore, elbow: 50, wrist: 46, skin, hand: 0.5 }),
    ],
    moods: {
      curious: { turn: { stand: 0, body: 2, head: 0, legB: -64, shinB: 44, footB: 12, armA: 10, foreA: -86, armB: -102, foreB: -66, pigeon: 0, bird: -10 }, show: { handA: 'open', handB: 'point', thought: 'ask', wing: 'shut', bird: 'calm' }, look: [0.6, -0.4] },
      tempted: { turn: { stand: 1, body: 7, head: 7, legB: -30, shinB: 30, footB: 0, armA: -18, foreA: -116, armB: -56, foreB: -36, pigeon: 24, bird: 26 }, show: { handA: 'rub', handB: 'open', thought: 'dots', wing: 'shut', bird: 'calm' } },
      offended: { turn: { stand: -2, body: -5, head: -9, legB: -14, shinB: 14, footB: 0, armA: 28, foreA: -96, armB: -96, foreB: -66, pigeon: -12, bird: 12 }, show: { handA: 'fist', handB: 'two', thought: 'maze', wing: 'shut', bird: 'cross' } },
      shocked: { turn: { stand: -3, body: -6, head: -8, legB: -20, shinB: 20, footB: 0, armA: 66, foreA: -16, armB: -34, foreB: 6, pigeon: -14, bird: 12, wing: 66 }, move: { claws: [-14, -16] }, show: { handA: 'spread', handB: 'point', thought: '', wing: 'out', bird: 'wide' } },
      leaving: { turn: { stand: -4, body: -5, head: 4, legA: 8, legB: -72, shinB: 40, footB: 14, armA: 26, foreA: -62, armB: -104, foreB: -62, pigeon: -4, bird: -14, wing: 12 }, show: { handA: 'open', handB: 'point', thought: 'maze', wing: 'out', bird: 'calm' }, lid: 0.55, look: [0.7, -0.5] },
      delighted: { turn: { stand: 0, body: -2, head: -6, legB: -48, shinB: 44, footB: 6, armA: -14, foreA: -92, armB: -110, foreB: -54, pigeon: 4, bird: 14 }, show: { handA: 'open', handB: 'point', thought: 'yes', wing: 'shut', bird: 'shut' } },
    },
    acts: {
      /** He sets out, one finger ahead of him, and stops in the middle of the step. The pigeon coughs. He goes on. */
      own: {
        length: 2.5,
        beats: [
          { at: 0, hop: 5, pose: { turn: { stand: 3, body: 6, head: 2, legB: -84, shinB: 60, footB: 6, armA: 20, foreA: -60, armB: -60, foreB: -70 }, show: { handB: 'fist', thought: 'dots' }, lid: 0.2 } },
          { at: 0.3, pose: { turn: { stand: -3, body: -5, head: -10, legB: -88, shinB: 50, footB: 16, armA: 26, foreA: -96, armB: -118, foreB: -58, bird: -16 }, show: { handB: 'point', thought: 'ask', jaw: 'open' }, lid: 0.1, look: [0.2, -1] }, push: { armB: -300, claws: -60 } },
          { at: 0.8, pose: { turn: { stand: -3, body: -5, head: -10, legB: -88, shinB: 50, footB: 16, armA: 26, foreA: -96, armB: -118, foreB: -58, pigeon: 26, bird: 30 }, show: { handB: 'point', thought: 'maze', bird: 'cross' }, lid: 0.3, look: [0.1, -1] } },
          { at: 1.35, pose: { turn: { stand: -3, body: -5, head: -4, legB: -88, shinB: 50, footB: 16, armA: 26, foreA: -96, armB: -112, foreB: -60, pigeon: -10, bird: -20, wing: 30 }, show: { handB: 'point', thought: 'maze', bird: 'wide', wing: 'out' }, lid: 0, look: [-0.2, -1] }, push: { bird: 900, pigeon: 260 } },
          { at: 1.75, hop: 9, pose: { turn: { stand: 3, body: 5, head: 4, legA: 20, legB: -22, shinB: 10, footB: 12 }, show: { thought: 'dots' }, lid: 0.4 }, push: { curls: 160, trail: -200 } },
        ],
      },
      /** Is he in? The pigeon is, and lands. */
      enter: {
        length: 2.4,
        beats: [
          { at: 0, pose: { turn: { body: 4, head: 8, legB: -84, shinB: 56, footB: 10, armB: -30, foreB: -70, pigeon: -22, bird: 10, wing: 70 }, move: { claws: [-64, -10] }, show: { handB: 'fist', thought: '', wing: 'out', bird: 'wide' }, look: [0.8, 0.9], lid: 0.3 } },
          { at: 0.4, pose: { turn: { body: 4, head: 8, legB: -84, shinB: 56, footB: 10, armB: -30, foreB: -70, pigeon: 10, bird: 4, wing: 20 }, move: { claws: [-20, -12] }, show: { handB: 'fist', thought: 'dots', wing: 'out', bird: 'wide' }, look: [0.8, 0.9], lid: 0.3 }, push: { wing: -500 } },
          { at: 0.8, pose: { turn: { stand: -2, body: -4, head: -8, armB: -114, foreB: -58, bird: -10 }, show: { handB: 'point', thought: 'ask', wing: 'shut', bird: 'calm', jaw: 'open' }, look: [0.7, -0.7], lid: 0.05 }, push: { armB: -300, curls: -160, head: -120 } },
          { at: 1.5, pose: { turn: { stand: -2, body: -4, head: -5, armB: -114, foreB: -58, pigeon: 22, bird: 28 }, show: { handB: 'point', thought: 'ask', jaw: 'smile' }, look: [0.4, -1] } },
        ],
      },
    },
  }
})()

export const figures: FigureDef[] = [duchess, duchess2, admiral, philosopher]
