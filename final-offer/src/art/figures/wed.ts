import { placed, sheets } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { hand } from '../hands.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, moved, oval, poly } from '../path.ts'
import { coloursOf, type DyeName } from '../palette.ts'
import type { Art, Dye, FigureDef, Ink, Part, Patch, Sheet } from '../types.ts'

const teeth: Dye = ['#ffffff', '#ffeccb']
const throat: Dye = ['#74123a', '#3a0a1c']
/** Where the lamp comes through, for windows that move or are too large for a hole. */
const lamp: Dye = ['#fffef6', '#ffeab4']

interface Chin {
  skin: Dye
  span: [number, number]
  size?: number
  /** The line under the mouth, from front to back. */
  low?: [number, number][]
  lips?: Dye
  lines?: Ink[]
}

/** The five mouths. Every face brings its own chin. */
function jaws({ skin, span, size = 1, low = [[38, 26], [26, 34], [0, 31]], lips, lines = [] }: Chin): Record<'flat' | 'smile' | 'frown' | 'grin' | 'open', Sheet[]> {
  const jaw = (top: string, lip: number, drop = 0): Sheet => ({
    d: loop(`${top} ${low.map(([x, y]) => `${x},${y + drop}`).join(' ')} -15,21 -19,8 -9,-2`),
    dye: skin, span: [span[0] / size, span[1] / size], edge: 0.3, melt: [[-13, 8, 15], [2, 0, 11]], lines,
    ...(lips && { patches: [{ d: loop(`20,${lip + 4} 31,${lip - 1} 45,${lip + 1} 43,${lip + 8} 34,${lip + 11} 24,${lip + 9}`), dye: lips, ink: 1.6 }] }),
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

/** Lets a hand of the library do one thing more. */
const withHand = (parts: Part[], id: string, pieces: Record<string, Art>): Part[] =>
  parts.map((part) => (part.id === id ? { ...part, art: { ...(part.art as Record<string, Art>), ...pieces } } : part))

// ---- The Painter: a thumb at the end of a very long arm

const painter = ((): FigureDef => {
  const skin: Dye = 'skin3'
  const hair: Dye = ['#7b3550', '#421a38']
  const smock: Dye = ['#fffaec', '#f3d6a4']
  const straw: Dye = ['#ffc93c', '#d5790f']
  const eye: Eye = { shape: loop('-17,1! -9,-12 5,-14 18,-3! 10,10 -7,12'), at: [11, -52], lid: ['#b86f48', '#a05a3c'], pupil: 7.6 }

  const head: Sheet[] = [
    { d: loop('-14,-92! -40,-88 -50,-70! -44,-68! -58,-54! -47,-50! -58,-34! -44,-32! -50,-16! -30,-14 -16,-24!'), dye: hair, ink: 3.2, lines: [curve('-22,-80 -40,-66'), curve('-24,-58 -46,-46'), curve('-24,-40 -46,-28')].map((d) => ({ d, w: 1.7, taper: 'end' as const })) },
    {
      d: loop('-29,-58 -26,-88 -8,-101 14,-99 29,-85 33,-66 33,-56! 46,-56 61,-44 67,-25! 56,-21 40,-25! 43,-15 38,-7! 32,10 14,20 -14,20 -25,6 -31,-22'),
      dye: skin,
      span: [-102, 28],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(13, -22, 10, 8), dye: ['#e08a68', '#c96a52'], ink: 0 }, { d: loop('-6,-34 2,-37 5,-31 -1,-28'), dye: 'turquoise', ink: 1.4 }],
      lines: [
        { d: curve('57,-32 50,-37 46,-30'), w: 2.1 },
        { d: curve('4,-35 12,-32 22,-36'), w: 1.8 },
        { d: curve('-10,-52 -16,-55 -20,-60'), w: 1.7, taper: 'end' }, { d: curve('-10,-47 -17,-47 -22,-50'), w: 1.7, taper: 'end' },
        { d: curve('34,-28 28,-18 27,-8'), w: 1.8 },
      ],
    },
    { d: loop('-20,-52 -11,-57 -4,-48 -7,-36 -13,-28 -22,-30 -26,-41'), dye: skin, ink: 3.2, lines: [{ d: curve('-19,-43 -13,-50 -8,-43 -12,-35'), w: 1.8 }] },
  ]
  const jaw = jaws({ skin, span: [-92, 38], low: [[36, 24], [22, 30], [0, 29]] })

  /** Beard, ferrule, bristles. He has never had to look for a brush. */
  const beardWith = (paint: Dye): Sheet[] => [
    {
      d: loop('-11,54! -21,74 -19,98 -4,118 10,138! 13,116 22,96 20,72 11,54!'), dye: hair, ink: 3.2,
      patches: [{ d: loop('-40,92! -20,88 -13,95 -5,86 2,94 9,85 16,92 40,86! 40,150! -40,150!'), dye: paint, ink: 2 }],
      lines: [curve('-6,60 -11,78 -8,96'), curve('1,60 2,80 3,100'), curve('7,60 13,78 11,96')].map((d) => ({ d, w: 1.6 })),
      holes: [{ x: -8, y: 102, r: 3, shape: 'drop', turn: 16 }],
    },
    { d: loop('-24,-8 -10,5 8,5 24,-1! 26,9 20,22 12,38! -12,38! -21,20 -29,4'), dye: hair, ink: 3.4, lines: [curve('-15,4 -11,20 -7,34'), curve('1,10 1,22 0,34'), curve('16,8 11,20 7,34')].map((d) => ({ d, w: 1.7 })) },
    { d: loop('-14,33! 0,36 14,33! 13,58! 0,61 -13,58!'), dye: ['#ffd36a', '#c47a1c'], ink: 3, rows: [{ d: curve('-9,41 0,43 9,41'), gap: 6, r: 1.4 }, { d: curve('-9,52 0,54 9,52'), gap: 6, r: 1.4 }] },
  ]
  const beard = { turquoise: beardWith('turquoise'), madder: beardWith('madder'), leaf: beardWith('leaf'), rose: beardWith('rose') }
  const whiskers: Sheet = { d: loop('-20,9! -10,-6 6,-9 20,-3! 27,2 34,-6! 34,8 22,14 8,10 -6,8!'), dye: hair, ink: 3, lines: [{ d: curve('-10,3 4,-1 18,5'), w: 1.5 }] }

  /** For working after sunset: a hat with its own evening light. */
  const candle = (x: number, y: number, h: number): Sheet[] => [
    { d: loop(`${x - 7},${y}! ${x - 6},${y - h}! ${x},${y - h - 2} ${x + 6},${y - h}! ${x + 6},${y - h * 0.5} ${x + 9},${y - 5} ${x + 7},${y + 2}!`), dye: 'bone', ink: 2.8, lines: [{ d: `M${x - 2},${y - h + 3}L${x - 2},${y - h * 0.4}`, w: 1.4 }] },
    { d: loop(`${x - 13},${y - 2}! ${x},${y + 1} ${x + 13},${y - 2}! ${x + 9},${y + 6} ${x - 9},${y + 6}`), dye: 'copper', ink: 2.4 },
  ]
  const hat: Sheet[] = [
    ...candle(-6, -40, 20),
    {
      d: loop('-36,2! -34,-24 -20,-41 4,-44 24,-34 32,-14 34,2!'), dye: straw,
      patches: [{ d: loop('-50,-16! 0,-9 50,-17! 50,4! -50,4!'), dye: 'turquoise', ink: 2.2 }],
      rows: [{ d: curve('-27,-23 -2,-19 25,-24'), gap: 8, r: 1.8, shape: 'slit' }, { d: curve('-21,-33 0,-30 19,-33'), gap: 8, r: 1.5, shape: 'slit' }, { d: curve('-32,-5 0,0 31,-6'), gap: 9, r: 2.4, shape: 'diamond' }],
    },
    {
      d: loop('-74,-8! -50,-8 -26,-2 0,1 26,-2 50,-9 76,-13! 72,0 44,12 4,15 -40,13 -70,4'), dye: straw, ink: 3.6,
      rows: [{ d: curve('-60,0 -28,6 6,8 40,4 62,-3'), gap: 7.4, r: 1.9, shape: 'slit' }],
    },
    ...candle(-54, -6, 16), ...candle(56, -10, 24),
  ]
  const flameOf = (h: number, w: number): Sheet[] => [
    { d: loop(`0,3 ${-w},${-h * 0.3} ${-w * 0.5},${-h * 0.62} 1,${-h}! ${w * 0.7},${-h * 0.6} ${w},${-h * 0.28}`), dye: ['#ffb21e', '#e2521e'], ink: 2.4 },
    { d: loop(`0,0 ${-w * 0.5},${-h * 0.22} 0,${-h * 0.62}! ${w * 0.5},${-h * 0.22}`), dye: lamp, ink: 0, edge: 0 },
  ]
  const flame = {
    calm: flameOf(22, 7),
    high: flameOf(40, 11),
    out: [{ d: limb([[0, 2, 2], [4, -10, 3.4], [-3, -22, 4], [4, -34, 3], [0, -44, 1.6]]), dye: ['#f3dfe6', '#c3a3b8'], ink: 2 }] satisfies Sheet[],
  }

  const dab = (spec: string, dye: Dye): Patch => ({ d: loop(spec), dye, ink: 1.4 })
  const smockArt: Sheet[] = [
    {
      d: loop('6,-118! -16,-114 -34,-94 -40,-60 -42,-24 -54,14 -70,46! -48,55 -24,49 2,57 26,50 48,53! 41,18 36,-20 35,-60 28,-96 16,-117!'),
      dye: smock,
      patches: [
        dab('10,-34 18,-40 27,-34 24,-24 14,-24', 'turquoise'), dab('-30,-32 -24,-38 -17,-32 -21,-25', 'madder'), dab('-12,-14 -4,-18 0,-10 -8,-6', 'saffron'),
        dab('16,2 26,-2 30,8 21,13', 'violet'), dab('-46,20 -36,14 -30,23 -40,29', 'leaf'), dab('8,-70 15,-74 19,-67 12,-62', 'rose'),
      ],
      lines: [
        { d: curve('-46,46 -38,20 -34,-6'), w: 1.9, taper: 'end' }, { d: curve('0,52 4,24 0,0'), w: 1.9, taper: 'end' }, { d: curve('28,48 26,26 28,10'), w: 1.8, taper: 'end' },
        { d: curve('-24,-104 -16,-88 -18,-70'), w: 1.8, taper: 'end' },
      ],
      rows: [{ d: curve('-60,43 -26,41 4,48 40,44'), gap: 9, r: 2.2, shape: ['drop', 'round'] }],
    },
    { d: loop('-32,2! -4,6 -4,10! -8,32 -30,30 -36,6!'), dye: ['#ffe3ac', '#d9a05c'], ink: 2.8, rows: [{ d: curve('-30,8 -18,11 -8,12'), gap: 5.4, r: 1.2 }] },
    { d: loop('-20,-117! 2,-124 24,-118! 32,-104! 20,-103 12,-94! 0,-106 -16,-102 -30,-104!'), dye: 'madder', ink: 3.2, rows: [{ d: curve('-18,-110 0,-114 22,-111'), gap: 7, r: 1.5 }] },
  ]
  /** What the pocket is for. */
  const tools: Sheet[] = [
    { d: limb([[-8, 8, 2.6], [-14, -26, 2.8]]), dye: 'walnut', ink: 2.2 }, { d: loop('-18,-24! -10,-26! -12,-38 -18,-46! -21,-34'), dye: 'indigo', ink: 2.2 },
    { d: limb([[4, 8, 2.6], [6, -20, 2.8]]), dye: 'walnut', ink: 2.2 }, { d: loop('2,-19! 11,-19! 12,-31 7,-40! 1,-30'), dye: 'rose', ink: 2.2 },
  ]

  const longUpper: Sheet = {
    d: limb([[0, -4, 16], [-2, 22, 15], [1, 52, 12], [0, 80, 11]], 'round', 'flat'), dye: smock,
    lines: [{ d: curve('-12,38 -3,30 4,34'), w: 1.8 }, { d: curve('10,66 2,60 -4,64'), w: 1.7 }],
    patches: [dab('-8,48 0,44 4,52 -4,57', 'indigo')], rows: [{ d: curve('-10,4 0,9 11,4'), gap: 7, r: 1.7 }],
  }
  const longFore: Sheet[] = [
    { d: limb([[0, -2, 9], [3, 26, 9.6], [2, 52, 7.6], [0, 80, 6.6]]), dye: skin, patches: [dab('-4,46 3,42 6,49 0,53', 'saffron')], lines: [{ d: curve('7,20 4,30 6,42'), w: 1.5 }] },
    { d: loop('-13,-10 13,-10 15,4 17,18! 8,22 0,19 -9,23 -17,18! -15,4'), dye: smock, ink: 3.4, rows: [{ d: curve('-12,12 0,12 12,12'), gap: 6, r: 1.4 }] },
  ]
  const upper: Sheet = { d: limb([[0, -4, 16], [-2, 18, 15], [0, 44, 12]], 'round', 'flat'), dye: smock, lines: [{ d: curve('-12,34 -4,28 3,32'), w: 1.8 }], patches: [dab('2,14 9,12 11,20 4,22', 'rose')], rows: [{ d: curve('-10,4 0,9 11,4'), gap: 7, r: 1.7 }] }
  const fore: Sheet[] = [
    { d: limb([[0, -2, 9.4], [2, 18, 9.4], [0, 42, 7]]), dye: skin },
    { d: loop('-14,-10 13,-10 15,2 16,13! 7,17 0,14 -9,18 -16,13! -15,2'), dye: smock, ink: 3.4, rows: [{ d: curve('-11,8 0,8 11,8'), gap: 6, r: 1.4 }] },
  ]
  /** Everything he sees, he sees next to this. */
  const thumb: Sheet[] = placed([
    ...sheets(hand('fist', { skin })).slice(0, -1),
    { d: limb([[18, -4, 11], [24, -30, 11.5], [28, -56, 11], [23, -78, 9]], 'flat'), dye: skin, ink: 3.6, melt: [[18, -4, 17]], patches: [{ d: oval(27, -73, 5.4, 8), dye: 'steam', ink: 1.2 }] },
  ], { turn: 90, size: 0.56 })

  const leg: Sheet[] = [
    { d: loop('-10,58! 8,58! 13,66 28,68 42,75 45,84! -12,84! -14,72'), dye: 'walnut', ink: 3.6, lines: [{ d: curve('9,66 17,73 29,71'), w: 1.7 }], patches: [dab('26,72 33,70 37,77 28,79', 'saffron')] },
    { d: loop('-15,-14! 15,-14! 15,16 12,42 15,64! 0,67 -15,64! -13,36 -17,10'), dye: 'indigo', lines: [{ d: curve('-11,58 -4,52 3,56'), w: 1.8 }], rows: [{ d: curve('-6,-6 -7,20 -5,48'), gap: 10, r: 1.7, shape: 'slit', turn: 90 }, { d: curve('6,-6 6,20 5,48'), gap: 10, r: 1.7, shape: 'slit', turn: 90 }] },
  ]

  /** Each colour is a window with a lamp behind it. */
  const well = (x: number, y: number, r: number, dye: DyeName, glow: string): Sheet => {
    const blob = (size: number) => moved(loop('-10,1 -6,-8 3,-9 10,-2 7,8 -4,8.5'), { x, y, size: (r * size) / 10, turn: x * 3 })
    return { d: blob(1), dye, ink: 3, edge: 0.35, patches: [{ d: blob(0.74), dye: [glow, coloursOf(dye)[0]], ink: 0 }, { d: blob(0.36), dye: lamp, ink: 0 }] }
  }
  const palette: Sheet[] = [
    {
      d: `${loop('-30,-10 -16,-36 16,-50 56,-50 92,-32 104,0 90,30 62,40 44,28 26,24 8,36 -16,32 -31,14')}${oval(-2, 0, 11, 8)}`,
      dye: ['#b8703e', '#7a3c22'], lines: [{ d: curve('-24,14 -10,24 6,26'), w: 1.6 }, { d: curve('84,24 94,8 94,-6'), w: 1.6 }],
    },
    well(13, -29, 14, 'madder', '#ff8a9c'), well(41, -34, 13, 'saffron', '#ffe07a'), well(69, -27, 14, 'leaf', '#a6f0a0'),
    well(88, -4, 12, 'turquoise', '#8df0f4'), well(74, 20, 13, 'indigo', '#a5b0ff'), well(30, 4, 11, 'rose', '#ffc4d6'), well(54, 1, 12, 'violet', '#cdb0ff'),
  ]

  return {
    id: 'painter',
    name: 'The Painter',
    tall: 340,
    parts: [
      ...withHand(armParts({ side: 'B', at: [16, -98], upper: longUpper, fore: longFore, elbow: 74, wrist: 78, skin, hand: 0.5 }), 'handB', { thumb }),
      { id: 'legB', at: [16, -84], turn: -7, art: leg },
      { id: 'legA', at: [-16, -84], turn: 5, art: leg },
      { id: 'tools', on: 'body', at: [-20, 4], art: tools, loose: 0.6 },
      { id: 'body', at: [0, -88], art: smockArt },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [6, -114], art: head },
      { id: 'jaw', on: 'head', at: [-2, -6], art: jaw },
      { id: 'beard', on: 'jaw', at: [17, 23], turn: -24, art: beard, loose: 0.62, z: 20.5 },
      { id: 'whiskers', on: 'head', at: [30, -10], art: whiskers, loose: 0.3 },
      { id: 'brow', on: 'head', at: [14, -73], art: { d: loop('-17,5! -9,-6 6,-9 21,-1! 8,2 -6,3'), dye: hair, ink: 2.4 } },
      { id: 'flame1', on: 'hat', at: [-54, -23], hang: true, loose: 0.8, art: flame },
      { id: 'flame2', on: 'hat', at: [-6, -61], hang: true, loose: 0.8, art: flame },
      { id: 'flame3', on: 'hat', at: [56, -35], hang: true, loose: 0.8, art: flame },
      { id: 'hat', on: 'head', at: [-2, -92], turn: -5, art: hat, loose: 0.4 },
      { id: 'palette', role: 'prop', on: 'handA', at: [2, 20], art: palette, hang: true, loose: 0.35 },
      ...armParts({ side: 'A', at: [-14, -96], upper, fore, elbow: 40, wrist: 38, skin, hand: 0.5 }),
    ],
    moods: {
      curious: { turn: { stand: -4, body: -7, head: 7, armB: -87, foreB: -8, handB: 6, armA: 16, foreA: -46, palette: 4 }, show: { handA: 'grip', handB: 'thumb', beard: 'turquoise' }, lid: 0.34, under: 0.2, look: [1, 0.05] },
      tempted: { turn: { stand: 3, body: 10, head: 4, beard: 4, armB: -78, foreB: -58, handB: 24, armA: 6, foreA: -42, palette: 8 }, show: { handA: 'grip', handB: 'thumb', beard: 'rose', flame: 'high' } },
      offended: { turn: { stand: -4, body: -7, head: -7, beard: 6, armB: -76, foreB: -8, handB: 168, armA: 34, foreA: -58, palette: 22 }, show: { handA: 'grip', handB: 'thumb', beard: 'madder' } },
      shocked: { turn: { stand: -5, body: -9, head: -4, hat: -14, beard: -44, armB: -112, foreB: -30, armA: 40, foreA: -66, palette: 54 }, move: { hat: [-2, -14] }, show: { handA: 'grip', handB: 'spread', beard: 'turquoise', flame: 'out' } },
      leaving: { turn: { stand: -8, body: -6, head: 10, legB: -16, armB: -40, foreB: -30, handB: 0, armA: 62, foreA: -58, palette: 82 }, show: { handA: 'grip', handB: 'away', beard: 'turquoise' } },
      delighted: { turn: { stand: -1, body: -4, head: -8, beard: -10, armB: -128, foreB: -10, handB: 48, armA: 12, foreA: -52, palette: -6 }, show: { handA: 'grip', handB: 'thumb', beard: 'leaf', flame: 'high' } },
    },
    acts: {
      /** Hold that light! One step back, one eye shut, thumb out. */
      own: {
        length: 1.6,
        beats: [
          { at: 0, hop: 8, pose: { turn: { stand: -7, body: -12, head: 6, armB: -24, foreB: -22, palette: 6 }, show: { handB: 'thumb', flame: 'high' }, lid: 0 }, push: { beard: -300, hat: -120 } },
          { at: 0.3, pose: { turn: { stand: -8, body: -13, head: 13, armB: -82, foreB: -4, handB: 6 }, show: { handB: 'thumb', flame: 'high' }, lid: 0.66, under: 0.5, look: [1, 0] }, push: { foreB: -300 } },
          { at: 1.05, pose: { turn: { stand: -2, body: 2, head: 8, beard: 26, armB: -80, foreB: -8, palette: -14 }, show: { handB: 'thumb', beard: 'rose', flame: 'high' }, look: [0.7, 0.9] }, push: { beard: 420, palette: -120 } },
        ],
      },
    },
  }
})()

// ---- The General: decorated down to the knees, mostly for lunch

const general = ((): FigureDef => {
  const skin: Dye = 'skin1'
  const cloth: Dye = 'indigo'
  const white: Dye = ['#fbeef4', '#c3aec8']
  const gold: Dye = ['#ffc83a', '#dc8310']
  const eye: Eye = { shape: loop('-16,3! -9,-10 5,-13 17,-3! 10,9 -6,11'), at: [14, -48], lid: ['#eaa67e', '#d98c68'], pupil: 7.2 }

  const head: Sheet[] = [
    {
      d: loop('-34,-52 -30,-84 -10,-96 16,-95 32,-82 36,-62 37,-50! 48,-58 64,-56 72,-44 66,-30 52,-25 40,-26! 45,-16 42,-7! 38,14 18,26 -16,26 -34,10 -40,-22'),
      dye: skin,
      span: [-96, 30],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(17, -18, 13, 10), dye: ['#ff8f7e', '#ee6a68'], ink: 0 }, { d: oval(59, -42, 9, 8), dye: ['#ffa08c', '#f27d70'], ink: 0 }],
      rows: [{ d: oval(17, -18, 8), gap: 7, r: 1.4 }],
      lines: [
        { d: curve('58,-32 50,-37 46,-31'), w: 2.1 },
        { d: curve('4,-31 14,-28 26,-33'), w: 1.8 },
        { d: curve('37,-48 41,-44 40,-38'), w: 1.7 },
      ],
    },
    // whiskers that have been promoted several times
    {
      d: loop('-37,-60! -20,-62 -14,-46 -16,-30 -4,-22 4,-12! 0,-2 6,6! -4,10 0,20! -12,20 -14,30! -26,24 -34,30! -38,16 -50,14! -46,0 -56,-10! -46,-18 -50,-34! -42,-38'), dye: white, ink: 3.2,
      lines: [curve('-26,-40 -30,-20 -26,2'), curve('-20,-26 -20,-6 -12,8'), curve('-36,-28 -40,-8 -36,8')].map((d) => ({ d, w: 1.6, taper: 'end' as const })),
      rows: [{ d: curve('-30,-46 -34,-22 -30,14'), gap: 9, r: [1.4, 2.2, 1.4], shape: 'slit', turn: 60 }],
    },
    { d: loop('-24,-50 -14,-56 -6,-47 -9,-34 -16,-26 -25,-28 -29,-39'), dye: skin, ink: 3.2, lines: [{ d: curve('-22,-41 -15,-49 -10,-42 -14,-33'), w: 1.8 }] },
  ]
  const jaw = jaws({ skin, span: [-90, 96], size: 1.06, low: [[44, 27], [38, 40], [20, 44], [0, 34]], lines: [{ d: curve('28,30 34,27 40,29'), w: 1.8 }] })
  const moustache: Sheet = {
    d: loop('-26,-14! -22,2 -6,8 10,2! 22,10 40,8 50,-4 52,-20! 42,-8 30,-8 16,-12 4,-14 -10,-10 -20,-14 -30,-26!'), dye: white, ink: 3,
    lines: [{ d: curve('10,1 6,-6 2,-10'), w: 1.7 }, { d: curve('20,-3 32,1 43,-5'), w: 1.4 }, { d: curve('0,-2 -10,0 -18,-7'), w: 1.4 }],
  }

  const cap: Sheet[] = [
    {
      d: loop('-38,4! -34,-22 -42,-58! -6,-68 40,-62! 34,-24 38,2!'), dye: ['#4350bd', '#232762'],
      patches: [{ d: loop('-60,-66! -4,-56 60,-66! 60,-47! -4,-41 -60,-46!'), dye: gold, ink: 2.4 }, { d: loop('-50,-13! 0,-6 50,-14! 50,10! -50,10!'), dye: 'madder', ink: 2.4 }],
      rows: [{ d: curve('-33,-54 -4,-48 33,-55'), gap: 9, r: 2.4, shape: 'diamond' }, { d: curve('-32,-3 0,3 32,-4'), gap: 8, r: 1.8 }],
    },
    // the crest: knife, fork, and what they are for
    { d: loop('-4,-46! 26,-46! 27,-28 11,-10! -4,-27'), dye: gold, ink: 2.8 },
    { d: poly('7,-42 9,-42 9,-36 10.4,-36 10.4,-42 12.4,-42 12.4,-36 13.8,-36 13.8,-42 15.8,-42 15.8,-33 13,-30 13,-17 10,-17 10,-30 7,-33'), dye: lamp, ink: 1.4, edge: 0 },
    { d: loop('-2,-2! 20,-4 44,-6! 60,4 58,10! 34,6 6,8!'), dye: ['#3a2340', '#1f1026'], ink: 3.2, lines: [{ d: curve('10,1 30,-1 48,3'), w: 1.6, colour: '#8a6a94' }] },
  ]
  /** One jet of the fountain: up, over and down. `side` 1 falls in front. */
  const plume = (side: 1 | -1, up: number, out: number, down: number, dye: Dye): Sheet => {
    const [x, m] = [out * side, up * 0.94]
    return {
      d: limb([[0, 6, 4], [x * 0.1, -up * 0.6, 8], [x * 0.42, -up, 12], [x * 0.84, -m * 0.72, 13.5], [x, -m * 0.72 + down * 0.6, 11], [x * 0.96, -m * 0.72 + down, 3]]), dye, ink: 3.2,
      lines: [{ d: curve(`0,2 ${x * 0.1},${-up * 0.6} ${x * 0.42},${-up} ${x * 0.84},${-m * 0.72} ${x},${-m * 0.72 + down * 0.8}`), w: 1.8 }],
      rows: [{ d: curve(`${x * 0.12},${-up * 0.62 - 6} ${x * 0.42},${-up - 6} ${x * 0.87},${-m * 0.74 - 3} ${x * 1.06},${-m * 0.72 + down * 0.6}`), gap: 8, r: [1.6, 2.6, 1.6], shape: 'slit', turn: 30 * side }],
    }
  }

  const tunic: Sheet[] = [
    { d: loop('-46,10! 40,6! 46,30 36,42! -44,44!'), dye: 'bone', ink: 3.4 },
    {
      d: loop('8,-120! -18,-116 -36,-96 -44,-62 -40,-28 -42,4 -58,44! -46,52 -26,46! -22,12 0,16 34,12! 46,-10 60,-38 72,-62 70,-90 50,-112 26,-122!'),
      dye: cloth,
      lines: [
        { d: curve('-26,42 -26,14 -30,-10'), w: 1.9 },
        { d: curve('-38,-26 -28,-20 -20,-24'), w: 1.8 }, { d: curve('-37,-18 -29,-13 -23,-15'), w: 1.6 },
        { d: curve('66,-54 56,-46 48,-48'), w: 1.8 },
      ],
      rows: [{ d: curve('-52,40 -44,8 -36,-24'), gap: 9, r: 2, shape: 'diamond' }, { d: curve('-14,6 8,9 32,5'), gap: 8, r: 1.8 }],
    },
    { d: loop('-41,-18! -10,-8 20,-9 50,-19! 45,-3! 18,5 -10,6 -42,-3!'), dye: gold, ink: 3, rows: [{ d: curve('-34,-9 -8,-1 18,-2 42,-10'), gap: 9.4, r: 2.6, shape: ['diamond', 'round'] }] },
    { d: loop('-14,-116! 6,-126 32,-124! 38,-104! 14,-100 -10,-100!'), dye: 'madder', ink: 3.4, rows: [{ d: curve('-6,-108 14,-109 32,-113'), gap: 7.4, r: 1.8 }] },
  ]
  const epaulette: Sheet[] = [
    { d: loop(`-24,0! ${Array.from({ length: 7 }, (_, i) => `${-24 + i * 7},${24 - Math.abs(i - 3) * 1.6}! ${-20.5 + i * 7},${12}!`).join(' ')} 24,0!`), dye: ['#ffb52a', '#c4700c'], ink: 2.4 },
    { d: loop('-26,2! -20,-14 0,-19 20,-14 26,2! 0,9'), dye: gold, ink: 3.2, rows: [{ d: curve('-18,-3 0,2 18,-3'), gap: 7, r: 1.7 }], holes: [{ x: 0, y: -9, r: 4, shape: 'star' }] },
  ]

  /** What he was decorated for: the battles of the Chair, the Table, the Fish, the Teapot and the Second Helping. */
  const honours = {
    chair: poly('-6,-10 -3,-10 -3,-1 6,-1 6,10 3,10 3,3 -3,3 -3,10 -6,10'),
    table: poly('-10,-6 10,-6 10,-2.6 7.4,-2.6 7.4,8 4.4,8 4.4,-2.6 -4.4,-2.6 -4.4,8 -7.4,8 -7.4,-2.6 -10,-2.6'),
    fish: loop('-10,0 -3,-6 5,-1! 11,-6! 9,0 11,6! 5,1! -3,6'),
    teapot: loop('-6,-4! -2,-6 -1,-9 1,-9 2,-6 6,-4! 11,-6! 7,5 4,8! -5,8! -8,3 -12,1 -10,-4'),
    fork: poly('-5,-10 -3,-10 -3,-4 -1,-4 -1,-10 1,-10 1,-4 3,-4 3,-10 5,-10 5,-1 1.7,1.4 1.7,10 -1.7,10 -1.7,1.4 -5,-1'),
    spoon: loop('0,-10 5,-5 2,0! 1.6,10! -1.6,10! -2,0! -5,-5'),
    egg: loop('0,-10 5,-3 5,1! 8,1! 3,6! 2,8! 5,10! -5,10! -2,8! -3,6! -8,1! -5,1! -5,-3'),
    lamp: poly('-4,-10 4,-10 9,1 1.4,1 1.4,7 6,10 -6,10 -1.4,7 -1.4,1 -9,1'),
  }
  type Honour = keyof typeof honours
  const discs = {
    round: oval(0, 0, 16.5),
    star: poly(Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, r = i % 2 ? 15 : 20; return `${(Math.sin(a) * r).toFixed(1)},${(-Math.cos(a) * r).toFixed(1)}` }).join(' ')),
    shield: loop('-15,-15! 15,-15! 15,4 0,19! -15,4'),
    flower: loop(Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, r = i % 2 ? 15 : 19; return `${(Math.sin(a) * r).toFixed(1)},${(-Math.cos(a) * r).toFixed(1)}` }).join(' ')),
  }
  const medal = (y: number, ribbon: Dye, disc: keyof typeof discs, honour: Honour): Sheet[] => placed([
    { d: poly('-11,-31 11,-31 8,-10 -8,-10'), dye: ribbon, ink: 2.4, patches: [{ d: poly('-3.4,-36 3.4,-36 2.6,-8 -2.6,-8'), dye: 'bone', ink: 0 }] },
    { d: discs[disc], dye: gold, ink: 3 },
    { d: honours[honour], dye: lamp, ink: 1.5, edge: 0 },
  ], { y })
  /** A strand hangs from its first ribbon. */
  const strand = (...row: [Dye, keyof typeof discs, Honour][]): Sheet[] => row.map(([dye, disc, honour], i) => medal(30 + i * 36, dye, disc, honour)).flat()

  const upper: Sheet = {
    d: limb([[0, -4, 17], [-3, 18, 17], [0, 42, 13]], 'round', 'flat'), dye: ['#5562d4', '#2c327c'],
    lines: [{ d: curve('-14,32 -5,26 3,30'), w: 1.8 }],
  }
  const fore: Sheet[] = [
    { d: loop('-12,-10 12,-10 14,8 13,26! -13,26! -14,8'), dye: ['#5562d4', '#2c327c'], lines: [{ d: curve('-10,6 -3,10 4,7'), w: 1.6 }] },
    { d: loop('-13,16! 0,19 13,16! 18,38! 0,42 -18,38!'), dye: gold, ink: 3.2, rows: [{ d: curve('-12,31 0,34 12,31'), gap: 6.4, r: 1.7 }] },
  ]
  const leg: Sheet[] = [
    { d: loop('-15,-14! 15,-14! 14,14 11,24! -12,24! -16,12'), dye: 'bone', lines: [{ d: curve('-10,16 -3,12 4,16'), w: 1.7 }], patches: [{ d: poly('-1,-20 5,-20 4,30 -2,30'), dye: 'madder', ink: 1.2 }] },
    { d: loop('-16,16! -4,20 16,14! 12,40 16,50 30,53 42,59 45,68! -13,68! -14,44'), dye: ['#4a2f4e', '#241428'], ink: 3.8, rows: [{ d: curve('-10,24 -2,26 11,22'), gap: 6, r: 1.5 }], lines: [{ d: curve('12,48 20,56 34,57'), w: 1.7, colour: '#8a6a94' }] },
  ]

  /** His baton. The rest of the chair fell at the battle of the Dining Room. */
  const chairLeg: Sheet[] = [
    { d: loop('-6,16! -7,-6 -4,-12 -9,-18 -9,-28 -4,-34 -8,-50 -10,-66 -5,-74! -9,-78! -9,-94! 9,-94! 9,-78! 5,-74! 10,-66 8,-50 4,-34 9,-28 9,-18 4,-12 7,-6 6,16! 0,22'), dye: ['#c0703c', '#7a3820'], ink: 3.2, lines: [{ d: 'M-6,-23L6,-23', w: 1.6 }, { d: 'M-7,-61L7,-61', w: 1.6 }, { d: 'M-7,-78L7,-78', w: 1.6 }], rows: [{ d: 'M0,-54L0,-38', gap: 7, r: 1.6 }] },
  ]

  /** The plan. One stool forward, a long way round the soup. He holds it by one end, or nobody would see the medals. */
  const paper: Dye = ['#fff3d2', '#eac486']
  const route = (d: string): Ink => ({ d, w: 2.6, colour: '#c0263f', taper: 'none' })
  const plan: Sheet[] = [
    {
      d: loop('-40,-2! 44,-2! 42,50 46,100 40,140 43,156 54,159 64,147! 77,157 70,178 44,190 8,186 -30,170 -42,140 -38,90 -44,40!'), dye: paper, ink: 3.4,
      lines: [
        route(curve('-22,150 -26,122 -6,112')), route(curve('4,108 26,100 24,78 6,72')), route(curve('-6,68 -28,58 -20,36 0,30')),
        route('M-13,107L-5,112L-12,119'), route('M13,65L5,72L13,79'), route('M-8,24L1,30L-6,37'),
        { d: curve('34,20 28,44 36,64'), w: 1.4 }, { d: curve('-34,80 -20,86 -32,98'), w: 1.4 },
        { d: curve('35,146 40,168 58,172'), w: 1.5 },
      ],
      patches: [
        ...([['chair', -22, 158, 1], ['table', 26, 124, 1.2], ['teapot', -22, 84, 1], ['fish', 24, 46, 1], ['chair', 16, 26, 1.1]] as const).map(([name, x, y, size]): Patch => ({ d: moved(honours[name], { x, y, size }), dye: name === 'fish' ? 'turquoise' : cloth, ink: 1.2 })),
      ],
      rows: [{ d: curve('-34,6 0,7 38,6'), gap: 8, r: 1.6 }, { d: curve('40,182 56,178 68,161'), gap: 8, r: 1.8 }],
    },
    { d: limb([[-50, -4, 6], [54, -4, 6]]), dye: 'walnut', ink: 3 },
    { d: oval(-54, -4, 6, 8), dye: gold, ink: 2.4 }, { d: oval(58, -4, 6, 8), dye: gold, ink: 2.4 },
  ]
  const rolled: Sheet[] = [
    { d: limb([[-116, 0, 5], [116, 0, 5]]), dye: 'walnut', ink: 3 },
    { d: loop('-104,-15! 0,-17 104,-15! 109,0 104,15! 0,17 -104,15! -99,0'), dye: paper, ink: 3.4, lines: [{ d: curve('-96,8 -30,4 40,9 98,5'), w: 1.6 }, { d: curve('104,-13 98,-2 103,12'), w: 1.8 }], rows: [{ d: curve('-88,-7 0,-9 90,-7'), gap: 11, r: 2, shape: ['slit', 'round'] }] },
    { d: loop('-20,-19! -8,-20! -8,20! -20,19!'), dye: 'madder', ink: 2.6 },
  ]

  return {
    id: 'general',
    name: 'The General',
    tall: 330,
    parts: [
      { id: 'map', on: 'handB', at: [0, 18], art: { plan: placed(plan, { x: 32, size: 0.82 }), rolled }, hang: true, loose: 0.3 },
      ...armParts({ side: 'B', at: [32, -94], upper, fore, elbow: 38, wrist: 38, skin: 'bone', hand: 0.52 }),
      { id: 'legB', at: [18, -68], turn: -5, art: leg },
      { id: 'legA', at: [-20, -68], turn: 3, art: leg },
      { id: 'body', at: [0, -76], art: tunic },
      { id: 'medal3', role: 'medalC', on: 'body', at: [62, -88], hang: true, loose: 0.66, turn: -6, art: strand(['madder', 'round', 'fork'], ['turquoise', 'star', 'teapot'], ['violet', 'shield', 'spoon'], ['madder', 'round', 'table']) },
      { id: 'medal2', role: 'medalB', on: 'body', at: [42, -96], hang: true, loose: 0.72, turn: 1, art: strand(['turquoise', 'shield', 'egg'], ['madder', 'flower', 'chair'], ['leaf', 'round', 'fish'], ['turquoise', 'star', 'lamp']) },
      { id: 'medal1', role: 'medalA', on: 'body', at: [18, -98], hang: true, loose: 0.78, turn: 4, art: strand(['leaf', 'star', 'table'], ['violet', 'round', 'spoon'], ['madder', 'star', 'fork'], ['leaf', 'shield', 'chair']) },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [14, -110], art: head },
      { id: 'jaw', on: 'head', at: [-2, 0], art: jaw },
      { id: 'moustache', on: 'head', at: [36, -8], art: moustache, loose: 0.5 },
      { id: 'brow', on: 'head', at: [16, -66], art: { d: loop('-20,8! -16,-4 -4,-7! 2,-12 14,-7! 24,-8 26,3! 10,2 -6,4'), dye: white, ink: 2.8, lines: [{ d: curve('-6,0 0,-4'), w: 1.4 }, { d: curve('8,-1 14,-4'), w: 1.4 }] } },
      { id: 'plume1', role: 'plumeA', on: 'cap', at: [-6, -58], loose: 0.86, art: plume(-1, 44, 80, 104, gold) },
      { id: 'plume2', role: 'plumeB', on: 'cap', at: [8, -58], loose: 0.84, art: plume(1, 36, 66, 66, gold) },
      { id: 'plume3', role: 'plumeA', on: 'cap', at: [-2, -58], loose: 0.8, art: plume(-1, 52, 52, 74, white) },
      { id: 'plume4', role: 'plumeB', on: 'cap', at: [4, -58], loose: 0.8, art: plume(1, 50, 38, 50, white) },
      { id: 'plume5', role: 'plumeC', on: 'cap', at: [0, -58], loose: 0.76, art: plume(-1, 58, 22, 38, 'madder') },
      { id: 'cap', role: 'hat', on: 'head', at: [-2, -82], turn: 3, art: cap, loose: 0.3 },
      { id: 'baton', role: 'prop', on: 'handA', at: [0, 18], art: chairLeg, hang: true, loose: 0.3 },
      ...armParts({ side: 'A', at: [-16, -94], upper, fore, elbow: 38, wrist: 38, skin: 'bone', hand: 0.52, pin: false }),
      { id: 'epaulette', on: 'body', at: [-18, -102], turn: -8, art: epaulette, loose: 0.5 },
    ],
    moods: {
      curious: { turn: { stand: -2, body: -4, head: 6, medalC: -7, armB: -54, foreB: -62, map: 2, armA: 44, foreA: -42, baton: 152 }, show: { map: 'plan', handA: 'grip', handB: 'grip' } },
      tempted: { turn: { body: 5, head: 5, armB: 16, foreB: -40, map: -28, armA: -54, foreA: -38, baton: 74 }, show: { map: 'rolled', handA: 'grip', handB: 'grip' } },
      offended: { turn: { stand: -3, body: -7, head: -8, armB: 20, foreB: -34, map: -14, armA: -52, foreA: -52, baton: 34 }, show: { map: 'rolled', handA: 'grip', handB: 'grip' } },
      shocked: { turn: { stand: -5, body: -9, head: -4, hat: -8, plumeA: 24, plumeB: -34, plumeC: 14, medalA: 14, medalB: -8, medalC: -26, armB: -96, foreB: -44, map: -12, armA: 44, foreA: -20, baton: 150 }, show: { map: 'plan', handA: 'grip', handB: 'grip' } },
      leaving: { turn: { stand: -8, body: -5, head: 8, legB: -14, armB: 30, foreB: -44, map: 8, armA: 40, foreA: -74, baton: -34 }, show: { map: 'rolled', handA: 'grip', handB: 'grip' } },
      delighted: { turn: { stand: 0, body: -6, head: -7, plumeA: -8, plumeB: 8, medalC: -7, armB: -72, foreB: -48, map: 3, armA: 30, foreA: -112, baton: -46 }, show: { map: 'plan', handA: 'grip', handB: 'grip' } },
    },
    acts: {
      /** The whole plan, with all its arrows. Everybody may look, that is how sure he is. */
      own: {
        length: 1.8,
        beats: [
          { at: 0, pose: { turn: { stand: -2, body: -8, head: -6, armB: -66, foreB: -58, armA: -36, foreA: -44, baton: 66 }, show: { map: 'plan', jaw: 'smile' } }, push: { map: -260, medalA: 260, medalB: 300, medalC: 340, plumeA: -120, plumeB: 120 } },
          ...[0.45, 0.8, 1.15].map((at, i) => ({
            at, pose: { turn: { body: 2, head: 7, armB: -66, foreB: -58, armA: -44 - i * 10, foreA: -34 - i * 6, baton: [104, 88, 70][i]! }, show: { map: 'plan' }, look: [0.9, [0.9, 0.5, 0.2][i]!] as const },
            push: { baton: 260, medalA: -240, medalB: 260, medalC: -300, plumeA: 90 },
          })),
          { at: 1.5, pose: { turn: { body: -8, head: -10, armB: -66, foreB: -58 }, show: { map: 'plan', jaw: 'smile' }, lid: 0.8 } },
        ],
      },
    },
  }
})()

// ---- The Couple Who Disagree: she says it will rain, he says it is summer. One scarf, two customers.
//
// They are two figures, `couple` (her) and `couple2` (him), so that they can stand on two tiles. Both have the scarf round the
// neck, and its loose end as a part called `scarf`, 26 pixels wide, hanging from the knot. To tie them together, hide both
// ends with `rig.swap('scarf', '')` and draw one long scarf in the dye and stripes of `scarfBand` from `rig.find('scarf')` of
// one rig to that of the other: the pivot (e, f of the matrix) is the middle of the knot.

const scarfDye: Dye = ['#ffc02e', '#dc7f10']
/** A piece of the scarf hanging down from 0,0. */
const scarfBand = (length: number): Sheet => ({
  d: loop(`-12,-6! 12,-6! 14,${length * 0.4} 11,${length * 0.7} 15,${length}! -12,${length + 3}! -15,${length * 0.66} -11,${length * 0.36}`), dye: scarfDye, ink: 3.4,
  patches: Array.from({ length: Math.floor(length / 30) }, (_, i) => ({ d: poly(`-20,${14 + i * 30} 20,${11 + i * 30} 20,${22 + i * 30} -20,${25 + i * 30}`), dye: 'violet' as const, ink: 1.6 })),
  rows: Array.from({ length: Math.floor(length / 30) }, (_, i) => ({ d: `M-8,${34 + i * 30}L9,${33 + i * 30}`, gap: 6, r: 1.6 })),
})
const scarfEnd = (length: number): Sheet[] => [
  ...[-9, -3, 3, 9].map((x, i): Sheet => ({ d: limb([[x, length - 6, 2.6], [x + 1, length + 8, 2.8], [x + (i % 2 ? 3 : -2), length + 18, 2]]), dye: i % 2 ? 'violet' : scarfDye, ink: 2 })),
  scarfBand(length),
]
const scarfKnot: Sheet = { d: loop('-13,-10 0,-14 13,-9 15,4 6,13 -8,12 -15,3'), dye: scarfDye, ink: 3.2, lines: [{ d: curve('-6,-6 0,2 -3,9'), w: 1.7 }, { d: curve('7,-7 6,0 8,6'), w: 1.5 }] }

/** Her: long, straight, dressed for a storm. */
const couple = ((): FigureDef => {
  const skin: Dye = 'skin4'
  const hair: Dye = ['#e8d3e0', '#a98ab0']
  const coat: Dye = 'leaf'
  const rubber: Dye = 'turquoise'
  const eye: Eye = { shape: loop('-15,2! -9,-11 4,-13 16,-3! 9,8 -7,10'), at: [8, -58], lid: ['#8d5232', '#784428'], pupil: 7 }

  const head: Sheet[] = [
    {
      d: loop('-26,-58 -24,-92 -8,-106 12,-104 24,-90 28,-72 29,-60! 48,-50 72,-34 74,-27! 52,-27 30,-30! 33,-22 30,-12! 28,12 14,26 -8,26 -20,8 -26,-22'),
      dye: skin,
      span: [-106, 34],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(9, -26, 9, 8), dye: ['#c4614c', '#a84c40'], ink: 0 }],
      lines: [
        { d: curve('62,-31 55,-36 51,-30'), w: 2.1 },
        { d: curve('2,-40 10,-37 19,-42'), w: 1.8 },
        { d: curve('28,-30 22,-20 21,-8'), w: 1.8 },
        { d: curve('-10,-60 -16,-63 -19,-68'), w: 1.6, taper: 'end' }, { d: curve('-10,-55 -17,-55 -21,-57'), w: 1.6, taper: 'end' },
      ],
    },
    { d: loop('-19,-52 -11,-56 -4,-48 -7,-36 -13,-29 -20,-31 -24,-41'), dye: skin, ink: 3.2, lines: [{ d: curve('-17,-44 -11,-50 -8,-43 -11,-36'), w: 1.7 }] },
    { d: oval(-14, -25, 5, 6), dye: rubber, ink: 2.4, holes: [{ x: -14, y: -24, r: 2.4, shape: 'drop' }] },
  ]
  const jaw = jaws({ skin, span: [-98, 42], size: 0.86, low: [[38, 30], [30, 46], [14, 46], [0, 34]], lips: 'madder' })
  /** It has seen the forecast. */
  const plait: Sheet[] = [
    { d: loop('-9,104! 0,102 9,104! 12,118 4,132 -3,140! -5,128 -13,120'), dye: hair, ink: 2.8, lines: [{ d: curve('0,108 1,118 -1,130'), w: 1.4 }] },
    ...Array.from({ length: 5 }, (_, i): Sheet => ({ d: loop(`0,${84 - i * 20} 14,${88 - i * 20} 15,${101 - i * 20} 0,${108 - i * 20} -15,${101 - i * 20} -14,${88 - i * 20}`), dye: hair, ink: 3, lines: [{ d: curve(`-10,${90 - i * 20} 0,${98 - i * 20} 10,${90 - i * 20}`), w: 1.6 }] })),
    { d: limb([[-11, 104, 4], [11, 104, 4]]), dye: rubber, ink: 2.4 },
  ]
  /** A roof with a gutter at the back. */
  const hat: Sheet[] = [
    {
      d: loop('-36,0! -39,-20 -26,-38 -2,-45 20,-36 30,-18 32,2! 10,8 -14,10'), dye: rubber,
      lines: [{ d: curve('-4,-44 -14,-22 -12,6'), w: 1.9 }, { d: curve('-2,-44 13,-24 14,4'), w: 1.8 }],
      holes: [{ x: 1, y: -19, r: 4.6, shape: 'drop' }, { x: -25, y: -16, r: 3.6, shape: 'drop' }, { x: 22, y: -15, r: 3, shape: 'drop' }],
    },
    {
      d: loop('28,-2! 40,-12 50,-28 60,-30! 64,-12 54,8 34,17! 10,15 -14,20 -36,40 -54,66 -76,84! -88,66 -78,38 -58,12 -38,-4! -14,5 8,5'), dye: ['#38bfc6', '#0f7088'], ink: 3.6,
      rows: [{ d: curve('55,-20 46,0 28,10 4,10 -20,15 -44,36 -72,72'), gap: 8, r: 1.8 }], lines: [{ d: curve('-44,10 -58,30 -70,56'), w: 1.7 }],
    },
    { d: oval(-2, -46, 5, 4), dye: scarfDye, ink: 2.6 },
  ]

  const rain = Array.from({ length: 5 }, (_, i) => [-23 + (i % 2) * 8, -136 + i * 36] as const).flatMap(([x, y]) => [0, 1, 2].map((k) => ({ x: x + k * 17, y: y + k * 5, r: 3.4, shape: 'drop' as const, turn: 18 })))
  const mac: Sheet[] = [{
    d: loop('6,-174! -12,-170 -28,-152 -31,-120 -28,-60 -34,-10 -44,26! -22,34 6,36 40,30! 34,-10 32,-60 34,-110 28,-150 16,-170!'), dye: coat,
    patches: [{ d: loop('-50,8! -20,16 10,18 50,12! 54,44! -54,44!'), dye: ['#3f9a4c', '#17603a'], ink: 1.8 }],
    lines: [{ d: curve('16,-150 20,-90 17,-20 22,30'), w: 2 }, { d: curve('-28,24 -22,-4 -24,-30'), w: 1.8, taper: 'end' }, { d: curve('-28,-92 -18,-86 -10,-90'), w: 1.7 }],
    holes: rain.filter(({ x, y }) => x < 13 && y < 6),
    rows: [{ d: curve('25,-140 28,-90 26,-30 30,4'), gap: 27, r: 4 }, { d: curve('-36,25 6,28 34,23'), gap: 8, r: 1.8 }],
  }]
  const wrap: Sheet[] = [{ d: loop('-26,-158! -20,-184 6,-190 24,-180! 35,-156 14,-138 -10,-139'), dye: scarfDye, ink: 3.4, lines: [{ d: curve('-22,-160 2,-152 28,-164'), w: 1.8 }], patches: [{ d: poly('2,-194 12,-194 18,-130 6,-130'), dye: 'violet', ink: 1.6 }], rows: [{ d: curve('20,-146 25,-150 30,-157'), gap: 6, r: 1.5 }] }]

  const upper: Sheet = { d: limb([[0, -4, 14], [-1, 24, 12.5], [0, 58, 11]], 'round', 'flat'), dye: ['#5bbd62', '#227a48'], lines: [{ d: curve('-10,46 -3,40 3,44'), w: 1.7 }], holes: [{ x: 1, y: 22, r: 3, shape: 'drop', turn: 14 }] }
  const fore: Sheet[] = [
    { d: limb([[0, 34, 7], [0, 56, 5.8]]), dye: skin },
    { d: loop('-11,-9 11,-9 12,14 15,42! 0,46 -15,42! -12,14'), dye: ['#5bbd62', '#227a48'], ink: 3.6, rows: [{ d: curve('-10,36 0,38 10,36'), gap: 6, r: 1.6 }] },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, -14, 7], [0, 18, 7]]), dye: 'bone' },
    { d: loop('-12,10! 0,13 12,10! 11,34 14,44 28,47 40,55 41,64! -13,64! -13,40'), dye: rubber, ink: 3.8, patches: [{ d: poly('-20,58 50,58 50,70 -20,70'), dye: 'bone', ink: 1.8 }], rows: [{ d: curve('-9,18 0,20 9,18'), gap: 6, r: 1.5 }], lines: [{ d: curve('10,44 20,50 33,52'), w: 1.7 }] },
  ]

  const handle: Sheet[] = [{ d: limb([[2, 26, 4.4], [13, 25, 4.6], [14, 12, 4.6], [6, 2, 4.4], [5, -20, 3.6]]), dye: 'walnut', ink: 2.8 }]
  const stick = (from: number, to: number): Sheet => ({ d: limb([[5, from, 2.6], [5, to, 2.6]]), dye: 'walnut', ink: 2.2 })
  const umbrella = {
    shut: placed([
      ...handle, stick(-10, -132),
      { d: loop('-1,-22! 11,-22! 17,-44 13,-90 7,-122! 3,-122! -4,-90 -8,-46'), dye: rubber, ink: 3.2, lines: [curve('2,-26 0,-60 4,-116'), curve('8,-26 12,-56 6,-116')].map((d) => ({ d, w: 1.6 })), holes: [{ x: 6, y: -56, r: 3, shape: 'drop' }, { x: 5, y: -76, r: 2.6, shape: 'drop' }] },
      { d: limb([[-5, -50, 3], [15, -48, 3]]), dye: scarfDye, ink: 2 },
    ], {}),
    open: [
      ...handle, stick(-10, -122),
      {
        d: loop('-73,-62! -66,-96 -36,-122 5,-130 46,-122 76,-96 83,-62! 68,-72 52,-62! 38,-74 22,-63! 5,-75 -12,-63! -28,-74 -42,-62! -58,-72'), dye: rubber,
        lines: [curve('5,-129 -20,-104 -42,-63'), curve('5,-129 -4,-100 -12,-64'), curve('5,-129 14,-100 22,-64'), curve('5,-129 30,-104 52,-63')].map((d) => ({ d, w: 1.9 })),
        rows: [{ d: curve('-60,-82 -30,-90 5,-92 40,-90 70,-82'), gap: 16, r: 4, shape: 'drop' }, { d: curve('-44,-104 5,-112 54,-104'), gap: 12, r: 2.4, shape: 'drop' }],
      } satisfies Sheet,
      { d: limb([[5, -126, 3], [5, -140, 2]]), dye: scarfDye, ink: 2.4 },
    ],
  }

  return {
    id: 'couple',
    name: 'The Couple: her',
    tall: 370,
    parts: [
      ...armParts({ side: 'B', at: [16, -146], upper, fore, elbow: 54, wrist: 52, skin, hand: 0.46 }),
      { id: 'legB', at: [12, -64], turn: -4, art: leg },
      { id: 'legA', at: [-14, -64], turn: 4, art: leg },
      { id: 'plait', role: 'hair', on: 'head', at: [-25, -30], art: plait, hang: true, loose: 0.7, turn: 5 },
      { id: 'body', at: [0, -72], art: mac },
      { id: 'wrap', on: 'body', at: [0, 0], art: wrap, loose: 0 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [2, -186], art: head },
      { id: 'jaw', on: 'head', at: [-4, -4], art: jaw },
      { id: 'brow', on: 'head', at: [10, -79], art: { d: loop('-15,4! -4,-6 10,-6 18,1! 6,0 -6,2'), dye: hair, ink: 2.4 } },
      { id: 'hat', on: 'head', at: [0, -88], turn: 3, art: hat, loose: 0.3 },
      { id: 'umbrella', role: 'prop', on: 'handA', at: [0, 16], art: umbrella, hang: true, loose: 0.36 },
      ...armParts({ side: 'A', at: [-14, -142], upper, fore, elbow: 54, wrist: 52, skin, hand: 0.46 }),
      { id: 'scarf', on: 'body', at: [-10, -148], art: { end: scarfEnd(104) }, hang: true, loose: 0.8, turn: 8 },
      { id: 'knot', on: 'body', at: [-10, -148], art: scarfKnot, loose: 0.2 },
    ],
    moods: {
      curious: { turn: { stand: 0, body: 1, head: 3, armA: 24, foreA: -74, umbrella: 158, armB: -46, foreB: -92, handB: 0 }, show: { handA: 'grip', handB: 'open' } },
      tempted: { turn: { stand: 1, body: 4, head: 13, armA: -12, foreA: -66, umbrella: 172, armB: -56, foreB: -92 }, show: { handA: 'grip', handB: 'rub' } },
      offended: { turn: { stand: -2, body: -4, head: -9, armA: -30, foreA: -66, umbrella: 22, armB: -78, foreB: 4 }, show: { handA: 'grip', handB: 'point' } },
      shocked: { turn: { stand: -5, body: -6, head: -5, hat: -10, hair: 44, armA: -64, foreA: -26, umbrella: 66, armB: -128, foreB: -34 }, move: { hat: [0, -12] }, show: { handA: 'grip', handB: 'spread', umbrella: 'open' } },
      leaving: { turn: { stand: -6, body: -4, head: 7, legB: -16, scarf: -18, armA: 18, foreA: -96, umbrella: -34, armB: -80, foreB: -26 }, show: { handA: 'grip', handB: 'away' } },
      delighted: { turn: { stand: 0, body: -2, head: -5, hair: 14, armA: -46, foreA: -62, umbrella: 40, armB: -96, foreB: -34 }, show: { handA: 'grip', handB: 'open', umbrella: 'open' } },
    },
    acts: {
      /** A drop. Was that a drop? That was a drop. */
      own: {
        length: 1.7,
        beats: [
          { at: 0, pose: { turn: { head: -14, armB: -88, foreB: -24 }, show: { handB: 'open', jaw: 'flat' }, lid: 0.05, look: [0.3, -1] }, push: { hat: -120 } },
          { at: 0.5, pose: { turn: { body: -3, head: -4, armA: -46, foreA: -62, umbrella: 40, armB: -70, foreB: -60 }, show: { umbrella: 'open', handB: 'fist', jaw: 'smile' }, lid: 0.5, look: [-0.9, 0.2] }, push: { umbrella: 260, scarf: 300, hair: -260 } },
          { at: 1.2, pose: { turn: { head: 10, armA: -46, foreA: -62, umbrella: 40 }, show: { umbrella: 'open' }, lid: 0.7, look: [-0.9, 0.4] }, push: { head: 160 } },
        ],
      },
    },
  }
})()

/** Him: round, sunburnt, on holiday. */
const couple2 = ((): FigureDef => {
  const skin: Dye = 'skin2'
  const shirt: Dye = 'rose'
  const straw: Dye = ['#fff3d4', '#edc27a']
  const eye: Eye = { shape: loop('-15,2! -8,-11 4,-12 15,-1! 8,9 -6,10'), at: [15, -46], lid: ['#dd9560', '#c97e50'], pupil: 7 }

  const head: Sheet[] = [{
    d: loop('-36,-40 -30,-72 -8,-86 18,-84 34,-68 37,-50! 48,-54 58,-46 57,-34 47,-28 38,-30! 44,-20 40,-9! 40,10 20,22 -14,22 -34,8 -42,-14'),
    dye: skin,
    span: [-86, 26],
    cuts: [eyeCut(eye)],
    patches: [
      { d: oval(18, -17, 14, 11), dye: ['#ff8a7e', '#ec6464'], ink: 0 },
      { d: loop('34,-60! 48,-58 64,-48 62,-39! 50,-42 38,-40!'), dye: teeth, ink: 1.8 }, // sun cream
    ],
    rows: [{ d: oval(18, -17, 8), gap: 7.1, r: 1.4 }],
    lines: [
      { d: curve('52,-30 46,-34 42,-29'), w: 1.9 }, { d: curve('4,-29 14,-27 25,-31'), w: 1.7 },
      { d: curve('-22,-8 -30,-2 -34,6'), w: 1.6 },
    ],
  },
  { d: loop('-20,-40 -11,-45 -2,-37 -5,-24 -12,-16 -21,-18 -26,-29'), dye: ['#f0a080', '#d97a60'], ink: 3.2, lines: [{ d: curve('-18,-31 -11,-38 -6,-31 -10,-23'), w: 1.7 }] }]
  const jaw = jaws({ skin, span: [-80, 44], size: 1, low: [[41, 24], [34, 35], [14, 41], [0, 36]], lines: [{ d: curve('8,37 20,39 30,34'), w: 1.6 }] })

  const boater: Sheet[] = [
    { d: loop('-28,2! -29,-24! 0,-29 28,-26! 28,0! 0,5'), dye: straw, patches: [{ d: poly('-40,-14 40,-15 40,6 -40,6'), dye: 'turquoise', ink: 2 }], rows: [{ d: curve('-23,-20 0,-23 23,-21'), gap: 6.4, r: 1.5, shape: 'slit' }, { d: curve('-23,-5 0,-3 23,-6'), gap: 8, r: 2.2, shape: 'diamond' }] },
    { d: loop('-47,1! 0,-4 46,-2! 48,7! 0,10 -48,10!'), dye: straw, ink: 3.4, rows: [{ d: curve('-40,5 0,3 41,3'), gap: 6.4, r: 1.6, shape: 'slit' }] },
  ]
  /** Worn on the hat until the sun comes out, which it will. */
  const shades: Sheet[] = [
    { d: limb([[-46, -4, 2], [-14, -2, 2.4]]), dye: 'madder', ink: 2 },
    { d: `${oval(0, 0, 18, 15)}`, dye: 'madder', ink: 3 },
    { d: oval(0, 0, 13, 10.5), dye: ['#4b3a86', '#1f1440'], ink: 1.6, holes: [{ x: 5, y: -4, r: 2.6 }] },
    { d: loop('17,-6! 24,-8 30,-4! 27,6 19,8!'), dye: 'madder', ink: 2.4 },
  ]

  /** A slice of lemon in every free place. */
  const lemon = (x: number, y: number, r: number): Patch[] => [
    { d: oval(x, y, r), dye: ['#ffd23e', '#f0a01c'], ink: 1.8 }, { d: oval(x, y, r * 0.78), dye: lamp, ink: 0 },
    ...Array.from({ length: 6 }, (_, i): Patch => {
      const at = (turn: number, far: number) => `${(x + Math.cos(turn) * far).toFixed(1)},${(y + Math.sin(turn) * far).toFixed(1)}`
      const a = (i * Math.PI) / 3 + x
      return { d: poly(`${at(a, r * 0.12)} ${at(a - 0.4, r * 0.68)} ${at(a + 0.4, r * 0.68)}`), dye: ['#ffd84e', '#ffc02e'], ink: 0 }
    }),
  ]
  const ball: Sheet[] = [
    {
      d: loop('0,-134! -34,-130 -64,-104 -78,-64 -72,-22 -50,8! -44,22! -6,16! 0,28! 6,16! 46,20! 52,8! 74,-22 82,-62 68,-104 38,-130'), dye: shirt,
      patches: [
        { d: loop('-90,-14! -50,2 0,7 52,2 90,-14! 90,40! -90,40!'), dye: 'turquoise', ink: 2.6 },
        ...lemon(-46, -72, 15), ...lemon(-20, -28, 13), ...lemon(-14, -100, 11), ...lemon(26, -62, 16), ...lemon(58, -34, 12), ...lemon(52, -94, 10), ...lemon(-58, -32, 9),
      ],
      lines: [{ d: curve('30,-128 50,-96 54,-58 42,-6'), w: 2 }, { d: curve('-62,-14 -48,-20 -40,-14'), w: 1.8 }, { d: curve('-8,15 -5,10 0,8'), w: 1.7 }],
      rows: [{ d: curve('46,-116 62,-84 64,-52 56,-10'), gap: 15, r: 2.6 }, { d: curve('-46,14 -26,13 -8,11'), gap: 7, r: 1.8, shape: 'drop' }, { d: curve('8,11 26,13 46,13'), gap: 7, r: 1.8, shape: 'drop' }],
    },
  ]
  const wrap: Sheet[] = [{ d: loop('-38,-122! -26,-144 6,-150 36,-142 54,-116! 32,-98 -10,-96'), dye: scarfDye, ink: 3.4, lines: [{ d: curve('-32,-118 6,-109 46,-119'), w: 1.8 }], patches: [{ d: poly('16,-156 28,-156 34,-90 20,-90'), dye: 'violet', ink: 1.6 }], rows: [{ d: curve('35,-104 41,-107 47,-113'), gap: 6, r: 1.5 }] }]

  const upper: Sheet[] = [
    { d: limb([[0, 10, 11], [0, 36, 10]], 'flat', 'flat'), dye: skin },
    { d: loop('-15,-10 0,-18 15,-10 19,8 20,24! 0,29 -20,24! -19,8'), dye: ['#f58fae', '#c24474'], rows: [{ d: curve('-14,18 0,22 14,18'), gap: 7, r: 1.8 }] },
  ]
  const fore: Sheet = { d: limb([[0, -3, 11], [2, 14, 11], [0, 36, 7.6]]), dye: skin, lines: [{ d: curve('-7,20 -4,24'), w: 1.4 }] }
  const leg: Sheet[] = [
    { d: limb([[0, -20, 13], [1, 10, 12], [0, 34, 8]]), dye: skin, lines: [curve('-5,4 -8,8'), curve('6,8 9,12'), curve('-4,14 -7,18')].map((d) => ({ d, w: 1.4 })) },
    { d: loop('-10,32! 6,30 16,36 32,38 36,46! -11,46!'), dye: skin, ink: 3.2 },
    { d: loop('-14,44! 40,44! 38,52! -13,52!'), dye: 'walnut', ink: 3 },
    { d: loop('10,33! 22,35! 28,46! 14,46!'), dye: 'madder', ink: 2.4, holes: [{ x: 19, y: 41, r: 1.8 }] },
  ]

  const scoop = (x: number, y: number, dye: Dye): Sheet => ({ d: loop(`${x - 16},${y + 4} ${x - 13},${y - 11} ${x},${y - 17} ${x + 14},${y - 10} ${x + 16},${y + 4}! ${x + 11},${y + 10} ${x + 6},${y + 5}! ${x},${y + 11} ${x - 6},${y + 5}! ${x - 12},${y + 10}`), dye, ink: 3, holes: [{ x: x - 5, y: y - 7, r: 1.8 }, { x: x + 6, y: y - 3, r: 1.5 }] })
  const cone: Sheet = { d: loop('-14,-22! 14,-22! 3,20! -3,20!'), dye: ['#ffc65a', '#c97a22'], ink: 3, lines: ['M-11,-14L4,12', 'M-4,-22L8,-2', 'M11,-14L-4,12', 'M4,-22L-8,-2'].map((d) => ({ d, w: 1.4 })) }
  const ice = {
    whole: [cone, scoop(0, -28, ['#ffd0dc', '#f08aa8']), scoop(1, -49, ['#d8ffd0', '#86cf86']), scoop(-1, -69, ['#fffdf2', '#ffdf9c'])],
    licked: [cone, scoop(0, -28, ['#ffd0dc', '#f08aa8']), scoop(1, -49, ['#d8ffd0', '#86cf86'])],
    empty: cone,
  }
  /** Where the top scoop goes when he gets a fright. */
  const flying: Sheet[] = [scoop(0, 0, ['#ffd0dc', '#f08aa8']), scoop(18, -34, ['#d8ffd0', '#86cf86']), scoop(-8, -62, ['#fffdf2', '#ffdf9c'])]

  return {
    id: 'couple2',
    name: 'The Couple: him',
    tall: 262,
    parts: [
      { id: 'ice', role: 'prop', on: 'handB', at: [0, 22], art: ice, hang: true, loose: 0.3 },
      { id: 'flying', on: 'ice', at: [0, -30], art: { up: flying }, show: '', loose: 0.7 },
      ...armParts({ side: 'B', at: [50, -88], upper, fore, elbow: 34, wrist: 34, skin, hand: 0.48 }),
      { id: 'legB', at: [24, -52], turn: -7, art: leg },
      { id: 'legA', at: [-22, -52], turn: 5, art: leg },
      { id: 'body', at: [0, -58], art: ball },
      { id: 'wrap', on: 'body', at: [0, 0], art: wrap, loose: 0 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [8, -146], art: head },
      { id: 'jaw', on: 'head', at: [-2, -2], art: jaw },
      { id: 'brow', on: 'head', at: [18, -65], art: { d: loop('-13,3! -4,-6 8,-6 16,1! 6,0 -4,1'), dye: 'walnut', ink: 2.2 } },
      { id: 'boater', role: 'hat', on: 'head', at: [-4, -78], turn: -9, art: boater, loose: 0.5 },
      { id: 'shades', on: 'head', at: [24, -88], turn: -9, art: shades, loose: 0.2 },
      ...armParts({ side: 'A', at: [-44, -84], upper, fore, elbow: 34, wrist: 34, skin, hand: 0.48 }),
      { id: 'scarf', on: 'body', at: [-22, -108], art: { end: scarfEnd(74) }, hang: true, loose: 0.8, turn: 6 },
      { id: 'knot', on: 'body', at: [-22, -108], art: scarfKnot, loose: 0.2 },
    ],
    moods: {
      curious: { turn: { body: 1, head: 2, armB: -58, foreB: -52, ice: 6, armA: 14, foreA: -58 }, show: { handB: 'grip', handA: 'cover' } },
      tempted: { turn: { stand: 3, body: 8, head: 8, armB: -46, foreB: -92, ice: -12, armA: -34, foreA: -52 }, show: { handB: 'grip', handA: 'open', ice: 'licked' } },
      offended: { turn: { stand: -3, body: -6, head: -8, shades: 6, armB: -26, foreB: -58, ice: 20, armA: 42, foreA: -112 }, move: { shades: [-6, 42] }, show: { handB: 'grip', handA: 'fist' } },
      shocked: { turn: { stand: -5, body: -7, head: -6, hat: -16, shades: -30, armB: -92, foreB: -24, ice: 10, armA: 46, foreA: -32 }, move: { hat: [-4, -26], shades: [10, -30], flying: [2, -34] }, show: { handB: 'grip', handA: 'spread', ice: 'empty', flying: 'up' } },
      leaving: { turn: { stand: -8, body: -4, head: 6, legB: -18, scarf: -16, armB: -34, foreB: -84, ice: -6, armA: 30, foreA: -20 }, show: { handB: 'grip', handA: 'away', ice: 'licked' } },
      delighted: { turn: { stand: 0, body: -4, head: -10, hat: -4, armB: -104, foreB: -36, ice: 8, armA: 8, foreA: -88 }, show: { handB: 'grip', handA: 'heart' } },
    },
    acts: {
      /** Down come the sunglasses. There. Summer. */
      own: {
        length: 1.7,
        beats: [
          { at: 0, pose: { turn: { head: -14, armA: -112, foreA: -30 }, show: { handA: 'point', jaw: 'smile' }, look: [0.4, -1] }, push: { hat: -160 } },
          { at: 0.5, pose: { turn: { head: 4, armA: -30, foreA: -66, shades: 8 }, move: { shades: [-6, 42] }, show: { handA: 'open', jaw: 'grin' } }, push: { shades: 300, scarf: -300, body: 120 } },
          { at: 1.15, pose: { turn: { head: -5, armB: -66, foreB: -92, ice: -20, shades: 8 }, move: { shades: [-6, 42] }, show: { ice: 'licked', jaw: 'grin' } }, push: { head: -120 } },
        ],
      },
    },
  }
})()

// ---- The Parents With the Sleeping Baby: four feet on tiptoe

const parents = ((): FigureDef => {
  const gown: Dye = ['#fff4da', '#e9c78c']
  const hood: Dye = ['#5763d2', '#2c327e']
  const brass: Dye = ['#ffd04a', '#cf7f10']
  const tired: Dye = ['#a7689c', '#8a4f86']

  // the one in front
  const skin: Dye = 'skin2'
  const hair: Dye = ['#a2452f', '#5f2024']
  const eye: Eye = { shape: loop('-13,2! -7,-9 4,-11 14,-2! 8,8 -6,9'), at: [11, -42], lid: ['#d9925f', '#c98055'], pupil: 6.4 }
  const head: Sheet[] = [
    {
      d: loop('-27,-44 -22,-72 -4,-82 16,-78 29,-64 31,-47! 40,-50 48,-42 46,-32 38,-26 31,-28! 36,-18 33,-10! 32,8 14,18 -12,18 -25,4 -32,-18'),
      dye: skin,
      span: [-82, 26],
      cuts: [eyeCut(eye)],
      patches: [{ d: loop('0,-32 12,-29 25,-34! 22,-24 11,-20 2,-24'), dye: tired, ink: 0 }, { d: oval(17, -13, 8, 6), dye: ['#ef8a78', '#e07066'], ink: 0 }],
      lines: [{ d: curve('0,-30 12,-26 25,-32'), w: 1.8 }, { d: curve('3,-23 12,-20 22,-25'), w: 1.6 }, { d: curve('42,-29 37,-33 34,-28'), w: 1.8 }],
    },
    { d: loop('-18,-42 -10,-46 -3,-39 -6,-28 -12,-21 -19,-23 -23,-32'), dye: skin, ink: 3, lines: [{ d: curve('-16,-34 -10,-40 -7,-34 -10,-27'), w: 1.6 }] },
  ]
  const jaw = jaws({ skin, span: [-76, 32], size: 0.8, lips: 'rose' })
  /** It was a neat bun, some months ago. The sock is not hers either. */
  const bun: Sheet[] = [
    { d: loop('-30,-66! -44,-88! -34,-84! -44,-104! -28,-96! -22,-114! -12,-98! 4,-108! 2,-92! 16,-88! 6,-78 -14,-62'), dye: hair, ink: 3 },
    { d: loop('30,-58! 24,-72 8,-80 -8,-76! -16,-62 -14,-48! -22,-40 -22,-22! -30,-12! -34,-22! -40,-10! -40,-28 -38,-50 -34,-74 -14,-92 10,-92 28,-80 36,-66!'), dye: hair, lines: [{ d: curve('22,-76 0,-84 -20,-70 -30,-46'), w: 1.8 }, { d: curve('-28,-30 -30,-46 -24,-62'), w: 1.6 }], rows: [{ d: curve('28,-72 6,-87 -20,-80 -34,-58 -36,-34'), gap: 8, r: [1.3, 2.1, 1.3], shape: 'slit', turn: 50 }] },
    { d: loop('34,-64! 42,-60 40,-48! 36,-54 30,-56!'), dye: hair, ink: 2.2 },
    { d: loop('-32,-104! -20,-110! -10,-94 0,-90 4,-80 -6,-76 -20,-80 -26,-90!'), dye: 'turquoise', ink: 2.8, patches: [{ d: poly('-34,-104 -20,-112 -16,-105 -29,-97'), dye: 'bone', ink: 1.4 }], holes: [{ x: -14, y: -88, r: 1.8 }, { x: -5, y: -84, r: 1.8 }] },
  ]
  const robe: Sheet[] = [
    {
      d: loop('2,-96! -16,-92 -32,-72 -38,-42 -36,-8 -44,34! -20,44 6,40 34,42! 32,6 36,-24 32,-60 18,-90!'), dye: gown,
      lines: [{ d: curve('12,-92 22,-60 18,-20 22,38'), w: 2 }, { d: curve('-30,34 -26,12 -30,-8'), w: 1.8, taper: 'end' }, { d: curve('-4,38 -2,18 -8,2'), w: 1.8, taper: 'end' }],
      rows: [{ d: curve('-38,30 -10,34 30,33'), gap: 9, r: 2.4, shape: 'moon' }],
      holes: [[-22, -56], [-8, -36], [6, -62], [-24, -4], [8, 10], [-14, 18]].map(([x, y]) => ({ x: x!, y: y!, r: 3.4, shape: 'star' as const })),
    },
    { d: loop('-37,-22! 0,-14 35,-24! 34,-12! 0,-2 -37,-10!'), dye: 'rose', ink: 3 },
    { d: loop('10,-14! 20,-16! 24,10 18,22! 10,18 12,4'), dye: 'rose', ink: 2.6 },
    // a cloth for the shoulder, and what is usually on it
    { d: loop('-30,-84! -10,-98 10,-94! 4,-74 6,-52! -8,-46 -18,-50! -26,-52 -34,-46! -36,-66'), dye: teeth, ink: 2.8, patches: [{ d: loop('-22,-66 -12,-70 -8,-60 -14,-54 -22,-57'), dye: 'leaf', ink: 1.4 }], rows: [{ d: curve('-30,-54 -18,-58 0,-54'), gap: 6, r: 1.2 }] },
  ]
  /** Carried on the hip, always loaded. */
  const bottle: Sheet[] = [
    { d: loop('-9,-6! 9,-6! 11,8 10,30! 0,33 -10,30! -11,8'), dye: teeth, ink: 2.8, patches: [{ d: poly('-20,8 20,8 20,40 -20,40'), dye: ['#ffe8b4', '#f3c67e'], ink: 1.2 }], lines: ['M-10,14L-4,14', 'M-10,20L-3,20', 'M-10,26L-4,26'].map((d) => ({ d, w: 1.4, taper: 'none' as const })) },
    { d: loop('-10,-13! 10,-13! 10,-4! -10,-4!'), dye: 'turquoise', ink: 2.4 }, { d: loop('-6,-13! -3,-19 0,-25 3,-19 6,-13!'), dye: 'rose', ink: 2.4 },
  ]

  // the long one behind
  const skin2: Dye = 'skin4'
  const hair2: Dye = ['#4c2a4a', '#28142c']
  const eye2: Eye = { shape: loop('-14,2! -8,-9 4,-11 15,-2! 8,8 -6,9'), at: [12, -50], lid: ['#8d5232', '#784428'], pupil: 6.4, on: 'head2', mark: '2' }
  const head2: Sheet[] = [
    {
      d: loop('-26,-54 -24,-82 -8,-94 12,-92 27,-78 31,-56! 40,-54 54,-42 60,-26 50,-20 34,-26! 36,-16 34,-8! 32,16 16,28 -8,28 -22,10 -28,-20'),
      dye: skin2,
      span: [-94, 34],
      cuts: [eyeCut(eye2)],
      patches: [{ d: loop('0,-40 13,-37 27,-42! 24,-32 12,-27 2,-31'), dye: ['#6d3558', '#5a2a4c'], ink: 0 }],
      lines: [{ d: curve('0,-38 13,-34 27,-40'), w: 1.8 }, { d: curve('3,-30 13,-27 24,-32'), w: 1.6 }, { d: curve('50,-28 44,-33 40,-27'), w: 2 }, { d: curve('8,-78 17,-76 24,-71'), w: 1.6 }],
    },
    { d: loop('-20,-50 -12,-54 -4,-46 -7,-34 -13,-27 -21,-29 -25,-40'), dye: skin2, ink: 3, lines: [{ d: curve('-18,-42 -12,-48 -8,-41 -11,-34'), w: 1.7 }] },
  ]
  const jaw2 = jaws({ skin: skin2, span: [-86, 42], size: 0.88, low: [[38, 30], [28, 42], [12, 43], [0, 34]], lines: [[8, 24], [15, 28], [23, 28], [30, 24], [12, 34], [21, 35], [29, 32]].map(([x, y]) => ({ d: `M${x},${y}l1.4,3`, w: 1.7, taper: 'none' as const })) })
  /** Has been slept on for eleven minutes, on one side. */
  const shock: Sheet[] = [
    { d: loop('30,-64! 36,-84! 24,-82! 34,-108! 16,-98! 14,-124! 0,-104! -14,-124! -18,-102! -40,-112! -32,-92! -52,-90! -36,-74! -48,-62! -32,-54! -36,-38! -24,-30! -20,-46 -14,-62 4,-72 18,-70'), dye: hair2, lines: [curve('12,-112 6,-92 8,-78'), curve('-14,-114 -10,-94 -4,-80'), curve('-38,-104 -26,-88 -16,-74'), curve('-44,-86 -30,-74 -20,-66')].map((d) => ({ d, w: 1.7 })) },
    { d: poly('-30,-116 2,-106 -1,-96 -5,-97 -8,-86 -11,-87 -10,-98 -14,-99 -17,-88 -20,-89 -19,-101 -23,-102 -26,-92 -29,-93 -33,-106'), dye: 'saffron', ink: 2.6, rows: [{ d: 'M-26,-109L-3,-102', gap: 6, r: 1.2 }] },
  ]
  const coat: Sheet[] = [
    {
      d: loop('0,-138! -16,-132 -30,-110 -34,-70 -30,-20 -36,34! -6,42 34,36! 32,-20 36,-76 30,-114 14,-134!'), dye: 'turquoise',
      patches: [{ d: poly('-50,-86 60,-78 60,-66 -50,-74'), dye: 'madder', ink: 1.6 }, { d: poly('-50,-40 60,-32 60,-20 -50,-28'), dye: 'madder', ink: 1.6 }],
      lines: [{ d: curve('16,-130 24,-90 18,-40 22,34'), w: 2 }], rows: [{ d: curve('20,-112 25,-76 22,-30'), gap: 15, r: 3 }],
    },
    // buttoned up in the dark
    { d: loop('-14,-136! 4,-144 24,-132! 30,-112! 16,-118 10,-104! 0,-122 -20,-118!'), dye: 'turquoise', ink: 3.2 },
  ]
  /** On a string, so that it can be found at night. */
  const dummy: Sheet[] = [
    { d: `${oval(0, 28, 9)}${oval(0, 28, 5)}`, dye: 'rose', ink: 2.2 }, { d: loop('-11,13 0,9 11,13 10,21 0,24 -10,21'), dye: teeth, ink: 2.4 },
    { d: limb([[0, -2, 1.6], [0, 11, 1.6]]), dye: 'madder', ink: 1.6 },
  ]

  const upperOf = (dye: Dye, length: number): Sheet => ({ d: limb([[0, -4, 13], [-1, length * 0.45, 12.5], [0, length + 4, 10.5]], 'round', 'flat'), dye, lines: [{ d: curve(`-9,${length - 4} -3,${length - 10} 3,${length - 6}`), w: 1.6 }] })
  const foreOf = (dye: Dye, bare: Dye, length: number): Sheet[] => [
    { d: limb([[0, length * 0.5, 7.6], [0, length + 4, 6]]), dye: bare },
    { d: loop(`-10.5,-9 10.5,-9 12,6 14,${length * 0.68}! 0,${length * 0.74} -14,${length * 0.68}! -12,6`), dye, ink: 3.6, rows: [{ d: curve(`-10,${length * 0.55} 0,${length * 0.6} 10,${length * 0.55}`), gap: 6, r: 1.4 }] },
  ]
  /** Tiptoe, tiptoe. */
  const legOf = (trouser: Dye, shoe: Dye, length: number): Sheet[] => [
    { d: limb([[0, -12, 9], [0, length * 0.5, 8], [-3, length - 10, 6]]), dye: trouser },
    { d: loop(`-11,${length - 20}! 4,${length - 24} 10,${length - 12} 24,${length - 9} 30,${length - 3}! 27,${length}! 8,${length}! -2,${length - 7} -12,${length - 10}!`), dye: shoe, ink: 3.2, lines: [{ d: curve(`8,${length - 13} 12,${length - 7} 24,${length - 5}`), w: 1.4 }] },
    { d: oval(28, length - 9, 5, 4.6), dye: teeth, ink: 2.2 },
  ]

  // the carriage
  const wheel: Sheet[] = [
    ...Array.from({ length: 4 }, (_, i): Sheet => { const a = (i * Math.PI) / 4 + 0.2, x = Math.cos(a) * 27, y = Math.sin(a) * 27; return { d: limb([[-x, -y, 1.8], [x, y, 1.8]]), dye: brass, ink: 2 } }),
    { d: `${oval(0, 0, 32)}${oval(0, 0, 24)}`, dye: ['#4a2f4e', '#2b1730'], ink: 3.4, rows: [{ d: oval(0, 0, 28), gap: 8.8, r: 1.7 }] },
    { d: oval(0, 0, 8), dye: brass, ink: 2.6, holes: [{ x: 0, y: 0, r: 2.4 }] },
  ]
  /** The moon as it looked on each of the last nights. They have seen all of them. */
  const phase = (x: number, y: number, r: number, k: number): Patch[] => [
    { d: oval(x, y, r), dye: lamp, ink: 2.4 },
    ...(k ? [{ d: `M${x},${y - r}A${r},${r} 0 0 ${k > 0 ? 0 : 1} ${x},${y + r}A${r * Math.abs(Math.abs(k) - 0.5) * 2},${r} 0 0 ${Math.abs(k) > 0.5 === k > 0 ? 0 : 1} ${x},${y - r}Z`, dye: ['#3b4196', '#262b70'] as const, ink: 1.8 }] : []),
  ]
  const tub: Sheet[] = [
    { d: limb([[-62, -128, 5], [-88, -140, 5], [-112, -138, 5]]), dye: brass, ink: 3 }, { d: limb([[-98, -140, 6.4], [-122, -135, 6.4]]), dye: 'madder', ink: 3 },
    { d: limb([[-60, -46, 4], [-40, -60, 4], [0, -66, 4], [44, -60, 4], [64, -46, 4]]), dye: brass, ink: 3 },
    { d: limb([[-44, -32, 3.6], [-28, -64, 3.6]]), dye: brass, ink: 2.8 }, { d: limb([[48, -32, 3.6], [32, -64, 3.6]]), dye: brass, ink: 2.8 },
    {
      d: loop('-72,-146! 84,-146! 90,-116 76,-84 42,-66 -28,-66 -62,-82 -78,-114'), dye: hood,
      patches: [...phase(-50, -106, 11, -0.75), ...phase(-23, -101, 13, -0.4), ...phase(8, -99, 15, 0), ...phase(39, -101, 13, 0.4), ...phase(66, -107, 11, 0.75)],
      rows: [{ d: curve('-60,-86 -26,-74 8,-73 42,-74 72,-88'), gap: 8, r: 1.7 }],
    },
    { d: loop('-80,-156! 0,-152 90,-156! 92,-142! 80,-132 68,-141! 56,-131 44,-140! 32,-130 20,-139! 8,-130 -4,-139! -16,-130 -28,-140! -40,-131 -52,-141! -66,-132 -80,-142!'), dye: gown, ink: 3.2, rows: [{ d: curve('-72,-149 4,-146 84,-149'), gap: 8, r: 1.8, shape: ['drop', 'round'] }] },
  ]
  const inside: Sheet = { d: loop('-10,-148! 60,-148! 50,-232! 6,-248! -14,-220'), dye: ['#2f2a68', '#1d1846'], ink: 2.6, holes: [{ x: 6, y: -222, r: 3, shape: 'star' }, { x: 0, y: -200, r: 2.4, shape: 'star' }] }
  const roof: Sheet[] = [{
    d: loop('22,0! 88,0! 100,-34 92,-76 66,-104 30,-114 0,-104! 14,-88 20,-58!'), dye: hood,
    lines: [{ d: curve('22,0 34,-50 28,-110'), w: 2 }, { d: curve('24,0 58,-46 66,-102'), w: 2 }, { d: curve('26,0 74,-30 95,-70'), w: 2 }],
    rows: [{ d: curve('6,-104 34,-108 64,-98 86,-74 94,-36 84,-6'), gap: 9, r: 2 }],
    holes: [{ x: 58, y: -54, r: 24, shape: 'moon', turn: -24 }, { x: 74, y: -58, r: 5, shape: 'star' }, { x: 40, y: -88, r: 4, shape: 'star' }, { x: 80, y: -22, r: 3.6, shape: 'star' }, { x: 36, y: -24, r: 3, shape: 'star' }],
  }, { d: loop('24,2! 4,-50 -2,-110! 10,-114! 22,-88 28,-50 34,0!'), dye: gown, ink: 3, rows: [{ d: curve('27,-4 14,-54 6,-106'), gap: 9, r: 2.2, shape: 'moon' }] }]
  const mobile: Sheet[] = [
    { d: limb([[0, 0, 1.2], [0, 22, 1.2]]), dye: brass, ink: 1.6 },
    { d: moved(loop('0,-12! 3,-4! 11,-4! 5,2! 7,10! 0,5! -7,10! -5,2! -11,-4! -3,-4!'), { y: 32 }), dye: brass, ink: 2.4 },
  ]

  const small: Dye = ['#f0b084', '#d98c62']
  const bonnet: Sheet = { d: loop('-26,2 -28,-18 -14,-32 6,-34 24,-24 28,-4! 18,-14 2,-20 -12,-14 -18,6 -14,16!'), dye: teeth, ink: 2.8, rows: [{ d: curve('-20,8 -21,-10 -8,-24 10,-25 23,-12'), gap: 6.4, r: 1.6, shape: 'drop' }] }
  const face = (extra: Partial<Sheet>): Sheet => ({ d: loop('-20,0 -16,-20 2,-26 20,-18 25,0 18,16 2,21 -14,15'), dye: small, ink: 3, ...extra })
  const cheeks: Patch[] = [{ d: oval(-10, 6, 5), dye: ['#f58a7c', '#e87068'], ink: 0 }, { d: oval(17, 6, 4.4), dye: ['#f58a7c', '#e87068'], ink: 0 }]
  const fist = (x: number, y: number, turn: number): Sheet[] => placed([
    { d: limb([[0, 30, 8], [0, 8, 6.4]]), dye: 'rose', ink: 2.8 }, { d: loop('-7,4 -8,-6! -4,-12 -2,-6! 1,-14 3,-6! 8,-10 8,2 2,8'), dye: small, ink: 2.4 },
  ], { x, y, turn })
  const baby = {
    asleep: [face({ patches: cheeks, lines: [{ d: curve('-10,-4 -4,0 1,-4'), w: 2 }, { d: curve('10,-4 15,0 20,-4'), w: 2 }] }), bonnet, { d: loop('-3,5! 12,5! 14,11 5,15 -4,11'), dye: 'turquoise', ink: 2 }, { d: oval(5, 10, 3.4), dye: brass, ink: 1.6 }],
    stirring: [
      ...fist(-33, -4, -20),
      face({ patches: cheeks, lines: [{ d: curve('-10,-4 -4,0 1,-4'), w: 2 }, { d: curve('10,-3 15,-7 20,-3'), w: 2 }] }), bonnet,
      { d: loop('0,9 5,6 11,8 10,14 5,16 1,14'), dye: throat, ink: 1.8 },
    ],
    awake: [
      ...fist(-32, -6, -28), ...fist(36, -4, 26),
      face({
        patches: [
          ...cheeks, { d: oval(-5, -6, 5.6, 6.6), dye: teeth, ink: 1.6 }, { d: oval(15, -6, 5.6, 6.6), dye: teeth, ink: 1.6 }, { d: oval(-6, -5, 2.8), dye: 'ink', ink: 0 }, { d: oval(13, -5, 2.8), dye: 'ink', ink: 0 },
          { d: loop('-6,5! 5,8 17,5! 14,16 5,18 -3,15'), dye: throat, ink: 1.8 }, { d: poly('2,6.6 8,6.8 7.4,10 2.6,10'), dye: teeth, ink: 1 },
        ],
      }),
      bonnet,
    ],
  } satisfies Record<string, Art>

  const shush = { armB: -52, foreB: -106, handB: 4 }
  const shush2 = { armB2: -66, foreB2: -96, handB2: 6 }
  return {
    id: 'parents',
    name: 'The Parents With the Sleeping Baby',
    tall: 340,
    breath: [0.2, 1.6],
    parts: [
      { id: 'stand2', at: [-34, 0], late: 0.16 },
      { id: 'stand3', at: [64, 0], late: 0.07 },
      ...armParts({ side: 'B', mark: '2', on: 'body2', at: [18, -112], upper: upperOf('turquoise', 40), fore: foreOf('turquoise', skin2, 38), elbow: 40, wrist: 38, skin: skin2, hand: 0.46 }),
      { id: 'legB2', on: 'stand2', at: [10, -66], turn: -4, art: legOf('turquoise', 'madder', 66) },
      { id: 'legA2', on: 'stand2', at: [-14, -66], turn: 3, art: legOf('turquoise', 'madder', 66) },
      { id: 'body2', on: 'stand2', at: [0, -92], art: coat },
      { id: 'dummy', on: 'body2', at: [14, -112], art: dummy, hang: true, loose: 0.8 },
      ...eyeParts(eye2),
      { id: 'head2', on: 'body2', at: [6, -138], art: head2 },
      { id: 'jaw2', on: 'head2', at: [-2, -2], art: jaw2 },
      { id: 'brow2', on: 'head2', at: [14, -69], art: { d: loop('-15,4! -5,-6 8,-7 18,0! 6,0 -5,2'), dye: hair2, ink: 2.2 } },
      { id: 'shock', role: 'hair2', on: 'head2', at: [0, 0], art: shock, loose: 0.2 },
      { id: 'inside', on: 'stand3', at: [0, 0], art: inside, loose: 0 },
      { id: 'baby', on: 'stand3', at: [-20, -170], turn: -10, art: baby, loose: 0.4 },
      { id: 'pram', on: 'stand3', at: [0, 0], art: tub, loose: 0.2 },
      { id: 'roof', on: 'pram', at: [0, -146], art: roof, loose: 0.3 },
      { id: 'mobile', on: 'roof', at: [-3, -108], art: mobile, hang: true, loose: 0.9 },
      { id: 'wheel1', on: 'stand3', at: [-44, -32], art: wheel, loose: 0.2 },
      { id: 'wheel2', on: 'stand3', at: [48, -32], art: wheel, loose: 0.2 },
      ...armParts({ side: 'A', mark: '2', on: 'body2', at: [-2, -108], upper: upperOf('turquoise', 42), fore: foreOf('turquoise', skin2, 40), elbow: 42, wrist: 40, skin: skin2, hand: 0.46 }),
      ...armParts({ side: 'B', at: [10, -72], upper: upperOf(gown, 32), fore: foreOf(gown, skin, 32), elbow: 32, wrist: 32, skin, hand: 0.44 }),
      { id: 'legB', at: [-70, -44], turn: -4, art: legOf('bone', 'rose', 44) },
      { id: 'legA', at: [-94, -44], turn: 3, art: legOf('bone', 'rose', 44) },
      { id: 'body', at: [-84, -72], art: robe },
      { id: 'bottle', on: 'body', at: [-24, -14], art: bottle, hang: true, loose: 0.7, turn: 10 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [6, -94], art: head },
      { id: 'jaw', on: 'head', at: [-2, -4], art: jaw },
      { id: 'brow', on: 'head', at: [13, -59], art: { d: loop('-13,4! -4,-5 7,-6 16,0! 5,0 -4,1'), dye: hair, ink: 2.2 } },
      { id: 'bun', role: 'hair', on: 'head', at: [0, 0], art: bun, loose: 0.2 },
      ...armParts({ side: 'A', at: [-12, -72], upper: upperOf(gown, 34), fore: foreOf(gown, skin, 34), elbow: 34, wrist: 34, skin, hand: 0.44 }),
    ],
    moods: {
      curious: { turn: { stand3: 0, head: 2, body2: 8, head2: 16, brow2: -12, armA: -26, foreA: -62, ...shush, armA2: -84, foreA2: -42, armB2: 0, foreB2: -40 }, move: { lid2: [0, 10] }, show: { handA: 'grip', handB: 'point', handA2: 'cover', jaw2: 'open' }, lid: 0.46, under: 0.1 },
      tempted: { turn: { stand3: 0, body: 8, head: 3, body2: 9, head2: 2, armA: -26, foreA: -62, armB: -40, foreB: -74, armA2: -86, foreA2: -40, armB2: -66, foreB2: -54 }, show: { handA: 'grip', handA2: 'cover', handB: 'open', handB2: 'open' }, lid: 0.32, under: 0.1 },
      offended: { turn: { stand3: 0, body: -2, head: -4, body2: 0, head2: -2, armA: -26, foreA: -62, ...shush, armA2: -80, foreA2: -34, ...shush2 }, show: { handA: 'grip', handB: 'point', handA2: 'cover', handB2: 'point' }, lid: 0.4 },
      shocked: { turn: { stand: -2, stand2: -3, stand3: 0, baby: 12, roof: 10, mobile: -30, hair: -4, body: -5, body2: -4, armA: 10, foreA: -150, armB: -96, foreB: -30, armA2: 4, foreA2: -152, armB2: -152, foreB2: -10 }, move: { baby: [0, -30] }, show: { baby: 'awake', handA2: 'cover' } },
      leaving: { turn: { stand: -5, stand3: 0, body: 4, head: 6, body2: 7, head2: 4, legA: 14, legB: -14, legA2: 12, legB2: -16, armA: -30, foreA: -58, ...shush, armA2: -84, foreA2: -40, armB2: -84, foreB2: -40 }, show: { handA: 'grip', handB: 'point', handA2: 'cover', handB2: 'away' }, lid: 0.42 },
      delighted: { turn: { stand3: 0, body: 2, head: -4, body2: 5, head2: 8, armA: -26, foreA: -62, armB: -20, foreB: -128, handB: -8, armA2: -82, foreA2: -42, armB2: -40, foreB2: -80 }, show: { handA: 'grip', handB: 'heart', handA2: 'cover', handB2: 'heart', jaw: 'smile', jaw2: 'smile' }, lid: 0.55, under: 0.3 },
    },
    acts: {
      /** Something moved in there. Nobody breathe. Rock, rock, rock. */
      own: {
        length: 2,
        beats: [
          { at: 0, pose: { turn: { baby: 14 }, move: { baby: [0, -16] }, show: { baby: 'stirring' } }, push: { baby: 160, mobile: 200 } },
          { at: 0.2, pose: { turn: { stand3: 0, baby: 6, ...shush, ...shush2, head: -4, head2: -4 }, move: { baby: [0, -16], lid2: [0, 0] }, show: { baby: 'stirring', handB: 'point', handB2: 'point', jaw: 'flat', jaw2: 'flat' }, lid: 0, pupil: 0.6, look: [1, 0.4] } },
          ...[0.7, 1.05, 1.4].map((at, i) => ({
            at, push: { pram: i % 2 ? 60 : -60, mobile: 200 },
            pose: { turn: { stand3: i % 2 ? 2.4 : -2.4, baby: -10, ...shush, ...shush2 }, move: { baby: [0, -10 + i * 5] as const, lid2: [0, 0] as const }, show: { baby: i ? 'asleep' : 'stirring', handB: 'point', handB2: 'point', jaw2: 'flat' }, lid: 0.1 + i * 0.15, look: [1, 0.4] as const },
          })),
        ],
      },
    },
  }
})()

// ---- The Storyteller: once there was a beard

const story = ((): FigureDef => {
  const skin: Dye = 'skin5'
  const hair: Dye = ['#d9874c', '#8f4526']
  const robe: Dye = 'turquoise'
  const eye: Eye = { shape: loop('-17,2! -10,-12 4,-14 18,-2! 11,10 -7,12'), at: [12, -52], lid: ['#6f3c28', '#5a2d20'], pupil: 7.8 }

  const head: Sheet[] = [
    {
      d: loop('-33,-56 -31,-84 -10,-100 14,-98 31,-84 35,-64 36,-53! 47,-50 60,-38 64,-24 54,-16 40,-20! 46,-10 40,0! 34,12 16,20 -14,20 -27,6 -35,-22'),
      dye: skin,
      span: [-100, 26],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(14, -21, 11, 8), dye: ['#a9503f', '#8a3c34'], ink: 0 }],
      lines: [
        { d: curve('55,-26 48,-32 43,-25'), w: 2.1 }, { d: curve('0,-36 11,-33 23,-37'), w: 1.8 }, { d: curve('4,-30 13,-28 21,-31'), w: 1.6 },
        { d: curve('-12,-52 -19,-55 -23,-61'), w: 1.7, taper: 'end' }, { d: curve('-12,-47 -20,-47 -25,-49'), w: 1.7, taper: 'end' },
      ],
    },
    // ears for other people’s stories
    { d: loop('-22,-56 -8,-66 4,-54 0,-38 -10,-24 -22,-26 -30,-40'), dye: skin, ink: 3.2, lines: [{ d: curve('-20,-43 -10,-56 -3,-47 -8,-34'), w: 1.8 }, { d: curve('-12,-42 -8,-46 -7,-39'), w: 1.5 }] },
  ]
  const jaw = jaws({ skin, span: [-94, 34], low: [[40, 22], [26, 28], [0, 26]] })
  const strands = (...ds: string[]): Ink[] => ds.map((d) => ({ d: curve(d), w: 1.7, taper: 'end' as const }))

  /** The beginning: birds. Below them the sea, below the sea a town. */
  const beard1: Sheet = {
    d: loop('-36,-32! -28,-14 -16,0 -2,7 12,7 27,0! 40,10 48,28 58,38 70,36 73,26 65,22 61,29! 58,16 72,9 85,18 85,36 72,50 55,52! 53,70 46,92! 36,76 24,104! 12,82 -4,106! -14,82 -32,96! -34,72 -48,76! -52,40 -50,-4'), dye: hair, span: [-32, 260],
    lines: strands('-38,-14 -38,20 -42,58', '-28,-8 -24,34 -28,74', '-10,12 -12,40 -8,84', '10,14 14,40 20,84', '28,10 36,40 42,72'),
    rows: [{ d: curve('-43,-6 -45,20 -47,54'), gap: 9, r: 1.8, shape: 'slit', turn: 60 }, { d: curve('32,6 44,32 62,44 78,36'), gap: 9, r: 1.8, shape: 'slit', turn: 60 }],
  }
  const beard2: Sheet[] = [{
    d: loop('-46,-24! 48,-24! 60,10 66,36 78,52 94,52 100,40 90,33 84,42! 82,28 98,20 114,32 114,54 98,70 78,72 62,64! 46,60 36,88! 20,68 2,94! -14,70 -32,88! -40,66 -58,72! -60,40 -56,8'), dye: hair, span: [-102, 190],
    lines: strands('-50,-4 -48,24 -54,54', '52,-6 54,24 52,54', '-34,46 -20,54 -6,48 8,54 24,47 40,52', '-30,58 -14,64 2,58 18,64 34,58'),
    rows: [{ d: curve('-52,-6 -54,24 -56,56'), gap: 9, r: 1.8, shape: 'slit', turn: 60 }, { d: curve('53,-8 62,28 80,60 98,60 108,44'), gap: 9, r: 1.8, shape: 'slit', turn: 60 }],
    holes: [{ x: 34, y: 4, r: 3.4, shape: 'star' }, { x: -38, y: 14, r: 2.8, shape: 'star' }],
  }]
  const slit = (x: number, y: number): Sheet => ({ d: loop(`${x - 2},${y + 4}! ${x - 2},${y - 2} ${x},${y - 5}! ${x + 2},${y - 2} ${x + 2},${y + 4}!`), dye: hair, ink: 1 })
  const tower = (x: number, w: number, h: number): Sheet[] => [
    { d: loop(`${x - w},42! ${x - w},${42 - h}! ${x - w - 4},${40 - h}! ${x},${42 - h - w * 2.4}! ${x + w + 4},${40 - h}! ${x + w},${42 - h}! ${x + w},42!`), dye: lamp, ink: 2.2, edge: 0.1, lines: [{ d: `M${x - w},${43 - h}L${x + w},${43 - h}`, w: 1.4, taper: 'none' }] },
    slit(x, 52 - h), ...(h > 30 ? [slit(x, 68 - h)] : []),
  ]
  const beard3: Sheet[] = [
    {
      d: loop('-60,-8 -44,-28 -16,-36 18,-36 44,-28 58,-14 70,5 88,22 112,26 122,10 110,2 102,12! 100,-4 118,-10 136,4 138,28 120,46 90,50 60,48 0,52 -50,49 -84,50 -104,38 -104,18 -88,12 -80,22! -88,24 -84,34 -72,26 -64,4'), dye: hair, span: [-168, 124],
      lines: strands('-60,2 -58,24 -72,40', '66,6 82,30 108,37 126,26', '56,20 70,40 92,43', '-56,44 -80,43 -95,32'),
      rows: [{ d: curve('70,12 90,34 114,36 129,22'), gap: 9, r: 1.8, shape: 'slit', turn: 60 }],
    },
  ]
  const town: Sheet[] = [...tower(-46, 9, 18), ...tower(-23, 9, 34), ...tower(5, 14, 20), ...tower(32, 9, 40), ...tower(54, 8, 20)]
  const ship: Sheet[] = [
    { d: loop('-2,-34! 12,-22 13,-6 6,3! -2,2!'), dye: lamp, ink: 2.4, edge: 0.1 }, { d: loop('-5,-28! -8,-12 -20,1! -5,3!'), dye: lamp, ink: 2.4, edge: 0.1 },
    { d: limb([[-3, 10, 1.6], [-3, -36, 1.4]]), dye: hair, ink: 1.4 }, { d: loop('-2,-42! 9,-38 -2,-34!'), dye: 'madder', ink: 1.8 },
    { d: loop('-28,6! 0,10 29,4! 20,21 14,24! -16,24! -22,18'), dye: lamp, ink: 2.6, edge: 0.1, lines: [{ d: curve('-24,13 0,16 24,11'), w: 1.4 }], patches: [-10, 0, 10].map((x) => ({ d: oval(x, 19, 1.8), dye: hair, ink: 0 })) },
  ]
  const gull = {
    up: { d: loop('0,8! -8,-5 -25,-12! -11,-17 0,-5! 12,-17 26,-11! 10,-5'), dye: lamp, ink: 2.2, edge: 0.1 } satisfies Sheet,
    down: { d: loop('0,-8! -10,-7 -23,9! -12,4 0,5! 12,4 24,9! 11,-7'), dye: lamp, ink: 2.2, edge: 0.1 } satisfies Sheet,
  }
  const whiskers: Sheet = {
    d: loop('-30,14! -14,8 -6,-4 8,-9 22,-2! 30,-6 40,2 50,14 64,14! 54,24 38,20 26,9! 10,16 -8,20 -20,26!'), dye: hair, ink: 3.2,
    lines: strands('16,0 2,2 -14,12', '28,2 40,12 52,17'),
  }
  const eyebrow: Sheet = { d: loop('-24,14! -20,-2 -6,-11 10,-10 24,-4 38,-10! 34,4 20,7 4,3 -8,6 -16,12'), dye: hair, ink: 2.8, lines: strands('22,1 6,-4 -10,1') }

  /** The book itself. He knows it by heart, so it may sit up there and listen. It shuts when he is cross. */
  const cover: Dye = ['#e03c56', '#8f1236']
  const leaves = (d: string): Sheet => ({ d: loop(d), dye: ['#fff6de', '#ecca8e'], ink: 2.6 })
  const book = {
    closed: [
      leaves('-50,10! -4,-32! 0,-30! 4,-32! 46,10! 30,14 14,-2 0,-14! -14,-2 -30,14'),
      { d: loop('-62,8! -34,-14 -8,-46! 0,-50 8,-46! 34,-14 58,8! 46,14! 26,-4 2,-34! -2,-34! -28,-4 -50,14!'), dye: cover, ink: 3.6, rows: [{ d: curve('-52,7 -28,-14 -4,-41'), gap: 8, r: 1.9 }, { d: curve('4,-41 28,-14 48,7'), gap: 8, r: 1.9 }] },
      { d: loop('10,-4! 18,-4! 21,24! 15,18! 10,26!'), dye: 'saffron', ink: 2.4 },
    ] satisfies Sheet[],
    open: [
      leaves('-58,-34! -30,-34 -4,-6! 0,-4! 4,-6! 28,-36 56,-38! 34,-20 10,2 0,8! -10,2 -34,-18'),
      leaves('-46,-52! -22,-46 0,-6! 20,-50 44,-56! 26,-28 0,4! -26,-26'),
      { d: loop('-72,-24! -44,-20 -10,0! 0,4 10,0! 42,-24 70,-28! 60,-14! 38,-8 10,14! 0,18 -10,14! -40,-4 -62,-12!'), dye: cover, ink: 3.6, rows: [{ d: curve('-60,-18 -34,-10 -6,8'), gap: 8, r: 1.9 }, { d: curve('6,8 34,-12 58,-21'), gap: 8, r: 1.9 }] },
    ] satisfies Sheet[],
  }

  const gown: Sheet[] = [{
    d: loop('4,-124! -20,-118 -46,-96 -58,-60 -62,-10 -78,56! -58,64 -36,58! -8,66 24,60! 52,58! 48,0 44,-70 34,-106 18,-122!'), dye: robe,
    lines: [{ d: curve('-52,58 -48,20 -50,-14'), w: 1.9, taper: 'end' }, { d: curve('-32,58 -32,30 -38,8'), w: 1.8, taper: 'end' }, { d: curve('-40,-90 -44,-60 -40,-34'), w: 1.8 }],
    rows: [{ d: curve('-70,49 -36,48 0,54'), gap: 10, r: 2.8, shape: ['moon', 'round'] }, { d: curve('-50,-80 -56,-40 -60,0 -68,38'), gap: 11, r: 2.2, shape: 'drop' }],
  }]
  const upper: Sheet = { d: limb([[0, -4, 17], [-3, 18, 18], [0, 44, 17]], 'round', 'flat'), dye: ['#33b6bf', '#0f6a84'], lines: [{ d: curve('-15,34 -6,26 2,30'), w: 1.8 }], rows: [{ d: curve('-12,4 0,9 12,4'), gap: 7, r: 1.8 }] }
  /** Sleeves with room for a pause. */
  const fore: Sheet[] = [
    { d: limb([[0, 4, 9], [1, 24, 9], [0, 44, 7]]), dye: skin },
    { d: loop('-15,-13 13,-14 19,4 28,32! 14,28 2,36 -14,32 -32,44! -26,14'), dye: ['#33b6bf', '#0f6a84'], rows: [{ d: curve('-24,34 -12,25 2,28 20,24'), gap: 7.4, r: 1.9, shape: 'drop' }], lines: [{ d: curve('-12,2 -10,12 -16,24'), w: 1.7 }] },
  ]
  const shoe: Sheet[] = [
    { d: loop('-12,-16! 10,-16! 14,-6 30,-4 42,4 45,14! -14,14! -16,0'), dye: 'madder', ink: 3.6, lines: [{ d: curve('12,-6 20,2 34,2'), w: 1.7 }] },
  ]

  return {
    id: 'story',
    name: 'The Storyteller',
    tall: 340,
    breath: [0.22, 1.5],
    parts: [
      ...armParts({ side: 'B', at: [22, -98], upper, fore, elbow: 42, wrist: 42, skin, hand: 0.54 }),
      { id: 'footB', role: 'legB', at: [20, -14], art: shoe },
      { id: 'footA', role: 'legA', at: [-28, -14], art: shoe },
      { id: 'body', at: [0, -78], art: gown },
      { id: 'beard3', role: 'beardC', on: 'beard2', at: [2, 66], art: beard3, hang: true, loose: 0.76 },
      { id: 'beard2', role: 'beardB', on: 'beard1', at: [2, 70], art: beard2, hang: true, loose: 0.74 },
      { id: 'beard1', role: 'beardA', on: 'head', at: [10, 4], art: beard1, hang: true, loose: 0.6 },
      { id: 'town', on: 'beard3', at: [0, 0], art: town, loose: 0 },
      { id: 'ship', on: 'beard2', at: [4, 20], art: placed(ship, { size: 1.12 }), loose: 0.7 },
      { id: 'gull1', role: 'gullA', on: 'beard1', at: [-26, 42], turn: -8, art: gull, loose: 0.5 },
      { id: 'gull2', role: 'gullB', on: 'beard1', at: [30, 40], turn: 10, art: gull, show: 'down', loose: 0.5 },
      { id: 'gull3', role: 'gullA', on: 'beard1', at: [-32, 68], turn: -4, art: gull, loose: 0.5 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [8, -126], art: head },
      { id: 'jaw', on: 'head', at: [-2, -8], art: jaw },
      { id: 'whiskers', on: 'head', at: [30, -8], art: whiskers, loose: 0.6 },
      { id: 'brow', on: 'head', at: [15, -74], art: eyebrow },
      { id: 'book', role: 'hat', on: 'head', at: [-2, -90], turn: -4, art: book, show: 'open', loose: 0.4 },
      ...armParts({ side: 'A', at: [-26, -94], upper, fore, elbow: 42, wrist: 42, skin, hand: 0.54 }),
    ],
    moods: {
      curious: { turn: { stand: 0, body: 1, head: 2, beardA: -4, beardB: -2, armA: 44, foreA: -26, armB: -104, foreB: -34, handB: 6 }, show: { handA: 'open', handB: 'open' } },
      tempted: { turn: { body: 6, head: 6, beardA: -8, beardB: -4, ship: -8, armA: 34, foreA: -124, armB: -66, foreB: -34, handB: 14 }, move: { ship: [6, -2] }, show: { handA: 'heart', handB: 'open' } },
      offended: { turn: { stand: -1, body: -6, head: -8, beardA: 8, beardB: 4, ship: 16, armA: 58, foreA: -96, armB: -76, foreB: -78, handB: 0 }, move: { ship: [-4, 8] }, show: { book: 'closed', handA: 'fist', handB: 'stop' } },
      shocked: { turn: { stand: -3, body: -8, head: -6, hat: -10, beardA: -30, beardB: -22, beardC: -10, ship: -34, armA: 48, foreA: -40, armB: -134, foreB: -26, gullA: 30, gullB: -30 }, move: { hat: [0, -16], ship: [8, -8], gull1: [-6, -10], gull2: [8, -8] }, show: { gullA: 'down' } },
      leaving: { turn: { stand: -5, body: -4, head: 8, beardA: 14, beardB: 10, beardC: 4, ship: 6, armA: 34, foreA: -30, armB: -86, foreB: -24 }, move: { ship: [-12, 2] }, show: { book: 'closed', handA: 'open', handB: 'away' } },
      delighted: { turn: { stand: 0, body: -3, head: -8, beardA: -14, beardB: 8, beardC: -4, ship: -12, armA: 70, foreA: -36, armB: -130, foreB: -24 }, move: { ship: [8, -6], gull2: [6, -6] }, show: { handA: 'open', handB: 'spread' } },
    },
    acts: {
      /** And then. And then! The beard has heard it before and joins in. */
      own: {
        length: 2.2,
        beats: [0, 0.36, 0.72, 1.08, 1.44].map((at, i) => {
          const s = i % 2 ? 1 : -1
          return {
            at, push: { beardA: 130 * s, beardB: -210 * s, beardC: 120 * s, ship: 160 * s, hat: 60 * s },
            pose: {
              turn: { head: i % 2 ? -5 : 4, beardA: 9 * s, beardB: -13 * s, beardC: 8 * s, ship: 14 * s, armA: 56 + 8 * s, foreA: -36, armB: -94 - i * 6, foreB: -30, handB: 10 * s },
              move: { ship: [-16 + i * 8, i % 2 ? 0 : -5] as const, gull1: [-3 + i * 2, -i * 2] as const, gull2: [i * 2, -i * 3] as const, gull3: [i * 2, -i] as const },
              show: { gullA: i % 2 ? 'up' : 'down', gullB: i % 2 ? 'down' : 'up', handA: 'open', handB: i > 2 ? 'spread' : 'pinch', jaw: i % 2 ? 'smile' : 'open' },
              lid: 0.1, look: [0.8, -0.5 + i * 0.2] as const,
            },
          }
        }),
      },
    },
  }
})()

// ---- The Man Waiting for His Wife: any minute now
//
// The flower wilts with his mood. To let it sink a little with every string as well, `rig.strike` a pose that turns `stem`
// (0 upright, 120 hanging) and `bloom`.

const waiting = ((): FigureDef => {
  const skin: Dye = 'skin2'
  const own: Dye = 'leaf'
  const hers: Dye = 'violet'
  const fur: Dye = ['#fff3dc', '#e2bf8c']
  const hair: Dye = ['#6a4450', '#3a2230']
  const eye: Eye = { shape: loop('-16,-2! -7,-13 7,-12 17,2! 8,11 -8,10'), at: [12, -52], lid: ['#dd9560', '#c97e50'], pupil: 8.4 }

  const head: Sheet[] = [
    {
      d: loop('-28,-60 -26,-90 -8,-104 14,-102 28,-88 32,-68 33,-56! 43,-52 54,-36 58,-16 50,-8 41,-14 38,-26! 42,-12 38,-2! 38,14 20,28 -10,28 -28,12 -36,-18'),
      dye: skin,
      span: [-104, 32],
      cuts: [eyeCut(eye)],
      patches: [{ d: loop('0,-38 12,-36 26,-40! 24,-30 12,-26 1,-29'), dye: ['#c47f74', '#b06a62'], ink: 0 }, { d: oval(12, -14, 9, 8), dye: ['#f0907c', '#e0746a'], ink: 0 }],
      lines: [
        { d: curve('52,-16 46,-22 42,-17'), w: 2.1 }, { d: curve('-2,-38 12,-34 27,-41'), w: 1.9 }, { d: curve('1,-30 12,-26 25,-32'), w: 1.7 },
        { d: curve('34,-22 27,-10 27,2'), w: 1.8 }, { d: curve('6,-88 16,-86 24,-80'), w: 1.7 }, { d: curve('8,-81 17,-79 25,-73'), w: 1.7 },
      ],
    },
    // combed for the occasion, some hours ago
    { d: loop('30,-78! 26,-98 8,-110 -14,-108 -32,-92 -38,-66 -36,-38 -30,-24! -24,-30 -20,-52 -22,-68 -8,-86 12,-92 24,-86'), dye: hair, ink: 3.4, lines: [{ d: curve('22,-92 0,-98 -20,-82 -29,-56'), w: 1.7 }], rows: [{ d: curve('20,-98 -4,-102 -24,-88 -33,-62 -32,-36'), gap: 8, r: [1.3, 2, 1.3], shape: 'slit', turn: 50 }] },
    { d: loop('-26,-52 -14,-60 -3,-51 -6,-36 -14,-24 -25,-26 -32,-39'), dye: skin, ink: 3.2, lines: [{ d: curve('-24,-41 -15,-52 -9,-44 -13,-33'), w: 1.8 }] },
  ]
  const jaw = jaws({ skin, span: [-98, 40], low: [[38, 26], [30, 36], [8, 38], [-4, 32]] })

  /** His own coat. It was his best one this morning too. */
  const coat: Sheet[] = [
    { d: loop('10,-110! 26,-108! 36,-70 36,-40! 10,-40!'), dye: 'bone', ink: 3 },
    { d: loop('24,-108! 32,-104! 38,-74 32,-58! 24,-74'), dye: 'rose', ink: 2.4, holes: [{ x: 31, y: -84, r: 2, shape: 'diamond' }, { x: 32, y: -72, r: 2, shape: 'diamond' }] },
    {
      d: loop('8,-112! -14,-110 -38,-92 -46,-62 -42,-28 -46,10 -52,40! -26,48 0,44 26,48 42,40! 38,4 42,-30 34,-62 20,-92 14,-112!'), dye: own,
      lines: [{ d: curve('36,-54 28,-30 28,4 32,42'), w: 2 }, { d: curve('-36,42 -32,18 -34,-4'), w: 1.8, taper: 'end' }, { d: curve('0,42 2,22 -2,4'), w: 1.8, taper: 'end' }],
      rows: [{ d: curve('-46,34 -24,40 2,37 38,35'), gap: 9, r: 2.2, shape: 'diamond' }, { d: curve('34,-44 34,-16 35,8'), gap: 17, r: 3 }],
    },
    { d: loop('4,-14! 28,-18! 30,-6! 6,-2!'), dye: ['#46a04f', '#1d683c'], ink: 2.8, rows: [{ d: 'M9,-9L26,-12', gap: 6, r: 1.3 }] },
  ]
  /** Hers. She will only be a moment. */
  const cape: Sheet[] = [
    {
      d: loop('-4,-112! -28,-108 -50,-88 -60,-50 -62,-6 -72,30! -52,38 -30,30! -26,-10 -20,-50 -4,-84 14,-100!'), dye: hers,
      lines: [{ d: curve('-52,30 -48,-4 -46,-34'), w: 1.9, taper: 'end' }, { d: curve('-34,-92 -44,-64 -44,-44'), w: 1.8, taper: 'end' }],
      rows: [{ d: curve('-38,-88 -52,-52 -54,-10 -60,20'), gap: 11, r: 3, shape: ['star', 'round'] }],
    },
    { d: loop('-74,24! -66,20 -60,27 -52,24 -44,30 -36,24 -26,28! -24,40 -32,46 -40,42 -48,48 -56,42 -64,44 -72,38!'), dye: fur, ink: 2.8 },
  ]
  const collar: Sheet = {
    d: loop('-46,-92! -42,-108 -28,-110 -20,-122 -4,-118 8,-122 18,-114 30,-112 32,-100! 22,-98 16,-90 2,-94 -8,-88 -20,-90 -28,-80 -40,-82'), dye: fur, ink: 3.2,
    lines: [curve('-34,-98 -28,-94 -30,-88'), curve('-14,-108 -8,-102 -12,-96'), curve('8,-110 12,-104 8,-99')].map((d) => ({ d, w: 1.6 })),
  }
  /** An empty sleeve, which is no substitute. */
  const sleeve: Sheet[] = [
    { d: limb([[0, -4, 13], [-2, 26, 12], [4, 58, 11]], 'round', 'flat'), dye: hers, lines: [{ d: curve('-10,34 -3,28 4,32'), w: 1.7 }], rows: [{ d: curve('-2,2 -4,26 1,46'), gap: 11, r: 2.4, shape: ['star', 'round'] }] },
    { d: loop('-14,54! -6,49 4,52 13,49 23,54! 26,62 20,70! 13,74 6,69! -2,74 -9,69! -17,70 -18,61'), dye: fur, ink: 2.8, lines: [{ d: curve('-6,56 -8,61 -5,65'), w: 1.4 }, { d: curve('5,57 7,62 4,66'), w: 1.4 }, { d: curve('15,56 14,61 17,65'), w: 1.4 }] },
  ]

  const upper: Sheet = { d: limb([[0, -4, 15], [-2, 18, 14.5], [0, 44, 12]], 'round', 'flat'), dye: ['#5bbd62', '#227a48'], lines: [{ d: curve('-12,34 -4,28 3,32'), w: 1.8 }] }
  const foreWith = (more: Sheet[]): Sheet[] => [
    { d: limb([[0, 22, 8.4], [0, 54, 7]]), dye: skin }, ...more,
    { d: loop('-12,-10 12,-10 13,6 15,24! 0,28 -15,24! -13,6'), dye: ['#5bbd62', '#227a48'], ink: 3.6, rows: [{ d: curve('-10,18 0,21 10,18'), gap: 6, r: 1.4 }] },
  ]
  /** He knows what time it is. He looks anyway. */
  const watch: Sheet[] = [
    { d: limb([[-9, 36, 3.4], [9, 36, 3.4]]), dye: 'madder', ink: 2.2 },
    { d: oval(0, 36, 10.5), dye: ['#ffd04a', '#cf7f10'], ink: 2.6 }, { d: oval(0, 36, 7.2), dye: lamp, ink: 1.2, edge: 0, lines: [{ d: 'M0,36L0,30.5', w: 1.5, taper: 'none' }, { d: 'M0,36L4,38', w: 1.5, taper: 'none' }] },
  ]
  const leg: Sheet[] = [
    { d: loop('-10,58! 8,58! 13,66 28,67 40,74 43,82! -12,82! -14,70'), dye: 'walnut', ink: 3.6, lines: [{ d: curve('9,66 17,72 29,71'), w: 1.7 }], rows: [{ d: curve('10,77 24,76 36,78'), gap: 6, r: 1.1 }] },
    { d: loop('-15,-14! 15,-14! 15,16 13,42 16,64! 0,67 -16,64! -14,36 -17,10'), dye: hair, lines: [{ d: curve('-12,58 -4,52 3,56'), w: 1.8, colour: '#a98090' }] },
  ]

  // six bags, none of them his
  const loops = (w: number, h: number, dye: Dye): Sheet[] => [{ d: limb([[-w, h, 2], [-w * 0.8, h * 0.3, 2], [0, 0, 2], [w * 0.8, h * 0.3, 2], [w, h, 2]]), dye, ink: 2.2 }]
  const paperBag: Sheet[] = [
    { d: loop('-8,34! -2,14 6,12 10,30!'), dye: 'turquoise', ink: 2.4 }, ...loops(11, 32, 'madder'),
    { d: loop('-24,30! -8,27 8,30 24,28! 27,78! 0,81 -26,78!'), dye: fur, patches: [-18, -4, 10].map((x) => ({ d: poly(`${x},20 ${x + 7},20 ${x + 8},90 ${x},90`), dye: 'rose' as const, ink: 1.2 })), rows: [{ d: curve('-19,35 0,33 19,34'), gap: 7, r: 1.3 }] },
  ]
  /** Both hands were full. */
  const hatBox: Sheet[] = [
    { d: loop('-30,-40! 32,-40! 31,4! 0,9 -29,4!'), dye: 'indigo', rows: [{ d: curve('-22,-8 0,-4 24,-8'), gap: 11, r: 3.4, shape: ['star', 'round'] }] },
    { d: loop('-6,-44! 8,-44! 8,10! -6,10!'), dye: 'saffron', ink: 2.4 },
    { d: loop('-35,-52! 0,-56 37,-52! 36,-36! 0,-32 -34,-36!'), dye: ['#6a76e0', '#343a94'], ink: 3.4, rows: [{ d: curve('-28,-43 0,-40 30,-43'), gap: 8, r: 1.8 }] },
    { d: loop('1,-54! -10,-72 -26,-74 -28,-60 -14,-53! -20,-44! -8,-46 1,-54! 12,-46 24,-42! 17,-53! 30,-58 30,-74 13,-73'), dye: 'saffron', ink: 3, lines: [{ d: curve('-2,-56 -12,-64 -20,-65'), w: 1.6 }, { d: curve('4,-56 14,-64 23,-65'), w: 1.6 }] },
  ]
  const lemons: Sheet[] = [
    ...loops(9, 24, 'bone'),
    ...([[0, 36], [-10, 48], [10, 47], [0, 58], [-12, 65], [11, 65], [0, 73]] as const).map(([x, y], i): Sheet => ({ d: loop(`${x - 11},${y}! ${x - 5},${y - 8} ${x + 5},${y - 8} ${x + 11},${y}! ${x + 5},${y + 8} ${x - 5},${y + 8}`), dye: i % 2 ? 'saffron' : ['#ffe25e', '#f0aa20'], ink: 2.2 })),
    ...[[[-8, 24], [-25, 52], [-6, 85]], [[-3, 24], [2, 52], [-3, 85]], [[8, 24], [25, 52], [4, 85]], [[-20, 40], [0, 50], [20, 40]], [[-23, 58], [0, 68], [23, 58]]].map((bone): Sheet => ({ d: limb(bone.map(([x, y]) => [x!, y!, 1.3])), dye: 'bone', ink: 1.6 })),
  ]
  const carpetBag: Sheet[] = [
    ...loops(15, 22, 'walnut'),
    { d: loop('-34,24! 0,18 34,24! 42,46 38,66! 0,70 -38,66! -42,46'), dye: 'madder', patches: [{ d: poly('0,28 18,46 0,64 -18,46'), dye: 'saffron', ink: 1.8 }, { d: poly('0,36 10,46 0,56 -10,46'), dye: 'turquoise', ink: 1.6 }], rows: [{ d: curve('-28,30 0,25 28,30'), gap: 8, r: 1.7 }], holes: [{ x: -27, y: 48, r: 4, shape: 'diamond' }, { x: 27, y: 48, r: 4, shape: 'diamond' }] },
    { d: loop('-35,20! 0,14 35,20! 35,27! 0,22 -35,27!'), dye: ['#ffd04a', '#cf7f10'], ink: 2.4 },
  ]
  const tiny: Sheet[] = [
    ...loops(5, 14, 'rose'), { d: loop('-10,14! 10,14! 12,36! -12,36!'), dye: 'turquoise', ink: 2.8, holes: [{ x: 0, y: 25, r: 5, shape: 'diamond' }] },
  ]
  /** For the way home, which was two hours ago. */
  const bread: Sheet[] = [
    ...[[-9, -10], [3, 6]].map(([x, a]): Sheet => ({ d: moved(limb([[0, 40, 7], [0, 0, 8], [0, -34, 5]]), { x: x!, y: 10, turn: a! }), dye: ['#f3b04e', '#b8651f'], ink: 2.8, rows: [{ d: moved('M0,-22L0,8', { x: x!, y: 10, turn: a! }), gap: 9, r: 2.4, shape: 'slit', turn: 40 }] })),
    ...loops(13, 28, 'leaf'), { d: loop('-20,26! 0,23 20,26! 23,70! 0,74 -22,70!'), dye: ['#ffe7b8', '#dba963'], patches: [{ d: loop('-9,42 0,36 9,42 9,52 0,58 -9,52'), dye: 'leaf', ink: 1.6 }] },
  ]

  const stem: Sheet[] = [
    { d: limb([[0, 14, 2.6], [1, -14, 2.8], [0, -44, 2.4]]), dye: ['#6fcf6a', '#2c8848'], ink: 2.4 },
    { d: loop('1,-14! 12,-28 26,-26! 20,-12 8,-8'), dye: ['#6fcf6a', '#2c8848'], ink: 2.4, lines: [{ d: curve('3,-14 12,-19 22,-23'), w: 1.3 }] },
  ]
  const petal = (turn: number, dye: Dye, size = 1): Sheet => ({ d: moved(loop('0,2! -11,-8 -9,-23 0,-27 9,-23 11,-8'), { turn, size, y: -14 }), dye, ink: 2.4 })
  const bright: Dye = ['#ff94b2', '#d9487c'], dim: Dye = ['#e58aa0', '#a8456c']
  const bloomOf = (turns: number[], dye: Dye, size: number): Sheet[] => [
    { d: limb([[0, 6, 2.4], [0, -12, 3]]), dye: ['#6fcf6a', '#2c8848'], ink: 2.4 }, ...turns.map((t) => petal(t, dye, size)),
    { d: oval(0, -14, 7.4), dye: 'saffron', ink: 2.4, holes: [{ x: 2, y: -16, r: 2 }] },
  ]
  const bloom = { fresh: bloomOf([-150, 150, -90, 90, -36, 36], bright, 1.1), tired: bloomOf([-130, 134, -72, 66, -20, 20], dim, 0.86), bare: bloomOf([-104, 40], dim, 0.86) }
  const petals: Sheet[] = ([[-14, -34, 40], [18, -46, -30], [30, -14, 100], [-30, -4, -80]] as const).map(([x, y, turn]) => ({ d: moved(loop('0,8! -9,0 -7,-11 0,-14 7,-11 9,0'), { x, y, turn }), dye: bright, ink: 2.2 }))

  return {
    id: 'waiting',
    name: 'The Man Waiting for His Wife',
    tall: 330,
    breath: [0.2, 1.8],
    parts: [
      { id: 'cape', on: 'body', at: [0, 0], art: cape, loose: 0.1 },
      { id: 'bagF', on: 'foreB', at: [2, 0], art: placed(bread, { size: 0.92 }), hang: true, loose: 0.74, turn: -3 },
      { id: 'bagE', on: 'foreB', at: [0, 42], art: placed(lemons, { size: 0.86 }), hang: true, loose: 0.8, turn: 2 },
      { id: 'petals', on: 'bloom', at: [0, -14], art: { fly: petals }, show: '', hang: true, loose: 0.3 },
      { id: 'bloom', on: 'stem2', at: [0, -40], art: bloom, loose: 0.7 },
      { id: 'stem2', role: 'stem', on: 'stem1', at: [0, -42], art: { d: limb([[0, 2, 2.6], [1, -18, 2.6], [0, -42, 2.4]]), dye: ['#6fcf6a', '#2c8848'], ink: 2.4 }, loose: 0.7 },
      { id: 'stem1', role: 'stalk', on: 'handB', at: [0, 20], art: stem, hang: true, loose: 0.4 },
      ...armParts({ side: 'B', at: [16, -92], upper, fore: foreWith([]), elbow: 42, wrist: 52, skin, hand: 0.5 }),
      { id: 'bagD', on: 'handB', at: [4, 27], art: tiny, hang: true, loose: 0.86, turn: -4 },
      { id: 'legB', at: [14, -82], turn: -3, art: leg },
      { id: 'legA', at: [-14, -82], turn: 4, art: leg },
      { id: 'body', at: [0, -88], art: coat },
      { id: 'collar', on: 'body', at: [0, 0], art: collar, loose: 0 },
      { id: 'sleeve', on: 'body', at: [18, -92], art: sleeve, hang: true, loose: 0.8, turn: 4 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [12, -122], art: head },
      { id: 'jaw', on: 'head', at: [-2, 0], art: jaw },
      { id: 'brow', on: 'head', at: [14, -76], art: { d: loop('-18,8! -8,-2 6,-8 18,-10! 10,-1 -4,5'), dye: hair, ink: 2.4 } },
      { id: 'bagA', role: 'hat', on: 'head', at: [-2, -100], turn: -5, art: hatBox, loose: 0.5 },
      { id: 'bagB', on: 'handA', at: [-14, 19], art: placed(carpetBag, { size: 0.9 }), hang: true, loose: 0.64 },
      { id: 'bagC', on: 'handA', at: [12, 19], art: placed(paperBag, { size: 0.92 }), hang: true, loose: 0.76, turn: -4 },
      ...armParts({ side: 'A', at: [-14, -90], upper, fore: foreWith(watch), elbow: 42, wrist: 52, skin, hand: 0.5 }),
    ],
    moods: {
      curious: { turn: { body: 4, head: 2, armA: 34, foreA: -30, armB: -48, foreB: -46, stalk: 6, stem: 8, bloom: 14 }, show: { handA: 'grip', handB: 'grip', bloom: 'fresh' } },
      tempted: { turn: { stand: 2, body: 8, head: 5, armA: 30, foreA: -30, armB: -54, foreB: -40, stalk: 12, stem: 38, bloom: 40 }, show: { handA: 'grip', handB: 'grip', bloom: 'fresh' } },
      offended: { turn: { stand: -2, body: -3, head: -6, armA: 40, foreA: -26, armB: -44, foreB: -60, stalk: 18, stem: 74, bloom: 66 }, show: { handA: 'grip', handB: 'grip', bloom: 'tired' } },
      shocked: { turn: { stand: -5, body: -7, head: -7, armA: 52, foreA: -30, armB: -84, foreB: -52, stalk: -6, stem: -4, bloom: 0, sleeve: 34 }, show: { handA: 'grip', handB: 'grip', bloom: 'bare', petals: 'fly' } },
      leaving: { turn: { stand: -6, body: 6, head: 14, brow: -20, legB: -14, armA: 26, foreA: -16, armB: -40, foreB: -42, stalk: 34, stem: 92, bloom: 40 }, show: { handA: 'grip', handB: 'grip', bloom: 'bare', jaw: 'frown' }, look: [0.8, 0.6] },
      delighted: { turn: { stand: 0, body: -4, head: -9, armA: 40, foreA: -34, armB: -90, foreB: -40, stalk: 0, stem: 2, bloom: 4, sleeve: -124 }, show: { handA: 'grip', handB: 'grip', bloom: 'fresh' } },
    },
    acts: {
      /** The clock. The door. The clock again, in case. */
      own: {
        length: 2.1,
        beats: [
          { at: 0, pose: { turn: { body: 3, head: 12, armA: -34, foreA: -98 }, show: { jaw: 'flat' }, lid: 0.1, look: [0.6, 0.9] }, push: { hat: 200, bagB: -160, bagC: 220, bagD: -300 } },
          { at: 0.7, pose: { turn: { body: -4, head: -12, armA: -20, foreA: -80 }, show: { jaw: 'flat' }, lid: 0, look: [-1, -0.3] } },
          { at: 1.2, pose: { turn: { body: 3, head: 12, armA: -34, foreA: -98 }, show: { jaw: 'frown' }, lid: 0.2, look: [0.6, 0.9] } },
          { at: 1.6, pose: { turn: { body: 6, head: 16, armA: 34, foreA: -24, armB: -34, foreB: -56, stalk: 10, stem: 104, bloom: 40 }, show: { jaw: 'frown' }, lid: 0.8, look: [0.5, 1] }, push: { hat: -260, bagB: 200, bagC: -240, bagD: 300 } },
        ],
      },
    },
  }
})()

export const figures: FigureDef[] = [painter, general, couple, couple2, parents, story, waiting]
