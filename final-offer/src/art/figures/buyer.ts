// The Buyer: the last customer of the week, and the only one the light does not go through.
// Outline: a lamp nobody has lit. A slim coat for a post, a wide soft hat for a shade, and a bead on a cord that is always late.
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { handPieces } from '../limbs.ts'
import { limb, loop, oval } from '../path.ts'
import type { Dye, FigureDef, Part, Sheet } from '../types.ts'

const skin: Dye = 'skin3'

// ---- the head: a small nose, a chin that would rather not

const eye: Eye = { shape: loop('-12,2! -3,-10 9,-8 14,3! 3,9 -7,8'), at: [12, -38], lid: skin, pupil: 6.6 }
const head: Sheet = {
  d: loop('-24,-32 -27,-54 -14,-72 8,-74 24,-64 27,-52 26,-46! 33,-43 36,-38 33,-33 28,-32! 28,-22 23,-13 9,-7 6,20! -12,20! -13,-10 -21,-19'),
  dye: skin,
  span: [-80, 10],
  cuts: [eyeCut(eye)],
}
const jawOf = (lip: string): Sheet => ({ d: loop(`-6,-22! 12,-24 ${lip} 28,-10 21,-2 7,-1 -8,-8`), dye: skin, span: [-80, 10], edge: 0.3, melt: [[-6, -14, 13]] })
const jaw = { flat: jawOf('30,-20! 32,-15'), smile: jawOf('30,-23! 33,-17'), frown: jawOf('29,-17! 31,-13'), grin: jawOf('31,-24! 34,-17'), open: jawOf('29,-16! 31,-11') }

// ---- the hat: a roof to stand under

const hat: Sheet = {
  d: loop('-105,22! -86,3 -62,-8 -37,-14! -35,-32 -22,-46 0,-50 21,-47 34,-34 37,-15! 62,-9 88,4 106,25! 80,13 48,5 0,2 -48,4 -78,11'),
  dye: 'madder',
}
const cord: Sheet = { d: limb([[0, -3, 1.6], [1, 30, 1.4], [0, 62, 1.6]]), dye: 'walnut', ink: 1.6 }
const bead: Sheet = { d: oval(0, 6, 7.5), dye: 'turquoise', ink: 3 }

// ---- the coat: too long, too large, buttoned to the top

const skirt: Record<string, Sheet> = {
  hang: { d: loop('-27,-12! 24,-12! 28,24 33,70 40,126! 8,131 -30,133 -66,137! -56,104 -40,58 -32,20'), dye: 'indigo' },
}
const body: Sheet = {
  d: loop('-28,14! -32,-14 -37,-46 -35,-72 -24,-92 -8,-101! 10,-100! 19,-90 24,-66 27,-36 25,14!'),
  dye: 'violet',
}
const button = (x: number, y: number): Sheet => ({ d: oval(x, y, 6.6), dye: 'bone', ink: 3 })
const collar: Record<string, Sheet> = {
  open: { d: loop('-17,8! -23,-6 -22,-15! -6,-9 10,-6 25,-13! 33,0 20,9!'), dye: 'rose' },
  shut: { d: loop('-18,8! -22,-14 -22,-31! -4,-26 14,-25 31,-32! 29,-10 20,8!'), dye: 'rose' },
}

const upper: Sheet = { d: limb([[0, -4, 13], [-2, 22, 12.5], [0, 48, 13]], 'round', 'flat'), dye: 'leaf' }
const fore: Sheet = { d: loop('-12,-8! 11,-8! 12,18 13,48! 0,54 -20,60 -27,56! -20,34 -14,14'), dye: 'leaf' }
const arm = (side: 'A' | 'B', x: number, y: number): Part[] => [
  { id: `hand${side}`, on: `fore${side}`, at: [0, 46], art: handPieces(skin, 0.36), show: 'hold' },
  { id: `fore${side}`, on: `arm${side}`, at: [0, 44], art: fore },
  { id: `arm${side}`, on: 'body', at: [x, y], art: upper },
]

const purse: Record<string, Sheet[]> = {
  shut: [
    { d: `${loop('-9,30! -7,8 0,-3 7,8 9,30!')}${loop('-6.5,29! -4.5,10 0,1 4.5,10 6.5,29!')}`, dye: 'saffron', ink: 1.6 },
    { d: loop('-13,30! -19,42 -16,55 0,59 16,55 19,42 13,30!'), dye: 'copper' },
    { d: limb([[-14, 31, 3], [0, 28, 3.2], [14, 31, 3]]), dye: 'saffron', ink: 2.6 },
    { d: oval(0, 24, 4), dye: 'saffron', ink: 2.4 },
  ],
}

const shoe: Sheet[] = [
  { d: limb([[0, -4, 7], [0, 84, 5]], 'round', 'flat'), dye: 'walnut' },
  { d: loop('-8,78! 7,78! 11,88 24,92 27,100! -9,100! -11,90'), dye: 'copper', ink: 3.4 },
]

const parts: Part[] = [
  { id: 'trunk', at: [0, 0] },
  ...arm('B', 9, -78),
  { id: 'legB', on: 'trunk', at: [19, -100], art: shoe, loose: 0.1 },
  { id: 'legA', on: 'trunk', at: [-17, -100], art: shoe, loose: 0.1 },
  { id: 'skirt', on: 'trunk', at: [0, -152], art: skirt, loose: 0.3 },
  { id: 'body', on: 'trunk', at: [0, -152], art: [body, button(27, -6), button(28, -36), button(26, -68)] },
  { id: 'jaw', on: 'head', at: [0, 0], art: jaw },
  ...eyeParts(eye),
  { id: 'head', on: 'body', at: [4, -106], art: head },
  { id: 'brow', on: 'head', at: [13, -52], art: { d: loop('-12,2! 0,-5 15,0! 2,2'), dye: 'ink', ink: 1.6 } },
  { id: 'collar', on: 'body', at: [0, -94], art: collar, loose: 0.1 },
  { id: 'cord', on: 'hat', at: [-88, 10], art: cord, loose: 0.9, hang: true },
  { id: 'bead', on: 'cord', at: [0, 62], art: bead, loose: 0.9 },
  { id: 'hat', on: 'head', at: [0, -58], art: hat, loose: 0.25 },
  { id: 'purse', on: 'handA', at: [2, 24], art: purse, hang: true, loose: 0.6 },
  ...arm('A', -7, -80),
]

const buyer: FigureDef = {
  id: 'buyer',
  name: 'The Buyer',
  tall: 358,
  unlit: true,
  breath: [0.16, 0.5],
  parts,
  moods: {
    curious: { turn: { body: 2, head: 4, armA: 4, foreA: -84, handA: 16, armB: -8, foreB: -66, handB: 12, hat: 1 }, show: { handA: 'hold', handB: 'hold' } },
  },
}

export const figures: FigureDef[] = [buyer]
