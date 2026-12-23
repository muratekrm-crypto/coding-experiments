import { placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts } from '../limbs.ts'
import { curve, flatten, limb, loop, moved, oval, placesAlong, poly } from '../path.ts'
import type { Art, Dye, FigureDef, Part, Pose, Sheet } from '../types.ts'

const teeth: Dye = ['#ffffff', '#ffeccb']
const throat: Dye = ['#74123a', '#3a0a1c']
const gold: Dye = ['#ffcf3a', '#dd8a10']

const ringOf = (x: number, y: number, r: number, hole: number): string => `${oval(x, y, r)}${oval(x, y, hole)}`

interface Mouth {
  skin: Dye
  /** Where the dye of the head starts and ends, so that the jaw matches. */
  span: [number, number]
  /** How far forward the lips are. */
  reach: number
  /** The underside of the chin, from the front to the back. */
  chin: [number, number][]
  /** Height of the mouth and depth of the hinge, 1 for a large head. */
  size?: number
}

/** The five usual jaws: a mouth line, a chin, and what is behind the lips. */
function jaws({ skin, span, reach, chin, size = 1 }: Mouth) {
  const fit = (spec: string) => loop(spec.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x: string, y: string) => `${((Number(x) * reach) / 34).toFixed(1)},${(Number(y) * size).toFixed(1)}`))
  const under = (drop: number) => chin.map(([x, y]) => `${(x * 34) / reach + drop * 0.2},${y / size + drop}`).join(' ')
  const ink = 4 * Math.sqrt(size)
  const jaw = (top: string, drop: number): Sheet => ({
    d: fit(`${top} ${under(drop)} -8,14 -14,5 -7,-3`),
    dye: skin, span, ink, edge: 0.3, melt: [[-8 * size, 6 * size, 12 * size], [size, -2 * size, 9 * size]],
  })
  return {
    flat: jaw('8,3 20,5 34,3! 37,8 32,12', 0),
    smile: jaw('4,-7! 16,4 34,1! 38,7 32,12', 0),
    frown: jaw('10,11! 20,3 33,4! 38,9 33,13', 1),
    grin: [{ d: fit('1,-10! 34,-7! 37,7 23,13 8,9'), dye: teeth, ink: 1.8, edge: 0.2 } satisfies Sheet, jaw('1,-9! 13,7 35,7! 39,12 33,16', 5)],
    open: [{ d: fit('5,-8! 34,-8! 38,13! 21,18 7,9'), dye: throat, ink: 2, patches: [{ d: oval((21 * reach) / 34, 14 * size, 10 * size, 6 * size), dye: 'rose', ink: 1.4 }] } satisfies Sheet, jaw('5,3! 19,14 36,11! 40,16 35,20', 9)],
  }
}

/** Handwriting without a single space, along the middle of a ribbon. */
function scrawl(bone: [number, number, number][]): string {
  const [run] = flatten(limbLine(bone), 2)
  return curve(placesAlong(run!, 1.9).slice(4, -3).map(({ x, y }, i) => {
    const a = i * 0.95, high = 4.4 + Math.sin(i * 0.37) * 2
    return `${(x + Math.cos(a) * 3.4).toFixed(1)},${(y + Math.sin(a) * high).toFixed(1)}`
  }).join(' '))
}
const limbLine = (bone: [number, number, number][]) => curve(bone.map(([x, y]) => `${x},${y}`).join(' '))

/** A hand that counts to three, hanging from the wrist like those of the library. */
function counting(skin: Dye, size: number): Record<'one' | 'two' | 'three', Sheet[]> {
  const span: [number, number] = [-40, 40]
  const finger = (y: number, long: boolean, i: number): Sheet => ({
    d: long ? limb([[30, y, 8.4], [62, y * 1.5, 8.8], [92, y * 1.9, 7]]) : limb([[30, y, 8], [50, y, 9.4], [58, y + 1, 9]]),
    dye: skin, span, ink: 3.4 / Math.sqrt(size) * 0.7, melt: [[30, y, 13]],
    ...(long && { lines: [{ d: `M${62 + i},${y * 1.5 - 6}L${61 + i},${y * 1.5 + 4}`, w: 2 }] }),
  })
  const hand = (count: number): Sheet[] => placed([
    { d: loop('-2,-16 18,-25 38,-27 52,-18 56,0 50,20 34,28 14,24 -2,16'), dye: skin, span, ink: 4.6 },
    ...[20, 7, -6, -19].map((y, i) => finger(y, 3 - i < count, i)),
    { d: limb([[10, 8, 11], [30, 16, 11], [48, 10, 9]]), dye: skin, span, ink: 4, melt: [[8, 8, 15]] },
  ], { size, turn: 90 })
  return { one: hand(1), two: hand(2), three: hand(3) }
}

// ---- The Ambassador and the Interpreter: a ship under full sail, and the pilot who knows where it is going

const envoy = ((): FigureDef => {
  const skin: Dye = 'skin1', hers: Dye = 'skin4'
  const canvas: Dye = ['#fff3d6', '#f0c489']
  const sash: Dye = ['#4d59cc', '#26276c']
  const sailcloth: Dye = ['#fff3dc', '#cfc3d6']
  const night: Dye = ['#4a2138', '#260f20']
  const green: Dye = ['#55b65a', '#1d6c3d']
  const eye: Eye = { shape: loop('-14,3! -7,-9 6,-11 15,0! 8,8 -7,8'), at: [14, -46], lid: ['#f0b288', '#dd9474'], pupil: 6.8 }
  const quick: Eye = { shape: loop('-9,2! -5,-8 4,-9 10,0! 5,7 -4,7'), at: [9, -26], lid: ['#9a5a3a', '#7e4631'], pupil: 5, on: 'head2', mark: '2' }

  // ---- he
  const head: Sheet[] = [{
    d: loop('-22,10! -30,-26 -28,-62 -10,-80 18,-80 31,-70 33,-54! 48,-58 84,-73! 72,-52 48,-33! 41,-31! 42,-22! 36,-8 14,4 2,14'),
    dye: skin,
    span: [-84, 24],
    cuts: [eyeCut(eye)],
    patches: [{ d: oval(12, -21, 9.6), dye: ['#ef8f7c', '#dd6f62'], ink: 0 }],
    rows: [{ d: oval(12, -21, 5.6), gap: 5.8, r: 1.3 }],
    lines: [{ d: curve('60,-43 56,-49 50,-43'), w: 1.8 }, { d: curve('-14,-44 -23,-48 -24,-34 -14,-28'), w: 2 }],
  }]
  const jaw = jaws({ skin, span: [-78, 30], reach: 38, chin: [[35, 18], [20, 24], [4, 20]] })
  /** Combed into the wind: a jib in front, a mizzen behind. */
  const lock = (d: string, w = 1.8) => ({ d: curve(d), w, taper: 'end' as const })
  const jib: Sheet[] = [
    {
      d: loop('-18,-62! -44,-108! -60,-92 -66,-62 -58,-34 -74,-16! -50,-18 -40,2! -26,-14 -17,-34!'), dye: sailcloth,
      lines: [lock('-44,-102 -54,-74 -46,-40 -54,-22'), lock('-40,-96 -40,-66 -34,-40 -38,-12')],
      rows: [{ d: curve('-49,-92 -50,-66 -42,-36'), gap: 8, r: [1.4, 2.4, 1.4] }],
    },
    {
      d: loop('-20,-58! -28,-86 -20,-114 0,-132! 26,-129 48,-114! 46,-108 66,-98! 58,-93 68,-80! 50,-74 34,-73! 14,-72 -4,-66 -14,-44!'), dye: sailcloth,
      lines: [lock('0,-126 -14,-96 -12,-66'), lock('2,-126 8,-98 4,-74'), lock('4,-127 30,-108 32,-80'), lock('6,-128 34,-112 48,-84'), lock('1,-126 -4,-100 -4,-72', 1.4)],
      rows: [{ d: curve('8,-120 40,-108 56,-88'), gap: 8, r: [1.6, 2.6, 1.6] }],
    },
  ]
  const hull: Sheet[] = [
    { d: limb([[-6, -140, 17], [-2, -184, 15]], 'flat', 'flat'), dye: skin },
    {
      d: loop('-24,12! -30,-14 -62,-40 -88,-80 -80,-124 -48,-152 -20,-162! 16,-164! 64,-158 104,-136 113,-106 90,-72 54,-40 31,-10 26,12!'),
      dye: canvas,
      lines: [
        { d: curve('8,-162 30,-138 36,-112'), w: 1.8 }, { d: curve('44,-160 72,-140 82,-110'), w: 1.8 }, { d: curve('-64,-86 -46,-50 -20,-14'), w: 1.8 }, { d: curve('-30,-66 -16,-36 -8,-8'), w: 1.8 },
      ],
      // reef points
      rows: [{ d: curve('10,-144 48,-138 88,-124'), gap: 12, r: 3, shape: 'slit', turn: 90 }],
    },
    // the sash catches more of the wind than he does
    {
      d: loop('-46,-162! -84,-126! -62,-82 -14,-44 32,-34! 74,-48 110,-86 126,-128! 84,-106 24,-110 -18,-142'),
      dye: sash,
      lines: [{ d: curve('-76,-122 -40,-78 18,-48 66,-60 108,-98'), w: 1.6 }, { d: curve('-46,-152 -18,-124 26,-98 80,-94 118,-116'), w: 1.6 }],
      rows: [{ d: curve('-60,-138 -30,-100 20,-74 68,-80 102,-102'), gap: 21, r: [5, 7.4, 5], shape: ['diamond', 'round'] }, { d: curve('-50,-79 -10,-50 30,-41 58,-48'), gap: 9, r: 2 }, { d: curve('-34,-148 -10,-126 26,-104 82,-100'), gap: 9, r: 2 }],
    },
  ]
  const collar: Sheet[] = [{ d: loop('-32,-144! -38,-170! -16,-163 4,-163 22,-168! 25,-146! 0,-138'), dye: 'madder', ink: 3.4, rows: [{ d: curve('-28,-154 0,-150 18,-155'), gap: 8, r: 2, shape: 'diamond' }] }]
  /** The end of the sash has its own weather. */
  const pennant: Sheet[] = [
    { d: loop('8,-12! -18,-20 -44,-10 -66,-22 -92,-24! -80,-10 -96,4! -68,6 -46,18 -20,8 6,14!'), dye: sash, lines: [{ d: curve('0,0 -22,-6 -44,4 -66,-8'), w: 1.8 }], rows: [{ d: curve('-12,-12 -44,-3 -78,-15'), gap: 9, r: 2.2 }, { d: curve('-12,2 -44,11 -80,-1'), gap: 9, r: 2.2 }] },
    { d: loop('0,-20 16,-10 18,8 2,18 -12,8 -12,-10'), dye: sash, ink: 3.4, lines: [{ d: 'M-6,-8L10,6M-8,4L4,12', w: 1.6 }] },
  ]
  const upper: Sheet = { d: loop('-20,-12 0,-22 20,-12 22,12 18,40 14,58 0,64 -14,58 -20,36 -24,10'), dye: canvas, lines: [{ d: curve('-14,46 -4,38 8,42'), w: 1.8 }], rows: [{ d: curve('-13,8 -8,28 -7,50'), gap: 9, r: 2, shape: 'slit' }] }
  const fore: Sheet[] = [
    { d: loop('-15,-12! 14,-12! 16,14 11,42! -10,42! -17,12'), dye: canvas, lines: [{ d: curve('-9,0 -4,8 6,6'), w: 1.7 }] },
    { d: loop('-13,28! 0,32 14,28! 24,46! 0,52 -22,46!'), dye: 'madder', ink: 3.2, rows: [{ d: curve('-15,43 0,46 16,43'), gap: 7, r: 1.8, shape: 'diamond' }] },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, -14, 15], [0, 24, 10], [0, 62, 7]], 'round', 'flat'), dye: sash, rows: [{ d: 'M1,14L1,54', gap: 10, r: 1.8 }] },
    { d: loop('-11,54! 10,54! 14,68 38,74 42,85! -13,85! -15,68'), dye: night, ink: 3.4, patches: [{ d: poly('8,64 22,64 22,74 8,74'), dye: gold, ink: 2 }] },
  ]
  const word = (bone: [number, number, number][], script: string): Sheet => ({ d: limb(bone, 'round', 'flat'), dye: ['#d3f7f0', '#74c8c6'], ink: 2.8, edge: 0.3, lines: [{ d: script, w: 1.5, taper: 'none', colour: '#4a2138' }] })
  const trail: [number, number, number][] = [[6, 0, 6], [40, -12, 11], [82, -6, 12], [96, 18, 12], [68, 31, 12], [32, 35, 12], [24, 58, 12], [56, 69, 12], [88, 74, 12], [90, 97, 10], [70, 106, 7]]
  const words = { short: word(trail.slice(0, 3), scrawl(trail.slice(0, 3))), longer: word(trail.slice(0, 6), scrawl(trail.slice(0, 6))), endless: word(trail, scrawl(trail)) }

  // ---- she
  const head2: Sheet[] = [{
    d: loop('-12,6! -19,-14 -17,-38 -4,-49 12,-47 21,-37 22,-28! 32,-23 31,-17! 24,-15! 25,-8 16,2 4,8'),
    dye: hers,
    span: [-50, 12],
    cuts: [eyeCut(quick)],
    patches: [{ d: oval(6, -11, 5.6), dye: ['#c25a4c', '#a04440'], ink: 0 }],
    lines: [{ d: curve('27,-18 24,-21 22,-17'), w: 1.4 }],
  }]
  const jaw2 = jaws({ skin: hers, span: [-46, 18], reach: 22, chin: [[20, 9], [12, 12], [2, 10]], size: 0.6 })
  /** The dictionary keeps her place, and she keeps the dictionary's. */
  const hair2: Sheet[] = [
    { d: poly('-34,-46 -6,-74 4,-74 36,-52 34,-45 0,-66 -31,-40'), dye: teeth, ink: 2.4 },
    { d: poly('-40,-48 -5,-83 5,-83 42,-55 37,-48 0,-74 -34,-42'), dye: 'saffron', ink: 3, rows: [{ d: 'M-31,-49L-6,-73', gap: 7, r: 1.7, shape: 'diamond' }, { d: 'M8,-74L33,-55', gap: 7, r: 1.7, shape: 'diamond' }] },
    { d: loop('23,-37! 14,-53 -8,-55 -23,-42 -26,-16 -25,2! -12,-2 -10,-20! -6,-34 6,-41!'), dye: night, ink: 3.4, lines: [{ d: curve('14,-46 -6,-46 -16,-28'), w: 1.4 }], holes: [{ x: -17, y: -12, r: 2 }] },
  ]
  const dress: Sheet[] = [{
    d: loop('-11,-58! 11,-60! 21,-40 20,-26 32,8! 0,13 -30,8! -20,-26 -22,-42'),
    dye: green,
    patches: [{ d: loop('0,-60! 14,-62! 20,-30 30,14! 10,14! 6,-26'), dye: canvas, ink: 2 }],
    rows: [{ d: curve('-26,3 0,8 28,3'), gap: 7.4, r: 2, shape: 'diamond' }, { d: curve('12,-48 14,-26 19,-6'), gap: 8, r: 2 }],
    lines: [{ d: curve('-12,-28 -14,-12 -19,0'), w: 1.5 }],
  }]
  const upper2: Sheet = { d: limb([[0, -3, 9.4], [0, 14, 8.6], [0, 27, 7]], 'round', 'flat'), dye: green, ink: 3 }
  const fore2: Sheet[] = [{ d: limb([[0, -2, 7], [0, 12, 6.4], [0, 25, 5]]), dye: hers, ink: 3 }, { d: loop('-9,-6! 9,-6! 11,8! 0,11 -10,8!'), dye: green, ink: 2.6, holes: [{ x: 0, y: 2, r: 1.7 }] }]
  const shoes: Sheet[] = [-14, 8].map((x): Sheet => ({ d: loop(`${x - 7},-14! ${x + 7},-14! ${x + 9},-5 ${x + 20},-3 ${x + 21},2! ${x - 8},2!`), dye: 'madder', ink: 3 }))
  const crate: Sheet[] = [{
    d: poly('-34,-30 36,-30 34,0 -32,0'), dye: 'walnut',
    lines: [{ d: 'M-32,-16L34,-16', w: 1.8, taper: 'none' }, { d: 'M-22,-29L-21,-1M25,-29L24,-1', w: 1.8, taper: 'none' }],
    rows: [{ d: 'M-12,-23L16,-23', gap: 9, r: 2.2, shape: 'diamond' }, { d: 'M-12,-8L16,-8', gap: 9, r: 2.2, shape: 'diamond' }],
  }]
  const small = (side: 'A' | 'B', at: [number, number]) => armParts({ side, on: 'body2', at, upper: upper2, fore: fore2, elbow: 25, wrist: 23, skin: hers, hand: 0.38, mark: '2' })
    .map((part): Part => (part.id === `hand${side}2` ? { ...part, art: { ...(part.art as Record<string, Art>), ...counting(hers, 0.48) } } : part))

  const speech = (word: keyof typeof words, head = 0): Pose => ({
    turn: { body: -4, head: head - 5, jaw: 8, armA: 24, foreA: -118, armB: 60, foreB: -60, head2: -14, armA2: 24, foreA2: -96, armB2: -10, foreB2: -90 },
    show: { word, jaw: 'open', handA: 'heart', jaw2: 'flat', handA2: 'fist', handB2: 'fist' }, move: { pupil2: [-8, -5] }, lid: 0.62, under: 0.1,
  })
  const counts = (fingers: 'one' | 'two' | 'three'): Pose => ({
    turn: { head: -8, body: 0, armA: 48, foreA: -112, armB: 60, foreB: -60, head2: 4, body2: 3, armA2: 24, foreA2: -100, armB2: -50, foreB2: -80, handB2: -26 },
    show: { jaw: 'smile', handA: 'fist', jaw2: 'open', handA2: 'fist', handB2: fingers }, lid: 0.5,
  })

  return {
    id: 'envoy',
    name: 'The Ambassador and the Interpreter',
    tall: 360,
    parts: [
      { id: 'stand', at: [-30, 0] },
      ...armParts({ side: 'B', at: [44, -132], upper, fore, elbow: 50, wrist: 44, skin, hand: 0.52 }),
      { id: 'pennant', role: 'hair', on: 'body', at: [-60, -60], art: placed(pennant, { size: 0.74 }), loose: 0.7 },
      { id: 'legB', at: [15, -84], turn: -6, art: leg },
      { id: 'legA', at: [-13, -84], turn: 7, art: leg },
      { id: 'body', at: [0, -84], art: hull },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [4, -178], turn: -5, art: head },
      { id: 'jaw', on: 'head', at: [4, -6], art: jaw },
      { id: 'jib', role: 'hair', on: 'head', at: [0, 0], art: jib, loose: 0.12 },
      { id: 'brow', on: 'head', at: [16, -64], art: { d: loop('-19,5! -8,-6 8,-8 23,2! 8,2 -8,2'), dye: sailcloth, ink: 2.4 } },
      { id: 'collar', on: 'body', at: [0, 0], art: collar, loose: 0 },
      { id: 'word', on: 'head', at: [38, -8], art: words, show: '', hang: true, loose: 0.3 },
      ...armParts({ side: 'A', at: [-34, -126], upper, fore, elbow: 50, wrist: 44, skin, hand: 0.52 }),
      { id: 'stand2', at: [98, 0], late: 0.35 },
      { id: 'crate', on: 'stand2', at: [0, 0], art: crate, loose: 0 },
      ...small('B', [11, -48]),
      { id: 'legs2', on: 'stand2', at: [0, -32], art: shoes, loose: 0 },
      { id: 'body2', on: 'stand2', at: [0, -48], art: dress },
      ...eyeParts(quick),
      { id: 'head2', on: 'body2', at: [1, -60], art: head2 },
      { id: 'jaw2', on: 'head2', at: [2, -4], art: jaw2 },
      { id: 'hair2', on: 'head2', at: [0, 0], art: hair2, loose: 0.15 },
      { id: 'brow2', on: 'head2', at: [10, -38], art: { d: loop('-10,3! -4,-4 5,-5 13,1! 4,1 -4,1'), dye: night, ink: 1.6 } },
      ...small('A', [-9, -47]),
    ],
    moods: {
      curious: { turn: { armA: 8, foreA: -124, handA: 12, armB: -90, foreB: -30, armA2: -20, foreA2: -76, armB2: -54, foreB2: -50, head2: -12 }, move: { pupil2: [-7, -4] }, show: { handA: 'heart', handB: 'open', handA2: 'open', handB2: 'open' } },
      tempted: { turn: { armA: 14, foreA: -112, handA: 10, armB: -62, foreB: -112, handB: 10, armA2: 20, foreA2: -96, handA2: 16, armB2: -64, foreB2: -54, head2: 5 }, show: { handA: 'cover', handB: 'rub', handA2: 'cover', handB2: 'rub' } },
      offended: { turn: { armA: 48, foreA: -112, armB: -100, foreB: -14, handB: 20, head: -9, armA2: -40, foreA2: -40, handA2: 10, armB2: -58, foreB2: -36, handB2: 12, head2: 2, brow2: -12 }, move: { brow2: [0, -6], lid2: [0, -5] }, show: { handA: 'fist', handB: 'stop', handA2: 'cover', handB2: 'cover', jaw2: 'smile' } },
      shocked: { turn: { armA: 34, foreA: 20, armB: -140, foreB: -14, jib: -8, pennant: 24, body2: 4, head2: 12, armA2: -88, foreA2: -96, handA2: -20, armB2: -4, foreB2: -24, brow2: -4 }, move: { lid2: [0, 13], under2: [0, -8] }, show: { handA: 'spread', handB: 'spread', handA2: 'cover', handB2: 'open', jaw2: 'frown' } },
      leaving: { turn: { armA: 16, foreA: -20, armB: -100, foreB: -46, armA2: 14, foreA2: -60, armB2: -62, foreB2: -62, handB2: -10, body2: 5, head2: 0 }, move: { lid2: [0, -6] }, show: { handA: 'open', handB: 'away', handA2: 'open', handB2: 'one', jaw2: 'smile' } },
      delighted: { turn: { armA: 46, foreA: 30, armB: -128, foreB: -22, head2: 4, armA2: 30, foreA2: -104, handA2: 0, armB2: -60, foreB2: -62 }, move: { lid2: [0, 7], pupil2: [-10, -2] }, show: { handA: 'open', handB: 'spread', handA2: 'fist', handB2: 'rub', jaw2: 'smile' } },
    },
    acts: {
      /** One endless word. She folds it up and gives you the three that matter. */
      own: {
        length: 4.2,
        beats: [
          { at: 0, pose: speech('short'), push: { body: -60, head: -90 } },
          { at: 0.35, pose: speech('longer'), push: { jaw: 160 } },
          { at: 0.7, pose: speech('endless'), push: { jaw: -160, word: 60 } },
          { at: 1.05, pose: speech('endless', 6), push: { jaw: 160 } },
          { at: 1.4, pose: counts('one') },
          { at: 1.95, pose: counts('two'), push: { head2: 90, handB2: 200 } },
          { at: 2.5, pose: counts('three'), push: { head2: 90, handB2: 200 } },
          { at: 3.1, pose: { ...counts('three'), move: { lid2: [0, 7], pupil2: [-11, -4] } } },
        ],
      },
      /** He nods. A moment later she explains the nod. */
      nod: {
        length: 1,
        beats: [
          { at: 0, pose: { turn: { head: 15, head2: 6, armB2: -76, foreB2: -40 }, show: { handB2: 'open' }, lid: 0.5 }, push: { head: 260 } },
          { at: 0.24, pose: { turn: { head: -6, head2: -4, armB2: -60, foreB2: -76 }, show: { handB2: 'open' } }, push: { handB2: -200 } },
          { at: 0.5, pose: { turn: { head: 11, head2: 4, armB2: -80, foreB2: -44 }, show: { handB2: 'open' }, lid: 0.4 }, push: { head: 160 } },
          { at: 0.76, pose: {} },
        ],
      },
    },
  }
})()

// ---- The Matriarch: a mountain, with snow on it, weather, and lunch

const matriarch = ((): FigureDef => {
  const skin: Dye = 'skin3'
  const dress: Dye = ['#dc3450', '#8c1238']
  const linen: Dye = ['#fffaf0', '#f2d2a4']
  const snow: Dye = ['#ffffff', '#ccd2ee']
  const china: Dye = ['#ffffff', '#e6d9ee']
  const tin: Dye = ['#f29a55', '#a8452a']
  const eye: Eye = { shape: loop('-15,3! -9,-9 4,-12 15,0! 8,8 -7,9'), at: [14, -42], lid: ['#dc9560', '#b06a42'], pupil: 7.4 }

  const head: Sheet[] = [{
    d: loop('-26,16! -34,-24 -34,-60 -10,-82 18,-82 34,-68 36,-52! 47,-47 59,-38 58,-27 48,-22 39,-24! 42,-15! 38,-4 16,8 0,16'),
    dye: skin,
    span: [-84, 28],
    cuts: [eyeCut(eye)],
    patches: [{ d: oval(13, -17, 11.4), dye: ['#ec7f6a', '#d55f56'], ink: 0 }],
    rows: [{ d: oval(13, -17, 6.8), gap: 6.1, r: 1.5 }],
    lines: [{ d: curve('53,-27 47,-32 43,-27'), w: 1.8 }, { d: curve('-4,-34 -8,-30 -6,-24'), w: 1.4 }],
  }]
  const jaw = jaws({ skin, span: [-80, 34], reach: 39, chin: [[36, 19], [22, 27], [4, 25]] })
  /** The summit. The snow line is where it was last year. */
  const summit: Sheet[] = [{
    d: loop('-36,10! -52,-22 -52,-62 -40,-98! -26,-92! -8,-116 4,-148! 16,-122 25,-119! 40,-94 47,-62! 37,-72! 28,-64! 12,-76! 2,-62! -9,-66! -14,-40! -22,-42! -20,-20! -28,-24! -24,-2!'),
    dye: snow,
    lines: [
      { d: curve('4,-138 -14,-98 -34,-70 -40,-26'), w: 1.9, taper: 'end' }, { d: curve('6,-134 0,-104 -12,-76'), w: 1.8, taper: 'end' },
      { d: curve('8,-134 18,-104 34,-82'), w: 1.8, taper: 'end' }, { d: curve('2,-128 -26,-88 -44,-58 -46,-22'), w: 1.8, taper: 'end' }, { d: curve('5,-130 10,-104 10,-84'), w: 1.6, taper: 'end' },
      { d: curve('10,-134 30,-106 42,-76'), w: 1.6, taper: 'end' }, { d: curve('-26,-60 -31,-36 -32,-10'), w: 1.6, taper: 'end' },
    ],
    holes: [[-24, -78, 2.6], [-38, -44, 3], [8, -118, 2.6], [-14, -92, 2], [28, -96, 2.4], [-36, -14, 2]].map(([x, y, r]) => ({ x: x!, y: y!, r: r!, shape: 'star' as const })),
  }]
  const puff = (dye: Dye): Sheet => ({ d: loop('-52,8! -58,-4 -46,-13 -38,-11! -34,-27 -14,-31 -4,-19! 6,-29 24,-23 23,-10! 36,-14 45,-2 36,8!'), dye, ink: 3.2, lines: [{ d: curve('-32,-4 -24,-12 -14,-8'), w: 1.6 }, { d: curve('4,-4 10,-12 18,-6'), w: 1.6 }] })
  const cloud = {
    fair: puff(['#ffffff', '#b9c6ee']),
    storm: [{ d: poly('-22,2 -8,2 -14,18 -4,18 -26,46 -20,25 -30,25'), dye: 'saffron', ink: 2.8 } satisfies Sheet, { ...puff(['#5a62b4', '#2e2f70']), holes: [{ x: 6, y: 0, r: 2.4, shape: 'drop' }, { x: 26, y: 1, r: 2.4, shape: 'drop' }] } satisfies Sheet],
    sun: [
      { d: [-96, -64, -32, 0, 32, 64, 96].map((turn) => moved(poly('-6,-20 6,-20 0,-38'), { x: -8, y: -28, turn })).join(''), dye: 'saffron', ink: 2.6 } satisfies Sheet,
      { d: oval(-8, -28, 21), dye: 'saffron', ink: 3, rows: [{ d: oval(-8, -28, 13), gap: 9, r: 1.8 }] } satisfies Sheet,
      puff(['#ffffff', '#b9c6ee']),
    ],
  }

  const mountain: Sheet[] = [
    { d: limb([[0, -170, 22], [3, -212, 20]], 'flat', 'flat'), dye: skin },
    {
      d: loop('-26,-194! 24,-194! 52,-178 74,-140 82,-92 98,-46 116,8! 60,16 0,18 -62,16 -122,8! -106,-50 -92,-100 -76,-146 -52,-178'),
      dye: dress,
      patches: [
        { d: loop('-140,-14! -80,-8 0,-4 80,-8 140,-14! 140,30! -140,30!'), dye: 'leaf', ink: 2.6 },
      ],
      lines: [{ d: curve('-60,-60 -70,-34 -76,-12'), w: 1.8 }, { d: curve('-84,-88 -88,-50 -100,-16'), w: 1.8 }, { d: curve('-36,-70 -44,-44 -46,-10'), w: 1.8 }],
      rows: [
        // the valley: firs, and a light in every house
        { d: curve('-104,3 -60,7 0,9 60,7 104,3'), gap: 13, r: [4, 5, 4], shape: ['drop', 'diamond'] },
        { d: curve('-96,-26 -50,-19 -20,-17'), gap: 9, r: 2 },
      ],
    },
    {
      d: loop('8,-168! 30,-166 58,-168! 70,-138 78,-92 94,-44 106,-2! 92,8 80,-2! 66,9 52,0! 38,10 24,1! 10,10 -4,1! -18,9 -28,-4! -20,-56 -2,-112'),
      dye: linen, ink: 3.2,
      patches: [{ d: loop('8,-74! 50,-78! 58,-34 34,-26 12,-32!'), dye: ['#ffe9c0', '#efbf80'], ink: 2.2 }],
      rows: [
        { d: curve('-18,-10 6,-6 36,-5 66,-7 94,-12'), gap: 9, r: 2.2 }, { d: curve('12,-68 32,-70 49,-71'), gap: 7.4, r: 1.8, shape: 'diamond' },
        { d: curve('-10,-56 6,-108 14,-150'), gap: 10, r: 1.8 }, { d: curve('86,-40 72,-88 64,-140'), gap: 10, r: 1.8 },
      ],
      lines: [{ d: curve('16,-20 14,-14 16,-8'), w: 1.4 }],
      holes: [{ x: 33, y: -50, r: 7, shape: 'star' }],
    },
  ]
  const kerchief: Sheet[] = [{ d: loop('-36,-186! -26,-202! 0,-192 24,-198! 36,-182! 20,-168 10,-146! -2,-168 -22,-172!'), dye: 'leaf', ink: 3.4, rows: [{ d: curve('-24,-187 2,-179 26,-186'), gap: 8, r: 2, shape: 'diamond' }] }]

  const upper: Sheet[] = [{ d: loop('-22,-10 -4,-24 18,-16 26,8 22,36 16,54! -16,54! -26,34 -28,10'), dye: dress, rows: [{ d: curve('-17,6 -14,24 -11,40'), gap: 9, r: 2, shape: 'drop' }], lines: [{ d: curve('18,-4 20,12 15,28'), w: 1.8 }] }]
  const fore: Sheet[] = [
    { d: loop('-15,-12 0,-17 15,-12 19,6 15,26 10,46! -10,46! -17,24 -19,4'), dye: skin, lines: [{ d: curve('-10,8 -6,18 -8,28'), w: 1.7 }] },
    { d: loop('-20,-15! 0,-11 20,-15! 23,-2 19,8! 0,12 -20,8! -24,-2'), dye: linen, ink: 3.2, lines: [{ d: curve('-15,-2 0,2 16,-3'), w: 1.6 }] },
  ]
  const slipper: Sheet = { d: loop('-20,-10! 6,-14! 26,-10 36,-2 34,6! -20,6!'), dye: 'saffron', ink: 3.4, rows: [{ d: curve('2,-6 14,-6 26,-2'), gap: 6.6, r: 1.6 }] }

  const plate = (y: number, w: number, dye: Dye = china): Sheet => ({ d: loop(`${-w},${y - 9}! 0,${y - 7} ${w},${y - 9}! ${w * 0.76},${y - 1} ${w * 0.4},${y + 1}! ${-w * 0.4},${y + 1}! ${-w * 0.76},${y - 1}`), dye, ink: 3, rows: [{ d: `M${-w * 0.7},${y - 4.4}L${w * 0.7},${y - 4.4}`, gap: 7.6, r: 1.6 }] })
  const dumplings = (y: number, ...xs: number[]): Sheet[] => xs.map((x, i): Sheet => ({ d: loop(`${x - 13},${y - 7}! ${x - 11},${y - 17} ${x},${y - 23 - (i % 2) * 3}! ${x + 11},${y - 17} ${x + 13},${y - 7}!`), dye: linen, ink: 2.4, lines: [{ d: `M${x},${y - 21}L${x - 4},${y - 13}M${x},${y - 21}L${x + 5},${y - 13}`, w: 1.3 }] }))
  const peppers = (y: number, ...xs: number[]): Sheet[] => xs.map((x, i): Sheet => ({ d: loop(`${x - 12},${y - 8}! ${x - 12},${y - 18} ${x - 2},${y - 20} ${x + 10},${y - 17} ${x + 17},${y - 10}! ${x + 6},${y - 6}`), dye: i % 2 ? 'madder' : 'leaf', ink: 2.4, holes: [{ x: x - 3, y: y - 13, r: 1.6 }] }))
  const fish = (y: number): Sheet[] => [{ d: loop(`-42,${y - 22}! -30,${y - 15} -10,${y - 21} 14,${y - 19} 28,${y - 10}! 8,${y - 6} -14,${y - 6} -30,${y - 11}! -44,${y - 4}!`), dye: 'turquoise', ink: 2.6, holes: [{ x: 17, y: y - 13, r: 1.8 }], lines: [{ d: curve(`8,${y - 19} 5,${y - 13} 8,${y - 8}`), w: 1.4 }], rows: [{ d: `M-22,${y - 13}L0,${y - 13}`, gap: 6, r: 1.3 }] }]
  const steam = (y: number): Sheet[] => [-9, 8].map((x, i): Sheet => ({ d: limb([[x, y, 2.6], [x + 6, y - 10, 3.4], [x - 1, y - 20 - i * 4, 3], [x + 5, y - 30 - i * 5, 1.2]]), dye: ['#ffffff', '#c9d6f4'], ink: 2, edge: 0.2 }))
  const low: Sheet[] = [...dumplings(-1, -20, 2, 22), plate(0, 36), ...peppers(-22, -16, 10), plate(-21, 34), ...dumplings(-42, -12, 12), plate(-41, 35)]
  const middle: Sheet[] = [...fish(0), plate(0, 33), ...dumplings(-20, -16, 6, 22), plate(-20, 34)]
  const above: Sheet[] = [...peppers(0, -10, 14), plate(0, 32)]
  const lunch: Sheet[] = [...steam(-26), ...dumplings(-1, -18, 18), ...dumplings(-4, 0), plate(0, 33, ['#bdeee6', '#4fb0b4'])]
  const ladle: Sheet[] = [
    { d: limb([[-20, 18, 4.4], [30, 16, 3.8], [74, 14, 4.2]]), dye: tin, ink: 3 },
    { d: loop('70,30! 72,2! 82,-16 104,-18 118,-4 118,18 104,32 84,34'), dye: tin, ink: 3.6, rows: [{ d: curve('80,-6 98,-11 110,2 108,18'), gap: 8, r: 2.2 }] },
  ]

  const serving = (lean: number): Pose => ({
    turn: { body: lean * 2, head: 9, armA: -38, foreA: 6, ladle: 20, armB: -40, foreB: -58 },
    show: { handA: 'grip', handB: 'open', jaw: 'open' }, lid: 0.2, look: [1, 0.9],
  })
  /** The plate is on the floor between you, `x` from her, and still moving. */
  const served = (x: number, up: number): Pose => ({ ...serving(1.4), move: { dish: [x, -4 - up] }, show: { ...serving(1).show, lunch3: '', dish: 'lunch' } })

  return {
    id: 'matriarch',
    name: 'The Matriarch',
    tall: 355,
    parts: [
      { id: 'stand', at: [-16, 0] },
      { id: 'cloud', role: 'hat', on: 'head', at: [-40, -118], hang: true, art: cloud, loose: 0.7 },
      { id: 'lunch3', on: 'tower2', at: [0, -20], art: { full: lunch }, loose: 0.4 },
      { id: 'tower2', on: 'tower1', at: [0, -42], art: above, loose: 0.4 },
      { id: 'tower1', on: 'tower', at: [0, -63], art: middle, loose: 0.4 },
      { id: 'tower', role: 'prop', on: 'handB', at: [0, 26], hang: true, art: low, loose: 0.35 },
      ...armParts({ side: 'B', at: [46, -158], upper, fore, elbow: 46, wrist: 42, skin, hand: 0.56 }),
      { id: 'legB', at: [44, -6], art: slipper },
      { id: 'legA', at: [-34, -6], turn: 3, art: slipper },
      { id: 'body', at: [0, -22], art: mountain },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [5, -207], art: head },
      { id: 'jaw', on: 'head', at: [2, -4], art: jaw },
      { id: 'summit', role: 'hair', on: 'head', at: [0, 0], art: summit, loose: 0.1 },
      { id: 'brow', on: 'head', at: [16, -60], art: { d: loop('-17,4! -8,-6 6,-7 20,1! 6,1 -6,2'), dye: snow, ink: 2.4 } },
      { id: 'ring', on: 'head', at: [-14, -20], hang: true, loose: 0.8, art: { d: loop('0,-3! 8,10 0,18 -8,10'), dye: 'turquoise', ink: 2.6, holes: [{ x: 0, y: 10, r: 2 }] } },
      { id: 'kerchief', on: 'body', at: [0, 0], art: kerchief, loose: 0 },
      { id: 'ladle', on: 'handA', at: [0, 0], art: ladle, loose: 0.2 },
      ...armParts({ side: 'A', at: [-46, -152], upper, fore, elbow: 46, wrist: 42, skin, hand: 0.56 }),
      { id: 'dish', on: 'stand', at: [0, 0], art: { lunch }, show: '', loose: 0.5 },
    ],
    moods: {
      curious: { turn: { body: 1, armA: 44, foreA: -164, armB: -30, foreB: -62 }, show: { handA: 'grip', handB: 'open', jaw: 'smile' }, look: [0.8, 0.4] },
      tempted: { turn: { body: 3, head: 10, armA: -34, foreA: 0, ladle: 24, armB: -52, foreB: -66 }, show: { handA: 'grip', handB: 'open' } },
      offended: { turn: { body: -2, head: -10, armA: 88, foreA: 70, ladle: 98, armB: -6, foreB: -96 }, show: { handA: 'grip', handB: 'open', cloud: 'storm' } },
      shocked: { turn: { stand: -2, body: -2, head: -10, armA: 82, foreA: 74, ladle: 118, armB: -44, foreB: -74, tower: 3, tower1: -7, tower2: 12, lunch3: -16 }, move: { ladle: [-6, 50], cloud: [-10, -16], tower1: [2, -8], tower2: [-2, -10], lunch3: [6, -16] }, show: { handA: 'spread', handB: 'open' } },
      leaving: { turn: { stand: -3, body: -3, head: -2, armA: 24, foreA: -34, ladle: 44, armB: -34, foreB: -64 }, show: { handA: 'grip', handB: 'open' } },
      delighted: { turn: { body: -2, armA: 82, foreA: 66, ladle: 98, armB: -56, foreB: -56, tower: -2, tower1: 4, tower2: -5, lunch3: 5 }, show: { handA: 'grip', handB: 'open', cloud: 'sun' } },
    },
    acts: {
      /** Mountains do not lean. The plates come closer, and so does the look. */
      lean: {
        length: 0.9,
        beats: [{ at: 0, pose: { turn: { stand: 2, body: 3, head: 15, brow: -10, armB: -62, foreB: -40 }, lid: 0.16, look: [1, 0.6] }, push: { head: 60, lunch3: 120 } }],
      },
      /** You have room for one more. You have not been asked. */
      own: {
        length: 3,
        beats: [
          { at: 0, pose: { ...serving(1), turn: { ...serving(1).turn, tower: 16 } }, push: { lunch3: 200 } },
          { at: 0.22, pose: { ...serving(1), move: { dish: [126, -170] }, show: { ...serving(1).show, lunch3: '', dish: 'lunch' } }, push: { tower1: -120, tower2: 160 } },
          { at: 0.34, pose: served(124, 24), push: { dish: 160, tower1: 120 } },
          { at: 0.5, pose: served(138, 0) },
          { at: 0.7, pose: served(154, 0), push: { head: 120 } },
          { at: 1.1, pose: { ...served(162, 0), turn: { ...served(162, 0).turn, head: 2, ladle: 10 } }, push: { dish: -60 } },
          { at: 1.45, pose: served(162, 0), push: { head: 120, jaw: 200 } },
          { at: 1.9, pose: { ...served(162, 0), show: { ...served(162, 0).show, jaw: 'smile' }, lid: 0.55, under: 0.4 } },
        ],
      },
    },
  }
})()

// ---- The Man of Round Numbers: he, his stick and his shadow add up to a hundred

const round = ((): FigureDef => {
  const skin: Dye = 'skin2'
  const coat: Dye = ['#f9bd2c', '#e07d0c']
  const plum: Dye = ['#7a4cc2', '#432880']
  const cotton: Dye = ['#fffdf4', '#e6d3f0']
  const eye: Eye = { shape: oval(0, 0, 16.5), at: [12, -45], lid: ['#dc9560', '#c27a4c'], pupil: 8 }

  const curls: Sheet[] = [[-46, -64, 13], [-34, -4, 11], [-45, -18, 13], [-51, -41, 14]].map(([x, y, r]): Sheet => ({ d: oval(x!, y!, r!), dye: cotton, ink: 3.2, rows: [{ d: oval(x!, y!, r! * 0.5), gap: 6, r: 1.2 }] }))
  const head: Sheet[] = [
    // the other glass, looking around the corner
    { d: ringOf(49, -51, 17, 10), dye: gold, ink: 3 },
    { d: oval(58, -37, 15), dye: skin, span: [-100, 6], ink: 3.6, lines: [{ d: curve('62,-29 57,-33 53,-27'), w: 1.7 }] },
    { d: oval(0, -48, 52), dye: skin, cuts: [eyeCut(eye)], patches: [{ d: oval(10, -10, 8.6), dye: ['#ef8f7c', '#dd6f62'], ink: 0 }], rows: [{ d: oval(10, -10, 5), gap: 5.7, r: 1.3 }] },
    { d: oval(-18, -44, 11), dye: skin, span: [-100, 6], ink: 3, lines: [{ d: oval(-18, -44, 5), w: 1.5, taper: 'none' }] },
    ...curls,
  ]
  /** Two round lips, or a round hole. */
  const lip = (x: number, y: number, r: number): Sheet => ({ d: oval(x, y, r), dye: ['#cf5a56', '#a83c48'], ink: 2.4 })
  const mouths: Record<string, Art> = {
    flat: [lip(-1, 7, 8), lip(3, -5, 7.6)],
    smile: [{ d: loop('-20,-8! -10,4 2,5! 3,1 -8,-1'), dye: 'ink', ink: 1 }, lip(2, 5, 6.6), lip(5, -5, 6.6)],
    frown: [{ d: loop('-16,10! -8,1 1,-2! 2,2 -7,5'), dye: 'ink', ink: 1 }, lip(-1, 6, 7), lip(1, -5, 6.4)],
    grin: [{ d: oval(-8, 0, 14), dye: teeth, ink: 3, edge: 0.3, lines: [{ d: 'M-22,0L6,0', w: 1.8, taper: 'none' }, { d: 'M-15,-11L-15,11M-8,-13L-8,13M-1,-11L-1,11', w: 1.3, taper: 'none' }] }],
    open: [{ d: oval(-6, 2, 15), dye: throat, ink: 3.4, patches: [{ d: oval(-6, 12, 8), dye: 'rose', ink: 1.4 }] }],
  }
  const glass: Sheet[] = [
    { d: limb([[-22, 0, 2.6], [-34, 2, 2.6]]), dye: gold, ink: 2 },
    { d: ringOf(0, 0, 27, 17), dye: gold, ink: 3.4, rows: [{ d: oval(0, 0, 22.2), gap: 7, r: 1.5 }] },
  ]
  const hat: Sheet[] = [
    { d: oval(0, -30, 33), dye: coat, patches: [{ d: loop('-40,-22! 0,-14 40,-22! 40,-8! 0,0 -40,-8!'), dye: plum, ink: 2.4 }], rows: [{ d: oval(0, -44, 9), gap: 9.4, r: 2.6 }, { d: curve('-26,-13 0,-7 26,-13'), gap: 9, r: 2 }] },
    { d: limb([[-40, 0, 7], [0, 2, 7], [40, 0, 7]]), dye: coat },
    { d: oval(0, -64, 8), dye: plum, ink: 3 },
  ]

  const ringRow = (r: number, count: number, size: number, shape: 'round' | 'diamond' = 'round') => ({ d: oval(0, -90, r), gap: (2 * Math.PI * r) / count, r: size, shape })
  const wheel: Sheet[] = [{
    d: ringOf(0, -90, 90, 47),
    dye: coat,
    patches: [
      { d: loop('-96,-64! -40,-46 0,-42 40,-46 96,-64! 96,6! -96,6!'), dye: plum, ink: 2.6 },
      { d: ringOf(0, -90, 56, 40), dye: cotton, ink: 2.4 },
    ],
    rows: [ringRow(51.4, 40, 1.7), ringRow(72, 20, 4.4)],
    lines: [{ d: oval(0, -90, 83), w: 1.6, taper: 'none' }],
  }]
  const ruff: Sheet[] = [-26, -9, 9, 26].map((x): Sheet => ({ d: oval(x, 0, 12), dye: cotton, ink: 3, holes: [{ x, y: 0, r: 2.4 }] }))

  // On the stage customers face left, so his numbers are cut the wrong way round to be read the right way round.
  const digits = {
    0: [{ d: ringOf(0, 0, 15, 6.4) }],
    1: [{ d: poly('-9,-13 1,-22 6,-22 6,21 -3,21 -3,-11') }],
    3: [{ d: limb([[-9, -15, 4.4], [1, -19, 4.6], [9, -11, 4.6], [0, -2, 4.6], [10, 8, 4.8], [2, 17, 4.6], [-10, 13, 4.4]]) }],
    4: [{ d: `${poly('0,-22 9,-22 9,3 14,3 14,11 9,11 9,21 0,21 0,11 -14,11 -14,4')}${poly('0,-9 0,3 -6,3')}` }],
    7: [{ d: poly('-12,-21 13,-21 13,-13 1,21 -9,21 2,-12 -12,-12') }],
    9: [{ d: limb([[9, -9, 4.4], [9, 6, 4.4], [0, 20, 4.2]]) }, { d: ringOf(0, -9, 13, 5) }],
  } as const
  const number = (...set: [digit: keyof typeof digits, x: number, y?: number, turn?: number][]): Sheet[] =>
    placed(set.flatMap(([digit, x, y = 0, turn = 0]) => placed(digits[digit].map(({ d }): Sheet => ({ d, dye: 'madder', ink: 2.8, edge: 0.6 })), { x, y, turn })), { flip: true })
  const numbers = {
    n97: number([9, -14], [7, 15]),
    n99: number([9, -14], [9, 14]),
    n13: number([1, -12], [3, 11]),
    fall: number([9, -12, -8, -24], [3, 12, 9, 28]),
    n0: number([0, 0]),
    n137: number([1, -23], [3, -2], [7, 23]),
    n140: number([1, -25], [4, -4], [0, 25]),
    n100: number([1, -26], [0, -6], [0, 25]),
  }

  /** What was left over. */
  const rests = { seven: number([7, 0]), four: number([4, 0]) }
  const twinkle = (x: number, y: number, size: number): Sheet => ({ d: moved(loop('0,-16! 3,-3! 16,0! 3,3! 0,16! -3,3! -16,0! -3,-3!'), { x, y, size }), dye: teeth, ink: 2.2, edge: 0.1 })
  const gleams = { one: [twinkle(-36, -34, 1), twinkle(34, 26, 0.8)], two: [twinkle(38, -30, 1.1), twinkle(-34, 28, 0.9), twinkle(66, -66, 1)] }

  const bead = (y: number, r: number, dye: Dye = coat): Sheet => ({ d: oval(0, y, r), dye, ink: 3.4, rows: [{ d: oval(0, y, r * 0.5), gap: r * 0.6, r: 1.4 }] })
  const upper: Sheet[] = [bead(32, 14), bead(4, 19)]
  const fore: Sheet[] = [bead(38, 11, cotton), bead(22, 13), bead(2, 15)]
  const shoe: Sheet[] = [
    { d: oval(0, 0, 13), dye: plum, ink: 3.2 },
    { d: oval(4, 20, 18), dye: 'madder', holes: [{ x: 4, y: 20, r: 4.4 }], rows: [{ d: oval(4, 20, 11), gap: 8.6, r: 1.6 }] },
  ]
  /** The one in front of the noughts. It stands by itself. */
  const stick: Sheet[] = [
    { d: poly('-9,0 -9,-170 7,-170 38,-146 30,-130 9,-144 9,0'), dye: 'madder', rows: [{ d: 'M0,-128L0,-20', gap: 12, r: 3 }, { d: 'M4,-156L28,-139', gap: 10, r: 2.2 }] },
    { d: limb([[-19, -6, 6], [19, -6, 6]]), dye: gold, ink: 3.4 },
  ]
  const shade: Sheet = { d: ringOf(0, 0, 54, 27), dye: ['#8f78b4', '#5a4487'], ink: 3, edge: 0.5 }
  const cloth: Sheet[] = [{ d: oval(4, 26, 17), dye: 'turquoise', ink: 3.2, rows: [{ d: oval(4, 26, 10.5), gap: 8.2, r: 2 }] }]

  /** The near hand on the cloth, the cloth on the number, the eyes on both. */
  const rub = (armA: number, foreA: number, number: keyof typeof numbers): Pose => ({
    turn: { body: 1, head: 8, brow: 9, armA, foreA, handA: 8 }, show: { number, handA: 'cover', jaw: 'flat' }, lid: 0.3, under: 0.1, look: [0.5, 1],
  })

  const spill = (pose: Pose, rest: keyof typeof rests, to: [number, number]): Pose => ({ ...pose, show: { ...pose.show, rest }, move: { rest: to } })

  return {
    id: 'round',
    name: 'The Man of Round Numbers',
    tall: 340,
    parts: [
      { id: 'stand2', at: [-86, 0], late: 0.25 },
      { id: 'shadow', on: 'stand2', at: [0, -54], art: shade },
      { id: 'stick', on: 'stand', at: [121, 0], hang: true, art: stick, loose: 0.3 },
      { id: 'legB', at: [30, -38], art: shoe },
      { id: 'legA', at: [-24, -38], art: shoe },
      { id: 'number', on: 'body', at: [0, -90], art: numbers, loose: 0.5 },
      { id: 'body', at: [0, -26], art: wheel },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [0, -178], art: head },
      { id: 'jaw', on: 'head', at: [43, -14], art: mouths },
      { id: 'glass', on: 'head', at: [12, -45], art: glass, loose: 0.1 },
      { id: 'hat', on: 'head', at: [-10, -101], turn: -7, art: hat },
      { id: 'brow', on: 'head', at: [15, -80], art: { d: loop('-18,6! -10,-3 0,-7 10,-3 18,6! 9,3 0,1 -9,3'), dye: plum, ink: 2.2 } },
      { id: 'ruff', on: 'body', at: [0, -174], art: ruff, loose: 0.1 },
      { id: 'rest', on: 'body', at: [0, -90], art: rests, show: '' },
      { id: 'gleam', on: 'body', at: [0, -90], art: gleams, show: '', loose: 0 },
      ...armParts({ side: 'B', at: [58, -138], upper, fore, elbow: 36, wrist: 42, skin, hand: 0.44 }),
      { id: 'cloth', on: 'handA', at: [0, 0], art: cloth, loose: 0.3 },
      ...armParts({ side: 'A', at: [-66, -128], upper, fore, elbow: 36, wrist: 42, skin, hand: 0.44 }),
    ],
    moods: {
      curious: { turn: { body: 2, armA: 50, foreA: -88, handA: 0, armB: -40, foreB: -84, handB: 46, number: -4 }, show: { number: 'n97', handA: 'fist', handB: 'cover' } },
      tempted: { turn: { body: 6, armA: 22, foreA: -58, handA: -20, armB: -56, foreB: -50, handB: 30, number: 0 }, show: { number: 'n99', handA: 'hold', handB: 'cover' } },
      offended: { turn: { body: -4, armA: 58, foreA: -100, handA: 0, armB: -88, foreB: -16, handB: 12, number: 9, brow: 24 }, move: { brow: [7, 11] }, show: { number: 'n13', handA: 'fist', handB: 'stop' } },
      shocked: { turn: { body: -5, hat: -13, armA: 104, foreA: 36, handA: 10, cloth: 30, armB: -128, foreB: -20, number: 0, stick: 13 }, move: { hat: [-4, -20], stick: [8, 0] }, show: { number: 'fall', handA: 'spread', handB: 'spread' } },
      leaving: { turn: { body: -3, armA: 26, foreA: -14, handA: 0, armB: -96, foreB: -52, handB: -16, number: 0 }, show: { number: 'n0', handA: 'hold', handB: 'away' } },
      delighted: { turn: { body: -2, head: -7, armA: 116, foreA: 30, handA: 0, cloth: 20, armB: -124, foreB: -26, number: 0 }, show: { number: 'n100', handA: 'hold', handB: 'spread' } },
    },
    acts: {
      /** A hundred and thirty-seven, a hundred and forty, a hundred. What was left over falls out below. */
      own: {
        length: 2.8,
        beats: [
          { at: 0, pose: rub(28, -112, 'n137') },
          { at: 0.18, pose: rub(18, -92, 'n137'), push: { number: 90 } },
          { at: 0.34, pose: rub(30, -116, 'n137'), push: { number: -90 } },
          { at: 0.5, pose: spill(rub(18, -92, 'n140'), 'seven', [-30, 60]), push: { rest: 300 } },
          { at: 0.62, pose: spill(rub(26, -108, 'n140'), 'seven', [70, 98]), push: { rest: 700 } },
          { at: 0.95, pose: spill(rub(2, -92, 'n140'), 'seven', [76, 98]) },
          { at: 1.12, pose: rub(-8, -72, 'n140'), push: { number: 90 } },
          { at: 1.28, pose: rub(4, -96, 'n140'), push: { number: -90 } },
          { at: 1.44, pose: spill(rub(-8, -72, 'n100'), 'four', [0, 60]), push: { rest: 300 } },
          { at: 1.56, pose: spill(rub(4, -96, 'n100'), 'four', [74, 98]), push: { rest: 700 } },
          { at: 1.8, mood: 'delighted', pose: { show: { gleam: 'one' } } },
          { at: 2.05, mood: 'delighted', pose: { show: { gleam: 'two' } } },
          { at: 2.35, mood: 'delighted', pose: { show: { gleam: 'one' } } },
        ],
      },
      lean: {
        length: 0.9,
        beats: [{ at: 0, pose: { turn: { stand: 2, body: 6, head: 11, brow: -8 }, lid: 0.16, look: [1, 0.4] }, push: { body: 40, hat: 60 } }],
      },
      /** He does not hop, he rolls: over the even point, back, and stop. */
      hop: {
        length: 0.75,
        beats: [
          { at: 0, hop: 18, push: { body: 150, head: 160, legA: 500, legB: 500, shadow: 300, armA: 160, number: -200 } },
          { at: 0.26, pose: { turn: { body: 9 } }, push: { legA: -300, legB: -300 } },
          { at: 0.44, pose: { turn: { body: -5 } } },
          { at: 0.58, pose: {} },
        ],
      },
    },
  }
})()

export const figures: FigureDef[] = [envoy, matriarch, round]
