import { placed, sheets } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts, handPieces } from '../limbs.ts'
import { curve, limb, loop, oval } from '../path.ts'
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
  const jawOf = (lip: string, low = '35,15 18,25 -6,17'): Sheet => ({ d: loop(`-8,-9! ${lip} ${low}`), dye: skin, span: [-84, 32], edge: 0.3, melt: [[-5, 5, 13]] })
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
          { at: 0, hop: 5, pose: { turn: { head: 16, neck: 8, armA: -92, foreA: -14, handA: 0 }, move: { brow: [0, -8] }, show: { handA: 'point', jaw: 'open' }, lid: 0.1, look: [1, 0.2] }, push: { head: 200, hair: 300 } },
          { at: 0.42, pose: { turn: { head: -6, armA: -30, foreA: -110 }, show: { handA: 'heart', jaw: 'grin' }, lid: 0.5, under: 0.5 }, push: { head: -160 } },
        ],
      },
    },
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

export const figures: FigureDef[] = [twins, rival]
