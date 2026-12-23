// The Buyer: the last customer of the week, and the only one the light does not go through.
// Outline: a lamp nobody has lit. A slim coat for a post, a wide soft hat for a shade, and a bead on a cord that is always late.
import { placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { handPieces } from '../limbs.ts'
import { limb, loop, oval } from '../path.ts'
import { bareGlass } from '../props.ts'
import type { Act, Art, Dye, FigureDef, Part, Pose, Sheet } from '../types.ts'

const skin: Dye = 'skin3'

// ---- the head: a small nose, a chin that would rather not

const eye: Eye = { shape: loop('-12,2! -3,-10 9,-8 14,3! 3,9 -7,8'), at: [12, -38], lid: skin, pupil: 6.6 }
const head: Sheet = {
  d: loop('-24,-32 -26,-50 -14,-64 8,-66 23,-60 27,-52 26,-46! 33,-43 36,-38 33,-33 28,-32! 28,-22 23,-13 9,-7 6,20! -12,20! -13,-10 -21,-19'),
  dye: skin,
  span: [-80, 10],
  cuts: [eyeCut(eye)],
}
const jawOf = (lip: string): Sheet => ({ d: loop(`-6,-22! 12,-24 ${lip} 28,-10 21,-2 7,-1 -8,-8`), dye: skin, span: [-80, 10], edge: 0.3, melt: [[-6, -14, 13]] })
/** Looking back over the shoulder: the same head the other way round. */
const turned = (art: Art): Sheet[] => placed(art, { flip: true })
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
  stoop: { d: loop('-27,-12! 24,-12! 40,14 54,44 56,104! 20,100 -30,100 -66,112! -56,80 -42,44 -34,16'), dye: 'indigo' },
  lap: { d: loop('-27,-12! 24,-12! 32,16 54,19 71,28 78,46 80,94! 62,98 45,94! 45,66 36,57! 8,55 -22,57! -30,82 -34,112! -50,116 -70,113! -64,80 -48,44 -34,16'), dye: 'indigo' },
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
  { id: `fore${side}`, on: `arm${side}`, at: [0, 44], art: { sleeve: fore } },
  { id: `arm${side}`, on: 'body', at: [x, y], art: { sleeve: upper } },
]

/** The other sleeve: five lengths of cloth that can be pulled out as far as the doorstep. */
const lengths = 5
const section: Sheet = { d: loop('-13,-9! 12,-9! 13,40 12.5,80 13,129! -13,129! -14.5,80 -13,40'), dye: 'leaf' }
const longArm: Part[] = [
  { id: 'handL', on: `long${lengths}`, at: [0, 120], art: handPieces(skin, 0.4), show: '', loose: 0.4 },
  ...Array.from({ length: lengths }, (_, i): Part => ({
    id: `long${i + 1}`, on: i ? `long${i}` : 'body', at: i ? [0, 120] : [9, -78], art: { sleeve: section }, show: '', long: [120, 22], loose: 0.3,
  })).reverse(),
]

const strap: Sheet = { d: `${loop('-9,30! -7,8 0,-3 7,8 9,30!')}${loop('-6.5,29! -4.5,10 0,1 4.5,10 6.5,29!')}`, dye: 'saffron', ink: 1.6 }
const pouch: Sheet = { d: loop('-13,30! -19,42 -16,55 0,59 16,55 19,42 13,30!'), dye: 'copper' }
const purse: Record<string, Sheet[]> = {
  shut: [strap, pouch, { d: limb([[-14, 31, 3], [0, 28, 3.2], [14, 31, 3]]), dye: 'saffron', ink: 2.6 }, { d: oval(0, 24, 4), dye: 'saffron', ink: 2.4 }],
  /** In the palm of a hand, seen from the side. */
  held: [{ d: loop('-12,-6! -19,-17 -14,-31! 14,-31! 19,-17 12,-6! 0,-3'), dye: 'copper' }, { d: limb([[-15, -31, 3], [0, -33, 3.2], [15, -31, 3]]), dye: 'saffron', ink: 2.6 }, { d: oval(0, -38, 4), dye: 'saffron', ink: 2.4 }],
  open: [{ d: loop('-12,-6! -21,-17 -24,-34! 0,-24 24,-34! 21,-17 12,-6! 0,-3'), dye: 'copper' }, { d: limb([[-20, -27, 3], [-26, -40, 3.2]]), dye: 'saffron', ink: 2.6 }, { d: limb([[20, -27, 3], [27, -39, 3.2]]), dye: 'saffron', ink: 2.6 }, { d: oval(-28, -44, 4), dye: 'saffron', ink: 2.4 }],
}

const shoe = (lift: number): Sheet => ({ d: lift ? loop('-7,74! 8,78! 14,88 25,92 27,100! 12,100! -4,88 -12,84') : loop('-8,78! 7,78! 11,88 24,92 27,100! -9,100! -11,90'), dye: 'copper', ink: 3.4 })
const leg: Record<string, Sheet[]> = {
  flat: [{ d: limb([[0, -4, 7], [0, 84, 5]], 'round', 'flat'), dye: 'walnut' }, shoe(0)],
  toes: [{ d: limb([[0, -8, 7], [0, 80, 5]], 'round', 'flat'), dye: 'walnut' }, shoe(1)],
  away: placed([{ d: limb([[0, -4, 7], [0, 84, 5]], 'round', 'flat'), dye: 'walnut' }, shoe(0)], { flip: true }),
  bent: [{ d: limb([[-40, 34, 9], [2, 26, 8], [2, 50, 6], [0, 84, 5]], 'round', 'flat'), dye: 'walnut' }, shoe(0)],
}

/** Tea, and the only thing in these hands that has ever had a colour. */
const glass: Record<string, Sheet[]> = { tea: placed(bareGlass(-62), { x: 0, y: 14, size: 0.52 }).map((s) => ({ ...s, lit: true })) }

const parts: Part[] = [
  { id: 'trunk', at: [0, 0] },
  ...longArm,
  ...arm('B', 9, -78),
  { id: 'legB', at: [19, -100], art: leg, loose: 0.1 },
  { id: 'legA', at: [-17, -100], art: leg, loose: 0.1 },
  { id: 'skirt', on: 'trunk', at: [0, -152], art: skirt, loose: 0.3 },
  { id: 'body', on: 'trunk', at: [0, -152], art: [body, button(27, -6), button(28, -36), button(26, -68)] },
  { id: 'jaw', on: 'head', at: [0, 0], art: jaw, show: 'flat' },
  ...eyeParts(eye),
  { id: 'head', on: 'body', at: [4, -106], art: { front: head, back: turned(head) } },
  { id: 'brow', on: 'head', at: [13, -52], art: { front: { d: loop('-12,2! 0,-5 15,0! 2,2'), dye: 'ink', ink: 1.6 } } },
  { id: 'collar', on: 'body', at: [0, -94], art: collar, loose: 0.1 },
  { id: 'cord', on: 'hat', at: [-88, 10], art: cord, loose: 0.9, hang: true },
  { id: 'bead', on: 'cord', at: [0, 62], art: bead, loose: 0.9 },
  { id: 'hat', on: 'head', at: [0, -58], art: { front: hat, back: turned(hat) }, loose: 0.25 },
  { id: 'wrist', role: 'bag', on: 'foreA', at: [0, 20], art: purse, show: '', hang: true, loose: 0.6 },
  { id: 'purse', on: 'handA', at: [2, 24], art: purse, hang: true, loose: 0.6 },
  { id: 'glass', on: 'handA', at: [8, 24], art: glass, show: '', hang: true, loose: 0.1 },
  ...arm('A', -7, -80),
]

// ---- six moods, each a tenth of what others would make of it

/** Both hands in front, around the purse: how one stands in somebody else's hall. */
const waiting = { armA: 4, foreA: -84, handA: 16, armB: -8, foreB: -66, handB: 12 }
const moods = {
  curious: { turn: { ...waiting, stand: 0, body: 2, head: 4, hat: 0 }, show: { handA: 'hold', handB: 'hold' } },
  // One hand has let go and is on its way to the counter. It will not touch anything.
  tempted: {
    turn: { ...waiting, stand: 1, body: 7, head: 3, hat: -11, armB: -44, foreB: -38, handB: -8 },
    move: { head: [6, -3] }, show: { handA: 'hold', handB: 'open' },
  },
  // Smaller: the head goes down between the shoulders, the hat over the eyes, the purse to the chest.
  offended: {
    turn: { ...waiting, stand: 0, body: -3, head: 9, hat: 6, skirt: 0, armA: 24, foreA: -128, handA: 0, armB: 14, foreB: -112, handB: 0 },
    move: { head: [-4, 13], hat: [0, 5], trunk: [-4, 0] }, show: { handA: 'hold', handB: 'hold' },
  },
  // On tiptoe, and the hat a hand's width higher still.
  shocked: {
    turn: { ...waiting, stand: 0, body: -3, head: -6, hat: -4, armA: 12, foreA: -58, handA: 10, armB: -40, foreB: -78, handB: -20 },
    move: { trunk: [-2, -10], hat: [0, -15] }, show: { handA: 'hold', handB: 'spread', legA: 'toes', legB: 'toes' },
  },
  // One foot is turned to the door already; two fingers at the brim, for having taken your time.
  leaving: {
    turn: { ...waiting, stand: -1, body: -4, head: 8, hat: 3, armB: -104, foreB: -48, handB: 26 },
    show: { handA: 'hold', handB: 'pinch', legA: 'away', collar: 'shut' },
  },
  // The brim goes up, and for a moment there is a face.
  delighted: {
    turn: { ...waiting, stand: 0, body: -1, head: -8, hat: -17, armB: -38, foreB: -104, handB: 6 },
    move: { trunk: [0, -5], head: [2, -3] }, show: { handA: 'hold', handB: 'open', legA: 'toes', legB: 'toes' },
  },
} satisfies FigureDef['moods']

// ---- what the scene needs. A stance is held with `rig.strike` for as long as it takes; an act plays the same by itself.

/** One pose over another. */
const over = (under: Pose, pose: Pose): Pose => ({
  ...under, ...pose,
  turn: { ...under.turn, ...pose.turn }, move: { ...under.move, ...pose.move }, show: { ...under.show, ...pose.show },
})

const offer: Pose = {
  turn: { ...waiting, stand: 0, body: 3, head: 5, hat: -5, long1: -77, long2: -3, long3: -4, long4: -5, long5: -4, handL: -4 },
  show: { armB: '', foreB: '', handB: '', long: 'sleeve', handL: 'open', handA: 'hold' },
}

/** The purse lies in one hand, the other one is at the clasp. */
const purseUp: Pose = {
  turn: { stand: 0, body: 4, head: 9, hat: 0, armA: -14, foreA: -70, handA: 2, armB: -4, foreB: -40, handB: 10 },
  show: { handA: 'open', handB: 'open', purse: 'held' },
}
const purseOpen = over(purseUp, { turn: { body: 5, head: 12, armB: -46, foreB: -84, handB: 30 }, show: { handB: 'pinch', purse: 'open' } })
const purseLook = over(purseOpen, { turn: { body: 11, head: 25, hat: 4, armB: -4, foreB: -62, handB: 24 }, move: { head: [5, 2] }, show: { handB: 'open' } })

const buttoning: Pose = {
  turn: { stand: 0, body: -2, head: -11, hat: 2, armA: -8, foreA: -128, handA: -14, armB: -18, foreB: -122, handB: -14 },
  show: { handA: 'pinch', handB: 'pinch', purse: '', bag: 'shut' },
}
const buttoned = over(moods.curious, { turn: { body: 0, head: 8, hat: 3 }, show: { collar: 'shut' } })

/** Seated on something 66 high, whose middle is 52 behind the feet. */
const stoop = (x: number, y: number, look: Pose = {}): Pose => over({
  turn: { stand: 0, body: 13, head: 8, hat: -2, skirt: 0, armA: 38, foreA: -12, handA: 10, armB: -26, foreB: -52, handB: 20 },
  move: { trunk: [x, y] }, show: { skirt: y > 12 ? 'stoop' : 'hang', legA: y > 12 ? 'bent' : 'flat', legB: y > 12 ? 'bent' : 'flat', handA: 'open', handB: 'open', purse: '', bag: 'shut' },
}, look)
const back: Pose = { turn: { cord: 0 }, move: { cord: [176, 0] }, show: { head: 'back', hat: 'back', jaw: '', brow: '' } }
const seated: Pose = {
  turn: { stand: 0, body: -1, head: 3, hat: 0, skirt: 0, armA: -4, foreA: -46, handA: 8, armB: -14, foreB: -40, handB: 10 },
  move: { trunk: [-50, 36], legA: [20, 0] }, show: { skirt: 'lap', legA: 'bent', legB: 'bent', handA: 'cover', handB: 'cover', purse: '', bag: '' },
}
const tea = over(seated, {
  turn: { body: 3, head: 9, hat: -3, armA: 2, foreA: -108, handA: 2, armB: -2, foreB: -100, handB: 4 }, show: { handA: 'hold', handB: 'hold', glass: 'tea' },
})
const sip = over(tea, { turn: { body: 0, head: -9, hat: -8, armA: -14, foreA: -130, armB: -18, foreB: -120, handA: 26, handB: 20 } })
const untying = over(tea, { turn: { body: -1, head: -6, hat: -4, armB: -18, foreB: -122, handB: -14 }, show: { handB: 'pinch' } })

// Called back, with the door in front of them and the shop behind.
const halted = over(moods.curious, { turn: { body: -1, head: -3, hat: -2, armA: 6, foreA: -40, armB: 0, foreB: -34 }, move: { head: [0, 2] }, show: { collar: 'shut' } })
const glance = over(over(halted, back), { turn: { body: -2, head: 2 } })
/** “Me?” */
const me = over(buttoned, { turn: { body: -2, head: -3, hat: -7, armA: 6, foreA: -40, armB: -66, foreB: -146, handB: -10 }, show: { handB: 'heart' } })

export const stances = { offer, purseUp, purseOpen, purseLook, buttoning, buttoned, halted, glance, me, seated, tea, sip, untying } satisfies Record<string, Pose>

const acts: Record<string, Act> = {
  purse: {
    length: 4.4,
    beats: [
      { at: 0, pose: purseUp }, { at: 0.75, pose: purseOpen, push: { cord: 90 } }, { at: 1.25, pose: purseLook },
      { at: 3.1, pose: purseOpen }, { at: 3.5, pose: purseUp, push: { cord: -90 } },
    ],
  },
  button: { length: 2.4, beats: [{ at: 0, pose: buttoning }, { at: 1.15, pose: over(buttoning, { turn: { head: -4 }, show: { collar: 'shut' } }) }, { at: 1.7, pose: buttoned }] },
  // A look at the stool, half way down, a pause to hear whether it minds, and the rest.
  sit: {
    length: 4,
    beats: [
      { at: 0, pose: stoop(0, 0, over(back, { turn: { body: 2, head: -8, armA: 20 } })) },
      { at: 0.8, pose: stoop(-12, 7) }, { at: 1.2, pose: stoop(-22, 14) }, { at: 1.55, pose: stoop(-34, 22) }, { at: 1.85, pose: stoop(-43, 29, { turn: { head: 2, hat: -6 } }) },
      { at: 2.6, pose: over(seated, { turn: { body: 6 } }), push: { cord: -80 } }, { at: 3, pose: seated },
    ],
  },
  /** Pays at once, whatever it costs. */
  own: {
    length: 2.7,
    beats: [
      { at: 0, pose: purseUp }, { at: 0.35, pose: over(purseOpen, { turn: { head: 16 } }) },
      { at: 1, pose: over(moods.tempted, { turn: { hat: -3 }, show: { handB: 'pinch' } }) }, { at: 1.75, pose: over(moods.tempted, { turn: { hat: -8 }, show: { handB: 'open' } }) }, { at: 2.1, pose: moods.curious },
    ],
  },
  call: { length: 3.4, beats: [{ at: 0, pose: halted, push: { cord: -420, skirt: 90, body: 40 } }, { at: 1.5, pose: glance }] },

  // What everybody does, done so that nobody is disturbed by it.
  hop: { length: 0.8, beats: [{ at: 0, pose: { move: { trunk: [0, -7] }, show: { legA: 'toes', legB: 'toes' } }, push: { cord: 160 } }, { at: 0.35, pose: {}, push: { cord: -200, skirt: -40 } }] },
  nod: { length: 0.95, beats: [{ at: 0, pose: { turn: { head: 13, body: 4 } }, push: { cord: 90 } }, { at: 0.5, pose: {} }] },
  shake: { length: 1, beats: [{ at: 0, pose: { turn: { head: -2, hat: 3 } }, push: { cord: -160 } }, { at: 0.3, pose: { turn: { head: 6, hat: -1 } }, push: { cord: 220 } }, { at: 0.6, pose: {} }] },
  gasp: { length: 1.3, beats: [{ at: 0, mood: 'shocked', push: { hat: -40, cord: -260 } }] },
  lean: { length: 1.1, beats: [{ at: 0, pose: { turn: { stand: 2, body: 8, head: 6, hat: -6 } } }] },
  shrug: { length: 1.1, beats: [{ at: 0, pose: { turn: { body: -1, head: 2, armB: -20, foreB: -76, handB: 10 }, move: { head: [0, 7], armA: [0, -4], armB: [0, -4] }, show: { handB: 'open' } } }] },
  shout: { length: 1, beats: [{ at: 0, pose: { turn: { head: -7, hat: -6 }, move: { head: [0, -3] } } }] },
  laugh: { length: 1.2, beats: [0, 0.3, 0.6].map((at, i) => ({ at, mood: 'delighted' as const, pose: { move: { trunk: [0, i % 2 ? -5 : -1] as const, head: [2, i % 2 ? 0 : 4] as const } }, push: { cord: i % 2 ? 90 : -90 } })) },
  stagger: { length: 1.2, beats: [{ at: 0, pose: { turn: { stand: -4, body: -3, head: 6 } }, push: { cord: 420 } }, { at: 0.5, pose: {} }] },
  faint: { length: 1.6, beats: [{ at: 0, pose: stoop(-8, 9) }, { at: 0.9, pose: {} }] },
  bow: { length: 1.3, beats: [{ at: 0, pose: { turn: { body: 16, head: 12, hat: 3 } } }] },
  // Very still: the bead moves, or a finger.
  idleShift: { length: 1.8, beats: [{ at: 0, push: { cord: 60 }, pose: { turn: { stand: 0.8 } } }] },
  idleNod: { length: 1.4, beats: [{ at: 0, pose: { turn: { head: 9 } } }] },
  idleBreathe: { length: 2, beats: [{ at: 0, pose: { move: { head: [0, -2], armA: [0, -2] } } }, { at: 0.9, pose: { move: { head: [0, 3] } } }] },
  idleBrow: { length: 1.2, beats: [{ at: 0, pose: { show: { handB: 'open' } } }, { at: 0.5, pose: {} }] },
}

const buyer: FigureDef = {
  id: 'buyer',
  name: 'The Buyer',
  tall: 358,
  unlit: true,
  breath: [0.16, 0.5],
  calm: 1.7,
  glides: true,
  parts,
  moods,
  acts,
}

export const figures: FigureDef[] = [buyer]
