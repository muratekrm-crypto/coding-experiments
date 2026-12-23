// The cut signs that stand between words. `view-howto.md` lists what each one says.
//
// A field is 64 high (y from -32 to 32) and at most 84 wide. At 18 pixels one of its units is a quarter of a pixel: nothing
// thinner than 5 units, no hole or gap below 4. Signs live in one colour, so the parts of a sign are kept apart by gaps, and
// what is to be seen inside one is a hole. The door of the shop is on the right, the counter on the left.
import { limb, loop, moved, oval, poly } from './path.ts'
import type { Dye, Sheet, SignDef } from './types.ts'

/** Each piece is one outline and its holes. The dye is for whoever paints the sign as a thing; between words it takes the colour of the words. */
const cut = (id: string, dye: Dye, ...pieces: string[]): SignDef => ({ id, art: pieces.map((d): Sheet => ({ d, dye, ink: 3 })) })
const gem = (x: number, y: number, w: number, h = w * 1.4): string => poly(`${x},${y - h} ${x + w},${y} ${x},${y + h} ${x - w},${y}`)
const mirrored = (d: string): string => moved(d, { flip: true })

/** The print of a shoe and where it leads: the direction has to be seen first, at any size. */
const step = [
  loop('-41,0 -39,-10 -31,-12! -27,-11! -27,11! -31,12! -39,10'),
  loop('-21,-10! -10,-14 2,-15 9,-6 9,6 2,15 -10,14 -21,10!'),
  loop('10,-32! 43,0! 10,32! 17,14 17,-14'),
]
const house = loop('0,-32! 17,-20 38,-5! 31,3! 26,0! 27,31! -27,31! -26,0! -31,3! -38,-5! -30,-11! -30,-27! -18,-27! -18,-20!')
const bead = (x: number, y: number, r: number, hole: number): string => `${loop(`${x - r},${y} ${x - r * 0.68},${y - r * 0.74} ${x},${y - r} ${x + r * 0.72},${y - r * 0.7} ${x + r},${y} ${x + r * 0.68},${y + r * 0.74} ${x},${y + r} ${x - r * 0.72},${y + r * 0.7}`)}${hole ? oval(x, y, hole) : ''}`
const keyhole = (x: number, y: number): string => moved(loop('-6.5,-5 0,-12 6.5,-5 3,1! 6.5,12! -6.5,12! -3,1!'), { x, y })
const sill = poly('-36,24 36,24 36,32 -36,32')
const string = [limb([[-40, 0, 2.8], [-20, 1, 2.8]], 'flat', 'flat'), limb([[20, 1, 2.8], [40, 0, 2.8]], 'flat', 'flat')]
const question = (x: number, y: number, size: number): string[] => [
  moved(loop('-13,-9! -12,-22 0,-28 13,-22 15,-10 6,-1 4,8! -5,8! -5,-3 4,-11 1,-18 -4,-15 -4,-8!'), { x, y, size }),
  moved(gem(0, 19, 6.4, 8), { x, y, size }),
]
const heart = '0,30! -14,18 -32,0 -32,-16 -20,-28 -7,-25 1,-14! 10,-26 24,-27 33,-14 30,2 14,18'
const heartHole = '0,17! -12,7 -22,-4 -22,-13 -16,-18 -8,-14 1,-2! 10,-15 19,-17 23,-10 20,0 11,8'
const glass = '-18,-24! 0,-22 18,-25! 14,-14 11,-6 14,4 14,14 10,24! -10,24! -14,14 -14,4 -11,-6 -14,-14'
const saucer = loop('-32,23! -20,27! 20,27! 32,23! 20,33! -20,33!')
/** A trick with its arched window. */
const slide = `${loop('-20,-27! 20,-28! 21,27! -20,28!')}${loop('-11,8! -11,-10 0,-19! 11,-10 11,8!')}`
/** The baked edge from wave `from` to wave `to`; twelve go once round. */
const crust = (from: number, to: number): string => Array.from({ length: to - from }, () => [[0, 27.5, '!'], [0.27, 31.5, ''], [0.73, 31.5, '']] as const)
  .flatMap((points, i) => points.map(([t, r, corner]) => {
    const angle = ((from + i + t) * Math.PI) / 6
    return `${(Math.sin(angle) * r).toFixed(1)},${(-Math.cos(angle) * r).toFixed(1)}${corner}`
  })).join(' ')
/** A small card with the edge of its kind, as `frame.ts` cuts it: `teeth` are places along one tooth and how far out they are. */
const card = (depth: number, ...teeth: [number, number][]): string => {
  const w = 38, h = 50, out: string[] = []
  const side = (x: number, y: number, dx: number, dy: number, length: number, count: number) => {
    for (let i = 0; i < count; i++) for (const [t, up] of teeth) {
      const along = ((i + t) / count) * length
      out.push(`${(x + dx * along + dy * up * depth).toFixed(1)},${(y + dy * along - dx * up * depth).toFixed(1)}`)
    }
  }
  side(-w / 2, -h / 2, 1, 0, w, 3)
  side(w / 2, -h / 2, 0, 1, h, 4)
  side(w / 2, h / 2, -1, 0, w, 3)
  side(-w / 2, h / 2, 0, -1, h, 4)
  return poly(out.join(' '))
}
/** The holes a baker pricks, clockwise from the top. */
const pricks = (...at: number[]): string => at.map((i) => oval(Math.sin((i * Math.PI) / 3) * 16, -Math.cos((i * Math.PI) / 3) * 16, 3.8)).join('')

export const signs: SignDef[] = [
  // where they walk
  cut('back', 'madder', ...step),
  cut('closer', 'turquoise', ...step.map(mirrored)),
  cut('home', 'saffron', `${house}${loop('-10,31! -10,14 0,3! 10,14 10,31!')}${gem(0, -14, 4.5, 6)}`),
  cut('tile', 'madder',
    `${poly('-24,-22 -24,-33 -18,-33 -18,-22 -10,-22 -10,-33 -4,-33 -4,-22 4,-22 4,-33 10,-33 10,-22 18,-22 18,-33 24,-33 24,-22 24,22 24,33 18,33 18,22 10,22 10,33 4,33 4,22 -4,22 -4,33 -10,33 -10,22 -18,22 -18,33 -24,33 -24,22')}${gem(0, 0, 16, 16)}`, gem(0, 0, 8, 8)),
  cut('door', 'saffron',
    `${loop('-26,24! -26,-8 -19,-23 0,-32! 19,-23 26,-8 26,24!')}${loop('-17,24! -17,-6 -12,-16 0,-22! 12,-16 17,-6 17,24!')}`, `${loop('-17,-6! -12,-15! 5,-4! 5,30! -17,24!')}${oval(0, 13, 2.6)}`, sill),
  cut('stay', 'madder', `${loop('-28,24! -28,-8 -20,-23 0,-33! 20,-23 28,-8 28,24!')}${loop('-22,24! -22,-7 -15,-19 0,-26! 15,-19 22,-7 22,24!')}`, `${loop('-17,24! -17,-6 -12,-15 0,-20! 12,-15 17,-6 17,24!')}${keyhole(0, 3)}`, sill),
  cut('number', 'saffron', limb([[-15, -33, 2.8], [-18, -24, 2.8]], 'flat', 'flat'), limb([[15, -33, 2.8], [18, -24, 2.8]], 'flat', 'flat'),
    `${loop('-30,-20! 0,-22 30,-20! 28,4 31,31! 0,29 -31,31! -28,4')}${moved(loop('-15,-9! -9,-15! 0,-6! 9,-15! 15,-9! 6,0! 15,9! 9,15! 0,6! -9,15! -15,9! -6,0!'), { y: 5 })}`),
  cut('skip', 'indigo', limb([[-32, 6, 4], [-22, -14, 5], [0, -24, 6], [18, -14, 5.4], [24, -4, 5]], 'round', 'flat'), poly('8,-6 38,-10 28,14'), bead(-2, 18, 11, 0)),

  // beads
  cut('bead', 'turquoise', ...string, bead(0, 0, 23, 7.5)),
  cut('silent', 'indigo', ...string, `${bead(0, 0, 23, 0)}${oval(-11, 0, 4)}${oval(0, 0, 4)}${oval(11, 0, 4)}`),
  cut('quick', 'turquoise', bead(18, 0, 22, 7.5), poly('-22,-20 -4,-19 -6,-13 -23,-13'), poly('-40,-4 -10,-3.5 -10,3.5 -40,4'), poly('-22,20 -4,19 -6,13 -23,13')),
  cut('once', 'saffron', limb([[-26, 28, 4.4], [4, 2, 4]], 'flat', 'round'), `${loop('6,8 -6,2 -8,-10 0,-20 4,-32! 14,-24 16,-16 20,-20! 27,-6 20,6')}${loop('8,2 3,-4 8,-13! 14,-4')}`),
  cut('grows', 'leaf', limb([[-2, 30, 5], [2, 10, 4.4], [0, -8, 4]]), loop('0,10! -14,12 -32,2 -36,-14! -18,-14 -4,-4'), loop('2,-4! 4,-20 18,-31 36,-30! 34,-12 20,-2'), loop('-24,32! -12,25 12,25 24,32!')),

  // money
  cut('coin', 'saffron', 'M11.5,-24A25,25 0 1 1 11.5,26A31,31 0 0 0 11.5,-24Z', `${bead(-7, 1, 27, 0)}${gem(-7, 1, 9, 13)}`),
  cut('multiplied', 'saffron', loop('-38,-10! -31,-17! -23,-9! -15,-17! -8,-10! -16,-1! -8,8! -15,15! -23,7! -31,15! -38,8! -30,-1!'), `${bead(18, 0, 22, 0)}${gem(18, 0, 6, 8.5)}`),
  cut('falls', 'indigo', loop('-30,-26! -17,-27! -18,8! -7,8! -23,28! -40,8! -29,8!'), `${bead(18, 0, 22, 0)}${gem(18, 0, 6, 8.5)}`),
  cut('sold', 'saffron', `${loop('-22,-14! -10,-28! 10,-29! 22,-14! 23,30! -22,31!')}${oval(0, -18, 4)}${loop('-13,8! -8,3! -2,10! 10,-8! 15,-3! -1,22!')}`),
  cut('rent', 'saffron', `${loop('-40,2! -28,-1! -27,27! -40,28!')}`, loop('-23,2! -8,0 2,1 8,-6 14,-15 21,-11 18,-2 13,6 26,6 36,-1 40,5 32,15 16,23 0,28 -23,26!'), `${bead(-2, -20, 12, 0)}${gem(-2, -20, 3.6, 5)}`),
  cut('favour', 'indigo', `${loop('0,-33! 7,-20 21,-8 26,9 18,26 0,33 -18,26 -26,9 -21,-8 -7,-20')}${oval(0, 8, 17)}`, `${oval(0, 8, 11)}${oval(0, 8, 4)}`),

  // large money: each is a thousand of the one before
  cut('sack', 'walnut', loop('-15,-32! -5,-26 0,-32 6,-26 15,-32! 8,-17! -8,-17!'), `${loop('-9,-11! 9,-11! 22,2 28,18 22,31 0,33 -22,31 -28,18 -22,2')}${gem(0, 13, 8, 11)}`),
  cut('cart', 'copper',
    loop('-7,-33! 1,-29 8,-33! 6,-26! 14,-20 13,-13! -12,-13! -13,-20 -5,-26!'), loop('-27,-9! -5,-9! -4,3! -31,3! -33,-4'), loop('1,-9! 20,-9 27,-4 25,3! 0,3!'),
    poly('-36,7 22,7 40,-6 43,0 26,14 -34,14'), `${oval(-20, 24, 9.5)}${oval(-20, 24, 3.6)}`, `${oval(9, 24, 9.5)}${oval(9, 24, 3.6)}`),
  cut('ship', 'turquoise', loop('-39,10! 39,10! 27,30 14,33 -16,33 -29,29!'), loop('-3,-33! -3,4! -34,4! -22,-16'), loop('4,-28! 24,-14 30,4! 4,4!')),
  cut('palace', 'violet',
    `${poly('-14,-10 -14,-18 -7,-18 -7,-12 -3,-12 -3,-18 3,-18 3,-12 7,-12 7,-18 14,-18 14,32 -14,32')}${loop('-7,32! -7,14 0,5! 7,14 7,32!')}`,
    `${poly('-38,-14 -28,-26 -18,-14 -18,32 -38,32')}${gem(-28, 4, 4.6, 8)}`, `${poly('38,-14 28,-26 18,-14 18,32 38,32')}${gem(28, 4, 4.6, 8)}`, poly('-3,-22 -3,-34 16,-29 3,-24 3,-22')),
  cut('bazaar', 'madder',
    loop('-32,-31! 32,-31! 40,-8! 34,0 27,-7! 20,0 13,-7! 7,0 0,-7! -7,0 -13,-7! -20,0 -27,-7! -34,0 -40,-8!'), poly('-32,8 -24,8 -24,17 24,17 24,8 32,8 32,32 -32,32')),
  cut('moon', 'saffron', `${loop('10,-33! -12,-31 -28,-14 -29,9 -15,28 12,32! 2,23 -3,13! 8,8! -4,2 -5,-9 0,-22')}${oval(-13, -8, 3.8)}`),

  // what piles up
  cut('glass', 'tea', `${loop(glass)}${poly('-11,-17 11,-18 9.5,-12 -9.5,-12')}`, saucer, limb([[8, -24, 2.6], [22, -31, 3.4]])),
  cut('glass-empty', 'steam', `${loop(glass)}${loop('-11,-17! 11,-18! 6,-6 8,6 6,18! -6,18! -8,6 -6,-6')}`, saucer),
  cut('onlooker', 'violet',
    poly('-37,-15 -26,-17 -20,-10 -40,-8'), loop('-39,-4! -21,-6! -20,4 -24,12 -30,14 -36,11 -40,4'), loop('-41,32! -40,22 -32,18 -24,20 -24,32!'),
    loop('40,-4 36,-12 28,-13 21,-7 20,4 25,12 30,14 36,11 40,4'), loop('41,32! 40,22 32,18 24,20 24,32!'),
    loop('-10,-33! 9,-34! 13,-23! -14,-22!'), `${loop('-15,-17! 15,-18! 15,-4 10,7 0,11 -10,7 -16,-4')}${oval(-6, -7, 4)}${oval(7, -7, 4)}`, loop('-19,32! -18,19 -9,14 0,19 9,14 18,19 19,32!')),
  cut('doubt', 'bone', `${loop('-26,-28! -10,-32 4,-28 20,-32 28,-24! 25,-6 30,12 25,28! 8,32 -6,28 -22,32! -29,14 -25,-6')}${question(0, 0, 0.78).join('')}`),
  cut('extra', 'rose',
    `${poly('-26,2 -5,2 -5,32 -26,32')}`, poly('5,2 26,2 26,32 5,32'), poly('-32,-10 32,-10 32,-2 -32,-2'),
    `${loop('0,-10! -22,-12 -26,-26 -12,-30')}${loop('-7,-15 -17,-17 -18,-23 -12,-24')}`, `${loop('0,-10! 22,-12 26,-26 12,-30')}${loop('7,-15 17,-17 18,-23 12,-24')}`),
  cut('copy', 'violet', poly('-13,-32 33,-33 34,21 14,22 14,-25 -13,-24'), moved(slide, { x: -11, y: 6, size: 0.95 })),

  // tricks and their three kinds
  cut('again', 'violet', limb([[13, -23, 4.6], [-6, -26, 5.2], [-23, -13, 5.6], [-25, 9, 5.8], [-10, 25, 5.8], [12, 24, 5.6], [25, 8, 5.2]], 'round', 'flat'), poly('10,8 27,-14 40,11'), gem(0, 0, 8.5, 12)),
  cut('price', 'madder', `${card(6.5, [0.18, 0], [0.22, 1], [0.78, 1], [0.82, 0])}${poly('-4,-14 4,-14 4,-4 13,-4 13,4 4,4 4,14 -4,14 -4,4 -13,4 -13,-4 -4,-4')}`),
  cut('charm', 'turquoise', `${card(7.5, ...[0, 1, 2, 3, 4, 5, 6].map((i): [number, number] => [0.5 - 0.5 * Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]))}${moved(loop(glass), { size: 0.72 })}`),
  cut('scheme', 'violet', `${card(8, [0, 0], [0.5, 1], [1, 0])}${moved(loop('0,-8! 8,-14 16,-6 26,-8! 20,4 8,4 0,-1! -8,4 -20,4 -26,-8! -16,-6 -8,-14'), { y: 3, size: 0.68 })}`),

  // the handshake
  cut('shake', 'copper', poly('-40,-14 -29,-19 -20,8 -31,14'), poly('40,-14 29,-19 20,8 31,14'),
    `${loop('-24,-16! -8,-18 4,-16 24,-16! 17,8! 8,18 0,22 -10,18 -17,8!')}${limb([[-3, 10, 1.8], [5, 18, 1.8]])}${limb([[4, 5, 1.8], [12, 13, 1.8]])}${limb([[-8, -6, 1.8], [2, -8, 1.8], [18, 6, 1.8]])}`),
  cut('break', 'madder', poly('-40,-6 -29,-10 -21,17 -31,23'), poly('40,-6 29,-10 21,17 31,23'),
    loop('-24,-7! -9,-9 -3,-5! -8,4! -1,8! -8,17! -3,27! -14,24 -18,17!'), loop('24,-7! 11,-9 5,-5! 0,3! 7,8! 0,17! 4,27! 14,24 18,17!'),
    loop('-4,-32! 4,-32! 2,-14! -2,-14!'), loop('-24,-28! -17,-31! -8,-15! -12,-13!'), loop('24,-28! 17,-31! 8,-15! 12,-13!')),
  cut('flipped', 'violet', moved(slide, { size: 0.64 }),
    limb([[-20, 24, 3], [-31, 12, 4.6], [-31, -8, 5]], 'round', 'flat'), poly('-42,-4 -31,-24 -20,-5'), limb([[20, -24, 3], [31, -12, 4.6], [31, 8, 5]], 'round', 'flat'), poly('42,4 31,24 20,5')),
  cut('heart', 'madder', loop(heart)),
  cut('heart-half', 'madder', `${loop(heart)}${loop('1,-2! 10,-15 19,-17 23,-10 20,0 11,8 0,17!')}`),
  cut('heart-empty', 'madder', `${loop(heart)}${loop(heartHole)}`),

  // things to do
  cut('stool', 'walnut', `${loop('-34,-8! -32,-22 -16,-28 16,-28 32,-22 34,-8!')}${gem(-17, -17, 4.6, 5)}${gem(0, -18, 4.6, 5)}${gem(17, -17, 4.6, 5)}`, poly('-24,-3 -12,-3 -21,32 -33,32'), poly('24,-3 12,-3 21,32 33,32'), poly('-19,11 19,11 21,19 -21,19')),
  cut('eye', 'turquoise', `${loop('-40,2! -20,-18 0,-24 20,-18 40,2! 20,20 0,25 -20,20')}${loop('-26,2! -12,-11 0,-14 12,-11 26,2! 12,13 0,16 -12,13')}`, `${oval(3, 0, 11)}${oval(6, -4, 3.4)}`),
  cut('draw', 'violet', loop('0,-33! 18,-13! 8,-13! 8,6! -8,6! -8,-13! -18,-13!'), poly('-36,8 -14,-2 -14,11 14,11 14,-2 36,8 0,24'), poly('-36,18 -28,15 0,28 28,15 36,18 0,34')),
  cut('swallow', 'rose',
    `${loop('-26,-32! -4,-33! -9,-26 -6,-19 1,-17! -3,-10 0,-3 8,-2! 6,5 11,11 19,10! 21,32! -26,32!')}`, gem(14, -21, 7, 8), gem(27, -8, 5, 6), gem(25, -28, 4, 5)),
  cut('pile', 'indigo', poly('0,-33 36,-17 0,-1 -36,-17'), ...[0, 12, 24].map((y) => poly(`-36,${y - 7} -28,${y - 10} 0,${y + 3} 28,${y - 10} 36,${y - 7} 0,${y + 10}`))),
  cut('ribbon', 'madder', loop('0,-14! -20,-30 -34,-26 -34,-10 -20,-6'), loop('0,-14! 20,-30 34,-26 34,-10 20,-6'), poly('-4,-12 -26,30 -14,26 -8,34 6,-8'), poly('4,-12 26,30 14,26 8,34 -6,-8')),
  cut('lock', 'saffron', `${loop('-16,-4! -17,-22 0,-32 17,-22 16,-4!')}${loop('-8,-4! -8,-18 0,-23 8,-18 8,-4!')}`, `${loop('-26,-4! 26,-4! 28,14 16,30 0,32 -16,30 -28,14')}${keyhole(0, 13)}`),

  // the house
  cut('day', 'saffron', bead(0, 0, 15, 0), ...Array.from({ length: 8 }, (_, i) => moved(i % 2 ? poly('0,-29 5.5,-19 -5.5,-19') : poly('0,-33 6.5,-19 -6.5,-19'), { turn: i * 45 }))),
  cut('seed', 'leaf', moved(`${loop('0,-33! 8,-18 17,2 15,20 0,31 -15,20 -17,2 -8,-18')}${loop('0,-17! 3.5,4 0,24! -3.5,4')}${loop('-7,-6! -8,8 -6,20! -12,8')}${loop('7,-6! 12,8 6,20! 8,8')}`, { turn: 20 })),
  cut('sound', 'copper', loop('-36,-8! -22,-8! 0,-28! 0,28! -22,8! -36,8!'), limb([[10, -12, 3.6], [15, 0, 4.4], [10, 12, 3.6]]), limb([[22, -22, 3.6], [30, 0, 4.6], [22, 22, 3.6]])),
  cut('music', 'walnut', `${loop('-34,14 -30,0 -16,-6 2,-12! 10,-4! 4,12 -4,28 -20,32 -32,26')}${oval(-14, 12, 6)}`, limb([[2, -4, 4], [26, -26, 3.4]], 'flat', 'flat'), loop('20,-24! 28,-32! 38,-22! 30,-16!')),
  cut('voice', 'bone', `${loop('-34,-26! 0,-30 34,-27! 36,-4 34,16! 4,16! -14,32! -12,16! -34,15! -36,-4')}${loop('0,-8! 8,-14 16,-6 26,-8! 20,4 8,4 0,-1! -8,4 -20,4 -26,-8! -16,-6 -8,-14')}`),
  cut('speed', 'saffron', loop('-34,-24! 0,0! -34,24! -28,0'), loop('-2,-24! 34,0! -2,24! 4,0')),
  cut('fullscreen', 'indigo', ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x = 1, y = 1]) => poly([[-34, -28], [-10, -28], [-10, -19], [-25, -19], [-25, -6], [-34, -6]].map(([a = 0, b = 0]) => `${a * x},${b * y}`).join(' ')))),
  cut('menu', 'walnut', ...[-22, 0, 22].flatMap((y) => [poly(`-18,${y - 6} 36,${y - 5} 35,${y + 6} -18,${y + 5}`), gem(-30, y, 6, 8)])),
  cut('return', 'walnut', poly('-38,-10 -12,-32 -12,12'), limb([[-14, -10, 5.5], [14, -10, 6], [28, 6, 6], [16, 24, 6], [-14, 25, 4.5]], 'flat', 'round')),
  cut('tick', 'leaf', loop('-32,4! -22,-6! -8,10! 22,-28! 34,-22! -6,30!')),
  cut('cross', 'madder', loop('-26,-20! -16,-28! 0,-10! 18,-29! 27,-19! 10,0! 27,20! 17,28! 0,10! -17,29! -27,19! -10,0!')),
  cut('question', 'violet', ...question(0, 3, 1.05)),
  cut('biscuit', 'copper', `${loop(crust(0, 12))}${pricks(0, 1, 2, 3, 4, 5)}${oval(0, 0, 3.8)}`),
  cut('biscuit-bitten', 'copper', `${loop(`${crust(4, 12)} 0,-27.5! -5,-18 -1,-9 8,-9! 6,1 13,9 23.8,13.8!`)}${pricks(3, 4, 5)}${oval(-1, 2, 3.8)}`, gem(17, -15, 7, 7), gem(28, -2, 5, 5)),
]
