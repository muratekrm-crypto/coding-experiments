import { placed, sheets } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts, handPieces } from '../limbs.ts'
import { curve, limb, loop, moved, oval } from '../path.ts'
import { piecesOf } from '../rig.ts'
import type { Art, Dye, FigureDef, Part, Pose, Sheet } from '../types.ts'
import { figures as counter } from './rifat.ts'

const teeth: Dye = ['#ffffff', '#ffeccb']
const throat: Dye = ['#74123a', '#3a0a1c']

// ---- The Twins: one coat, two opinions about who is in front

const twins = ((): FigureDef => {
  const skin: Dye = 'skin4'
  const hair: Dye = ['#43264f', '#251230']
  const cloth: Dye = 'saffron'
  const sleeve: Dye = ['#f0a51b', '#d57a10']
  const shape = loop('-15,2! -7,-11 8,-12 16,1! 7,11 -7,11')
  const eyeOf = (mark: string): Eye => ({ shape, at: [13, -41], lid: ['#93553a', '#7d452e'], pupil: 7.4, on: `head${mark}`, mark })

  const headOf = (mark: string): Sheet[] => [
    {
      d: loop('-30,-46 -26,-78 4,-90 30,-78 35,-58 33,-50! 46,-53 58,-64 69,-62 70,-48 57,-35 44,-28 37,-22! 33,-12 16,4 -12,6 -28,-14'),
      dye: skin,
      span: [-90, 26],
      cuts: [eyeCut(eyeOf(mark))],
      patches: [{ d: oval(14, -19, 9, 7), dye: ['#c4674e', '#ad5140'], ink: 0 }],
      lines: [{ d: curve('58,-40 51,-44 48,-38 51,-33'), w: 2 }, { d: curve('0,-26 9,-24 18,-27'), w: 1.6 }],
      // Told apart only by which cheek the spot is on, and they have changed places since.
      holes: mark ? [{ x: 4, y: -14, r: 1.8 }] : [{ x: 25, y: -20, r: 1.8 }],
    },
    { d: loop('-20,-46 -11,-51 -4,-43 -7,-31 -13,-23 -21,-25 -25,-35'), dye: skin, ink: 3.2, lines: [{ d: curve('-19,-37 -13,-45 -9,-38 -12,-31'), w: 1.8 }] },
  ]
  const jawOf = (lip: string, low = '35,15 18,25 -6,17'): Sheet => ({ d: loop(`-8,-9! ${lip} ${low}`), dye: skin, span: [-84, 32], edge: 0.3, melt: [[-5, 2, 14], [3, -9, 9]] })
  const jaw = {
    flat: jawOf('14,-5 36,-7! 39,2'),
    smile: jawOf('10,-13! 22,-1 40,-9! 42,1'),
    frown: jawOf('12,3! 24,-7 38,-2! 39,5'),
    grin: [{ d: loop('4,-14! 39,-13! 37,6 14,4'), dye: teeth, ink: 2, edge: 0.2, lines: [14, 22, 30].map((x) => ({ d: `M${x},-14L${x + 1},8`, w: 1.2 })) } satisfies Sheet, jawOf('4,-13! 17,6 40,-2! 43,6', '37,19 18,30 -6,19')],
    open: [{ d: loop('5,-20! 39,-20! 42,10 14,10'), dye: throat, ink: 2, patches: [{ d: oval(27, 8, 11, 6), dye: 'rose', ink: 1.4 }] } satisfies Sheet, jawOf('8,3! 21,12 41,6! 45,14', '38,26 18,33 -6,21')],
  }

  /** The same bowl for both. */
  const bowl: Sheet = {
    d: loop('35,-66! 44,-80 34,-100 6,-112 -26,-106 -46,-84 -50,-56 -42,-30! -30,-24 -20,-32! -22,-48 -14,-62! 4,-72 20,-68'),
    dye: hair,
    lines: [{ d: curve('2,-108 6,-92 22,-76'), w: 1.8 }, { d: curve('-6,-108 -18,-92 -18,-72'), w: 1.8 }, { d: curve('-16,-106 -36,-84 -36,-44'), w: 1.8 }],
    rows: [{ d: curve('34,-82 12,-98 -14,-98 -34,-80 -42,-54 -38,-36'), gap: 10, r: [1.4, 2.3, 1.4], shape: 'slit', turn: 70 }],
  }
  const lick: Sheet = { d: loop('-9,8! -11,-10 -6,-26 14,-36 32,-28! 18,-24 9,-12 10,8!'), dye: hair, ink: 3.4, lines: [{ d: curve('0,2 2,-14 16,-29'), w: 1.6 }] }
  const neck = (length: number): Sheet[] => [
    { d: limb([[0, 14, 14], [1, -length / 2, 11.5], [2, -length - 12, 13]]), dye: skin },
    { d: loop('-17,18! -15,-6 0,-3 16,-7! 18,18!'), dye: 'violet', ink: 3.2, lines: [-9, 0, 9].map((x) => ({ d: `M${x},-2L${x},14`, w: 1.5 })) },
  ]
  const brow: Sheet = { d: loop('-14,4! -5,-5 9,-5 18,2! 6,2 -4,3'), dye: hair, ink: 2 }
  const ring: Sheet = { d: `${oval(0, 8, 7)}${oval(0, 8, 3)}`, dye: 'turquoise', ink: 2.4 }

  const coat: Sheet[] = [
    {
      d: loop('-28,-126! -56,-114 -71,-84 -75,-44 -71,-10 -82,24! -60,33 -40,25! -19,35 1,26! 22,35 42,25! 62,32 84,19! 73,-14 79,-46 73,-78 58,-102 56,-110! 8,-112'),
      dye: cloth,
      patches: [{ d: loop('-86,8! -40,17 0,16 40,16 90,4! 90,40! -90,40!'), dye: 'violet', ink: 2.6 }],
      lines: [
        { d: curve('4,-90 0,-50 3,-10 0,18'), w: 2.4 },
        { d: curve('-62,4 -56,-24 -60,-50'), w: 1.9, taper: 'end' }, { d: curve('60,2 54,-22 58,-44'), w: 1.9, taper: 'end' },
        { d: curve('-24,12 -20,-12 -24,-30'), w: 1.7, taper: 'end' },
      ],
      rows: [
        // Everything on it comes in twos.
        ...[-58, -44, 40, 54].map((x) => ({ d: curve(`${x},-76 ${x * 1.06},-40 ${x * 1.04},2`), gap: 15, r: 2.3, shape: 'drop' as const, turn: 90 })),
        { d: curve('-72,22 -40,21 0,22 40,21 76,17'), gap: 11, r: 2.6, shape: 'diamond' },
      ],
    },
    ...[[-14, -70], [18, -71], [-15, -44], [17, -45], [-15, -18], [17, -19]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 6.4), dye: 'violet', ink: 2.6, holes: [{ x: x! - 2, y: y!, r: 1.2 }, { x: x! + 2, y: y!, r: 1.2 }] })),
    {
      // One collar for two necks.
      d: loop('-74,-104! -76,-126 -60,-122 -40,-119 -24,-127 -4,-108! 22,-117 42,-106 62,-108 76,-116! 82,-96 66,-82 36,-80! 6,-94! -18,-86 -52,-86'),
      dye: 'violet',
      rows: [{ d: curve('-62,-108 -40,-103 -16,-107 2,-104'), gap: 9, r: 2.2 }, { d: curve('12,-103 34,-93 64,-100'), gap: 9, r: 2.2 }],
    },
  ]

  const shoe = (dye: Dye): Sheet[] => [
    { d: limb([[0, 34, 8.5], [1, 52, 8]]), dye: 'bone', ink: 3.4, lines: [{ d: 'M-8,40L9,39', w: 1.7 }, { d: 'M-8,46L9,45', w: 1.7 }] },
    { d: loop('-11,48! 11,48! 18,55 30,54 38,62 37,70! -12,70! -14,60'), dye, ink: 3.6, lines: [{ d: curve('10,49 14,58 24,58'), w: 1.7 }], rows: [{ d: curve('-9,65 10,65 32,65'), gap: 6.5, r: 1.2 }] },
    { d: loop('-15,-16! 15,-16! 17,10 13,40! 0,43 -13,40! -17,12'), dye: ['#5c39a0', '#3a2370'], lines: [{ d: curve('-10,34 -2,30 6,33'), w: 1.7 }] },
  ]
  const upper: Sheet = {
    d: limb([[0, -4, 15], [-1, 16, 14.5], [0, 40, 12]], 'round', 'flat'), dye: sleeve,
    lines: [{ d: curve('-12,28 -4,24 2,28'), w: 1.8 }], rows: [{ d: curve('0,10 0,34'), gap: 11, r: 2.1, shape: 'drop', turn: 90 }],
  }
  const fore: Sheet[] = [
    { d: limb([[0, 20, 8], [0, 38, 6.6]]), dye: skin },
    { d: limb([[0, -3, 12], [1, 10, 12.5], [0, 26, 13.5]], 'round', 'flat'), dye: sleeve },
    { d: loop('-14,18! 0,21 15,18! 16,30! 0,33 -15,30!'), dye: 'violet', ink: 3, rows: [{ d: curve('-10,25 0,27 11,25'), gap: 7, r: 1.5 }] },
  ]
  const lag = 0.4
  const arms = (side: 'A' | 'B', at: [number, number], mark = ''): Part[] =>
    armParts({ side, at, upper, fore, elbow: 36, wrist: 35, skin, hand: 0.44, mark, pin: side === 'A' }).map((part) => (mark && part.id.startsWith('arm') ? { ...part, late: lag } : part))
  const person = (mark: string, at: [number, number], length: number): Part[] => [
    { id: `neck${mark}`, on: 'body', at, art: neck(length), ...(mark && { late: lag }) },
    ...eyeParts(eyeOf(mark)),
    { id: `head${mark}`, on: `neck${mark}`, at: [2, -length], art: headOf(mark) },
    { id: `jaw${mark}`, on: `head${mark}`, at: [0, -5], art: jaw },
    { id: `ring${mark}`, on: `head${mark}`, at: [-14, -24], art: ring, hang: true, loose: 0.8 },
    { id: `lick${mark}`, role: 'hair', on: `head${mark}`, at: [-4, -108], art: placed(lick, { flip: mark === '2' }), loose: 0.8 },
    { id: `bowl${mark}`, role: 'bowl', on: `head${mark}`, at: [0, 0], art: bowl, loose: 0 },
    { id: `brow${mark}`, on: `head${mark}`, at: [13, -60], art: brow },
  ]

  return {
    id: 'twins',
    name: 'The Twins',
    tall: 325,
    parts: [
      ...arms('B', [-22, -96], '2'),
      ...arms('B', [46, -92]),
      { id: 'legB2', at: [-22, -70], art: shoe('turquoise') },
      { id: 'legB', at: [56, -70], art: shoe('violet') },
      { id: 'legA2', at: [-50, -70], turn: 3, art: shoe('violet') },
      { id: 'legA', at: [28, -70], turn: -3, art: shoe('turquoise') },
      ...person('2', [-50, -114], 72),
      ...person('', [50, -102], 14),
      { id: 'body', at: [0, -66], art: coat },
      ...arms('A', [-46, -84], '2'),
      ...arms('A', [40, -78]),
    ],
    moods: {
      curious: {
        turn: { body: 1, head: 2, armA: -10, foreA: -80, armB: -30, foreB: -40, neck2: 5, head2: 6, brow2: 14, armA2: 14, foreA2: -92, armB2: -70, foreB2: -40 },
        move: { pupil2: [0, 4], brow2: [2, 2], lid2: [0, 5] }, show: { handA2: 'fist', jaw2: 'frown' },
      },
      tempted: {
        turn: { body: 4, neck: 6, armA: -4, foreA: -98, armB: -10, foreB: -92, neck2: 14, head2: 10, armA2: -108, foreA2: -58, handA2: 20, armB2: -60, foreB2: -40 },
        move: { lid2: [0, 6] }, show: { handA: 'rub', handB: 'rub', jaw: 'grin', handA2: 'cover', jaw2: 'smile' },
      },
      offended: {
        turn: { body: -2, neck: 4, head: -4, armA: -46, foreA: -44, handA: 0, armB: 10, foreB: -80, neck2: -10, head2: -16, armA2: 24, foreA2: -118, handA2: -10, armB2: 10 },
        move: { pupil2: [-10, -2], lid2: [0, 6] }, show: { handA: 'point', handA2: 'heart' },
      },
      shocked: {
        turn: { body: -3, neck: -6, head: -4, armA: -50, foreA: -60, armB: -112, foreB: -20, neck2: 4, head2: -4, armA2: -112, foreA2: -34, handA2: 8, armB2: -150, foreB2: -14 },
        show: { handA: 'spread', handA2: 'cover', jaw2: 'frown' }, move: { pupil2: [4, 3] },
      },
      leaving: {
        turn: { stand: 0, body: -4, neck: 14, head: 0, legA: -16, legB: -22, legA2: 20, legB2: 12, armA: -30, foreA: -30, armB: -80, foreB: -40, neck2: -26, head2: 8, armA2: 40, foreA2: -20, armB2: -128, foreB2: -20 },
        move: { pupil2: [-14, 0] }, show: { handA: 'open', handB: 'spread', handA2: 'fist', jaw2: 'flat' },
      },
      delighted: {
        turn: { body: -1, neck: 4, head: -8, armA: -24, foreA: -96, handA: 0, armB: -140, foreB: -20, neck2: 6, head2: -4, armA2: -84, foreA2: -34, handA2: 20, armB2: 158, foreB2: -10 },
        show: { handA: 'heart', handB: 'spread', handB2: 'spread', jaw2: 'smile', handA2: 'cover' },
      },
    },
    acts: {
      // One of them does it, then the other one does it.
      own: {
        length: 0.95,
        beats: [
          { at: 0, hop: 5, pose: { turn: { head: 16, neck: 8, neck2: -2, head2: 12, armA: -92, foreA: -14, handA: 0 }, move: { brow: [0, -8] }, show: { handA: 'point', jaw: 'open' }, lid: 0.1, look: [1, 0.2] }, push: { head: 200, hair: 300 } },
          { at: 0.42, pose: { turn: { head: -6, neck2: -4, head2: -4, armA: -30, foreA: -110 }, show: { handA: 'heart', jaw: 'grin' }, lid: 0.5, under: 0.5 }, push: { head: -160 } },
        ],
      },
    },
  }
})()

// ---- The Magician: nobody is more surprised than he is

const magician = ((): FigureDef => {
  const skin: Dye = 'skin3'
  const silver: Dye = ['#fbf3e6', '#cdbccb']
  const night: Dye = ['#4b2f8a', '#2a1a56']
  const eye: Eye = { shape: loop('-16,1 -11,-13 3,-17 15,-9 17,4 8,13 -7,13'), at: [11, -47], lid: ['#b86f48', '#a05a3c'], pupil: 7 }

  const head: Sheet[] = [
    {
      d: loop('-26,-52 -23,-80 4,-92 28,-84 33,-66 34,-56! 42,-63 56,-61 64,-49 61,-36 49,-28 37,-27! 33,-12 16,4 -10,7 -25,-10'),
      dye: skin,
      span: [-92, 28],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(12, -20, 9, 6), dye: ['#e08a68', '#c96a52'], ink: 0 }, { d: oval(55, -51, 9, 8), dye: ['#e08a68', '#c96a52'], ink: 0 }],
      lines: [{ d: curve('51,-32 45,-37 41,-32 43,-28'), w: 2 }, { d: curve('-3,-31 9,-28 20,-31'), w: 1.7 }, { d: curve('28,-24 23,-16 23,-8'), w: 1.8 }],
    },
    { d: loop('-18,-52 -8,-56 -1,-47 -5,-34 -11,-26 -19,-28 -24,-39'), dye: skin, ink: 3.2, lines: [{ d: curve('-17,-41 -10,-49 -6,-42 -10,-34'), w: 1.8 }] },
    { d: loop('-22,-84! -8,-86! -10,-68 -13,-54! -22,-56 -40,-46! -36,-56 -46,-62! -36,-66 -40,-76! -28,-74'), dye: silver, ink: 3, lines: [{ d: curve('-14,-76 -17,-66 -26,-62'), w: 1.6 }] },
  ]
  const jawOf = (lip: string, low = '34,14 18,22 -6,17'): Sheet => ({ d: loop(`-8,-9! ${lip} ${low}`), dye: skin, span: [-86, 32], edge: 0.3, melt: [[-5, 2, 14], [3, -9, 9]] })
  const jaw = {
    flat: jawOf('14,-5 35,-7! 38,1'),
    smile: jawOf('8,-14! 21,-1 39,-9! 41,1'),
    frown: jawOf('12,3! 23,-7 37,-2! 38,5'),
    grin: [{ d: loop('4,-14! 38,-13! 36,6 14,4'), dye: teeth, ink: 2, edge: 0.2, lines: [15, 24, 31].map((x) => ({ d: `M${x},-14L${x + 1},8`, w: 1.2 })) } satisfies Sheet, jawOf('4,-13! 17,6 39,-2! 42,6', '36,18 18,28 -6,19')],
    open: [{ d: loop('6,-18! 38,-19! 44,10 16,14'), dye: throat, ink: 2, patches: [{ d: oval(28, 11, 11, 6), dye: 'rose', ink: 1.4 }] } satisfies Sheet, jawOf('8,5! 21,16 42,9! 46,17', '38,29 18,35 -6,22')],
  }
  const beard: Sheet = {
    d: loop('-13,-5! 0,-9 13,-7! 14,8 9,24 10,38 20,44 27,36 21,31! 30,24 39,34 34,52 16,58 -1,48 -6,28 -12,10'), dye: silver, ink: 3.2,
    lines: [{ d: curve('0,-3 2,14 2,34 8,46'), w: 1.7 }],
    rows: [{ d: curve('-6,2 -3,20 2,38 14,51'), gap: 9, r: [1.8, 1.5, 1.2], shape: 'slit' }],
  }

  /** Fingers that arrive before he does. Wrist at 0,0, pointing down. */
  type Bone = [x: number, y: number, r: number][]
  const longHand = (fingers: Bone[], thumb: Bone, thumbOver = false): Sheet[] => {
    const finger = (bone: Bone): Sheet => ({
      d: limb(bone, 'flat'), dye: skin, span: [-40, 60], ink: 3, melt: [[bone[0]![0], bone[0]![1], bone[0]![2] * 1.7]],
      lines: bone.slice(1, -1).map(([x, y, r]) => ({ d: curve(`${x - 1},${y - r * 0.8} ${x + 1},${y} ${x - 1},${y + r * 0.3}`), w: 1.4 })),
    })
    const palm: Sheet = { d: loop('-7,-8 8,-10 24,-13 34,-10 36,2 32,12 20,13 6,9 -7,7'), dye: skin, span: [-40, 60], ink: 3.2 }
    const all = thumbOver ? [...fingers.map(finger), palm, finger(thumb)] : [finger(thumb), palm, ...fingers.map(finger)]
    return placed(all, { turn: 90, size: 0.92 })
  }
  const hands = {
    open: longHand([[[28, 9, 5], [50, 14, 4.4], [72, 8, 3.2]], [[30, 4, 5], [56, 5, 4.5], [82, -6, 3.2]], [[31, -2, 5], [58, -6, 4.5], [82, -22, 3.2]], [[29, -7, 5], [54, -16, 4.4], [72, -36, 3.2]]], [[12, -8, 5.4], [22, -24, 4.8], [36, -36, 3.6]]),
    spread: longHand([[[26, 10, 5], [44, 26, 4.4], [58, 46, 3.2]], [[30, 5, 5], [56, 14, 4.5], [82, 22, 3.2]], [[31, -2, 5], [60, -6, 4.5], [90, -8, 3.2]], [[29, -8, 5], [54, -24, 4.5], [76, -44, 3.2]]], [[12, -8, 5.4], [16, -28, 4.8], [14, -48, 3.6]]),
    point: longHand([[[28, 9, 5], [42, 14, 4.6], [30, 20, 4]], [[30, 4, 5], [48, 9, 4.8], [36, 17, 4]], [[31, 0, 5], [50, 3, 4.8], [40, 11, 4]], [[29, -7, 5], [58, -11, 4.5], [92, -10, 3.2]]], [[12, -8, 5.4], [26, -20, 4.8], [44, -20, 3.6]]),
    fist: longHand([[[26, 9, 5], [46, 16, 4.4], [40, 34, 3.4]], [[29, 4, 5], [54, 8, 4.5], [54, 30, 3.4]], [[30, -2, 5], [60, -1, 4.5], [66, 22, 3.4]], [[29, -7, 5], [60, -11, 4.5], [76, 10, 3.4]]], [[12, -4, 5.4], [30, 2, 4.8], [44, 12, 3.6]], true),
    pinch: longHand([[[26, 9, 5], [46, 20, 4.4], [68, 22, 3.2]], [[29, 4, 5], [56, 11, 4.5], [80, 10, 3.2]], [[30, -2, 5], [60, -4, 4.5], [84, -14, 3.2]], [[29, -7, 5], [52, -26, 4.5], [58, -4, 3.4]]], [[12, -8, 5.4], [32, -22, 4.8], [54, -4, 3.6]]),
  }

  const star = (x: number, y: number, r: number, turn = 0) => ({ x, y, r, shape: 'star' as const, turn })
  const topper: Sheet[] = [
    {
      d: loop('-29,4! -30,-26 -42,-62! 0,-69 40,-66! 31,-30 29,4!'), dye: 'violet',
      patches: [{ d: loop('-34,-22! 0,-17 36,-22! 36,6! -34,6!'), dye: 'turquoise', ink: 2.4 }],
      holes: [star(-16, -44, 6.5, 10), star(12, -48, 8.5, -8)],
      rows: [{ d: curve('-24,-8 0,-5 24,-8'), gap: 9, r: 2.6, shape: 'diamond' }],
      lines: [{ d: curve('26,-60 22,-46 22,-34'), w: 1.7 }],
    },
    { d: loop('-52,-3! -28,0 2,1 32,-1 60,-9! 52,8 28,12 -4,13 -34,11'), dye: 'violet', rows: [{ d: curve('-40,5 0,7 46,2'), gap: 8, r: 1.5 }] },
  ]
  const flap: Sheet = { d: oval(40, -4, 42, 13), dye: 'violet', ink: 3.4, rows: [{ d: oval(40, -4, 33, 7), gap: 9, r: 1.4 }], patches: [{ d: oval(40, -4, 26, 4.5), dye: 'turquoise', ink: 1.8 }] }
  const peeping = (x: number, y: number, wide: number): Sheet[] => [
    { d: oval(x, y, wide, 9), dye: 'steam', ink: 2.4, edge: 0 },
    { d: oval(x + 2.6, y + 1, 3.6), dye: 'ink', ink: 0, edge: 0, holes: [{ x: x + 4, y: y - 0.4, r: 1.1 }] },
  ]
  const lodger = {
    hat: [
      { d: loop('-18,-10! 18,-10! 20,30! -20,30!'), dye: night, ink: 3 } satisfies Sheet,
      ...peeping(-8, 5, 7), ...peeping(9, 5, 7.6),
      { d: loop('-17,-10! -18,-32 0,-41 18,-33 17,-10!'), dye: 'rose', ink: 3.4, patches: [{ d: loop('-22,-20! 0,-16 22,-20! 22,-6! -22,-6!'), dye: 'saffron', ink: 2 }], holes: [star(1, -28, 4.6)] } satisfies Sheet,
      { d: loop('-28,-12! 0,-8 30,-14! 24,-4 0,-3 -22,-4'), dye: 'rose', ink: 3.2 } satisfies Sheet,
    ],
    rabbit: [
      { d: loop('-14,-12! -26,-44 -20,-66 -10,-60 -4,-36 -4,-16!'), dye: 'bone', ink: 3.4, patches: [{ d: loop('-13,-20 -19,-46 -16,-56 -10,-40'), dye: 'rose', ink: 1.4 }] } satisfies Sheet,
      { d: loop('2,-16! 4,-46 14,-68 23,-60 20,-34 14,-12!'), dye: 'bone', ink: 3.4, patches: [{ d: loop('8,-20 10,-46 16,-57 15,-34'), dye: 'rose', ink: 1.4 }] } satisfies Sheet,
      { d: loop('-20,30! -21,-4 -10,-20 8,-21 22,-10 27,2 22,30!'), dye: 'bone', ink: 3.4, lines: [{ d: curve('18,3 23,5 27,2'), w: 1.8 }] } satisfies Sheet,
      ...peeping(-5, -3, 7), ...peeping(11, -3, 7.6),
    ],
  }

  const jacket: Sheet[] = [
    { d: loop('-14,-110! 12,-112! 24,-92 30,-60 28,-24 26,10! -22,10!'), dye: 'bone' },
    {
      d: loop('2,-84! 20,-70 30,-54 29,-24 25,2! 14,12! 2,2!'), dye: 'saffron', ink: 3, holes: [star(14, -44, 4.6), star(15, -26, 4.6), star(14, -9, 4.6)],
      lines: [{ d: curve('20,-66 22,-40 20,0'), w: 1.7 }],
    },
    {
      d: loop('-12,-112! -28,-92 -30,-50 -26,-16 -34,34! -16,44 -4,36! -8,14 6,-6! 10,-40 4,-76 2,-110!'), dye: night,
      lines: [{ d: curve('0,-100 -4,-80 6,-62 7,-30'), w: 2 }],
    },
    { d: loop('8,-108! -8,-116! -6,-96! 8,-103 22,-94! 24,-114!'), dye: 'turquoise', ink: 3, holes: [{ x: 8, y: -105, r: 1.8 }] },
  ]
  const lining: Sheet = {
    d: loop('6,-108! -30,-100 -54,-60 -70,0 -104,66! -76,60 -56,76! -34,62 -14,74! 0,62 14,70! 22,30 10,-20'), dye: 'saffron',
    lines: [{ d: curve('-6,60 -2,20 -8,-20'), w: 2 }, { d: curve('-46,64 -34,30 -34,0'), w: 2 }],
  }
  const cape: Sheet = {
    d: loop('16,-108! -14,-110 -40,-92 -54,-54 -68,-2 -114,58! -92,56 -74,72! -58,58 -40,72! -30,56 -16,64! -12,24 -16,-18 -8,-62 14,-94!'), dye: 'violet',
    holes: [star(-34, -66, 7, 12), star(-26, -36, 10, -10), star(-48, -18, 6.5, 20), star(-34, 6, 12, 4), star(-62, 22, 8.5, -14), star(-30, 38, 7.5, 10), star(-82, 48, 6, 16), star(-55, 48, 6, -6), star(-15, -84, 5, 6)],
    lines: [{ d: curve('-40,64 -44,34 -46,10'), w: 1.9, taper: 'end' }, { d: curve('-74,62 -64,40 -58,34'), w: 1.8, taper: 'end' }],
    rows: [{ d: curve('8,-92 -10,-64 -21,-20 -17,24 -21,52'), gap: 9, r: 1.5 }],
  }
  const collar: Sheet = {
    d: loop('24,-104! 6,-114 -18,-120 -38,-134 -58,-160! -54,-124 -38,-98 -10,-86 14,-88!'), dye: 'saffron',
    rows: [{ d: curve('-50,-142 -36,-116 -14,-101 14,-97'), gap: 9, r: [1.4, 2.4, 2.4], shape: 'drop', turn: 90 }],
  }
  const clasp: Sheet = { d: oval(14, -98, 7), dye: 'turquoise', ink: 2.8, holes: [star(14, -98, 4)] }

  const leg: Sheet[] = [
    {
      d: loop('-10,66! 10,66! 14,73 28,74 44,71 62,75! 58,84! -12,84! -14,74'), dye: 'walnut', ink: 3.6, holes: [star(16, 78, 3.4)], lines: [{ d: curve('10,68 12,74 20,76'), w: 1.7 }],
    },
    { d: loop('-15,-16! 15,-16! 15,14 10,40 13,72! 0,75 -13,72! -10,40 -16,14'), dye: night, lines: [{ d: curve('0,66 -2,40 1,12'), w: 1.7 }], rows: [{ d: curve('-9,64 -7,40 -11,8'), gap: 11, r: 1.6, shape: 'slit', turn: 90 }] },
  ]
  const upper: Sheet = { d: limb([[0, -4, 14], [1, 18, 13], [0, 46, 11]], 'round', 'flat'), dye: night, lines: [{ d: curve('-11,34 -3,29 3,33'), w: 1.8 }] }
  const fore: Sheet[] = [
    { d: limb([[0, 30, 8], [0, 48, 6.6]]), dye: skin },
    { d: loop('-13,28! 0,31 13,28! 15,42! 0,46 -14,42!'), dye: 'steam', ink: 2.8, holes: [star(0, 37, 3.4)] },
    { d: limb([[0, -3, 11], [2, 14, 11.5], [0, 34, 15]], 'round', 'flat'), dye: night, rows: [{ d: curve('-11,28 0,31 12,28'), gap: 6.5, r: 1.4 }] },
  ]

  /** The price: the small end first, or the big end first. No digits, because the stage mirrors him. */
  const ticket = (sizes: number[], dye: Dye): Sheet => ({
    d: loop('-40,-3! -29,-20! 40,-21! 41,20! -28,22!'), dye, ink: 3.2, holes: [{ x: -30, y: -1, r: 2.6 }],
    patches: sizes.map((size, i) => ({ d: oval(-13 + i * 19, 0, size), dye: 'madder', ink: 2 })),
  })
  const tricks = {
    wand: { d: limb([[-24, 0, 3], [58, 0, 2.4]]), dye: 'ink', ink: 1.6, patches: [{ d: loop('42,-8! 70,-8! 70,8! 42,8!'), dye: 'steam', ink: 1.6 }, { d: loop('-40,-8! -16,-8! -16,8! -40,8!'), dye: 'steam', ink: 1.6 }] } satisfies Sheet,
    front: ticket([4, 7, 12], 'steam'),
    edge: { d: limb([[0, -20, 2], [0, 20, 2]]), dye: 'steam', ink: 2.6 } satisfies Sheet,
    back: ticket([12, 7, 4], 'saffron'),
    flowers: [
      ...[[-20, -34, -24], [2, -46, 0], [24, -36, 26]].map(([x, y]): Sheet => ({ d: limb([[0, 6, 2], [x! * 0.5, y! * 0.5, 2], [x!, y!, 1.6]]), dye: 'leaf', ink: 2 })),
      ...([[-22, -38, 'rose'], [2, -52, 'madder'], [26, -40, 'saffron']] as const).map(([x, y, dye]): Sheet => ({
        d: loop([0, 1, 2, 3, 4].map((i) => { const a = i * 1.257 - 1.57, b = a + 0.628; return `${x + Math.cos(a) * 15},${y + Math.sin(a) * 15} ${x + Math.cos(b) * 7},${y + Math.sin(b) * 7}!` }).join(' ')), dye, ink: 2.8, holes: [{ x, y, r: 3.4 }],
      })),
    ],
  }
  const silk = (dye: Dye): Sheet => ({ d: loop('0,-5! 9,2 13,16 8,30 0,42! -8,30 -12,15 -8,2'), dye, ink: 3, rows: [{ d: 'M0,6L0,32', gap: 8, r: [1.4, 2.4, 1.4], shape: 'diamond' }], lines: [{ d: curve('-6,8 -2,16 -5,28'), w: 1.5 }] })
  const silks = (['rose', 'turquoise', 'saffron', 'madder', 'violet'] as const).map((dye, i): Part => ({
    id: `silk${i}`, on: i ? `silk${i - 1}` : 'handB', at: i ? [0, 37] : [2, 34], art: { out: silk(dye) }, show: '', hang: true, loose: 0.85, turn: [-34, 26, -16, 20, -10][i]!,
  })).reverse()
  const smoke: Sheet[] = ([[-58, -26, 30], [44, -18, 24], [-18, -14, 27], [14, -34, 22], [-40, -58, 20]] as const).map(([x, y, r], i): Sheet => ({
    d: loop([0, 1, 2, 3, 4, 5].map((k) => { const a = k * 1.047 + i; return `${x + Math.cos(a) * r},${y + Math.sin(a) * r * 0.8} ${x + Math.cos(a + 0.52) * r * 0.82},${y + Math.sin(a + 0.52) * r * 0.66}!` }).join(' ')),
    dye: ['#ffffff', '#c9d5e6'], ink: 3, edge: 0.5, lines: [{ d: curve(`${x - r * 0.4},${y + 3} ${x},${y - r * 0.35} ${x + r * 0.4},${y}`), w: 1.7 }],
  }))

  const arm = (side: 'A' | 'B', at: [number, number]): Part[] => armParts({ side, at, upper, fore, elbow: 42, wrist: 46, skin }).map((part) => (part.id.startsWith('hand') ? { ...part, art: hands } : part))
  return {
    id: 'magician',
    name: 'The Magician',
    tall: 340,
    parts: [
      ...silks,
      ...arm('B', [12, -94]),
      { id: 'lining', role: 'cape', on: 'body', at: [-4, 0], art: lining, loose: 0.6 },
      { id: 'legB', at: [14, -84], turn: -5, art: leg },
      { id: 'legA', at: [-8, -84], turn: 3, art: leg },
      { id: 'body', at: [0, -84], art: jacket },
      { id: 'collar', on: 'body', at: [0, 0], art: collar, loose: 0 },
      ...eyeParts(eye),
      { id: 'lodger', on: 'hat', at: [-1, -80], art: lodger, loose: 0.1 },
      { id: 'flap', on: 'hat', at: [-40, -64], turn: -74, art: flap, loose: 0.6 },
      { id: 'head', on: 'body', at: [8, -106], art: head },
      { id: 'jaw', on: 'head', at: [0, -5], art: jaw },
      { id: 'beard', on: 'jaw', at: [22, 15], art: beard, loose: 0.7 },
      { id: 'hat', on: 'head', at: [-1, -92], turn: -5, art: topper, loose: 0.4 },
      { id: 'brow', on: 'head', at: [13, -70], art: { d: loop('-17,6! -10,-7 5,-10 21,0! 6,-2 -6,2'), dye: silver, ink: 2.2 } },
      { id: 'cape', on: 'body', at: [0, 0], art: [cape, clasp], loose: 0.6 },
      ...arm('A', [-8, -88]),
      { id: 'trick', role: 'prop', on: 'handA', at: [-2, 50], art: tricks, show: 'wand', loose: 0.3 },
      { id: 'smoke', at: [0, 0], art: { puff: smoke }, show: '' },
    ],
    moods: {
      curious: { turn: { armA: -34, foreA: -74, handA: -10, trick: 10, armB: 0, foreB: -120, handB: 20 }, show: { handA: 'pinch', handB: 'open' }, move: { lodger: [0, 2] } },
      tempted: { turn: { armA: -12, foreA: -92, handA: -6, armB: -56, foreB: -44, handB: 16, flap: -34, lodger: 10 }, show: { handA: 'open', handB: 'fist', trick: '' }, move: { lodger: [5, -12] } },
      offended: { turn: { body: -8, armA: 30, foreA: -118, handA: 44, armB: 30, foreB: -40, flap: 76, cape: -10 }, show: { handA: 'fist', handB: 'fist', trick: '' }, move: { lodger: [0, 44] } },
      shocked: { turn: { armA: -58, foreA: -52, handA: -14, trick: 134, armB: -138, foreB: -10, flap: -40 }, show: { handA: 'fist', trick: 'flowers', lodger: 'rabbit' }, move: { lodger: [0, -6], brow: [0, -7] }, look: [0.7, -0.3] },
      leaving: { turn: { armA: 46, foreA: -34, handA: 10, armB: -148, foreB: -4, handB: -10, cape: 16, flap: 70, hat: 14 }, show: { handA: 'fist', handB: 'pinch', trick: '', smoke: 'puff', jaw: 'smile' }, move: { lodger: [0, 40] } },
      delighted: { turn: { body: -7, armA: -4, foreA: -96, handA: -6, armB: -118, foreB: -14, flap: -36, lodger: 8, cape: -10 }, show: { handA: 'open', trick: '', silk: 'out' }, move: { lodger: [0, -20], brow: [0, -6] } },
    },
    acts: {
      // The price goes round. Nobody told him that it really would.
      own: {
        length: 2,
        beats: [
          { at: 0, pose: { turn: { armA: -58, foreA: -44, handA: 0, trick: 88, armB: -110, foreB: -50, handB: 30 }, show: { handA: 'pinch', handB: 'open', trick: 'front', jaw: 'smile' }, lid: 0.4, look: [0.9, 0.2] }, push: { body: 120, cape: 200 } },
          { at: 0.55, pose: { turn: { armA: -62, foreA: -46, handA: 10, trick: 88, armB: -84, foreB: -40 }, show: { handA: 'pinch', handB: 'spread', trick: 'edge' }, lid: 0.9 }, push: { armA: -300 } },
          { at: 0.68, pose: { turn: { armA: -62, foreA: -46, handA: 10, trick: 88, armB: -84, foreB: -40 }, show: { handA: 'pinch', handB: 'spread', trick: 'back', jaw: 'smile' }, lid: 0.9 } },
          { at: 1.05, mood: 'shocked', hop: 10, pose: { turn: { armA: -58, foreA: -44, handA: 0, trick: 88 }, show: { handA: 'pinch', trick: 'back' }, look: [1, 0.3] }, push: { head: -200, hat: -160 } },
        ],
      },
    },
  }
})()

// ---- The Ghost: no, not the curtain

const ghost = ((): FigureDef => {
  const pale: Dye = ['#fdfff8', '#cdeae0']
  const fold: Dye = ['#d9f3ea', '#a6d8d2']
  const eye: Eye = { shape: loop('-14,3 -11,-10 1,-15 13,-10 16,3 7,11 -6,11'), at: [13, -38], lid: ['#e3f6ee', '#b5ded7'], pupil: 7.6 }

  const head: Sheet[] = [
    {
      d: loop('-52,26! -54,-12 -50,-56 -48,-90! -36,-82 -24,-94! -12,-84 0,-95! 12,-85 24,-93! 36,-83 47,-88! 47,-64 48,-46! 59,-44 65,-34 58,-25 47,-25! 47,-4 54,24! 38,14 24,28! 2,16 -22,29! -38,18'),
      dye: pale,
      cuts: [eyeCut(eye)],
      lines: [
        ...['-42,18 -44,-20 -38,-60 -36,-80', '-24,20 -28,-14 -22,-52 -12,-82', '-6,14 -10,-2 -9,-14'].map((d) => ({ d: curve(d), w: 1.9 })),
        ...['12,-83 13,-76 15,-70', '36,-81 35,-72 36,-64'].map((d) => ({ d: curve(d), w: 1.8, taper: 'end' as const })),
        { d: curve('1,-21 12,-17 25,-21'), w: 1.8 }, { d: curve('54,-31 49,-34 46,-30'), w: 1.7 },
      ],
      rows: [{ d: curve('-35,8 -36,-30 -26,-70'), gap: 13, r: 2.2, shape: 'drop' }],
    },
  ]
  /** He has no chin to speak of. */
  const mouth = {
    flat: { d: limb([[12, 0, 1.4], [20, -3, 1.8], [27, 1, 1.8], [36, -2, 1.3]]), dye: 'ink', ink: 1 } satisfies Sheet,
    smile: { d: limb([[10, -5, 1.4], [20, 2, 2], [31, 1, 2], [40, -7, 1.3]]), dye: 'ink', ink: 1 } satisfies Sheet,
    frown: { d: limb([[13, 4, 1.4], [21, -3, 2], [30, -3, 2], [37, 4, 1.3]]), dye: 'ink', ink: 1 } satisfies Sheet,
    grin: { d: loop('7,-9! 24,-4 42,-11! 38,5 25,10 13,5'), dye: throat, ink: 2.6, patches: [{ d: loop('0,-16! 48,-18! 42,-3 25,2 8,-2'), dye: teeth, ink: 1.4 }] } satisfies Sheet,
    open: { d: loop('16,-6 27,-10 36,-3 36,13 26,20 16,12'), dye: throat, ink: 2.8, patches: [{ d: oval(27, 15, 8, 5), dye: 'rose', ink: 1.2 }] } satisfies Sheet,
  }
  const blush: Sheet = { d: oval(0, 0, 11, 7), dye: ['#ffb9c2', '#f59bab'], ink: 0, edge: 0, rows: [{ d: 'M-5,1L6,-1', gap: 5, r: 1.3 }] }
  /** It came along when he left the window. */
  const rail: Sheet[] = [
    { d: limb([[-76, 1, 4.2], [0, -1, 4.2], [80, 1, 4.2]]), dye: 'walnut', ink: 3 },
    ...[-84, 88].map((x): Sheet => ({ d: oval(x, 1, 9), dye: 'saffron', ink: 3, holes: [{ x, y: 1, r: 2.6 }] })),
  ]
  const hooks = [-47, -24, 0, 24, 46].map((x, i): Part => ({
    id: `hook${i}`, role: 'hook', on: 'head', at: [x, [-86, -90, -91, -89, -84][i]!], loose: 0.4,
    art: { d: `${oval(0, -8, 8, 10)}${oval(0, -8, 4.4, 6.4)}`, dye: 'saffron', ink: 2.4 },
  }))

  const drape: Sheet = {
    d: loop('-45,-5! -51,-20 -57,-44 -55,-74 -40,-98 -6,-108 28,-102 46,-80 50,-48 45,1! 14,11 -22,8'), dye: pale,
    lines: ['-34,2 -42,-20 -46,-60', '-18,4 -21,-28 -20,-66', '2,6 6,-24 4,-56', '20,4 26,-20 26,-52', '36,0 40,-18 40,-44'].map((d) => ({ d: curve(d), w: 1.9, taper: 'end' as const })),
    rows: ['-38,2 -48,-32 -51,-66', '-24,2 -31,-32 -33,-62', '-7,2 -8,-30 -8,-58', '11,2 16,-28 15,-56', '28,2 33,-26 33,-50'].map((d) => ({ d: curve(d), gap: 14, r: [4, 2.6, 1.4], shape: 'drop' as const, turn: 90 })),
  }
  /** From here on he is mostly not there. */
  const lace = (y: number, xs: number[], rx: number, ry: number) =>
    xs.map((x) => moved(loop(`0,${-ry}! ${rx},${ry * 0.2} 0,${ry} ${-rx},${ry * 0.2}`), { x, y: y - Math.abs(x) * 0.05, turn: -x * 0.32 }))
  const skirt: Sheet = {
    d: loop('-42,-18! -46,8 -56,48 -70,96! -56,112 -42,99! -26,116 -10,101! 6,117 21,101! 38,114 53,98! 62,108 74,90! 60,46 48,8 42,-18!'), dye: ['#effcf6', '#c2e9e0'], ink: 3.2, edge: 0.6,
    cuts: [...lace(43, [-43, -26, -9, 8, 25, 43], 6, 9.5), ...lace(67, [-53, -33, -12, 9, 30, 51], 8, 12)],
    holes: [-38, -23, -8, 8, 23, 38].map((x) => ({ x, y: 22 - Math.abs(x) * 0.05, r: 4.8, shape: 'drop', turn: -x * 0.32 })),
    rows: [
      { d: curve('-61,87 -30,91 0,92 32,91 64,85'), gap: 11, r: 4.2, shape: ['diamond', 'round'] },
      { d: curve('-62,99 -56,104 -48,99'), gap: 6.5, r: 2 }, { d: curve('-33,102 -26,108 -18,102'), gap: 6.5, r: 2 },
      { d: curve('-3,103 6,109 14,103'), gap: 6.5, r: 2 }, { d: curve('29,103 38,107 46,101'), gap: 6.5, r: 2 },
    ],
  }
  const cord: Sheet[] = [
    { d: loop('-49,-14! -20,1 14,3 47,-6! 47,5! 14,14 -22,12 -50,-3!'), dye: 'turquoise', ink: 3.2, lines: [-38, -26, -14, -2, 10, 22, 34].map((x) => ({ d: `M${x - 3},${-1 - Math.abs(x) * 0.12}L${x + 3},${11 - Math.abs(x) * 0.12}`, w: 1.6 })) },
  ]
  const tassel: Sheet[] = [
    { d: limb([[0, -3, 2.6], [3, 12, 2.4], [0, 24, 2.6]]), dye: 'turquoise', ink: 2.2 },
    { d: loop('-6,20! 6,20! 11,46! 5,42 0,48! -5,42 -11,46!'), dye: 'turquoise', ink: 2.8, rows: [{ d: 'M-5,26L6,26', gap: 5, r: 1.4 }], lines: [{ d: 'M-2,30L-4,42', w: 1.4 }, { d: 'M3,30L4,42', w: 1.4 }] },
  ]
  const slipper: Sheet[] = [
    { d: loop('-24,-4! 38,-4! 40,5 30,8 -20,8 -27,3'), dye: 'walnut', ink: 3 },
    {
      d: loop('-2,-5! 0,-20 12,-26 28,-22 40,-10 39,-2! 12,0 -2,0!'), dye: 'turquoise', ink: 3.4, rows: [{ d: curve('4,-6 14,-8 32,-7'), gap: 7, r: 1.6 }],
    },
    { d: loop('28,-22 22,-30 30,-36 39,-32 42,-22 34,-16'), dye: 'saffron', ink: 2.8, holes: [{ x: 32, y: -26, r: 1.8 }] },
  ]
  const upper: Sheet = { d: limb([[0, -4, 15], [-2, 16, 15], [0, 40, 13]], 'round', 'flat'), dye: pale, lines: [{ d: curve('-10,32 -3,24 -4,10'), w: 1.7 }], rows: [{ d: curve('5,8 4,34'), gap: 11, r: [1.4, 2.4], shape: 'drop' }] }
  const fore: Sheet[] = [{
    d: loop('-13,-10! 12,-11! 14,14 15,34! 6,38 2,46 -6,60 -13,66! -20,48 -18,20'), dye: pale,
    lines: [{ d: curve('-8,54 -8,34 -4,16'), w: 1.7, taper: 'end' }], rows: [{ d: curve('-13,52 -11,30 -6,8'), gap: 11, r: [3.4, 2], shape: 'drop' }, { d: curve('-2,38 5,31 11,30'), gap: 6.5, r: 1.5 }],
  }]
  const side = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => [i % 2 ? 74 : 81, -37 * i] as const)
  const bricks: Sheet = {
    d: loop([...side.map(([x, y], i) => `${-x},${y}! ${-x + 1},${y - 36 + (i % 3)}!`), '-30,-374! 20,-368!', ...side.toReversed().map(([x, y], i) => `${x},${y - 36 + (i % 2)}! ${x - 1},${y}!`)].join(' ')),
    dye: ['#9b4f86', '#4b2a63'], edge: 0.3,
    lines: side.flatMap(([, y], i) => [
      ...(i ? [{ d: curve(`-74,${y + 1} 0,${y - 1} 73,${y + 1}`), w: 2.2, taper: 'none' as const }] : []),
      ...[-40, 8, 54].map((x) => ({ d: `M${x - (i % 2) * 24},${y - 1}l1,-34`, w: 2.2, taper: 'none' as const })),
    ]),
    rows: [{ d: 'M-58,-352L58,-354', gap: 15, r: 3.6, shape: 'diamond' }],
  }

  const hand: Dye = ['#f4fff8', '#b9e2d9']
  const arm = (side: 'A' | 'B', at: [number, number]): Part[] => armParts({ side, at, upper, fore, elbow: 36, wrist: 38, skin: hand, hand: 0.44 })
  const sorry: Pose = { turn: { stand: 0, body: 12, head: 16, armA: -10, foreA: -124, armB: 0, foreB: -100 }, show: { blush: 'a', handA: 'heart', jaw: 'smile' }, lid: 0.8, look: [0.6, 1] }
  const away: Pose['move'] = { body: [-78, 0], slipA: [-76, 0], slipB: [-76, 0] }
  return {
    id: 'ghost',
    name: 'The Ghost',
    tall: 340,
    parts: [
      { id: 'slipB', role: 'legB', at: [26, -30], turn: 16, art: slipper, loose: 0.6 },
      { id: 'slipA', role: 'legA', at: [-20, -22], turn: 24, art: slipper, loose: 0.6 },
      ...arm('B', [34, -72]),
      { id: 'skirt', on: 'body', at: [0, 0], art: skirt, loose: 0.9 },
      { id: 'body', at: [0, -156], art: drape, late: 0.12 },
      { id: 'cord', on: 'body', at: [0, 2], art: cord, loose: 0 },
      { id: 'tassel', on: 'body', at: [-28, 6], art: tassel, hang: true, loose: 0.85 },
      { id: 'rail', on: 'head', at: [0, -102], turn: -3, art: rail, loose: 0.5 },
      ...hooks,
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [2, -88], art: head, loose: 0.6, late: 0.12 },
      { id: 'blush', on: 'head', at: [8, -13], art: { a: blush }, show: '' },
      { id: 'jaw', on: 'head', at: [0, -6], art: mouth },
      { id: 'brow', on: 'head', at: [15, -62], art: { d: limb([[-12, 3, 1.6], [0, -2, 2.8], [14, 1, 1.4]]), dye: ['#6fb9b8', '#3f8f95'], ink: 1.8 } },
      ...arm('A', [-24, -70]),
      { id: 'wall', at: [-78, 0], art: { bricks }, show: '' },
    ],
    moods: {
      curious: { turn: { stand: 0, body: 2, head: 6, brow: -16, armA: 4, foreA: -96, handA: 24, armB: -6, foreB: -92, handB: 20, skirt: 4 }, show: { handA: 'hold', handB: 'open' }, look: [0.7, 0.1] },
      tempted: { turn: { stand: 0, body: 10, head: 8, brow: -20, armA: 2, foreA: -118, handA: 10, armB: -40, foreB: -60, handB: 0, skirt: 10 }, show: { handA: 'cover', handB: 'open', blush: 'a' } },
      offended: { turn: { stand: 0, body: -4, head: -4, brow: 12, armA: -98, foreA: 6, handA: 48, armB: -122, foreB: 12, handB: 58, skirt: -4 }, show: { handA: 'away', handB: 'away', jaw: 'frown', blush: 'a' }, lid: 0.35, look: [0.9, 0] },
      shocked: { turn: { stand: 0, body: -5, head: -7, brow: -18, armA: -44, foreA: -84, handA: -20, armB: -62, foreB: -92, handB: 10, skirt: -12, legA: -24, legB: -16, rail: 12 }, move: { brow: [0, -7], body: [-6, -30], legA: [0, 20], legB: [0, 28] }, show: { handA: 'spread', handB: 'spread' } },
      leaving: { turn: { stand: 0, body: -14, head: 12, brow: -22, armA: -24, foreA: -30, armB: -74, foreB: -30, handB: 30, skirt: 34, legA: -6, legB: -16 }, move: { body: [-16, 6] }, show: { handA: 'open', handB: 'away' }, look: [0.8, 0.6] },
      delighted: { turn: { stand: 0, body: -3, head: -10, brow: -12, armA: -20, foreA: -98, handA: -10, armB: -112, foreB: -34, skirt: -8, legA: 10, legB: -14, rail: -6 }, move: { brow: [0, -6], body: [0, -12] }, show: { handA: 'heart', handB: 'spread', blush: 'a' } },
    },
    acts: {
      // Out of the door, in again through next door's kitchen.
      own: {
        length: 2.3,
        beats: [
          { at: 0, pose: { turn: { stand: 0, body: 0 }, move: away, show: { wall: 'bricks' }, lid: 0.2 } },
          { at: 0.5, pose: { turn: { stand: 0, body: 13, head: 14, brow: -20, armB: -84, foreB: -10 }, move: { ...away, body: [-34, 0], slipB: [-16, 0] }, show: { wall: 'bricks', handB: 'open' }, lid: 0.1, look: [1, 0] } },
          { at: 1, pose: { turn: { stand: 0, body: 4, head: 4, skirt: 22, armA: -60, foreA: -20 }, move: { body: [6, -4] }, show: { wall: 'bricks', blush: 'a', jaw: 'flat' }, look: [-0.8, 0] }, push: { rail: 300 } },
          { at: 1.5, pose: { ...sorry, size: { wall: 0.03 }, show: { ...sorry.show, wall: 'bricks' } } },
          { at: 1.66, pose: sorry },
        ],
      },
    },
    breath: [0.22, 2.4],
  }
})()

// ---- The Rival in a Moustache: Rıfat, as far as the outline goes

const rival = ((): FigureDef => {
  const rifat = counter[0]!
  const skin: Dye = 'skin1'
  const own: Dye = ['#dd7a34', '#a8451c']
  const felt: Dye = ['#3b1f33', '#2a1422']

  /** Rıfat's own sheets, cut along the same line and dyed and pierced anew. */
  const piece = (id: string, name = ''): Sheet[] => sheets(piecesOf(rifat.parts.find((part) => part.id === id)!)[name]!)
  const cutLike = (id: string, looks: Partial<Sheet>[], name?: string): Sheet[] => piece(id, name).map((sheet, i) => ({ ...sheet, ...looks[i] }))

  const eye: Eye = { shape: loop('-19,2! -11,-9 5,-12 21,-1! 9,10 -9,11'), at: [12, -58], lid: ['#f2ac84', '#dc8a68'], pupil: 7.6 }
  const head = cutLike('head', [
    {
      dye: skin,
      cuts: [eyeCut(eye)],
      patches: [
        { d: loop('-50,-110! -20,-114! -18,-74 -26,-62 -22,-50 -30,-34 -50,-28!'), dye: own, ink: 2.2 },
        { d: loop('58,-46 71,-34 66,-20 54,-22 50,-34'), dye: ['#f08a86', '#e26a70'], ink: 0 },
        { d: limb([[36, -13, 1.4], [28, -10, 2.4], [18, -9, 1.2]]), dye: own, ink: 1.6 },
      ],
      rows: [{ d: curve('-38,-86 -34,-68 -38,-50 -41,-36'), gap: 9, r: [1.4, 2, 1.2], shape: 'slit', turn: 70 }],
      holes: [[2, -30], [10, -26], [6, -21], [16, -32]].map(([x, y]) => ({ x: x!, y: y!, r: 1.3 })),
      lines: [
        { d: curve('58,-22 51,-28 47,-22 50,-17'), w: 2.4 },
        { d: curve('-6,-40 4,-37 14,-40'), w: 1.6 },
        { d: curve('38,-72 34,-66 37,-60'), w: 1.8 },
        { d: curve('-26,6 -14,12 0,10'), w: 2, taper: 'end' },
      ],
    },
    { dye: skin },
  ])
  const jaw = Object.fromEntries(Object.keys(piecesOf(rifat.parts.find((part) => part.id === 'jaw')!)).map((name) => {
    const all = piece('jaw', name)
    return [name, all.map((sheet, i) => (i === all.length - 1 ? { ...sheet, dye: skin, lines: name === 'grin' ? [] : [{ d: curve('26,31 32,28 36,30'), w: 1.7 }] } : sheet))]
  }))

  /** Cut from one piece of felt, with the stitches still showing. */
  const whisker = (id: string, seam: string): Sheet[] => cutLike(id, [{
    dye: felt, edge: 0.2, lines: [], rows: [{ d: curve(seam), gap: 7, r: 1.5, shape: 'slit', turn: 90 }],
  }])
  const thread = (spec: string): Sheet => ({ d: limb(spec.split(' ').map((p) => [...p.split(',').map(Number), 1.3] as [number, number, number])), dye: 'steam', ink: 1.9, edge: 0 })
  /** From one ear to the other, by way of the moustache. */
  const strings = {
    up: thread('0,0 22,14 46,24 66,30'),
    low: thread('0,0 12,26 34,48 62,58'),
    high: thread('0,0 24,10 50,12 72,10'),
    slack: thread('0,0 2,30 20,58 46,66'),
  }

  const cap = cutLike('hat', [
    {
      dye: 'turquoise',
      rows: ['-42,-10 -30,-22 -18,-28', '-14,-6 -6,-18 0,-26', '16,-22 20,-12 20,-2', '30,-22 38,-12 42,-2'].map((d) => ({ d: curve(d), gap: 9, r: 2.1, shape: 'slit' as const, turn: 45 })),
    },
    { dye: ['#167f8c', '#0a4a63'] },
    { dye: 'saffron' },
  ])

  const torso = cutLike('body', [
    {
      // half a shirt, and what the belly is made of
      patches: [
        { d: loop('20,-92! 36,-92 62,-96! 66,-78 84,-52 80,-22 64,-6 66,10! 40,2 14,8! 24,-40'), dye: 'steam', ink: 3.2 },
        ...['37,-90! 45,-91! 47,-50 46,3! 38,2! 39,-46', '55,-92! 61,-93! 64,-50 60,-2! 53,1! 56,-48'].map((d) => ({ d: loop(d), dye: 'rose' as const, ink: 1.4 })),
        { d: oval(50, -50, 5.5), dye: 'saffron', ink: 2 },
      ],
      lines: [
        { d: curve('22,-132 28,-118 30,-102'), w: 1.8 },
        ...['50,-50 40,-60 34,-64', '50,-50 58,-62 60,-68', '50,-50 42,-38 36,-34', '50,-50 58,-38 62,-34'].map((d) => ({ d: curve(d), w: 1.7, taper: 'end' as const })),
      ],
      rows: [],
    },
    {
      dye: 'violet',
      patches: [{ d: loop('-2,-150! 14,-150! 20,-116 32,-84 40,-46 36,-8 30,28! 18,28! 24,-10 27,-46 19,-82 7,-114'), dye: 'turquoise', ink: 2.2 }],
      rows: [
        { d: curve('6,-138 14,-108 27,-76 33,-44 28,-6'), gap: 8.5, r: 1.6, shape: 'slit' },
        { d: curve('-6,-134 0,-106 12,-78 18,-46 14,-10'), gap: 11, r: [2, 2.6, 2], shape: 'diamond' },
        { d: oval(-24, -66, 15), gap: 11.8, r: 2.4, shape: 'slit' },
        { d: curve('-44,-104 -36,-122 -24,-134'), gap: 8, r: 1.6 },
      ],
    },
    { dye: ['#6a3cb0', '#3c2274'], patches: [{ d: loop('-33,-44! 0,-38! -1,-30! -34,-35!'), dye: 'turquoise', ink: 2 }] },
    { dye: 'steam' },
    { dye: 'steam' },
    { dye: 'saffron', rows: [{ d: curve('-44,-2 -18,7 14,8 44,0'), gap: 11, r: 2.4, shape: 'slit', turn: 40 }] },
  ])

  /** The lamps are cardboard. */
  const lamps = [0, 1, 2].map((i): Part => ({
    ...rifat.parts.find((part) => part.id === `beltlamp${i}`)!,
    art: piece(`beltlamp${i}`).map((sheet, k) => (k ? { d: sheet.d, dye: 'bone', ink: 3, edge: 0.4, lines: [...(sheet.lines ?? []), { d: `M-6,${24}l12,0`, w: 1.4 }] } : { ...sheet, dye: 'steam' as const })),
  }))

  const tag = (dye: Dye, length = 12): Sheet[] => [
    { d: limb([[0, 0, 1], [1, length / 2, 1], [0, length + 5, 1]]), dye: 'steam', ink: 1.5 },
    {
      d: loop(`-6,${length}! 6,${length}! 12,${length + 8}! 11,${length + 33}! -12,${length + 32}! -11,${length + 7}!`), dye, ink: 2.8,
      holes: [{ x: 0, y: length + 6, r: 2 }],
      lines: [{ d: curve(`-6,${length + 16} 0,${length + 13} 6,${length + 16}`), w: 1.8 }, { d: `M-6,${length + 22}l12,-1`, w: 1.8 }, { d: `M-8,${length + 28}L8,${length + 12}`, w: 1.8, colour: '#c5273f' }],
    },
  ]

  const arms = rifat.parts.filter((part) => /^(arm|fore|hand)[AB]$/.test(part.id)).map((part): Part => {
    if (part.id.startsWith('hand')) return { ...part, art: handPieces(skin, 0.56) }
    const art: Art = part.id.startsWith('fore') ? cutLike(part.id, [{ dye: skin }]) : cutLike(part.id, [{ rows: [{ d: curve('-12,4 -1,10 11,4'), gap: 7, r: 1.6, shape: 'slit' }] }])
    return { ...part, art }
  })
  const arm = (side: string) => arms.filter((part) => part.id.endsWith(side))
  const leg = cutLike('legA', [{}, { dye: 'madder' }, { dye: 'walnut', rows: [{ d: curve('-24,44 -27,22 -25,2'), gap: 8, r: [1.3, 2, 1.3], shape: 'slit' }] }])
  const at = (id: string) => rifat.parts.find((part) => part.id === id)!.at

  const notes: Sheet[] = [
    { d: loop('-3,-30! 34,-33! 37,20! 0,24!'), dye: ['#0f6a78', '#0a4a5c'], ink: 3 },
    {
      d: loop('0,-34! 32,-36! 35,15! 3,18!'), dye: 'steam', ink: 2.4,
      lines: [-26, -18, -10, -2, 6].map((y, i) => ({ d: curve(`6,${y} 12,${y - 2} 18,${y + 1} ${[28, 24, 29, 20, 26][i]},${y - 1}`), w: 1.5 })),
    },
    { d: `${oval(1, -22, 5, 2.6)}${oval(2, -8, 5, 2.6)}${oval(3, 6, 5, 2.6)}`, dye: 'saffron', ink: 1.6 },
  ]

  const parts: Part[] = [
    ...arm('B').slice(0, 1),
    { id: 'notes', on: 'handB', at: [-6, 22], turn: 82, art: { open: notes }, loose: 0.2 },
    ...arm('B').slice(1),
    { id: 'legB', at: at('legB'), art: leg },
    { id: 'legA', at: at('legA'), art: leg },
    { id: 'body', at: at('body'), art: torso },
    ...lamps,
    { id: 'tagcoat', on: 'body', at: [-38, -84], art: tag('bone', 10), hang: true, loose: 0.8 },
    ...eyeParts(eye),
    { id: 'jaw', on: 'head', at: at('jaw'), art: jaw },
    { id: 'head', on: 'body', at: at('head'), art: head },
    { id: 'string', on: 'head', at: [-16, -42], art: strings, loose: 0 },
    { id: 'whiskB', on: 'head', at: at('whiskB'), art: whisker('whiskB', '-6,3 -26,8 -46,11 -62,4'), loose: 0.7, late: 0.25 },
    { id: 'whiskF', on: 'head', at: at('whiskF'), art: whisker('whiskF', '6,3 22,7 40,10 56,2'), loose: 0.7, late: 0.25 },
    { id: 'hat', on: 'head', at: at('hat'), art: cap },
    { id: 'taghat', on: 'hat', at: [58, -2], art: tag('saffron', 9), hang: true, loose: 0.85 },
    { id: 'brow', on: 'head', at: at('brow'), art: { d: loop('-16,4! -6,-3 8,-5 20,2! 8,1 -4,3'), dye: own, ink: 2 } },
    ...arm('A'),
    { id: 'tagarm', on: 'armA', at: [4, 34], art: tag('bone', 8), hang: true, loose: 0.8 },
  ]
  const writing: Pose = { turn: { body: 9, head: 13, armA: -16, armB: -40, foreB: -58 }, show: { handA: 'write', handB: 'hold' }, lid: 0.42, look: [0.8, 0.9] }
  return {
    id: 'rival',
    name: 'The Rival in a Moustache',
    tall: rifat.tall,
    parts,
    moods: {
      curious: { turn: { whiskF: 4, whiskB: 9, armA: -12, foreA: -96, handA: 10, armB: -34, foreB: -62, handB: 0 }, show: { handA: 'write', handB: 'hold', string: 'up' } },
      tempted: { turn: { stand: 3, body: 8, whiskF: 2, whiskB: 22, armA: 4, foreA: -118, handA: 20, armB: -40, foreB: -66 }, show: { handA: 'write', handB: 'hold', jaw: 'grin', string: 'up' } },
      offended: { turn: { whiskF: 46, whiskB: -2, armA: 34, foreA: -112, handA: -44, armB: 12, foreB: -80 }, show: { handA: 'heart', handB: 'hold', jaw: 'flat', string: 'up' } },
      shocked: { turn: { whiskF: 22, whiskB: 12, armA: -8, foreA: -98, handA: -14, armB: -132, foreB: -22 }, move: { whiskF: [4, 34], whiskB: [4, 34] }, show: { handB: 'hold', string: 'low' } },
      leaving: { turn: { whiskF: 74, whiskB: 40, armA: 10, foreA: -70, armB: -60, foreB: -74 }, move: { whiskF: [-24, 34], whiskB: [-24, 34] }, show: { handA: 'write', handB: 'hold', string: 'slack' }, look: [-0.8, 0.1] },
      delighted: { turn: { whiskF: -18, whiskB: -12, jaw: 14, armA: -54, foreA: -40, handA: -10, armB: -128, foreB: -14 }, move: { whiskF: [12, -20], whiskB: [12, -20] }, show: { handA: 'open', handB: 'hold', string: 'high' } },
    },
    acts: {
      // Writes it all down, looks up, and puts back what you moved.
      own: {
        length: 2.1,
        beats: [
          ...[0, 0.13, 0.26, 0.39, 0.52].map((at, i) => ({
            at, pose: { ...writing, turn: { ...writing.turn, foreA: i % 2 ? -96 : -84, handA: i % 2 ? 22 : -2 } }, push: { taghat: i % 2 ? 160 : -160 },
          })),
          { at: 0.7, pose: { turn: { body: 2, head: -6, brow: -12, armA: -64, foreA: -86, handA: -6, armB: -8, foreB: -70 }, move: { brow: [0, -8] }, show: { handA: 'write', handB: 'hold' }, lid: 0, look: [1, 0] } },
          { at: 1.05, pose: { turn: { stand: 4, body: 14, head: 6, armA: -70, foreA: -12, handA: 0, armB: 20, foreB: -70 }, show: { handA: 'grip', handB: 'hold' }, lid: 0.3, look: [1, 0.3] } },
          { at: 1.4, hop: 6, pose: { turn: { stand: -4, body: -9, head: -4, armA: 30, foreA: -104, handA: 0, armB: 10, foreB: -70, whiskF: 34, whiskB: 10 }, show: { handA: 'fist', handB: 'hold', jaw: 'grin' }, lid: 0.4, under: 0.4, look: [0.9, 0] }, push: { body: -200, tagcoat: 500, tagarm: 500 } },
        ],
      },
    },
  }
})()

export const figures: FigureDef[] = [twins, magician, ghost, rival]
