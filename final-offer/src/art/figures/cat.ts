import { placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { curve, limb, loop, oval } from '../path.ts'
import type { Act, Dye, FigureDef, Part, Pose, Sheet } from '../types.ts'

// A loaf with ears. It does as little as possible, and that has to be enough.
// Lying down it is 200 wide and flat underneath, so it fits on the ground as well as on somebody's goods.

const coat: Dye = ['#fbab2c', '#dc7016']
const crust: Dye = ['#7c3418', '#54200f']
const cream: Dye = ['#fff3d8', '#f6d9a0']

const eye: Eye = { shape: loop('-18,3! -9,-12 7,-14 20,-3! 10,10 -7,11'), at: [-9, -8], lid: ['#ee9c28', '#d97f1a'], pupil: 13, iris: 'leaf' }
const iris = (slit: number): Sheet[] => [
  { d: oval(0, 0, 13), dye: ['#8fd05a', '#3f9a4a'], ink: 2.4, edge: 0.6 },
  { d: loop(`0,-11.5! ${slit},0 0,11.5! ${-slit},0`), dye: 'ink', ink: 0, edge: 0, holes: [{ x: slit * 0.4 + 0.6, y: -5, r: 1.7 }] },
]
const eyeWorks = eyeParts(eye).map((part): Part => (part.id === 'pupil' ? { ...part, art: { slit: iris(2.6), half: iris(5.4), wide: iris(9.6) }, show: 'half' } : part))

/** Tabby stripes, cut like the top of a loaf. */
const slash = (d: string): { d: string; dye: Dye; ink: number } => ({ d: loop(d), dye: crust, ink: 1.8 })

const loaf: Sheet[] = [{
  d: loop('-90,20! -103,8 -104,-28 -88,-60 -50,-77 0,-81 50,-76 82,-56 98,-28 100,0 92,20!'),
  // Redder than the head: a sheet this large lets so much light through that the night turns it green.
  dye: ['#ff9a30', '#dc5f18'],
  patches: [
    slash('-72,-84! -56,-84! -50,-58 -62,-26! -66,-54'), slash('-44,-90! -26,-90! -20,-58 -32,-16! -38,-54'),
    slash('-14,-92! 6,-92! 10,-56 -2,-12! -8,-54'), slash('22,-92! 42,-90! 42,-60 32,-30! 24,-58'),
    slash('-110,-34! -88,-28 -78,-14! -92,-16 -110,-18!'), slash('-110,-2! -90,-1 -74,8! -92,9 -110,10!'),
  ],
  rows: ['-63,-72 -57,-52 -61,-36', '-35,-76 -29,-52 -32,-28', '-4,-78 1,-50 -1,-25', '32,-76 34,-56 33,-40'].map((d) => ({ d: curve(d), gap: 9, r: [2, 2.6, 1.6], shape: 'slit' as const, turn: 90 })),
  lines: [{ d: curve('-60,17 -74,0 -66,-20 -44,-24'), w: 2.2 }, { d: curve('-58,18 -44,14 -30,17'), w: 1.8 }],
}]

const head: Sheet[] = [
  {
    d: loop('-46,22 -52,-6 -45,-35 -22,-51 14,-51 37,-36 46,-14 51,-1 47,12 34,27 4,37 -28,36'),
    dye: coat,
    cuts: [eyeCut(eye)],
    patches: [
      { d: loop('10,40! 8,22 16,8 32,2 54,2! 58,40!'), dye: cream, ink: 0 },
      slash('-14,-54! -6,-54! -5,-38 -9,-28! -14,-38'), slash('2,-56! 11,-56! 12,-40 6,-28! 2,-40'), slash('18,-54! 26,-52! 26,-38 19,-28! 17,-40'),
      slash('-58,2! -44,4 -32,12! -46,13 -58,12!'), slash('-56,20! -42,18 -28,22! -42,26 -54,28!'),
    ],
    lines: [{ d: curve('40,7 39,13 30,15 22,21'), w: 2.1 }, { d: curve('40,13 45,14 49,18'), w: 1.9 }],
    holes: [[20, 9], [26, 7], [23, 13]].map(([x, y]) => ({ x: x!, y: y!, r: 1.4 })),
  },
  { d: loop('32,-1! 45,-2! 41,7 37,8'), dye: 'rose', ink: 2.2 },
]
/** The other eye is on its break. */
const other = {
  shut: { d: limb([[-8, -1, 1.2], [0, 3, 2], [8, 0, 1.1]]), dye: 'ink', ink: 0.8 } satisfies Sheet,
  open: [
    { d: loop('-9,2! -3,-11 6,-9 10,1! 5,9 -4,9'), dye: 'steam', ink: 3, edge: 0 },
    { d: oval(2, 0, 5.4, 7), dye: ['#8fd05a', '#3f9a4a'], ink: 1.6, edge: 0 },
    { d: oval(2.6, 0, 1.8, 5.6), dye: 'ink', ink: 0, edge: 0 },
  ] satisfies Sheet[],
}
/** Lies on its back; feet in the air. */
const mouse: Sheet[] = placed([
  { d: limb([[0, 46, 2], [-6, 58, 1.6], [-20, 56, 1.3], [-26, 64, 1]]), dye: 'rose', ink: 2 },
  ...[[12, 16], [12, 36]].map(([x, y]): Sheet => ({ d: limb([[x!, y!, 2.4], [x! + 9, y! - 2, 2]]), dye: 'rose', ink: 2 })),
  { d: loop('-6,-2! 6,-2! 15,20 14,40 0,50 -13,41 -14,20'), dye: ['#9a7fb0', '#6a5488'], ink: 3, lines: [{ d: curve('-6,40 0,34 6,40'), w: 1.5 }, { d: 'M-4,14l5,5M1,14l-5,5', w: 1.6, taper: 'none' }] },
  { d: oval(-12, 8, 7), dye: 'rose', ink: 2.4 }, { d: oval(11, 5, 6), dye: 'rose', ink: 2.4 },
], { turn: -90, size: 0.8 })

const ear: Sheet = { d: loop('-17,14! -15,-14 -4,-34! 10,-18 18,12!'), dye: coat, patches: [{ d: loop('-8,14! -8,-8 -3,-21! 5,-10 8,14!'), dye: 'rose', ink: 2 }], ink: 3.8 }
/** An old story, and it does not tell it. */
const bitten: Sheet = { d: loop('-17,14! -13,-16 0,-35! 5,-27! 0,-20! 12,-17! 18,12!'), dye: coat, patches: [{ d: loop('-8,14! -7,-8 -3,-18! 6,-8 8,14!'), dye: 'rose', ink: 2 }], ink: 3.8 }

const bristles = [0, 1, 2].map((i): Sheet => ({ d: limb([[0, 0, 1.3], [16, -4 + i * 5, 1.2], [34, -10 + i * 11, 0.7]]), dye: 'steam', ink: 1.4 }))

const tailPiece = (from: number, to: number, end = false): Sheet => ({
  d: limb([[-6, 0, from], [18, end ? -2 : 1, (from + to) / 2 + 0.6], [end ? 42 : 40, end ? -6 : 0, to]]), dye: end ? crust : coat, ink: 3.4,
  ...(!end && { patches: [slash('12,-16! 22,-16! 24,16! 14,16!')] }),
})
const tail = [tailPiece(9.5, 9), tailPiece(9, 8.6), tailPiece(8.6, 6, true)].map((art, i): Part => ({
  id: `tail${i}`, role: ['tailA', 'tailB', 'tailC'][i]!, on: i ? `tail${i - 1}` : 'body', at: i ? [37, 0] : [-84, 11], art, loose: 0.3,
})).reverse()

const paw = (dark: boolean): Sheet[] => [
  { d: limb([[0, 0, 13], [1, 24, 10.5], [0, 44, 9.5]], 'round', 'flat'), dye: dark ? ['#d98f1c', '#b9660f'] : coat, patches: [slash('-16,14! 4,17 16,15! 16,22! 2,24 -16,21!')] },
  { d: loop('-10,40! 8,40! 19,46 20,54! -11,54! -13,47'), dye: cream, ink: 3.4, lines: [{ d: 'M8,48l1,5', w: 1.6 }, { d: 'M14,48l0,5', w: 1.6 }] },
]
const reach: Sheet[] = [
  { d: limb([[0, 0, 12], [22, 2, 10.5], [42, 3, 9]], 'round', 'flat'), dye: coat, patches: [slash('12,-14! 20,-14! 22,2 19,16! 11,16! 14,2')] },
  { d: loop('36,-7! 50,-8 62,-3 65,6 60,12! 36,12!'), dye: cream, ink: 3.4, lines: [{ d: 'M53,5l8,0', w: 1.6 }, { d: 'M52,-1l7,0', w: 1.6 }] },
]

/** It lies. `up` is how far it has got to its feet. */
const lying = (pose: Pose, up = 0): Pose => ({
  ...pose,
  turn: { stand: 0, body: 0, head: 0, earA: 0, earB: 0, tailA: 4, tailB: -2, tailC: -8, ...pose.turn },
  move: { ...(up && { body: [0, -up] as const }), ...pose.move },
})
const stride = (step: 1 | -1): Pose => lying({
  turn: { head: 3, tailA: -112, tailB: 10, tailC: 26, legA: 20 * step, legB: -20 * step, hindA: -20 * step, hindB: 20 * step, body: step }, lid: 0.45, look: [1, 0.4],
}, 38)

/** What it says to nearly everything. */
const blink: Act = { length: 0.9, beats: [{ at: 0, pose: lying({ lid: 1, under: 0.2 }) }] }

const cat: FigureDef = {
  id: 'cat',
  name: 'The Cat',
  tall: 140,
  parts: [
    { id: 'mouse', at: [116, -12], art: { gift: mouse }, show: '', loose: 0 },
    ...([['hindB', -46, true], ['legB', 68, true], ['hindA', -66, false], ['legA', 52, false]] as const).map(([id, x, dark]): Part => ({ id, at: [x, -54], art: paw(dark), loose: 0.3 })),
    { id: 'body', at: [0, -20], art: loaf, loose: 0.1 },
    ...tail,
    { id: 'reach', on: 'body', at: [50, 8], art: { out: reach }, show: '', loose: 0.2 },
    { id: 'earB', on: 'head', at: [17, -40], turn: 9, art: ear, loose: 0.3 },
    { id: 'earA', on: 'head', at: [-26, -37], turn: -13, art: bitten, loose: 0.3 },
    ...eyeWorks,
    { id: 'head', on: 'body', at: [54, -34], art: head, loose: 0.25 },
    { id: 'other', on: 'head', at: [29, -6], art: other },
    { id: 'whiskA', role: 'whisk', on: 'head', at: [24, 13], turn: 158, art: bristles, loose: 0.3 },
    { id: 'whiskB', role: 'whisk', on: 'head', at: [44, 10], turn: -4, art: bristles, loose: 0.3 },
  ],
  moods: {
    curious: lying({ turn: { earA: -10, earB: 6 }, lid: 0.5, under: 0, pupil: 1, look: [0.6, 0] }),
    tempted: lying({ turn: { head: 4, earA: 12, earB: 10, tailC: -52 }, show: { pupil: 'wide', reach: 'out' }, lid: 0.1, under: 0, pupil: 1, look: [0.8, 0.5] }),
    offended: lying({ turn: { head: -8, earA: -58, earB: -44, tailA: 0, tailB: -22, tailC: -46 }, move: { head: [-8, 4], earA: [0, 4], earB: [0, 4] }, show: { pupil: 'slit' }, lid: 0.62, under: 0.2, pupil: 1, look: [-0.9, 0] }),
    shocked: lying({ turn: { head: -2, earA: 4, earB: 2, tailC: -80 }, move: { head: [0, -9] }, show: { pupil: 'slit', other: 'open' }, lid: 0, under: 0, pupil: 1, look: [0.5, 0] }),
    leaving: { ...stride(1), lid: 1, under: 0 },
    delighted: lying({ turn: { head: 9, earA: -16, earB: -6, tailC: -26 }, move: { head: [2, 3] }, show: { mouse: 'gift', reach: 'out' }, lid: 0.86, under: 0.5, pupil: 1, look: [0.3, 0] }),
  },
  acts: {
    // Looks at a tile, goes there, has always been there. Whoever moves it does so between 0.5 and 1.5 seconds.
    own: {
      length: 2,
      beats: [
        { at: 0, pose: lying({ turn: { head: -3, earA: 10, earB: 12 }, move: { head: [0, -7] }, show: { pupil: 'wide' }, lid: 0.1, look: [1, 0.9] }) },
        ...[0.5, 0.75, 1, 1.25].map((at, i) => ({ at, pose: stride(i % 2 ? -1 : 1) })),
        { at: 1.5, pose: lying({ turn: { head: 3, tailA: -50, tailB: -10, tailC: 10 }, lid: 0.75 }) },
        { at: 1.72, pose: lying({ turn: { head: 3, tailC: -20 }, lid: 0.75 }) },
      ],
    },
    ...Object.fromEntries(['nod', 'shake', 'shrug', 'sip', 'laugh', 'shout', 'wave', 'bow', 'stagger', 'faint'].map((act) => [act, blink])),
  },
  breath: [0.2, 0.5],
}

export const figures: FigureDef[] = [cat]
