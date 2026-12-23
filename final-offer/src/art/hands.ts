// Hands, the actors of the cards. All point to +x with the wrist at 0,0 and are about 100 units long; the thumb side is up.
// Fingers are limbs that melt into the palm; the order in the list is what lies on top of what.
import { glue, placed } from './art.ts'
import { curve, limb, loop, type Move } from './path.ts'
import type { Art, Dye, Ink, Sheet } from './types.ts'

type Bone = [x: number, y: number, r: number][]
interface Finger { bone: Bone; nail?: 'up' | 'down' | 'flat'; creases?: boolean }

const palmOf = (skin: Dye, d: string, lines: string[] = [], extra: Partial<Sheet> = {}): Sheet => ({
  d, dye: skin, span: [-52, 48], lines: lines.map((l): Ink => ({ d: l, w: 1.9 })), ...extra,
})

/** One finger: melts away at its first point, with a crease at every joint and a nail if asked. */
function finger(skin: Dye, { bone, nail, creases = true }: Finger): Sheet {
  const [bx, by, br] = bone[0]!
  const [tx, ty, tr] = bone.at(-1)!, [px, py] = bone.at(-2)!
  const heading = Math.atan2(ty - py, tx - px)
  const lines = creases ? bone.slice(1, -1).map(([x, y, r], i): Ink => {
    const a = bone[i]!, b = bone[i + 2]!
    const along = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(along) * r, ny = Math.cos(along) * r
    const back = Math.cos(along) * r * 0.22, up = Math.sin(along) * r * 0.22
    return { d: curve(`${x - nx * 0.75},${y - ny * 0.75} ${x - back},${y - up} ${x + nx * 0.1},${y + ny * 0.1}`), w: 1.5 }
  }) : []
  const sheet: Sheet = { d: limb(bone, 'flat'), dye: skin, span: [-52, 48], lines, melt: [[bx, by, br * 1.6]], ink: 3.6 }
  if (nail) {
    const side = nail === 'flat' ? 0 : nail === 'up' ? -1 : 1
    const nx = -Math.sin(heading) * tr * 0.42 * side, ny = Math.cos(heading) * tr * 0.42 * side
    const x = tx + Math.cos(heading) * tr * 0.3 + nx, y = ty + Math.sin(heading) * tr * 0.3 + ny
    sheet.patches = [{ d: turnedOval(x, y, tr * 0.72, tr * (side ? 0.42 : 0.55), heading), dye: 'steam', ink: 1.3 }]
  }
  return sheet
}

function turnedOval(x: number, y: number, rx: number, ry: number, turn: number): string {
  const at = (a: number) => `${x + Math.cos(a) * rx * Math.cos(turn) - Math.sin(a) * ry * Math.sin(turn)},${y + Math.cos(a) * rx * Math.sin(turn) + Math.sin(a) * ry * Math.cos(turn)}`
  return loop([0, 1, 2, 3, 4, 5].map((i) => at((i * Math.PI) / 3)).join(' '))
}

const backOfHand = '0,-13 18,-18 40,-20 53,-12 57,2 51,16 32,21 12,17 0,13'
const curled = (skin: Dye, ...rows: number[]): Sheet[] => rows.map((y, i) =>
  finger(skin, { bone: [[28, y, 6.2], [46 - i * 3, y + 2, 7.2], [58 - i * 4, y + 1, 6.6]], creases: false }))

const drawings = {
  /** Offering, showing, asking: palm up, fingers ready. */
  open: (skin) => [
    finger(skin, { bone: [[34, -4, 6], [60, -10, 5.8], [80, -17, 5.2], [94, -29, 4.4]] }),
    finger(skin, { bone: [[34, 0, 7], [64, -3, 6.6], [88, -8, 5.8], [103, -19, 4.8]] }),
    palmOf(skin, loop('0,-13 16,-15 34,-13 50,-8 57,0 53,10 38,17 18,17 0,14'), [curve('16,3 32,9 48,6')]),
    finger(skin, { bone: [[34, 5, 7], [62, 6, 7], [84, 3, 6.2], [98, -6, 5.2]] }),
    finger(skin, { bone: [[9, 0, 9.4], [26, -12, 9.2], [44, -23, 7.4], [55, -33, 5.8]], nail: 'up' }),
  ],
  /** The forefinger and nothing else. */
  point: (skin) => [
    palmOf(skin, loop('0,-14 20,-21 42,-22 54,-12 56,4 52,20 38,30 20,27 8,20 0,14')),
    ...curled(skin, 21, 12, 2),
    finger(skin, { bone: [[24, -12, 7.2], [52, -14, 7.8], [78, -14, 6.8], [100, -11, 5.4]], nail: 'up' }),
    finger(skin, { bone: [[10, 0, 8.6], [28, 3, 8.8], [46, 1, 7.6], [58, -3, 6]], nail: 'up' }),
  ],
  /** Closed: anger, or a grip on something thin. */
  fist: (skin) => [
    palmOf(skin, loop('0,-14 18,-23 40,-26 54,-18 58,0 54,18 40,29 20,27 6,19 0,14')),
    ...curled(skin, 20, 9, -3, -14).reverse(),
    finger(skin, { bone: [[10, 3, 8.6], [27, 8, 9], [43, 5, 8], [54, -5, 6.4]], nail: 'up' }),
  ],
  /** Everything as far apart as it goes: shock, a big hello. */
  spread: (skin) => [
    palmOf(skin, loop('0,-12 16,-16 34,-22 48,-16 54,-1 49,14 35,21 16,16 0,12')),
    finger(skin, { bone: [[30, 11, 6.4], [52, 24, 6.2], [66, 34, 5.4], [78, 45, 4.4]], nail: 'flat' }),
    finger(skin, { bone: [[34, 5, 6.8], [62, 11, 6.8], [83, 15, 6], [101, 20, 4.8]], nail: 'flat' }),
    finger(skin, { bone: [[36, -3, 7], [64, -6, 7.2], [87, -10, 6.2], [106, -13, 5]], nail: 'flat' }),
    finger(skin, { bone: [[33, -11, 6.8], [55, -22, 6.8], [74, -32, 6], [90, -41, 4.8]], nail: 'flat' }),
    finger(skin, { bone: [[13, -3, 9], [25, -22, 8.6], [34, -39, 7], [38, -55, 5.4]], nail: 'flat' }),
  ],
  /** Flat, fingers together: beside the mouth for a secret, or over it. */
  cover: (skin) => [
    finger(skin, { bone: [[14, -8, 9], [34, -25, 8], [52, -31, 6.8], [66, -33, 5.4]], nail: 'up' }),
    palmOf(skin, loop(backOfHand)),
    finger(skin, { bone: [[34, 12, 6], [58, 15, 6], [74, 14, 5.4], [87, 11, 4.4]], nail: 'flat' }),
    finger(skin, { bone: [[36, 6, 6.6], [66, 7, 6.6], [87, 5, 5.8], [102, 1, 4.8]], nail: 'flat' }),
    finger(skin, { bone: [[36, -3, 6.8], [68, -4, 7], [91, -7, 6], [108, -12, 5]], nail: 'flat' }),
    finger(skin, { bone: [[34, -11, 6.6], [62, -14, 6.8], [84, -18, 5.8], [100, -24, 4.8]], nail: 'flat' }),
  ],
  /** Shoo: a limp hand that flicks at the wrist. */
  away: (skin) => [
    finger(skin, { bone: [[10, 5, 8.6], [23, 22, 8], [34, 34, 6.8], [46, 40, 5.4]], nail: 'down' }),
    palmOf(skin, loop('0,-13 18,-18 38,-18 52,-9 55,4 46,16 28,20 10,17 0,13')),
    finger(skin, { bone: [[26, 11, 6], [45, 20, 6], [57, 32, 5.2], [63, 46, 4.2]], nail: 'flat' }),
    finger(skin, { bone: [[32, 6, 6.6], [56, 11, 6.6], [73, 22, 5.8], [83, 37, 4.6]], nail: 'flat' }),
    finger(skin, { bone: [[34, -2, 6.8], [62, -2, 7], [83, 6, 6], [98, 20, 4.8]], nail: 'flat' }),
    finger(skin, { bone: [[33, -9, 6.6], [60, -14, 6.8], [81, -12, 5.8], [98, -3, 4.8]], nail: 'flat' }),
  ],
  /** Thumb against two fingers: money. */
  rub: (skin) => [
    palmOf(skin, loop('0,-13 18,-20 38,-21 51,-11 53,6 45,21 25,25 7,19 0,13')),
    ...curled(skin, 19, 9),
    finger(skin, { bone: [[32, -2, 6.8], [60, -10, 7], [80, -7, 6.2], [91, 3, 5]], nail: 'up' }),
    finger(skin, { bone: [[30, -11, 6.8], [56, -23, 7], [77, -23, 6.2], [91, -14, 5]], nail: 'up' }),
    finger(skin, { bone: [[11, 4, 8.8], [34, 12, 9], [58, 9, 7.8], [79, -2, 6]], nail: 'up' }),
  ],
  /** Something thin between two fingers, the others politely out of the way. Meets at 84,2. */
  pinch: (skin) => [
    finger(skin, { bone: [[20, -8, 5.8], [35, -38, 5.8], [48, -53, 5], [61, -61, 4.2]] }),
    finger(skin, { bone: [[25, -8, 6.4], [47, -36, 6.4], [66, -46, 5.6], [82, -47, 4.6]] }),
    finger(skin, { bone: [[29, -7, 6.8], [56, -28, 6.8], [76, -32, 6], [93, -28, 4.8]] }),
    palmOf(skin, loop('0,-13 14,-18 32,-18 46,-9 48,6 38,17 18,18 0,13')),
    finger(skin, { bone: [[28, -7, 6.8], [54, -17, 6.8], [74, -15, 6], [86, -3, 4.8]], nail: 'up' }),
    finger(skin, { bone: [[11, 4, 8.8], [35, 12, 8.6], [60, 12, 7.2], [82, 6, 5.4]], nail: 'down' }),
  ],
  /** This much: thumb and forefinger 20 apart around 90,0. */
  measure: (skin) => [
    palmOf(skin, loop('0,-14 18,-19 38,-19 50,-10 52,6 44,20 24,24 8,19 0,14')),
    ...curled(skin, 17, 8),
    finger(skin, { bone: [[25, -8, 7], [52, -24, 7.2], [76, -25, 6.2], [92, -15.5, 4.9]], nail: 'up' }),
    finger(skin, { bone: [[11, 4, 8.8], [38, 17, 8.6], [66, 22, 7.2], [88, 15.5, 5.2]], nail: 'down' }),
  ],
  /** Around something upright that stands about 62,0 and is drawn before the hand. */
  hold: (skin) => [
    finger(skin, { bone: [[14, -6, 9], [30, -25, 8], [45, -34, 6.8], [59, -38, 5.4]], nail: 'up' }),
    palmOf(skin, loop('0,-13 16,-19 34,-19 45,-9 46,8 37,20 18,20 0,14')),
    finger(skin, { bone: [[24, 13, 5.8], [48, 24, 5.8], [68, 27, 5], [85, 24, 4.2]] }),
    finger(skin, { bone: [[28, 8, 6.4], [52, 12, 6.6], [71, 13, 6], [83, 11, 5]], nail: 'flat' }),
    finger(skin, { bone: [[29, -1, 6.8], [55, -2, 7], [75, 0, 6.2], [88, 0, 5]], nail: 'flat' }),
    finger(skin, { bone: [[28, -10, 6.6], [52, -15, 6.8], [71, -14, 6], [84, -12, 4.8]], nail: 'flat' }),
  ],
  /** Closed around a handle, thumb on top of it. */
  grip: (skin) => [
    palmOf(skin, loop('0,-14 16,-20 34,-22 47,-14 52,2 47,18 32,26 14,22 0,14')),
    ...curled(skin, 19, 9, -1),
    finger(skin, { bone: [[28, -12, 6.6], [46, -13, 7.6], [59, -10, 6.8]], creases: false }),
    finger(skin, { bone: [[12, -8, 8.6], [30, -23, 8.6], [48, -29, 7.4], [64, -27, 5.8]], nail: 'up' }),
  ],
  /** With its own pencil, whose point is at 95,34. */
  write: (skin) => [
    palmOf(skin, loop('0,-13 16,-20 36,-21 49,-11 50,8 42,22 22,25 6,19 0,13')),
    ...curled(skin, 20, 12),
    finger(skin, { bone: [[32, 4, 6.6], [56, 10, 6.8], [73, 17, 6], [84, 22, 4.8]] }),
    { d: limb([[24, -54, 5], [88, 23, 5]], 'round', 'flat'), dye: 'leaf', ink: 3.2, lines: [{ d: 'M25,-52L87,22', w: 1.4, taper: 'none' }], patches: [{ d: limb([[24, -54, 6], [31, -46, 6]]), dye: 'rose', ink: 2 }] },
    { d: 'M84.2,26.2L91.8,19.8L96,35Z', dye: 'bone', ink: 2.4, patches: [{ d: 'M93,24L88,28L98,38Z', dye: 'ink', ink: 0 }] },
    finger(skin, { bone: [[30, -11, 6.8], [57, -19, 7], [74, -9, 6], [84, 7, 4.8]], nail: 'up' }),
    finger(skin, { bone: [[11, 0, 8.6], [33, 4, 8.6], [54, 3, 7.4], [70, 9, 5.6]], nail: 'up' }),
  ],
  /** Laid flat on the chest: my heart! */
  heart: (skin) => [
    palmOf(skin, loop(backOfHand), [curve('41,-10 45,-7 45,-3'), curve('43,1 47,4 45,8')]),
    finger(skin, { bone: [[30, 12, 6], [54, 20, 6.2], [70, 28, 5.4], [82, 37, 4.4]], nail: 'flat' }),
    finger(skin, { bone: [[35, 6, 6.6], [64, 9, 6.8], [85, 14, 6], [101, 21, 4.8]], nail: 'flat' }),
    finger(skin, { bone: [[36, -3, 6.8], [68, -5, 7], [91, -4, 6.2], [109, 0, 5]], nail: 'flat' }),
    finger(skin, { bone: [[34, -11, 6.6], [62, -19, 6.8], [83, -22, 6], [100, -21, 4.8]], nail: 'flat' }),
    finger(skin, { bone: [[13, -5, 9], [27, -25, 8.4], [40, -39, 7], [53, -49, 5.4]], nail: 'flat' }),
  ],
  /** The inside of the hand: stop, no, I swear. */
  stop: (skin) => [
    finger(skin, { bone: [[12, -5, 9.4], [28, -26, 8.6], [44, -37, 7], [59, -41, 5.4]] }),
    finger(skin, { bone: [[32, 14, 6.2], [57, 19, 6.2], [73, 23, 5.4], [86, 27, 4.4]] }),
    finger(skin, { bone: [[34, 6, 6.8], [66, 8, 6.8], [87, 11, 6], [103, 13, 4.8]] }),
    finger(skin, { bone: [[34, -3, 7], [68, -4, 7], [91, -4, 6.2], [109, -5, 5]] }),
    finger(skin, { bone: [[32, -12, 6.8], [62, -16, 6.8], [83, -19, 6], [100, -22, 4.8]] }),
    palmOf(skin, loop('0,-14 14,-20 34,-23 49,-19 55,-3 52,14 37,23 16,20 0,14'), [curve('16,-19 31,-8 33,6 24,19'), curve('49,-14 40,-7 42,6 51,13'), curve('36,-16 37,-4 34,8')], { melt: [[53, -14, 7], [55, -3, 8], [54, 9, 7], [46, 19, 7]] }),
  ],
} satisfies Record<string, (skin: Dye) => Sheet[]>

export type HandName = keyof typeof drawings
export const handNames = Object.keys(drawings) as HandName[]

export interface HandLook extends Move { skin?: Dye }

const kept = new Map<string, Art>()

/** A hand from the library. For a figure use `size: 0.45, turn: 90`: it then hangs from the wrist. */
export function hand(name: HandName, look: HandLook = {}): Art {
  const { skin = 'skin2', ...move } = look
  const key = JSON.stringify([name, skin, move])
  let art = kept.get(key)
  if (!art) kept.set(key, (art = simpler(placed(drawings[name](skin), move), move.size ?? 1)))
  return art
}

/** Small hands on figures do without creases and inked nails. */
function simpler(sheets: Sheet[], size: number): Sheet[] {
  if (size >= 0.7) return sheets
  return sheets.map(({ lines: _, ...s }) => ({ ...s, ...(s.patches && { patches: s.patches.map((p) => ({ ...p, ink: 0 })) }) }))
}

/** Coat and shirt cuff behind a hand whose wrist is at 0,0. */
export function sleeve(skin: Dye, dye: Dye, reach = 150): Sheet[] {
  return [
    { d: limb([[-30, 1, 13], [8, 0, 13]]), dye: skin, ink: 3.4 },
    {
      d: limb([[-24, 0, 22], [-60, 3, 26], [-reach, 10, 34]], 'flat', 'flat'),
      dye,
      rows: [{ d: curve('-32,-17 -35,0 -32,18'), gap: 7.6, r: 2, shape: 'round' }, { d: curve('-43,-18 -47,2 -43,21'), gap: 9.4, r: 3, shape: 'drop' }],
      lines: [{ d: curve(`-58,-14 -78,-6 -96,-8`), w: 2 }, { d: curve(`-60,18 -76,12 -84,14`), w: 2 }],
    },
    { d: loop('-31,-20! -10,-18! 1,-17! 3,0 1,18! -10,18 -30,21! -34,0'), dye: 'bone', ink: 3.4, holes: [{ x: -12, y: 8, r: 2.6 }], lines: [{ d: curve('-22,-18 -25,0 -22,19'), w: 1.7 }] },
  ]
}

/** Two hands that have just agreed; one comes from the left, one from the right, they meet at 0,0. */
export function handshake(left: { skin: Dye; sleeve: Dye }, right: { skin: Dye; sleeve: Dye }, reach = 110): Sheet[] {
  const a = left.skin, b = right.skin
  return glue(
    placed(sleeve(b, right.sleeve, reach), { x: 84, y: -4, turn: -6, flip: true }),
    placed(sleeve(a, left.sleeve, reach), { x: -84, y: -4, turn: 6 }),
    // the left hand lies behind: its fingers come out below the other one
    finger(a, { bone: [[-6, 14, 7], [16, 25, 7], [34, 30, 6], [47, 28, 5]], nail: 'down' }),
    finger(a, { bone: [[-8, 6, 7], [20, 14, 7.4], [42, 20, 6.4], [58, 17, 5.2]], nail: 'down' }),
    palmOf(a, loop('-86,-17 -62,-23 -34,-25 -8,-20 14,-8 14,12 -6,24 -36,26 -64,17 -86,10')),
    palmOf(b, loop('86,-17 62,-23 36,-26 12,-22 -4,-10 -4,10 10,22 38,24 64,17 86,10')),
    finger(b, { bone: [[20, 13, 6], [2, 20, 6.4], [-14, 24, 6.2], [-26, 23, 5]], creases: false, nail: 'down' }),
    finger(b, { bone: [[18, 5, 6.6], [-6, 9, 7.2], [-27, 13, 6.8], [-41, 12, 5.4]], nail: 'down' }),
    finger(b, { bone: [[18, -4, 6.8], [-8, -3, 7.4], [-32, 1, 6.8], [-47, 1, 5.4]], nail: 'down' }),
    finger(b, { bone: [[20, -13, 6.6], [-4, -15, 7.2], [-27, -12, 6.6], [-42, -10, 5.2]], nail: 'down' }),
    finger(a, { bone: [[-54, -12, 8.6], [-34, -29, 8.8], [-14, -36, 7.8], [4, -34, 6]], nail: 'up' }),
    finger(b, { bone: [[54, -12, 8.6], [36, -29, 8.8], [20, -40, 7.8], [4, -47, 6]], nail: 'up' }),
  )
}
