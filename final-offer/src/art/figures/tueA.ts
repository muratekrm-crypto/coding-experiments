import { placed, sheets } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { hand, type HandName } from '../hands.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, moved, oval, poly } from '../path.ts'
import type { Art, Dye, FigureDef, Sheet } from '../types.ts'

const teeth: Dye = ['#ffffff', '#ffeccb']
const throat: Dye = ['#74123a', '#3a0a1c']
const gold: Dye = ['#ffcf3a', '#dd8a10']

interface Mouth {
  skin: Dye
  /** Where the dye of the head starts and ends, so that the jaw matches. */
  span: [number, number]
  /** How far forward the lips are. */
  reach?: number
  /** The underside of the chin, from the front to the back. */
  chin?: [number, number][]
  lips?: Dye
  /** Whatever grows on the chin. */
  beard?: Sheet
}

/** The five usual jaws: a mouth line, a chin, and what is behind the lips. */
function jaws({ skin, span, reach = 34, chin = [[30, 16], [18, 22], [4, 20]], lips, beard }: Mouth) {
  const wide = (spec: string) => spec.replace(/(-?[\d.]+),/g, (_, x: string) => `${((Number(x) * reach) / 34).toFixed(1)},`)
  const jaw = (top: string, drop: number, lip: number): Sheet[] => [
    ...(beard ? placed(beard, { y: drop }) : []),
    {
      d: loop(`${wide(top)} ${chin.map(([x, y]) => `${x + drop * 0.2},${y + drop}`).join(' ')} -8,14 -14,5 -7,-3`),
      dye: skin, span, edge: 0.3, melt: [[-8, 6, 12], [1, -2, 9]],
      ...(lips && { patches: [{ d: loop(wide(`20,${lip + 3} 28,${lip - 2} 37,${lip} 37,${lip + 6} 29,${lip + 9} 22,${lip + 8}`)), dye: lips, ink: 1.5 }] }),
    },
  ]
  return {
    flat: jaw('8,3 20,5 34,3! 37,8 32,12', 0, 4),
    smile: jaw('4,-7! 16,4 34,1! 38,7 32,12', 0, 3),
    frown: jaw('10,11! 20,3 33,4! 38,9 33,13', 1, 5),
    grin: [{ d: loop(wide('1,-10! 34,-7! 37,7 23,13 8,9')), dye: teeth, ink: 1.8, edge: 0.2, lines: [10, 18, 27].map((x) => ({ d: wide(`M${x},-9L${x + 0.6},10`), w: 1.2 })) } satisfies Sheet, ...jaw('1,-9! 13,7 35,7! 39,12 33,16', 5, 9)],
    open: [{ d: loop(wide('5,-8! 34,-8! 38,13! 21,18 7,9')), dye: throat, ink: 2, patches: [{ d: oval((21 * reach) / 34, 14, 10, 6), dye: 'rose', ink: 1.4 }] } satisfies Sheet, ...jaw('5,3! 19,14 36,11! 40,16 35,20', 9, 13)],
  }
}

/** A brow: lies on the forehead, thicker in the middle. */
const browOf = (dye: Dye, w = 15): Sheet => ({ d: loop(`${-w},4! ${-w / 2},-4 ${w / 4},-6 ${w + 1},0! ${w / 3},0 ${-w / 3},2`), dye, ink: 1.8 })

// ---- The Poet: the sea has broken over his head, and he has written it all down

const poet = ((): FigureDef => {
  const skin: Dye = 'skin5'
  const sea: Dye = ['#5a68dc', '#2a2b7c']
  const foam: Dye = ['#ffffff', '#cfe0ff']
  const blouse: Dye = ['#f58aa8', '#b8386a']
  const paper: Dye = ['#fffaf0', '#ffeedd']
  /** What lies on the floor lies in the darkest light. */
  const bright: Dye = ['#ffffff', '#ffe3cf']
  const eye: Eye = { shape: loop('-17,3! -9,-10 5,-12 18,0! 9,10 -8,10'), at: [10, -46], lid: ['#8d5236', '#6d3a29'], pupil: 7.8 }

  const head: Sheet[] = [
    {
      d: loop('-18,4 -30,-18 -34,-50 -22,-78 4,-86 26,-78 34,-62 37,-50 50,-46 66,-50 75,-46 70,-34 54,-24 40,-20! 43,-14 38,-10! 26,2 8,10'),
      dye: skin,
      span: [-86, 26],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(13, -20, 10), dye: ['#c4524a', '#9c3a40'], ink: 0 }],
      lines: [{ d: curve('62,-37 55,-40 52,-34'), w: 1.9 }, { d: curve('-8,-37 -13,-41 -16,-47'), w: 1.6, taper: 'end' }],
      rows: [{ d: oval(13, -20, 6), gap: 6.3, r: 1.4 }],
    },
    { d: loop('-14,-42 -24,-50 -33,-42 -31,-27 -23,-19 -14,-26'), dye: skin, ink: 3.2, lines: [{ d: curve('-18,-38 -26,-40 -26,-30 -20,-26'), w: 1.8 }] },
  ]
  const beard: Sheet = { d: loop('10,17! 30,10! 38,22 46,42! 30,37 16,27'), dye: sea, ink: 3, lines: [{ d: curve('24,18 32,27 42,38'), w: 1.6, taper: 'end' }] }

  const drop = (x: number, y: number, size: number, turn = 0): Sheet => ({ d: moved(loop('0,-11! 7,2 5,9 0,11 -5,9 -7,2'), { x, y, size, turn }), dye: foam, ink: 2.4, edge: 0.3 })
  const hair = {
    /** Always about to break. */
    wave: [
      {
        d: loop('33,-70! 18,-84 10,-104 18,-124 38,-131 56,-122 62,-104! 72,-112 86,-108! 88,-132 80,-156 58,-176 24,-186 -14,-180 -46,-158 -64,-120 -64,-80 -56,-50 -74,-30! -58,-32 -62,-8! -46,-16 -42,2! -30,-10 -20,-18! -24,-32 -9,-40! -16,-53 3,-59! 3,-67 18,-71'),
        dye: sea,
        lines: [
          { d: curve('-46,-24 -44,-70 -34,-112 -6,-146 32,-152 62,-138'), w: 2.2 },
          { d: curve('-32,-24 -30,-66 -16,-104 8,-130'), w: 2 },
          { d: curve('-14,-62 -8,-84 2,-102'), w: 1.8 },
        ],
        rows: [
          { d: curve('-52,-46 -54,-96 -38,-134 -8,-162 26,-169 54,-160'), gap: 11, r: [1.6, 3.6, 2.4], shape: 'slit', turn: 90 },
          { d: curve('-37,-42 -36,-78 -22,-114 4,-138 30,-143'), gap: 9, r: [1.3, 2.4, 1.6] },
          { d: curve('-22,-46 -20,-74 -8,-98'), gap: 8.6, r: 1.7, shape: 'drop' },
        ],
      },
      {
        d: loop('24,-183! 30,-196 44,-196 50,-186! 60,-194 74,-188 76,-176! 88,-178 98,-166 93,-154! 104,-148 106,-134 96,-128! 104,-118 100,-104 88,-104! 84,-92 72,-92 69,-102! 60,-96 52,-102 56,-112! 68,-114 74,-124 73,-138 64,-152 46,-162'),
        dye: foam, ink: 3.2, edge: 0.5,
        lines: [{ d: curve('70,-104 78,-112 78,-120'), w: 1.6, taper: 'end' }, { d: curve('88,-130 80,-138 78,-146'), w: 1.6, taper: 'end' }, { d: curve('70,-172 62,-168 56,-170'), w: 1.6, taper: 'end' }],
      },
    ],
    /** Has broken. */
    splash: [
      {
        d: loop('33,-70! 40,-92 58,-112 82,-124! 66,-134 56,-150 58,-172! 40,-160 30,-148 22,-168 24,-198! 4,-182 -6,-160 -12,-150 -28,-172 -52,-182! -48,-160 -46,-140 -60,-140 -84,-130! -66,-114 -62,-86 -56,-50 -74,-30! -58,-32 -62,-8! -46,-16 -42,2! -30,-10 -20,-18! -24,-32 -9,-40! -16,-53 3,-59! 3,-67 18,-71'),
        dye: sea,
        lines: [{ d: curve('-6,-64 4,-108 14,-160'), w: 2 }, { d: curve('-24,-54 -28,-106 -42,-158'), w: 2 }, { d: curve('10,-70 26,-108 50,-138'), w: 2 }],
        rows: [{ d: curve('-42,-34 -46,-76 -56,-118'), gap: 10, r: [1.6, 3, 1.6], shape: 'slit', turn: 90 }, { d: curve('-14,-62 -12,-104 6,-156'), gap: 10, r: [1.6, 3.2, 1.6], shape: 'slit', turn: 90 }, { d: curve('20,-76 38,-104 62,-118'), gap: 9, r: [1.6, 2.6, 1.4], shape: 'slit', turn: 90 }],
      },
      drop(84, -140, 1, 30), drop(62, -190, 1.1, 12), drop(24, -216, 1), drop(-14, -198, 0.8, -8), drop(-60, -200, 1, -24), drop(-94, -146, 0.9, -46), drop(100, -112, 0.7, 60),
    ],
  } satisfies Record<string, Art>

  const torso: Sheet[] = [
    { d: limb([[2, -84, 11], [4, -106, 10]]), dye: skin },
    {
      d: loop('-10,-98! -26,-88 -32,-62 -22,-32 -26,-4 -42,28! -28,40 -12,30! 0,42 14,30! 26,38 36,24! 28,-4 22,-30 30,-58 28,-84 14,-98!'),
      dye: blouse,
      lines: [{ d: curve('-30,26 -20,6 -20,-14'), w: 1.8, taper: 'end' }, { d: curve('6,28 10,8 4,-12'), w: 1.8, taper: 'end' }, { d: curve('20,-50 12,-44 4,-46'), w: 1.7 }],
      rows: [
        { d: curve('-34,24 -18,24 0,28 16,24 30,20'), gap: 9, r: [2, 3, 2], shape: 'drop' },
        { d: curve('-22,-82 -26,-62 -18,-38'), gap: 9, r: 2 },
      ],
    },
    { d: loop('-25,-32! 0,-24 25,-32! 27,-16! 0,-8 -27,-16!'), dye: 'indigo', ink: 3.2, rows: [{ d: curve('-20,-22 0,-16 21,-23'), gap: 7.4, r: 1.8, shape: 'diamond' }] },
    // a cravat with too many opinions
    { d: loop('0,-88! 16,-84 26,-68! 18,-66 24,-52! 14,-52 14,-38! 4,-50 -2,-68'), dye: paper, ink: 3, lines: [{ d: curve('6,-80 12,-66 12,-50'), w: 1.6, taper: 'end' }] },
    { d: loop('-20,-94! -8,-104 14,-106 28,-94! 22,-84 6,-80 -12,-84!'), dye: paper, ink: 3.2, rows: [{ d: curve('-12,-91 4,-88 21,-92'), gap: 6.6, r: 1.7, shape: 'drop' }] },
  ]
  const upper: Sheet = {
    d: loop('-10,-14 10,-14 22,0 24,20 17,38 10,46! -12,46! -21,34 -24,14 -20,-4'), dye: blouse,
    lines: [{ d: curve('-9,40 -10,28 -4,16'), w: 1.8 }, { d: curve('8,40 11,28 8,18'), w: 1.8 }],
    rows: [{ d: curve('-15,2 0,9 16,2'), gap: 7.4, r: [1.6, 2.4, 1.6], shape: 'drop' }],
  }
  /** Hangs open below the wrist when the forearm is up. */
  const fore: Sheet[] = [
    { d: limb([[0, 18, 8], [0, 44, 6.6]]), dye: skin },
    {
      d: loop('-12,-10 10,-11 15,8 19,34! 6,37 -6,43 -22,56 -44,66! -42,44 -32,22 -18,4'), dye: blouse,
      lines: [{ d: curve('-34,54 -22,34 -8,18'), w: 1.8, taper: 'end' }],
      rows: [{ d: curve('-37,56 -22,46 -8,34 14,28'), gap: 8.4, r: [2, 3, 2], shape: 'drop' }, { d: curve('-30,34 -18,22 -4,14'), gap: 7.4, r: 1.6 }],
    },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, -12, 14], [3, 16, 12], [0, 46, 8], [-1, 66, 6.6]]), dye: 'indigo', lines: [{ d: curve('8,28 4,34 -4,36'), w: 1.6 }], rows: [{ d: curve('-7,-2 -5,24 -6,54'), gap: 10, r: 1.6 }] },
    { d: loop('-9,58! 8,58! 12,68 28,74 48,72 56,64! 54,78 40,84! -10,84! -13,74'), dye: 'madder', ink: 3.6, lines: [{ d: curve('-10,78 10,79 40,78'), w: 1.6 }], holes: [{ x: 12, y: 73, r: 1.6 }, { x: 19, y: 76, r: 1.5 }] },
  ]

  // Verses are cuts: the lines are slits, and every two of them end on the same sound.
  const rhymes = ['star', 'moon', 'diamond', 'drop'] as const
  const verse = (from: number, lines: number): Partial<Sheet> => ({
    rows: Array.from({ length: lines }, (_, i) => ({ d: `M-15,${from + i * 9}L${i % 2 ? 7 : 9},${from + i * 9}`, gap: 6, r: 2.1, shape: 'slit' as const, turn: 90 })),
    holes: Array.from({ length: lines }, (_, i) => ({ x: 15, y: from + i * 9, r: 3, shape: rhymes[(i >> 1) % 4]! })),
  })
  const rod: Sheet[] = [
    { d: limb([[-30, 0, 4.6], [30, 0, 4.6]]), dye: 'indigo', ink: 3 },
    ...[-33, 33].map((x): Sheet => ({ d: oval(x, 0, 5.4), dye: 'madder', ink: 2.6 })),
  ]
  const page = {
    down: [{ d: loop('-24,-2! 24,-2! 22,30 25,66! -21,66! -24,30'), dye: paper, ink: 3.2, ...verse(12, 6) } satisfies Sheet, ...rod],
    /** Rolled up with a snap. */
    snap: [{ d: loop('-24,-2! 24,-2! 25,14 40,22 52,12 46,2! 58,10 50,32 30,36 -4,34 -26,22'), dye: paper, ink: 3.2, rows: [{ d: 'M-16,10L14,10', gap: 6, r: 2, shape: 'slit', turn: 90 }, { d: 'M-16,20L20,24', gap: 6, r: 2, shape: 'slit', turn: 90 }] } satisfies Sheet, ...rod],
  }
  const lower: Sheet = { d: loop('-21,-34! 24,-34! 23,0 27,30 36,48! 4,50 -16,44! -23,20'), dye: paper, ink: 3.2, ...verse(-26, 8) }
  /** The rest of the poem. */
  const trail: Sheet[] = [
    { d: limb([[84, -7, 8], [44, -9, 9], [2, -6, 9], [-40, -12, 9], [-76, -5, 9], [-104, -10, 9]]), dye: bright, ink: 3, rows: [{ d: curve('72,-7 40,-9 2,-6 -40,-12 -76,-5 -98,-9'), gap: 10, r: 3, shape: ['slit', 'slit', 'slit', 'star'], turn: 90 }] },
    { d: loop('-94,0! -122,4 -144,-12 -143,-36 -122,-47 -104,-35 -106,-19! -122,-15 -128,-26! -119,-36 -130,-34 -133,-20 -122,-7 -96,-18!'), dye: bright, ink: 3, rows: [{ d: curve('-110,-3 -130,-8 -138,-22 -132,-36 -120,-41'), gap: 8, r: 1.7 }] },
  ]
  const quill: Sheet[] = [
    { d: limb([[0, 16, 1.6], [-1, -10, 2]]), dye: gold, ink: 2 },
    { d: loop('-3,-2! -14,-16 -12,-30! -18,-34 -15,-50! -20,-56 -8,-82 10,-92! 14,-66 8,-44! 12,-38 6,-24! 10,-18 2,-2!'), dye: ['#fff0cf', '#ee7fa0'], ink: 2.8, lines: [{ d: curve('-1,0 -3,-40 6,-84'), w: 1.8, taper: 'end' }], rows: [{ d: curve('-9,-26 -10,-48 -3,-72'), gap: 8, r: 1.6, shape: 'slit', turn: 50 }] },
  ]

  return {
    id: 'poet',
    name: 'The Poet',
    tall: 355,
    parts: [
      { id: 'stand2', at: [0, 0], late: 0.32 },
      { id: 'trail', on: 'stand2', at: [0, 0], art: trail, loose: 0.1 },
      { id: 'quill', on: 'handB', at: [0, 44], turn: 150, art: { quill }, show: '', loose: 0.5 },
      ...armParts({ side: 'B', at: [14, -82], upper, fore, elbow: 38, wrist: 42, skin, hand: 0.5 }),
      { id: 'legB', at: [12, -84], turn: -10, art: leg },
      { id: 'legA', at: [-10, -84], turn: 6, art: leg },
      { id: 'body', at: [0, -86], art: torso },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [4, -100], art: head },
      { id: 'jaw', on: 'head', at: [0, -8], art: jaws({ skin, span: [-78, 34], reach: 37, chin: [[32, 16], [20, 21], [4, 20]], beard }) },
      { id: 'hair', on: 'head', at: [0, 0], art: hair, loose: 0.24 },
      { id: 'brow', on: 'head', at: [14, -64], art: browOf(['#33348f', '#1f1f5e'], 16) },
      { id: 'page2', role: 'verse', on: 'page', at: [0, 64], art: { lower }, loose: 0.5 },
      { id: 'page', role: 'page', on: 'handA', at: [2, 24], hang: true, loose: 0.6, art: page },
      ...armParts({ side: 'A', at: [-12, -82], upper, fore, elbow: 38, wrist: 42, skin, hand: 0.5 }),
    ],
    moods: {
      curious: { turn: { stand2: 0, body: -3, head: -4, armA: 14, foreA: -84, armB: -60, foreB: -58, handB: -10 }, show: { handA: 'grip', handB: 'pinch', quill: 'quill' }, lid: 0.3 },
      tempted: { turn: { stand2: 0, body: 7, head: 7, hair: 5, armA: 8, foreA: -90, handA: 0, armB: -50, foreB: -96, handB: 0, quill: -26 }, move: { verse: [0, 4] }, show: { handA: 'grip', handB: 'pinch', quill: 'quill' } },
      offended: { turn: { stand2: 0, body: -6, head: -13, hair: -9, armA: 34, foreA: -92, armB: -62, foreB: -56, handB: 24 }, show: { handA: 'grip', handB: 'stop', quill: '', page: 'snap', page2: '' }, lid: 0.55 },
      shocked: { turn: { stand2: 0, armA: 24, foreA: -96, armB: -98, foreB: -24 }, show: { hair: 'splash', handA: 'grip', handB: 'spread', quill: '', page: 'snap', page2: '' } },
      leaving: { turn: { stand: -7, stand2: 0, body: -6, head: 4, hair: -4, armA: 26, foreA: -78, armB: -82, foreB: -14, handB: 16 }, move: { verse: [0, -8] }, show: { handA: 'grip', handB: 'away', quill: '' }, lid: 0.62 },
      delighted: { turn: { stand2: 0, body: -4, head: -12, hair: 7, armA: 10, foreA: -86, armB: -92, foreB: -34, handB: 0, quill: 8 }, move: { verse: [0, 2] }, show: { handA: 'grip', handB: 'pinch', quill: 'quill' }, lid: 0.86, under: 0.2 },
    },
    acts: {
      /** The same line twice: what is said with one arm has to come back with the same arm. */
      own: {
        length: 2,
        beats: [
          { at: 0, pose: { turn: { head: -12, armB: -96, foreB: -36, handB: 0 }, show: { jaw: 'open', handB: 'pinch', quill: 'quill' }, lid: 0.9 }, push: { hair: -180, body: -60 } },
          { at: 0.36, pose: { turn: { head: 5, armB: -40, foreB: -62, handB: 10 }, show: { jaw: 'flat', handB: 'pinch', quill: 'quill' }, lid: 0.7 }, push: { hair: 300, body: 90, page: 120 } },
          { at: 0.72, pose: { turn: { head: -12, armB: -96, foreB: -36, handB: 0 }, show: { jaw: 'open', handB: 'pinch', quill: 'quill' }, lid: 0.9 }, push: { hair: -180, body: -60 } },
          { at: 1.08, pose: { turn: { head: 5, armB: -40, foreB: -62, handB: 10 }, show: { jaw: 'smile', handB: 'pinch', quill: 'quill' }, lid: 1 }, push: { hair: 340, body: 110, page: 140 } },
        ],
      },
    },
    breath: [0.22, 1.5],
  }
})()

// ---- The Lady With the Parrot: it is not quite clear who keeps whom, but she is the one in the cage

const parrot = ((): FigureDef => {
  const skin: Dye = 'skin2'
  const dress: Dye = ['#1f9fb4', '#0b4f74']
  const hair: Dye = ['#4c2347', '#2a1130']
  const red: Dye = ['#f03a48', '#a81238']
  const paint: Dye = ['#9a7be0', '#6b45b4']
  const eye: Eye = { shape: loop('-16,3! -8,-9 4,-11 17,-2! 8,8 -5,9'), at: [6, -38], lid: paint, pupil: 7 }
  const birdsEye: Eye = { shape: loop('-17,3! -9,-10 5,-12 18,-2! 9,9 -6,10'), at: [2, -30], lid: paint, pupil: 7.6, on: 'head2', mark: '2' }

  // Her nose is a beak, and the beak above is her nose.
  const head: Sheet[] = [{
    d: loop('-16,4 -26,-16 -29,-44 -16,-66 6,-72 24,-62 30,-50 42,-53 56,-44 62,-28 58,-14! 52,-22 42,-24 34,-20! 38,-14 33,-10! 22,2 8,9'),
    dye: skin,
    span: [-72, 24],
    cuts: [eyeCut(eye)],
    patches: [{ d: oval(9, -16, 9), dye: ['#f2836f', '#dd6459'], ink: 0 }],
    rows: [{ d: oval(9, -16, 5.6), gap: 5.9, r: 1.3 }],
    lines: [{ d: curve('54,-24 48,-30 44,-26'), w: 1.8 }, { d: curve('-11,-34 -17,-38 -21,-45'), w: 2.2, taper: 'end' }, { d: curve('-10,-39 -14,-44 -16,-51'), w: 2, taper: 'end' }],
  }]
  const roll: Sheet[] = [
    { d: loop('-14,-14 -34,-26 -56,-22 -62,-2 -46,12 -24,8!'), dye: hair, ink: 3.6, lines: [{ d: curve('-24,-6 -38,-14 -50,-8 -46,2 -38,0'), w: 1.8, taper: 'end' }], rows: [{ d: curve('-28,3 -46,6 -56,-6 -48,-17'), gap: 7.4, r: 1.7, shape: 'slit', turn: 60 }] },
    {
      d: loop('29,-54! 30,-70 8,-80 -18,-74 -36,-52 -38,-28 -26,-8 -14,-8! -18,-28 -12,-46 4,-58'), dye: hair,
      lines: [{ d: curve('20,-66 0,-68 -18,-56 -26,-30'), w: 1.8 }],
      rows: [{ d: curve('24,-66 2,-74 -22,-64 -32,-42 -30,-22'), gap: 8, r: [1.4, 2.1, 1.4], shape: 'slit', turn: 60 }],
    },
  ]
  const hat: Sheet[] = [
    { d: loop('-26,-4! -22,-22 0,-27 22,-22 26,-4! 0,2'), dye: gold, rows: [{ d: curve('-17,-17 0,-21 17,-17'), gap: 7, r: 1.8 }] },
    { d: loop('-27,-13! 0,-8 27,-13! 28,-3! 0,3 -28,-3!'), dye: 'madder', ink: 2.6 },
    { d: loop('-70,-2 -40,-9 0,-4 40,-9 70,-6 76,1 62,8 0,10 -58,11 -76,5'), dye: gold, rows: [{ d: curve('-62,3 -30,2 0,3 32,1 62,0'), gap: 9.6, r: [2.4, 3.2, 2.4], shape: ['drop', 'round'] }] },
  ]

  const neck: Sheet[] = [
    { d: limb([[-2, 4, 12], [1, -14, 8.6], [3, -34, 9.4]]), dye: skin, lines: [{ d: curve('8,-22 11,-16 8,-10'), w: 1.6 }] },
    ...[[-10, -4], [-3, 1], [5, 1], [12, -4]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 4.6), dye: 'steam', ink: 2 })),
  ]
  const bodice: Sheet[] = [
    { d: loop('-14,12! -18,-10 -28,-36 -26,-58 -8,-70! 12,-70! 26,-62 34,-42 22,-14 16,12!'), dye: dress,
      lines: [{ d: curve('6,-66 10,-40 2,8'), w: 2 }, { d: curve('30,-44 20,-34 10,-36'), w: 1.7 }],
      rows: [{ d: curve('-18,-56 -20,-36 -10,-10'), gap: 8.4, r: 1.9, shape: 'diamond' }, { d: curve('14,-56 16,-30 8,2'), gap: 9, r: 2.4 }] },
    { d: loop('-30,-54! -18,-70 -4,-76 12,-76 26,-68 36,-52! 24,-54 18,-44! 8,-56 -2,-46! -10,-56 -20,-45!'), dye: 'bone', ink: 3, rows: [{ d: curve('-20,-60 -2,-65 24,-60'), gap: 7, r: 1.8, shape: 'drop' }] },
  ]
  const sash: Sheet = { d: loop('-20,-6! 0,0 20,-6! 23,7! 0,13 -22,7!'), dye: 'madder', ink: 3, rows: [{ d: curve('-15,2 0,7 16,2'), gap: 6.6, r: 1.6 }] }

  // A crinoline is a cage. Between its bars you see her stockings and the lamp.
  const half = (y: number) => 14 + 98 * Math.sin((Math.min(1, y / 104) * Math.PI) / 2) ** 0.8
  const bar = (k: number, from: number, to: number, side = 0) => Array.from({ length: 6 }, (_, i) => {
    const y = from + ((to - from) * i) / 5
    return `${(k * half(y) + side).toFixed(1)},${(y + (1 - k * k) * 5).toFixed(1)}`
  })
  const cornered = (line: string[]) => line.map((p, i) => (i % 5 ? p : `${p}!`)).join(' ')
  const pane = (a: number, b: number, from: number, to: number) => loop(`${cornered(bar(a, from, to, 3.2))} ${cornered(bar(b, from, to, -3.2).reverse())}`)
  const bars = [-0.93, -0.66, -0.34, 0, 0.34, 0.66, 0.93]
  const cage: Sheet[] = [
    {
      d: loop(`-13,-4! 13,-4! ${cornered(bar(1, 8, 112))} 0,118 ${cornered(bar(-1, 8, 112).reverse())}`),
      dye: dress,
      cuts: bars.slice(1).flatMap((k, i) => (bars[i] === 0 ? [pane(0, k, 50, 104)] : [pane(bars[i]!, k, 50, 76), pane(bars[i]!, k, 83, 104)])),
    },
    { d: loop('-114,104! -60,112 0,115 60,112 114,104! 117,118! 60,126 0,129 -60,126 -117,118!'), dye: 'steam', ink: 3.4, rows: [{ d: curve('-104,114 -50,119 0,122 50,119 104,114'), gap: 11, r: [2.6, 3.2, 2.6], shape: ['diamond', 'round'] }] },
    {
      d: loop('-13,-6! -50,8 -84,34 -102,62! -90,72 -76,60! -62,76 -46,63! -26,80 -8,66! 14,82 34,65! 50,77 66,60! 84,72 102,60! 84,34 50,8 13,-6!'),
      dye: dress,
      lines: [{ d: curve('-10,2 -44,28 -70,58'), w: 1.9, taper: 'end' }, { d: curve('-2,4 -14,30 -14,62'), w: 1.9, taper: 'end' }, { d: curve('6,4 28,28 38,62'), w: 1.9, taper: 'end' }, { d: curve('10,2 46,24 72,54'), w: 1.9, taper: 'end' }],
      rows: [
        { d: curve('-90,60 -62,62 -27,68 13,70 50,65 86,60'), gap: 10.4, r: [2.6, 3.6, 2.6], shape: 'drop' },
        { d: curve('-46,34 -30,28 -18,36'), gap: 8, r: 2 },
        { d: curve('2,38 14,30 26,38'), gap: 8, r: 2 },
        { d: curve('48,38 60,30 70,40'), gap: 8, r: 2 },
      ],
    },
  ]
  const frame = (d: string, inside: string): Sheet => ({ d: `${d}${inside}`, dye: 'madder', ink: 2.8 })
  /** The little door. It has never been locked. */
  const door = {
    shut: [frame(loop('0,0! 34,0! 38,48! 0,50!'), loop('6,6! 28,6! 31,42! 6,44!')), { d: limb([[17, 4, 2], [19, 46, 2]]), dye: 'madder', ink: 2 }, { d: oval(33, 25, 4), dye: gold, ink: 2 }] satisfies Sheet[],
    open: [frame(loop('0,0! -20,-9! -24,56! 0,50!'), loop('-5,6! -15,1! -18,46! -5,43!')), { d: oval(-20, 25, 4), dye: gold, ink: 2 }] satisfies Sheet[],
  }

  const upper: Sheet = { d: loop('-9,-12 9,-13 20,0 20,16 10,28 7,42! -7,42! -10,28 -20,16 -19,0'), dye: dress, lines: [{ d: curve('-8,28 -3,20 -5,10'), w: 1.7 }], rows: [{ d: curve('-13,6 0,12 13,6'), gap: 7, r: [1.6, 2.4, 1.6], shape: 'drop' }] }
  const fore: Sheet[] = [
    { d: limb([[0, -3, 7.6], [1, 14, 7.6], [0, 36, 5.6]]), dye: skin },
    { d: loop('-9,-8! 0,-11 9,-8! 14,8! 7,5 0,10! -7,5 -14,8!'), dye: 'bone', ink: 2.6, rows: [{ d: curve('-7,1 0,3 7,1'), gap: 5, r: 1.2 }] },
    { d: loop('-7.6,26 0,28 7.6,26 8,31 0,33 -8,31'), dye: gold, ink: 2 },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, -14, 9], [1, 14, 8.4], [0, 42, 5.6]]), dye: 'bone', patches: [-8, 4, 16, 28].map((y) => ({ d: poly(`-14,${y} 14,${y} 14,${y + 6} -14,${y + 6}`), dye: 'madder' as const, ink: 0 })) },
    { d: loop('-8,34! 7,34! 11,46 26,56 30,63! 12,62 2,55! 1,63! -6,63! -10,48'), dye: 'steam', ink: 3.2, holes: [{ x: 9, y: 52, r: 1.6 }] },
  ]

  // The parrot is a person of its own.
  const feather = (x: number, y: number, turn: number, length: number, dye: Dye): Sheet => ({
    d: moved(loop(`-6,0! -9,${length * 0.5} -5,${length * 0.9} 0,${length}! 6,${length * 0.88} 9,${length * 0.5} 6,0!`), { x, y, turn }), dye, ink: 3,
    lines: [{ d: moved(`M0,6L0,${length * 0.8}`, { x, y, turn }), w: 1.6, taper: 'end' }],
  })
  const tail: Sheet[] = [feather(4, 0, 14, 108, 'indigo'), feather(-2, 0, 30, 92, red), feather(2, 0, 21, 72, gold)]
  const plump: Sheet[] = [
    ...[-10, 8].map((x): Sheet => ({ d: loop(`${x - 5},-8! ${x + 5},-8! ${x + 12},4 ${x + 8},8 ${x + 3},3 ${x},9 ${x - 4},3 ${x - 9},8 ${x - 9},2`), dye: hair, ink: 2.4 })),
    {
      d: loop('-20,-52! -40,-38 -42,-18 -26,-3 4,0 30,-8 40,-24 34,-42 20,-54!'), dye: red,
      patches: [{ d: loop('14,-54 40,-46 44,-20 24,-3 6,-5 14,-22 10,-40'), dye: gold, ink: 1.8 }],
      rows: [[18, -34, 33, -30], [18, -23, 34, -19], [14, -12, 26, -9]].map(([a, b, c, d]) => ({ d: `M${a},${b}L${c},${d}`, gap: 7, r: 2, shape: 'drop' as const, turn: 180 })),
    },
  ]
  const wing: Sheet[] = [
    feather(-7, 20, 44, 40, 'indigo'), feather(0, 24, 30, 40, 'turquoise'), feather(7, 22, 18, 34, 'indigo'),
    { d: loop('-12,-10 6,-13 19,-2 18,16 7,29 -7,31 -19,22 -21,4'), dye: red, rows: [{ d: curve('-12,4 1,9 13,2'), gap: 7.6, r: 2.2, shape: 'drop' }, { d: curve('-12,15 0,20 11,14'), gap: 7.6, r: 2.4, shape: 'drop' }] },
  ]
  const bird: Sheet[] = [
    {
      d: loop('-22,10 -34,-12 -34,-38 -18,-60 8,-64 26,-50 32,-34 28,-10 22,8 0,18'), dye: red,
      cuts: [eyeCut(birdsEye)],
      patches: [{ d: loop('-14,-44 6,-50 24,-42 34,-24 30,0 14,8 -4,2 -16,-14 -22,-30'), dye: 'steam', ink: 2 }],
      rows: [{ d: curve('-10,-12 2,-8 14,-12'), gap: 6.6, r: 1.5 }, { d: curve('-4,-3 6,0 16,-3'), gap: 6.6, r: 1.5 }, { d: curve('-26,-36 -26,-16 -18,2'), gap: 7.6, r: 2, shape: 'drop', turn: 180 }],
    },
    {
      d: loop('22,-42! 40,-50 60,-42 70,-20 64,8! 56,-6 44,-12 28,-10 22,-14!'), dye: ['#fff3d0', '#ffb04a'],
      lines: [{ d: curve('30,-14 42,-17 54,-12'), w: 1.8 }, { d: curve('46,-44 58,-34 62,-20'), w: 1.6 }], holes: [{ x: 33, y: -33, r: 2.6 }],
    },
  ]
  const beak = (d: string, tongue = false): Sheet[] => [
    ...(tongue ? [{ d: loop('4,-8! 38,-6! 34,10 16,14 6,8'), dye: throat, ink: 2, patches: [{ d: oval(22, 6, 9, 5), dye: 'rose' as const, ink: 1.4 }] } satisfies Sheet] : []),
    { d: loop(d), dye: hair, ink: 3 },
  ]
  const beaks = {
    flat: beak('0,-6! 14,-4 32,-7! 34,4 20,13 4,10'),
    frown: beak('0,-2! 14,-5 30,-6! 34,6 20,14 4,12'),
    smile: beak('-6,-14! 6,-3 32,-6! 34,5 20,13 2,8'),
    grin: beak('-6,-12! 4,5 20,10 36,2! 36,14 20,22 2,15', true),
    open: beak('0,-2! 6,12 20,17 36,10! 36,22 20,30 2,22', true),
  }
  const crest: Sheet[] = ([[-86, 40, 'indigo'], [-64, 44, gold], [-42, 38, red]] satisfies [number, number, Dye][]).map(([turn, length, dye]) => feather(0, 0, turn + 180, length, dye))

  return {
    id: 'parrot',
    name: 'The Lady With the Parrot',
    tall: 395,
    parts: [
      ...armParts({ side: 'B', at: [13, -50], upper, fore, elbow: 36, wrist: 34, skin, hand: 0.44 }),
      { id: 'legB', at: [15, -63], turn: -5, art: leg },
      { id: 'legA', at: [-13, -63], turn: 4, art: leg },
      { id: 'body', at: [0, -122], art: placed(bodice, { size: 0.9 }) },
      { id: 'cage', on: 'body', at: [0, 3], art: placed(cage, { size: 0.86 }), loose: 0.5 },
      { id: 'door', on: 'cage', at: [2, 50], art: door, loose: 0.1 },
      { id: 'sash', on: 'body', at: [0, 0], art: sash, loose: 0 },
      { id: 'neck', on: 'body', at: [2, -62], art: neck },
      { id: 'tail', on: 'bird', at: [-20, -14], art: tail, loose: 0.7 },
      ...eyeParts(eye),
      { id: 'head', on: 'neck', at: [2, -26], art: head },
      { id: 'jaw', on: 'head', at: [0, -7], art: jaws({ skin, span: [-65, 31], reach: 33, chin: [[29, 15], [18, 20], [4, 18]], lips: 'madder' }) },
      { id: 'roll', on: 'head', at: [0, 0], art: roll, loose: 0.1 },
      { id: 'brow', on: 'head', at: [10, -56], art: browOf(hair, 15) },
      { id: 'crest', on: 'head2', at: [-14, -48], art: crest, loose: 0.6 },
      { id: 'bird', on: 'hat', at: [-4, -15], art: plump, loose: 0.55, late: 0.36 },
      { id: 'hat', on: 'head', at: [0, -68], turn: -5, art: hat, loose: 0.2 },
      ...eyeParts(birdsEye),
      { id: 'jaw2', on: 'head2', at: [14, 0], art: beaks, loose: 0.3 },
      { id: 'head2', on: 'bird', at: [8, -42], art: bird, loose: 0.6 },
      { id: 'brow2', on: 'head2', at: [6, -48], art: browOf(hair, 15) },
      { id: 'wing', on: 'bird', at: [-14, -32], art: wing, loose: 0.6 },
      ...armParts({ side: 'A', at: [-10, -50], upper, fore, elbow: 36, wrist: 34, skin, hand: 0.44 }),
    ],
    moods: {
      curious: { turn: { neck: 4, head: -2, armA: 30, foreA: -88, handA: 30, armB: -20, foreB: -96, handB: -10 }, show: { handA: 'cover', handB: 'away', door: 'shut' }, lid: 0.3 },
      tempted: { turn: { body: 6, neck: 9, head: 2, bird: 10, wing: 0, armA: 16, foreA: -80, handA: 0, armB: -48, foreB: -88, handB: -8 }, show: { handA: 'rub', handB: 'cover', door: 'open' } },
      offended: { turn: { body: -6, neck: -6, head: -12, bird: 8, wing: 16, armA: 32, foreA: -100, handA: 20, armB: -56, foreB: -78, handB: 0 }, show: { handA: 'fist', handB: 'stop', door: 'shut' }, lid: 0.6 },
      shocked: { turn: { body: -5, neck: -4, head: -5, bird: 0, wing: 118, crest: 16, armA: 44, foreA: -20, armB: -94, foreB: -40 }, show: { door: 'open' } },
      leaving: { turn: { stand: -7, body: -4, neck: 6, head: 3, bird: 2, armA: 24, foreA: -44, handA: 0, armB: -78, foreB: -20, handB: 14 }, show: { handA: 'cover', handB: 'away', door: 'shut' }, lid: 0.62 },
      delighted: { turn: { body: -2, neck: 0, head: -7, bird: 4, wing: 74, armA: -10, foreA: -106, handA: -10, armB: -46, foreB: -84, handB: -20 }, show: { handA: 'cover', handB: 'cover', door: 'open' } },
    },
    acts: {
      /** She says it once and freezes. It is said again, louder, by somebody who does not. */
      own: {
        length: 2,
        beats: [
          { at: 0, pose: { turn: { head: -10, armB: -70, foreB: -50, handB: -20, wing: 40, crest: 14 }, show: { jaw: 'open', handB: 'open' }, lid: 0.55, look: [0.9, 0] }, push: { head2: -320, crest: -300 } },
          { at: 0.34, pose: { turn: { head: -4, armB: -70, foreB: -50, handB: -20, wing: 96 }, show: { jaw: 'frown', handB: 'open' }, lid: 0.1, look: [0.2, -1] }, push: { head2: 360, wing: 260, bird: 90 } },
          { at: 0.72, pose: { turn: { head: -7, armB: -70, foreB: -50, handB: -20, wing: 60 }, show: { jaw: 'open', handB: 'open' }, lid: 0.55, look: [0.2, -1] }, push: { head2: -300 } },
          { at: 1.1, pose: { turn: { head: 2, armB: -40, foreB: -84, wing: 0 }, show: { jaw: 'flat', handB: 'cover' }, lid: 0.8 } },
        ],
      },
    },
  }
})()

// ---- The Strong Man: everything is large except the head, the legs, the hat and the voice

const strong = ((): FigureDef => {
  const skin: Dye = 'skin1'
  const hair: Dye = ['#c8582c', '#8a2f1c']
  const boot: Dye = ['#b86a3c', '#7a3420']
  const eye: Eye = { shape: loop('-13,2! -7,-9 4,-11 14,0! 7,8 -6,8'), at: [8, -28], lid: ['#eda37c', '#d08563'], pupil: 6.6 }

  const head: Sheet[] = [
    {
      d: loop('-15,4 -24,-10 -26,-34 -16,-50 4,-55 20,-48 26,-37 28,-31 37,-31 44,-24 40,-15 28,-13! 32,-8 28,-5! 20,4 6,10'),
      dye: skin,
      span: [-54, 22],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(9, -9, 8), dye: ['#ef8f7c', '#dd6f62'], ink: 0 }],
      rows: [{ d: oval(9, -9, 5), gap: 5.3, r: 1.2 }],
      lines: [{ d: curve('38,-19 33,-22 31,-17'), w: 1.7 }],
    },
    { d: loop('-10,-24 -17,-31 -25,-26 -24,-14 -17,-9 -10,-14'), dye: skin, ink: 3, lines: [{ d: curve('-13,-22 -20,-23 -19,-15'), w: 1.6 }] },
  ]
  /** Parted with water, for the occasion. */
  const parting: Sheet = {
    d: loop('26,-38! 34,-46 28,-55 18,-52! 14,-60 -4,-62 -20,-54 -29,-38 -26,-22! -17,-28 -14,-38 -2,-44 12,-44!'), dye: hair, ink: 3.4,
    lines: [{ d: curve('12,-52 -4,-52 -18,-42'), w: 1.6 }, { d: curve('22,-44 28,-46 26,-50'), w: 1.5 }],
  }

  /** The hand you are going to shake: broad, clean, with a plaster on it. Points to +x, thumb up. */
  const digit = (bone: [number, number, number][], nail?: number): Sheet => {
    const [x0, y0, r0] = bone[0]!, [x, y, r] = bone.at(-1)!
    return {
      d: limb(bone, 'flat'), dye: skin, span: [-60, 44], ink: 3.6, melt: [[x0, y0, r0 * 1.7]],
      lines: bone.slice(1, -1).flatMap(([jx, jy, jr]) => [
        { d: curve(`${jx + 1},${jy - jr * 0.8} ${jx - 2},${jy - jr * 0.1} ${jx},${jy + jr * 0.4}`), w: 1.6 },
        { d: curve(`${jx + 5},${jy - jr * 0.6} ${jx + 3},${jy} ${jx + 4},${jy + jr * 0.2}`), w: 1.2 },
      ]),
      ...(nail !== undefined && { patches: [{ d: moved(loop('-5,-4 4,-4 7,0 4,4 -5,4'), { x: x + 1, y: y - r * 0.15, turn: nail, size: r / 7 }), dye: 'steam' as const, ink: 1.4 }] }),
    }
  }
  const palm = (d: string, lines: string[] = []): Sheet => ({ d: loop(d), dye: skin, span: [-60, 44], lines: lines.map((l) => ({ d: curve(l), w: 1.9 })) })
  const plaster = (x: number, y: number, turn: number): Sheet => ({ d: moved(loop('-5,-10! 5,-10! 6,0 5,10! -5,10! -6,0'), { x, y, turn }), dye: ['#fff0cf', '#f6c79a'], ink: 2.2, holes: [[-2, -3], [2, -3], [-2, 2], [2, 2]].map(([hx, hy]) => ({ x: x + hx!, y: y + hy!, r: 1 })) })
  const paws = {
    /** Held out. It has all day. */
    open: [
      digit([[28, 20, 8.6], [54, 30, 8.8], [72, 35, 7.8], [86, 37, 6.2]], 10),
      digit([[32, 10, 9.4], [64, 17, 9.8], [88, 21, 8.8], [105, 23, 6.8]], 6),
      digit([[34, -2, 9.8], [68, 1, 10.4], [95, 3, 9.2], [114, 4, 7]], 2),
      digit([[32, -14, 9.4], [64, -16, 10], [88, -16, 8.8], [106, -14, 6.8]], 2),
      plaster(76, -16, 0),
      palm('0,-19 18,-27 40,-28 56,-20 61,0 56,20 38,31 16,27 0,19', ['20,-18 34,-6 34,10 24,22', '52,-14 42,-8 42,4 50,12']),
      digit([[14, -8, 13], [28, -30, 12.6], [41, -47, 10.6], [52, -60, 8]], -48),
    ],
    /** Closed around yours, and staying there. */
    grab: [
      digit([[30, -14, 9.4], [58, -20, 10], [80, -14, 9], [92, -2, 7]], 50),
      digit([[32, -4, 9.6], [62, -8, 10.2], [84, -1, 9.2], [94, 11, 7]], 56),
      digit([[32, 8, 9.2], [60, 6, 9.8], [79, 13, 8.8], [88, 24, 6.8]], 58),
      digit([[28, 18, 8.4], [50, 19, 8.8], [66, 26, 7.8], [73, 35, 6]], 60),
      palm('0,-19 18,-27 38,-28 52,-20 57,0 52,18 36,29 16,27 0,19', ['47,-14 51,-10 51,-5', '49,4 52,8 50,12']),
      digit([[13, -8, 13], [30, -27, 12.4], [50, -36, 10.6], [66, -36, 8]], 0),
    ],
    fist: [
      palm('0,-19 18,-29 42,-32 58,-22 62,0 57,22 40,33 18,29 0,19'),
      ...[23, 10, -5, -19].map((y, i): Sheet => digit([[30, y, 7.6], [50 + i, y + 2, 9], [63 + i, y + 1, 8]])),
      digit([[10, 4, 12], [30, 11, 12], [49, 8, 10], [61, -4, 8]], -40),
    ],
    spread: [
      palm('0,-18 18,-24 38,-30 54,-20 60,0 54,18 38,28 18,24 0,18', ['22,-14 34,-4 32,10']),
      digit([[30, 16, 8.4], [53, 31, 8.4], [69, 43, 7.4], [81, 53, 6]], 40),
      digit([[36, 6, 9.2], [66, 15, 9.6], [89, 21, 8.6], [105, 25, 6.6]], 14),
      digit([[38, -5, 9.6], [70, -9, 10], [96, -13, 9], [114, -16, 6.8]], -8),
      digit([[34, -16, 9.2], [61, -29, 9.6], [82, -40, 8.4], [97, -50, 6.6]], -30),
      digit([[14, -6, 12.6], [27, -30, 11.8], [36, -50, 9.8], [41, -68, 7.6]], -76),
    ],
  } satisfies Record<string, Sheet[]>
  const handsOf = (size: number): Record<string, Art> => Object.fromEntries(Object.entries(paws).map(([name, art]) => [name, placed(art, { size, turn: 90 })]))

  const trunk: Sheet[] = [
    {
      d: loop('-24,10! 24,10! 28,-12 44,-48 70,-86 94,-112 98,-134 80,-150 50,-158 26,-172! -16,-172! -42,-158 -74,-150 -96,-134 -94,-110 -70,-84 -44,-46 -28,-12'),
      dye: skin,
      lines: [{ d: curve('-60,-140 -42,-146 -26,-150'), w: 2 }, { d: curve('64,-140 46,-146 32,-150'), w: 2 }, { d: curve('4,-138 6,-132 5,-124'), w: 1.8 }],
    },
    {
      d: loop('-54,-157! -36,-162! -30,-134 -6,-116 18,-116 36,-132 40,-160! 60,-156! 66,-130 76,-104! 70,-86 44,-48 28,-12 24,10! -24,10! -28,-12 -44,-46 -70,-84 -78,-100! -64,-126'),
      dye: 'bone',
      patches: [-96, -66, -36, -6].map((y) => ({ d: loop(`-110,${y - 10}! 0,${y - 2} 110,${y - 10}! 110,${y + 4}! 0,${y + 12} -110,${y + 4}!`), dye: 'madder' as const, ink: 1.8 })),
      rows: [{ d: curve('-45,-156 -38,-128 -8,-109 20,-109 44,-126 50,-155'), gap: 8.4, r: 2 }],
      lines: [{ d: curve('-52,-78 -30,-68 -4,-76'), w: 1.8 }, { d: curve('14,-76 34,-68 56,-80'), w: 1.8 }],
    },
    // champion of something, politely not saying of what
    { d: loop('-29,-12! 0,-6 29,-12! 31,8! 0,15 -31,8!'), dye: boot, rows: [{ d: curve('-24,-1 -14,2'), gap: 6, r: 1.8, shape: 'diamond' }, { d: curve('17,2 26,-1'), gap: 6, r: 1.8, shape: 'diamond' }] },
    { d: oval(2, 2, 16, 14), dye: gold, ink: 3.2, rows: [{ d: oval(2, 2, 11.4, 9.6), gap: 5.4, r: 1.2 }], holes: [{ x: 2, y: 2, r: 5, shape: 'star' }] },
  ]
  const upper = (tattoo: Partial<Sheet>): Sheet => ({
    d: loop('-14,-24 10,-26 28,-10 32,12 26,36 15,54! -14,54! -26,38 -32,14 -28,-10'), dye: skin,
    lines: [{ d: curve('-22,46 -12,38 -4,42'), w: 1.8 }, { d: curve('20,-6 24,8 20,24'), w: 1.7 }], ...tattoo,
  })
  const fore: Sheet[] = [
    { d: loop('-14,-14 14,-14 24,2 23,20 15,40 13,56! -13,56! -16,38 -24,18 -22,0'), dye: skin, lines: [{ d: curve('-13,4 -9,16 -12,30'), w: 1.7 }, { d: curve('10,30 13,18 11,8'), w: 1.6 }] },
    { d: loop('-15,36! 0,40 15,36! 16,50! 0,54 -16,50!'), dye: boot, ink: 3, rows: [{ d: curve('-10,44 0,47 10,44'), gap: 6.6, r: 1.6, shape: 'diamond' }] },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, -12, 12], [0, 8, 10], [0, 26, 7]]), dye: skin, lines: [{ d: curve('-4,8 1,11 5,8'), w: 1.6 }] },
    { d: loop('-13,-12! 13,-12! 15,4! 0,8 -14,4!'), dye: hair, ink: 3.2 },
    { d: loop('-9,16! 9,16! 10,30 20,33 28,42 27,48! -11,48! -12,34'), dye: 'madder', ink: 3.4, lines: [{ d: 'M3,20L9,24M3,26L10,30', w: 1.5 }, { d: curve('-11,43 6,44 26,43'), w: 1.5 }] },
  ]
  /** He takes it off for you. It is the right size for his head. */
  const bowler: Sheet[] = [
    { d: loop('-20,2! -20,-16 -8,-26 8,-26 20,-15 20,2!'), dye: ['#fff0cf', '#f3c98f'], ink: 3.4, rows: [{ d: curve('-11,-17 0,-21 11,-17'), gap: 6.4, r: 1.6 }] },
    { d: loop('-21,-7! 0,-3 21,-7! 21,1! 0,5 -21,1!'), dye: 'madder', ink: 2.4 },
    { d: loop('-34,-4 -20,1 0,3 20,1 34,-4 32,5 16,10 -16,10 -32,5'), dye: ['#fff0cf', '#f3c98f'], ink: 3.2 },
  ]
  const armOf = (side: 'A' | 'B', at: [number, number], tattoo: Partial<Sheet>, size: number) =>
    armParts({ side, at, upper: upper(tattoo), fore, elbow: 46, wrist: 50, skin })
      .map((part) => (part.id === `hand${side}` ? { ...part, art: handsOf(size), loose: 0.4 } : part))
  const bow: Sheet[] = [
    { d: loop('0,-3! -20,-13 -24,0 -20,12 0,3! 20,12 24,0 20,-13'), dye: 'madder', ink: 3, lines: [{ d: 'M-4,0L-14,-3M4,0L14,-3', w: 1.5 }], rows: [{ d: 'M-18,-6L-18,6', gap: 5, r: 1.3 }, { d: 'M18,-6L18,6', gap: 5, r: 1.3 }] },
    { d: oval(0, 0, 5.4), dye: 'madder', ink: 2.4 },
  ]

  return {
    id: 'strong',
    name: 'The Strong Man',
    tall: 300,
    parts: [
      { id: 'legB', at: [13, -48], turn: -8, art: leg },
      { id: 'legA', at: [-13, -48], turn: 6, art: leg },
      { id: 'body', at: [0, -60], art: trunk },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [4, -174], art: head },
      { id: 'jaw', on: 'head', at: [0, -5], art: jaws({ skin, span: [-49, 27], reach: 27, chin: [[25, 13], [16, 17], [4, 16]] }) },
      { id: 'parting', role: 'hair', on: 'head', at: [0, 0], art: parting, loose: 0.1 },
      { id: 'brow', on: 'head', at: [9, -43], art: browOf(hair, 12) },
      { id: 'hat', on: 'head', at: [-2, -56], turn: -8, art: { bowler }, show: '', loose: 0.5 },
      { id: 'bow', on: 'body', at: [8, -153], art: placed(bow, { size: 0.9 }), loose: 0.3 },
      ...armOf('B', [70, -126], { holes: [{ x: 0, y: 30, r: 5, shape: 'star' }], rows: [{ d: curve('-20,18 0,14 20,18'), gap: 7, r: 1.8 }] }, 0.84),
      ...armOf('A', [-68, -126], { rows: [{ d: loop('0,42! -15,27 -11,15 0,21! 11,15 15,27'), gap: 6.4, r: 1.9 }] }, 0.66),
      { id: 'greeting', on: 'handA', at: [-6, 42], hang: true, art: { bowler }, show: 'bowler', loose: 0.4 },
    ],
    moods: {
      curious: { turn: { armA: 20, foreA: -118, handA: -10, greeting: -14, armB: 14, foreB: -106, handB: 0 }, show: { handA: 'open', handB: 'open' }, lid: 0.08 },
      tempted: { turn: { body: 6, head: 9, armA: 22, foreA: -134, handA: -6, greeting: -8, armB: 16, foreB: -114, handB: 0 }, show: { handA: 'open', handB: 'open' } },
      offended: { turn: { body: -4, head: -11, armA: 26, foreA: -60, handA: -20, armB: 18, foreB: -128, handB: 10 }, show: { greeting: '', hat: 'bowler', handA: 'fist', handB: 'fist' } },
      shocked: { turn: { body: -4, head: -7, hat: -20, armA: 70, foreA: 112, handA: 0, armB: -32, foreB: -106, handB: 0 }, move: { hat: [-8, -30] }, show: { greeting: '', hat: 'bowler', handA: 'spread', handB: 'spread' } },
      leaving: { turn: { body: -4, armA: 12, foreA: -18, handA: 0, armB: -34, foreB: -84, handB: 6 }, show: { greeting: '', hat: 'bowler', handA: 'grab', handB: 'open' } },
      delighted: { turn: { body: -3, head: -8, armA: 104, foreA: 62, handA: 0, greeting: -18, armB: 12, foreB: -112, handB: 0 }, show: { handA: 'open', handB: 'open' }, lid: 0.7, under: 0.3 },
    },
    acts: {
      /** Everything comes closer except the hand, which was there already. */
      lean: {
        length: 0.9,
        beats: [{ at: 0, pose: { turn: { stand: 4, body: 8, head: 8, brow: -10, armB: 22, foreB: -128 }, lid: 0.1, look: [1, 0.35] }, push: { body: 40 } }],
      },
      /** Up, down, up, down. He has your hand and has forgotten that it is yours. */
      own: {
        length: 1.9,
        beats: [
          { at: 0, pose: { turn: { body: 5, head: 8, armB: -4, foreB: -112, handB: 8 }, show: { handB: 'grab', jaw: 'smile' }, lid: 0.3 }, push: { body: 60 } },
          { at: 0.3, pose: { turn: { body: 1, head: -4, armB: -10, foreB: -76, handB: 0 }, show: { handB: 'grab', jaw: 'smile' }, lid: 0.3 }, push: { greeting: 260, head: 160 } },
          { at: 0.54, pose: { turn: { body: 5, head: 8, armB: -4, foreB: -120, handB: 8 }, show: { handB: 'grab', jaw: 'grin' }, lid: 0.6, under: 0.3 }, push: { greeting: -260 } },
          { at: 0.8, pose: { turn: { body: 1, head: -4, armB: -10, foreB: -76, handB: 0 }, show: { handB: 'grab', jaw: 'grin' }, lid: 0.6, under: 0.3 }, push: { greeting: 260, head: 160 } },
          { at: 1.06, pose: { turn: { body: 6, head: 10, armB: -4, foreB: -112, handB: 6 }, show: { handB: 'grab', jaw: 'smile' }, lid: 0.16, look: [1, 0.4] }, push: { greeting: -200 } },
        ],
      },
      /** Small steps, but the shop feels them. */
      hop: {
        length: 0.7,
        beats: [
          { at: 0, hop: 24, push: { body: 60, head: 200, legA: 260, legB: -260, armA: 120, armB: -100 } },
          { at: 0.3, hop: 5, push: { body: 70, head: 260, bow: 300, greeting: 200 } },
        ],
      },
    },
  }
})()

// ---- The Man in White Gloves: a very thin line between two very clean hands

const gloves = ((): FigureDef => {
  const skin: Dye = 'skin1'
  const coat: Dye = ['#4552c0', '#22245f']
  const white: Dye = ['#ffffff', '#f1ecff']
  const polish: Dye = ['#3a1a3c', '#1f0d24']
  const eye: Eye = { shape: loop('-15,2! -7,-8 5,-9 16,-1! 7,7 -6,7'), at: [9, -52], lid: ['#eeb088', '#dd9670'], pupil: 6 }

  const head: Sheet[] = [
    {
      d: loop('-15,4 -26,-18 -29,-56 -20,-88 4,-98 24,-88 31,-68 33,-58 52,-47 72,-31 80,-19! 70,-15 54,-17 36,-20! 39,-15 35,-11! 28,1 10,12'),
      dye: skin,
      span: [-98, 34],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(9, -24, 8), dye: ['#ff9aa8', '#ee7288'], ink: 0 }],
      lines: [
        { d: curve('68,-19 60,-26 55,-21'), w: 2 },
        { d: curve('38,-15 48,-12 58,-14'), w: 1.8, taper: 'end' }, { d: curve('37,-13 46,-8 53,-8'), w: 1.6, taper: 'end' },
        { d: curve('24,-20 18,-16 17,-8'), w: 1.6 },
      ],
    },
    { d: loop('-13,-46 -21,-55 -30,-49 -29,-33 -21,-24 -13,-30'), dye: skin, ink: 3, lines: [{ d: curve('-16,-42 -24,-45 -24,-35 -18,-31'), w: 1.7 }] },
  ]
  /** So smooth that nothing dares to land on it. */
  const hair: Sheet = {
    d: loop('31,-76! 28,-96 6,-108 -18,-102 -34,-78 -35,-50! -26,-56 -22,-60! -20,-74 -6,-84 14,-84!'), dye: polish, ink: 3.4,
    lines: [{ d: curve('24,-84 4,-94 -16,-86 -26,-68'), w: 1.6, colour: '#8a6aa8' }],
    holes: [{ x: -8, y: -95, r: 7, shape: 'star' }, { x: 8, y: -99, r: 2.6 }],
  }

  const stem: Sheet[] = [
    { d: loop('-11,-96! 11,-96! 10,-122 12,-134! -11,-134! -9,-120'), dye: 'bone', ink: 3.2, lines: [{ d: curve('8,-128 4,-116 9,-104'), w: 1.6 }] },
    {
      d: loop('-10,-104! -22,-94 -24,-66 -15,-30 -17,2! 0,8 16,2! 15,-30 23,-64 20,-94 11,-104!'), dye: coat,
      patches: [{ d: loop('0,-108! 14,-104 20,-92 20,-62 14,-34 14,-14! 6,-20 4,-52'), dye: 'bone', ink: 2 }],
      lines: [{ d: curve('-2,-102 4,-76 -4,-60!'), w: 1.8 }],
      rows: [{ d: curve('12,-88 13,-62 10,-32'), gap: 13, r: 2.5, shape: 'diamond' }, { d: curve('-15,-86 -17,-62 -9,-32 -11,-2'), gap: 8, r: 1.7 }],
    },
    { d: loop('-13,-108! 0,-103 12,-108! 14,-99! 2,-95 -14,-100!'), dye: 'steam', ink: 2.8 },
    { d: loop('8,-101! 22,-110 26,-100 21,-92! 8,-101! -2,-94 -5,-103 2,-109!'), dye: polish, ink: 2.4 },
  ]
  /** Long tails; he has them pressed so that they do not come near the floor. */
  const tail = (length: number, row: boolean): Sheet => ({
    d: loop(`-10,-12! 12,-12! 13,${length * 0.3} 4,${length * 0.68} -20,${length}! -24,${length * 0.7} -19,${length * 0.3}`), dye: coat,
    lines: [{ d: curve(`2,0 0,${length * 0.4} -14,${length * 0.86}`), w: 1.7, taper: 'end' }],
    ...(row && { rows: [{ d: curve(`-13,4 -16,${length * 0.42} -19,${length * 0.8}`), gap: 8, r: [2.2, 1.8, 1.3] }], holes: [{ x: 4, y: 0, r: 2.8 }] }),
  })
  const leg: Sheet[] = [
    { d: limb([[0, -12, 10], [1, 30, 8], [0, 68, 5.6], [0, 88, 4.6]]), dye: ['#383a96', '#1d1e58'], lines: [{ d: curve('2,-4 4,40 1,76'), w: 1.5 }] },
    { d: loop('-7,80! 6,80! 8,88! -8,88!'), dye: 'steam', ink: 2.4 },
    // on tiptoe: as little floor as possible
    { d: loop('-6,86! 6,86! 10,96 17,108 22,116 14,118! 5,112 -4,100'), dye: polish, ink: 3, holes: [{ x: 6, y: 98, r: 1.8 }] },
  ]
  const hanky: Sheet = {
    d: loop('-58,2! -34,-5 0,-7 36,-6 60,-1! 54,6! 46,3! 38,10! 28,5! 18,12! 6,6! -6,13! -18,6! -30,12! -38,5! -48,9!'), dye: white, ink: 2.8,
    rows: [{ d: curve('-44,1 -16,2 14,2 46,0'), gap: 8.4, r: 1.8, shape: ['round', 'drop'] }],
  }

  const upper: Sheet = { d: loop('-9,-12 8,-13 15,-3 13,14 8,46! -8,46! -11,16 -14,-2'), dye: coat, lines: [{ d: curve('-7,38 -2,30 -4,20'), w: 1.6 }], rows: [{ d: curve('-8,4 0,8 9,3'), gap: 6.4, r: 1.6 }] }
  const fore: Sheet[] = [
    { d: limb([[0, -4, 9], [0, 18, 7.6], [0, 42, 7]]), dye: coat },
    { d: loop('-9,33! 9,33! 11,45! 0,48 -11,45!'), dye: 'steam', ink: 2.8, holes: [{ x: 5, y: 40, r: 1.6 }] },
  ]
  /** Spotless: no nails, no creases, three seams on the back and a pearl at the wrist. */
  const glove = (name: HandName): Art => {
    const seams = name === 'point' || name === 'spread' || name === 'cover' || name === 'away'
    const plain = sheets(hand(name, { skin: white })).map(({ patches: _, lines: __, ...sheet }): Sheet => ({ ...sheet, edge: 0.6 }))
    const cuff: Sheet = {
      d: loop('-22,-19! -6,-16 11,-15! 14,0 11,16! -6,17 -22,20! -17,0'), dye: white, ink: 3.6, edge: 0.6,
      holes: [{ x: 2, y: 2, r: 3 }], rows: [{ d: curve('-14,-17 -10,0 -14,17'), gap: 5.6, r: 1.3 }],
    }
    const stitches: Sheet[] = seams ? [{ d: loop('12,-10 34,-16 52,-13 57,0 52,13 34,17 12,11'), dye: ['#fcfaff', '#f3efff'], ink: 0, edge: 0, lines: [-8, 0, 8].map((y) => ({ d: `M20,${y * 0.8}L42,${y * 1.2}`, w: 1.7 })) }] : []
    return placed([...plain, ...stitches, cuff], { size: 0.92, turn: 90 })
  }
  const pair: Record<string, Art> = Object.fromEntries((['open', 'point', 'spread', 'cover', 'away', 'stop', 'hold', 'fist'] as const).map((name) => [name, glove(name)]))
  const armOf = (side: 'A' | 'B', at: [number, number]) =>
    armParts({ side, at, upper, fore, elbow: 40, wrist: 46, skin: white }).map((part) => (part.id === `hand${side}` ? { ...part, art: pair, loose: 0.5 } : part))

  const gleam = (x: number, y: number, size: number): Sheet => ({ d: moved(loop('0,-16! 3,-3! 16,0! 3,3! 0,16! -3,3! -16,0! -3,-3!'), { x, y, size }), dye: ['#ffffff', '#fff6d2'], ink: 2.4, edge: 0.1 })
  /** The enemy. */
  const speck: Sheet[] = [
    { d: loop('0,-9! 3,-5 9,-7! 7,-1 11,3! 5,4 5,10! 0,6 -6,9! -5,3 -11,1! -6,-2 -7,-8! -2,-5'), dye: ['#8a7a92', '#5a4a66'], ink: 2.2 },
    { d: 'M-3,0l0,1.4M3,0l0,1.4', dye: 'ink', ink: 2.4 },
  ]

  return {
    id: 'gloves',
    name: 'The Man in White Gloves',
    tall: 350,
    parts: [
      { id: 'hanky', at: [4, 0], art: hanky, loose: 0 },
      { id: 'speck', on: 'handB', at: [8, 106], art: { speck }, show: '', loose: 0.7 },
      ...armOf('B', [12, -92]),
      { id: 'tailB', role: 'tail', on: 'body', at: [2, -4], turn: -7, art: tail(92, false), loose: 0.8 },
      { id: 'legB', at: [9, -118], turn: -5, art: leg },
      { id: 'legA', at: [-7, -118], turn: 3, art: leg },
      { id: 'body', at: [0, -118], art: stem },
      { id: 'tailA', role: 'tail', on: 'body', at: [-9, -4], turn: 9, art: tail(98, true), loose: 0.8 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [2, -126], art: head },
      { id: 'jaw', on: 'head', at: [0, -8], art: jaws({ skin, span: [-90, 42], reach: 32, chin: [[31, 20], [22, 31], [8, 23]] }) },
      { id: 'hair', on: 'head', at: [0, 0], art: hair, loose: 0.05 },
      { id: 'brow', on: 'head', at: [12, -72], art: browOf(polish, 13) },
      ...armOf('A', [-10, -90]),
      { id: 'gleam', on: 'body', at: [0, 0], art: { gleam: [gleam(-74, -210, 1.1), gleam(96, -190, 1.3), gleam(-104, -150, 0.7)] }, show: '', loose: 0 },
    ],
    moods: {
      curious: { turn: { body: 9, head: -4, armA: 40, foreA: 82, handA: -16, armB: -44, foreB: -84, handB: 12, tail: 6 }, show: { handA: 'away', handB: 'away' }, lid: 0.4 },
      tempted: { turn: { body: 16, head: -6, armA: 52, foreA: 60, handA: 0, armB: -66, foreB: -34, handB: 0, tail: 10 }, show: { handA: 'spread', handB: 'spread' }, lid: 0.2 },
      offended: { turn: { body: -8, head: -14, armA: 30, foreA: 92, handA: 0, armB: -46, foreB: -62, handB: 0 }, show: { handA: 'point', handB: 'stop' }, lid: 0.66 },
      shocked: { turn: { body: -5, head: -7, armA: 36, foreA: 108, handA: 0, armB: -80, foreB: -56, handB: 0, tail: 26 }, show: { handA: 'spread', handB: 'point', speck: 'speck', gleam: '' }, look: [0.4, -0.6] },
      leaving: { turn: { body: -7, head: 0, armA: 24, foreA: 122, handA: 8, armB: -72, foreB: -20, handB: 18, tail: 8 }, show: { handA: 'cover', handB: 'away' }, lid: 0.7 },
      delighted: { turn: { body: -3, head: -10, armA: -46, foreA: -66, handA: -18, armB: -88, foreB: -44, handB: 18 }, show: { handA: 'cover', handB: 'cover', gleam: 'gleam' }, lid: 0.9, under: 0.1 },
    },
    acts: {
      /** One finger along the counter, one long look at the finger. */
      own: {
        length: 2.2,
        beats: [
          { at: 0, pose: { turn: { body: 14, head: 6, armB: -34, foreB: -30, handB: 0, armA: 46, foreA: 84 }, show: { handB: 'point', handA: 'away' }, lid: 0.3, look: [0.9, 0.7] }, push: { tail: 200 } },
          { at: 0.5, pose: { turn: { body: 8, head: 4, armB: -62, foreB: -34, handB: 0, armA: 46, foreA: 84 }, show: { handB: 'point', handA: 'away' }, lid: 0.3, look: [0.9, 0.5] } },
          { at: 0.85, pose: { turn: { body: 2, head: 2, armB: -44, foreB: -108, handB: 0, armA: 46, foreA: 84 }, show: { handB: 'point', handA: 'away', jaw: 'frown' }, pupil: 0.7, lid: 0.1, look: [1, -0.4] } },
          { at: 1.5, pose: { turn: { body: -10, head: -14, armB: -84, foreB: -20, handB: 30, armA: 58, foreA: 70 }, show: { handB: 'away', handA: 'spread', jaw: 'frown' }, lid: 0.85 }, push: { tail: -300, handB: 400 } },
        ],
      },
    },
  }
})()

// ---- The Fortune Teller: the future is handled at this window, between nine and five

const seer = ((): FigureDef => {
  const skin: Dye = 'skin3'
  const hair: Dye = ['#efe2f4', '#b79ac8']
  const suit: Dye = ['#8657cf', '#48298a']
  const paper: Dye = ['#ffffff', '#fff1de']
  const clerk: Dye = ['#3b1f46', '#20102b']
  const china: Dye = ['#ffffff', '#ffeedd']
  const eye: Eye = { shape: oval(0, 0, 16.5), at: [13, -44], lid: ['#c4774a', '#b0683f'], pupil: 7.6 }

  const head: Sheet[] = [
    {
      d: loop('-20,4 -32,-14 -36,-46 -24,-74 4,-82 28,-72 36,-58 38,-48 50,-44 58,-33 52,-23 38,-20! 42,-14 38,-9! 28,3 10,11'),
      dye: skin,
      span: [-82, 26],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(12, -17, 10, 8), dye: ['#f2836f', '#dd6459'], ink: 0 }],
      rows: [{ d: oval(12, -17, 6, 4.6), gap: 5.8, r: 1.3 }],
      lines: [{ d: curve('51,-28 45,-32 42,-26'), w: 1.8 }, { d: curve('-13,-30 -17,-26 -16,-20'), w: 1.5 }],
    },
    { d: loop('-16,-44 -24,-51 -32,-44 -30,-30 -23,-23 -16,-29'), dye: skin, ink: 3, lines: [{ d: curve('-20,-40 -27,-41 -26,-32'), w: 1.7 }] },
    { d: loop('-25,-24! -19,-15 -25,-7! -31,-15!'), dye: gold, ink: 2.4, holes: [{ x: -25, y: -15, r: 2 }] },
  ]
  /** Everything is filed, the bun too: under B. */
  const wave: Sheet[] = [
    { d: loop('-20,-70 -30,-94 -14,-114 10,-114 24,-98 18,-78!'), dye: hair, ink: 3.6, lines: [{ d: curve('-14,-80 -18,-96 -4,-106 10,-100 10,-88 0,-86'), w: 1.8, taper: 'end' }], rows: [{ d: curve('-22,-84 -20,-100 -6,-110 8,-108 18,-96'), gap: 7.6, r: 1.8, shape: 'slit', turn: 50 }] },
    {
      d: loop('38,-56! 44,-76 32,-94 8,-101 -20,-92 -42,-66 -46,-38 -40,-18! -30,-22 -31,-40! -26,-52 -14,-60 6,-62 24,-66!'), dye: hair,
      lines: [{ d: curve('32,-82 8,-90 -16,-82 -34,-58 -38,-32'), w: 1.8 }, { d: curve('34,-68 14,-75 -8,-70 -24,-58'), w: 1.7 }],
      rows: [{ d: curve('34,-75 8,-83 -14,-76 -31,-55'), gap: 8, r: [1.3, 2, 1.3], shape: 'slit', turn: 60 }],
    },
    // a bulldog clip
    { d: `${loop('-26,-122! -14,-134 0,-128 -6,-114!')}${loop('-19,-122 -13,-127 -7,-125 -10,-119')}`, dye: gold, ink: 2.2 },
    { d: loop('-32,-116! 2,-104! 0,-92! -36,-104!'), dye: clerk, ink: 2.8, holes: [{ x: -26, y: -109, r: 1.4 }, { x: -8, y: -103, r: 1.4 }] },
  ]

  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * 2 * Math.PI, far = i % 2 ? 25 : i % 4 ? 30 : 34
    return `${(Math.cos(a) * far).toFixed(1)},${(Math.sin(a) * far).toFixed(1)}!`
  }).join(' ')
  /** One eye for the day and one for the night shift. */
  const glasses: Sheet[] = [
    { d: limb([[-20, -4, 2.4], [-44, 2, 2.4], [-50, 10, 2.4]]), dye: gold, ink: 2 },
    { d: `${loop(rays)}${oval(0, 0, 17.4)}`, dye: gold, ink: 3, rows: [{ d: oval(0, 0, 21.6), gap: 8.48, r: 1.7 }] },
  ]

  /** The other glass looks past her nose. */
  const night: Sheet[] = [
    { d: oval(0, 0, 18, 21), dye: 'indigo', cuts: [moved(loop('4,-14! -8,-9 -11,3 -4,13 9,12! 2,7 -2,-3'), { x: 5, turn: 14 })], holes: [{ x: 11, y: -4, r: 2.8, shape: 'star' }] },
    { d: limb([[-14, 2, 2.4], [-19, 1, 2.4]]), dye: gold, ink: 2 },
  ]

  const jacket: Sheet[] = [
    { d: limb([[0, -76, 12], [3, -96, 10]], 'flat'), dye: skin },
    { d: loop('-26,-6! 26,-6! 34,20 26,58! 0,62 -30,58! -38,22'), dye: ['#6a41b0', '#3a2070'], lines: [{ d: curve('-20,56 -22,36 -18,18'), w: 1.8, taper: 'end' }], rows: [{ d: curve('-24,51 0,55 21,51'), gap: 7.4, r: 1.7 }] },
    {
      d: loop('-12,-88! -30,-76 -36,-48 -30,-22 -36,8! -8,18 6,12! 20,16 32,6! 28,-20 34,-46 28,-74 14,-88!'), dye: suit,
      patches: [{ d: loop('-2,-92! 18,-92! 24,-70 14,-40! 4,-60'), dye: paper, ink: 2 }],
      lines: [{ d: curve('14,-42 10,-18 8,12'), w: 2 }, { d: curve('-28,-20 -20,-16 -14,-20'), w: 1.7 }],
      rows: [{ d: curve('-30,-66 -32,-46 -26,-24 -30,0'), gap: 8, r: 1.7 }, { d: 'M4,-26L2,6', gap: 12, r: 2.8, shape: ['moon', 'star'] }],
    },
    // lapels and a tie with the working week on it
    { d: loop('8,-84! 16,-84! 18,-62 13,-46! 6,-60'), dye: 'madder', ink: 2.4, holes: [{ x: 12, y: -76, r: 1.5 }, { x: 12, y: -69, r: 1.5 }, { x: 12, y: -62, r: 1.5 }] },
    { d: loop('-10,-90! -20,-74! -12,-68! -16,-62! 12,-40! 6,-62 -2,-80'), dye: suit, ink: 2.8 },
    { d: loop('-14,-90! 0,-94 18,-90! 22,-80! 10,-84 2,-78! -8,-82 -18,-78!'), dye: paper, ink: 2.8 },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, -12, 8], [1, 8, 8], [0, 28, 5.6]]), dye: 'bone', lines: [{ d: 'M-5,0L-3,26', w: 1.4 }] },
    { d: loop('-9,20! 8,20! 12,30 26,34 32,41 31,44! 4,44! 2,40! 0,44! -9,44! -12,32'), dye: clerk, ink: 3.2, holes: [{ x: 13, y: 36, r: 1.8, shape: 'star' }] },
  ]
  const upper: Sheet = {
    d: loop('-10,-13 10,-14 19,-2 17,18 13,42! -13,42! -16,20 -19,0'), dye: suit,
    lines: [{ d: curve('-11,34 -5,27 -6,18'), w: 1.7 }], rows: [{ d: curve('-12,3 0,8 12,2'), gap: 7, r: 1.8 }],
  }
  /** Sleeve protectors: the future comes off on your cuffs. */
  const fore: Sheet[] = [
    { d: loop('-13,-9 0,-13 13,-9 15,6 11,34! 0,37 -11,34! -15,8'), dye: clerk, lines: [{ d: curve('-9,4 -5,16 -8,28'), w: 1.4, colour: '#8a6aa8' }], rows: [{ d: curve('-10,0 0,3 10,-1'), gap: 5.6, r: 1.2 }] },
    { d: loop('-10,31! 0,34 10,31! 11,41! 0,44 -11,41!'), dye: paper, ink: 2.6, holes: [{ x: 5, y: 38, r: 1.4 }] },
  ]

  /** An office that hangs around the neck. */
  const desk: Sheet[] = [
    { d: loop('8,4! 132,4! 129,31! 11,31!'), dye: 'madder', lines: [{ d: 'M66,8L66,28', w: 1.8, taper: 'none' }], rows: [{ d: 'M18,11L58,11M74,11L122,11', gap: 7, r: 1.5 }], holes: [{ x: 38, y: 21, r: 4, shape: 'moon' }, { x: 98, y: 21, r: 4.4, shape: 'star' }] },
    { d: loop('-2,-3! 142,-3! 142,8! -2,8!'), dye: ['#ef5a62', '#b32044'], ink: 3.4 },
    { d: loop('14,-8! 54,-8! 58,-1! 12,-1!'), dye: clerk, ink: 2.6 },
    { d: loop('17,-14! 52,-14! 52,-7! 17,-7!'), dye: 'madder', ink: 2.2 },
  ]
  const strap: Sheet = { d: limb([[-20, -64, 3.4], [44, -32, 3.4], [122, 4, 3.4]], 'flat', 'flat'), dye: clerk, ink: 2.4 }
  /** You could wash in it. */
  const cup: Sheet[] = [
    { d: loop('-52,-3! 0,-1 52,-3! 40,8 0,10 -40,8'), dye: china, ink: 3, rows: [{ d: 'M-36,3L36,3', gap: 8, r: 1.6 }] },
    { d: `${loop('38,-46 58,-52 68,-38 60,-20 34,-14 34,-22! 50,-26 56,-36 50,-43 38,-38!')}`, dye: china, ink: 3 },
    { d: oval(0, -58, 44, 8), dye: ['#7a3420', '#4a1a16'], ink: 3 },
    {
      d: loop('-46,-60! -24,-51 0,-49 24,-51 46,-60! 44,-32 30,-10 18,-2! -18,-2! -30,-10 -44,-32'), dye: china,
      patches: [{ d: loop('-60,-36! 0,-27 60,-36! 60,-24! 0,-15 -60,-24!'), dye: 'violet', ink: 2 }],
      rows: [{ d: curve('-36,-28 0,-21 36,-28'), gap: 11, r: 3.4, shape: ['star', 'moon'] }, { d: curve('-39,-48 0,-39 39,-48'), gap: 8, r: 1.6 }],
    },
  ]

  /** What the steam says today: a cloud with a window in it. */
  const cloud = loop('-6,-4! -14,-18 -4,-28 -20,-34 -34,-48 -26,-66 -10,-68 0,-82 20,-78 26,-66 40,-58 36,-40 20,-34 4,-28 -2,-18 4,-6!')
  const omen = (window: string): Sheet => ({ d: cloud, dye: ['#f1e6ff', '#c9aef2'], ink: 2.8, edge: 0.5, cuts: [moved(window, { x: 3, y: -54 })] })
  const pointed = (count: number, out: number, dip: number) => loop(Array.from({ length: count * 2 }, (_, i) => {
    const a = (i / count - 0.5) * Math.PI, far = i % 2 ? dip : out
    return `${(Math.cos(a) * far).toFixed(1)},${(Math.sin(a) * far).toFixed(1)}!`
  }).join(' '))
  const omens = {
    moon: omen(loop('4,-14! -8,-8 -10,4 -2,13 10,12! 2,6 -1,-4')),
    coin: omen(`${oval(0, 0, 13)}`),
    bolt: omen(loop('4,-16! -9,2! -1,2! -5,16! 10,-3! 2,-3! 9,-16!')),
    alarm: omen(`${loop('-5,-17! 5,-17! 3,4! -3,4!')}${oval(0, 11, 4)}`),
    door: omen(loop('-9,14! -9,-8 0,-16 9,-8 9,14!')),
    sun: omen(pointed(10, 17, 9.5)),
  } satisfies Record<string, Sheet>

  const stamp: Sheet[] = [
    { d: loop('-6,-6! 6,-6! 8,14 15,26! -15,26! -8,14'), dye: 'walnut', ink: 3, rows: [{ d: 'M-6,20L6,20', gap: 6, r: 1.4 }] },
    { d: loop('-13,-26 0,-32 13,-26 14,-14 6,-4 -6,-4 -14,-14'), dye: 'walnut', ink: 3, holes: [{ x: -4, y: -21, r: 2.2 }] },
    { d: loop('-24,24! 24,24! 26,36! -26,36!'), dye: gold, ink: 3, rows: [{ d: 'M-17,30L17,30', gap: 7, r: 1.6 }] },
    { d: loop('-23,35! 23,35! 23,41! -23,41!'), dye: 'madder', ink: 2.4 },
  ]
  /** In triplicate: one for you, one for her, one for whoever it happens to. */
  const forms = ((): Sheet[] => {
    const page = (turn: number, dye: Dye, last = false): Sheet => ({
      ...placed({
        d: loop('-20,-4! 20,-4! 20,52! -20,52!'), dye, ink: 2.6,
        ...(last && {
          rows: [6, 13].map((y) => ({ d: `M-13,${y}L${y % 2 ? 6 : 12},${y}`, gap: 5.6, r: 1.8, shape: 'slit' as const, turn: 90 })),
          cuts: [moved(pointed(8, 13, 8), { x: 0, y: 34 })],
        }),
      }, { turn })[0]!,
    })
    return [page(26, ['#bff0e6', '#7fcfc8']), page(13, ['#ffc4d4', '#ee94b0']), page(0, paper, true)]
  })()

  return {
    id: 'seer',
    name: 'The Fortune Teller',
    tall: 310,
    parts: [
      { id: 'omen', on: 'cup', at: [10, -58], art: omens, loose: 0.8, late: 0.3 },
      { id: 'forms', on: 'handB', at: [0, 42], art: { sealed: forms }, show: '', loose: 0.6 },
      ...armParts({ side: 'B', at: [16, -70], upper, fore, elbow: 35, wrist: 38, skin, hand: 0.46 }),
      { id: 'legB', at: [12, -44], turn: -6, art: leg },
      { id: 'legA', at: [-12, -44], turn: 4, art: leg },
      { id: 'body', at: [0, -94], art: jacket },
      { id: 'strap', on: 'desk', at: [0, 0], art: strap, loose: 0 },
      { id: 'cup', on: 'desk', at: [96, -8], art: placed(cup, { size: 0.94 }), loose: 0.3 },
      { id: 'desk', on: 'body', at: [8, 0], art: desk, hang: true, loose: 0.3 },
      ...eyeParts(eye),
      { id: 'night', on: 'head', at: [51, -51], art: night, loose: 0 },
      { id: 'head', on: 'body', at: [3, -92], art: head },
      { id: 'jaw', on: 'head', at: [0, -8], art: jaws({ skin, span: [-74, 34], reach: 36, chin: [[32, 16], [20, 23], [4, 20]], lips: 'madder' }) },
      { id: 'wave', role: 'hair', on: 'head', at: [0, 0], art: wave, loose: 0.1 },
      { id: 'glasses', on: 'head', at: [13, -44], art: glasses, loose: 0.1 },
      { id: 'brow', on: 'head', at: [15, -82], art: browOf(clerk, 15) },
      { id: 'stamp', on: 'handA', at: [0, 24], art: stamp, hang: true, loose: 0.3 },
      ...armParts({ side: 'A', at: [-14, -70], upper, fore, elbow: 35, wrist: 38, skin, hand: 0.46 }),
    ],
    moods: {
      curious: { turn: { armA: 6, foreA: -100, handA: 0, armB: -66, foreB: -22, handB: 30 }, show: { handA: 'grip', handB: 'pinch', omen: 'moon' }, lid: 0.24 },
      tempted: { turn: { body: 6, head: 7, armA: 4, foreA: -90, handA: 0, armB: -60, foreB: -72, handB: 0 }, show: { handA: 'grip', handB: 'rub', omen: 'coin' } },
      offended: { turn: { armA: 8, foreA: -96, handA: 0, armB: -76, foreB: -54, handB: 0 }, show: { handA: 'grip', handB: 'stop', omen: 'bolt' }, lid: 0.5 },
      shocked: { turn: { cup: 11, omen: 8, armA: 34, foreA: -64, handA: 0, armB: -92, foreB: -34 }, move: { cup: [0, -14] }, show: { handA: 'grip', handB: 'spread', omen: 'alarm' } },
      leaving: { turn: { stand: -7, armA: 14, foreA: -92, handA: 0, armB: -84, foreB: -20, handB: 20 }, show: { handA: 'grip', handB: 'away', omen: 'door' }, lid: 0.6 },
      delighted: { turn: { body: -3, armA: 92, foreA: 58, handA: 0, armB: -58, foreB: -40, handB: 0 }, show: { handA: 'grip', handB: 'open', omen: 'sun' }, under: 0.34 },
    },
    acts: {
      /** Looks at you over the cup, not into it. */
      lean: {
        length: 0.9,
        beats: [{ at: 0, pose: { turn: { stand: 3, body: 5, head: 4, brow: -10, omen: 20 }, move: { cup: [8, 0] }, lid: 0.1, look: [1, 0.2] }, push: { body: 40, omen: 200 } }],
      },
      /** So it is written, so it is stamped: one for you, one for her, one for the file. */
      own: {
        length: 2.2,
        beats: [
          { at: 0, pose: { turn: { body: 2, armA: 62, foreA: -44, handA: 0, armB: -20, foreB: -70, handB: 0 }, show: { handA: 'grip', handB: 'cover', jaw: 'flat' }, lid: 0.6 } },
          { at: 0.16, pose: { turn: { body: -5, head: -8, armA: 104, foreA: 52, handA: 0, armB: -20, foreB: -70, handB: 0 }, show: { handA: 'grip', handB: 'cover', jaw: 'flat' }, lid: 1 }, push: { body: -60 } },
          {
            at: 0.56, hop: 4, push: { body: 160, cup: -260, omen: 520, wave: -100 },
            pose: { turn: { body: 9, head: 8, armA: 8, foreA: -98, handA: 0, armB: -20, foreB: -70, handB: 0 }, move: { cup: [4, -16] }, show: { handA: 'grip', handB: 'cover', jaw: 'frown' }, lid: 0.5, look: [0.6, 1] },
          },
          { at: 0.72, pose: { turn: { body: 9, head: 8, armA: 8, foreA: -98, handA: 0, armB: -20, foreB: -70, handB: 0 }, show: { handA: 'grip', handB: 'cover', jaw: 'frown' }, lid: 0.5, look: [0.6, 1] } },
          { at: 1.1, pose: { turn: { body: -2, head: -4, armA: 10, foreA: -96, handA: 0, armB: -76, foreB: -50, handB: 0, forms: -20 }, show: { handA: 'grip', handB: 'pinch', forms: 'sealed', omen: '', jaw: 'smile' }, lid: 0.3, look: [1, -0.3] }, push: { forms: 300 } },
        ],
      },
    },
  }
})()

export const figures: FigureDef[] = [poet, parrot, strong, gloves, seer]
