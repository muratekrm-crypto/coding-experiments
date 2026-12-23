import { placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, oval } from '../path.ts'
import type { Art, Dye, FigureDef, Hole, Ink, Part, Pose, Sheet } from '../types.ts'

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
  const eye: Eye = { shape: loop('-17,2! -10,-10 4,-13 18,-3! 10,9 -8,10'), at: [13, -50], lid: ['#c65a92', '#8d3274'], pupil: 7.4 }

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
    ...([[-40, -14, -32], [-29, -7, -26], [-18, -12, -19], [45, -72, 26], [-9, -30, -12], [34, -77, 18], [23, -82, 10], [-1, -58, -5], [12, -82, 3]] as const).map(([x, y, root]) => string(6.8, [root, -92], [(root + x) / 2 + (x - root) * 0.35, (y - 92) / 2 - 6], [x, y])),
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
  const skirt: Sheet[] = [
    { d: loop('-100,100! 100,100! 107,118! 95,126 83,118! 71,127 59,119! 47,128 35,120! 23,129 11,120! -1,129 -13,120! -25,129 -37,120! -49,128 -61,119! -73,127 -85,118! -97,126 -109,118!'), dye: lace, ink: 3, rows: [{ d: curve('-100,113 0,117 100,113'), gap: 8, r: 2, shape: 'drop' }] },
    {
      d: loop('-36,-16! 36,-16! 50,22 74,66 104,110! 60,114 0,116 -60,114 -106,110! -76,66 -52,22'), dye: ['#d44a80', '#96265e'],
      patches: [
        { d: loop('-120,84! -60,90 0,92 60,90 120,84! 120,120! -120,120!'), dye: night, ink: 2.6 },
        { d: loop('8,-20! 30,-20! 66,88! 22,92! 14,40'), dye: lace, ink: 2.4 },
      ],
      lines: fine(['-22,-6 -34,40 -56,82', '-6,-6 -10,40 -18,86'], 2),
      holes: [...paw(-46, 60, 5.4, 24), ...paw(-24, 34, 4.6, -4), ...paw(-26, 3, 3.8, 30), ...paw(-2, 68, 5, -14)],
      rows: [{ d: curve('-92,101 0,105 92,101'), gap: 14, r: [2.6, 3.8, 2.6], shape: ['round', 'diamond'] }, ...[[20, 26, 8], [22, 38, 36], [26, 50, 62]].map(([a, b, y]) => ({ d: curve(`${a},${y} ${(a! + b!) / 2 + 2},${y! + 4} ${b! + 6},${y}`), gap: 6, r: 1.5 }))],
    },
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
      { id: 'brow', on: 'head', at: [15, -72], art: { d: loop('-17,4! -5,-6 10,-6 20,3! 8,0 -4,1'), dye: 'ink', ink: 1.8 } },
      { id: 'topknot', role: 'hat', on: 'head', at: [-4, -102], turn: -8, art: topknot },
      { id: 'earring', on: 'head', at: [-17, -18], art: biscuit, hang: true, loose: 0.9 },
      { id: 'handle', on: 'handA', at: [-2, 13], art: handle, loose: 0.2 },
      { id: 'leash', on: 'handA', at: [4, 30], art: { end: leash }, hang: true, loose: 0.7 },
      ...armParts({ side: 'A', at: [-16, -76], upper, fore, elbow: 42, wrist: 42, skin, hand: 0.44 }),
    ],
    moods: {
      curious: { turn: { stand: 0, body: 2, head: 0, ...collar(-39, 23), armA: -34, foreA: -44, armB: -26, foreB: -92 }, show: { handA: 'grip', handB: 'open' }, lid: 0.34 },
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
      d: loop('-28,-20 -30,-48 -10,-66 16,-64 34,-48 38,-30! 48,-32 58,-22 56,-8 40,-2 10,4 -16,4'), dye: fluff, span: [-70, 20], cuts: [eyeCut(eye)],
      holes: [[42, -14], [47, -9], [40, -7]].map(([x, y]) => ({ x: x!, y: y!, r: 1.5 })),
      lines: fine(['55,-16 50,-6 38,-3 28,-7'], 2),
    },
    { d: loop('46,-32 54,-40 65,-38 69,-28 61,-20 50,-22'), dye: 'ink', ink: 2.4, holes: [{ x: 58, y: -33, r: 2.6 }] },
  ]
  /** His beard is his lower jaw. */
  const beard = (drop: number) => ([[4, 26], [16, 32], [50, 20], [28, 35], [40, 31]] as Bone[]).map(([x, y]) => string(5.8, [x * 0.8 + 4, -4 + drop], [x * 0.96 + 1, y / 2 + drop], [x, y + drop * 0.6]))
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
      leaving: { turn: { stand: 0, body: 8, head: 30, brow: -14, tail: 22, legA: 24, legB: -26 }, show: { jaw: 'flat' }, lid: 0.35, look: [0.9, 0.6] },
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

export const figures: FigureDef[] = [duchess, duchess2]
