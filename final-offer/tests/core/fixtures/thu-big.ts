import { back, closer, rest } from '../../../src/core/index.ts'
import type { CustomerDef, Hand } from '../../../src/core/index.ts'

const digits = (price: number): string[] => BigInt(price).toString().split('')
const reversed = (price: number): number => Number(digits(price).reverse().join(''))
const highestFirst = (price: number): number => Number(digits(price).sort().reverse().join(''))
/** 1,376 to its first digit is 1,000; `up`, 2,000. */
const firstDigit = (price: number, round: (x: number) => number): number => {
  const size = 10 ** Math.floor(Math.log10(price) + 1e-9)
  return round(price / size) * size
}

export const thuBig: CustomerDef[] = [
  {
    id: 'twins', name: 'The Twins', day: 3, habit: { line: 'Every trick: [again]', text: 'Every trick happens one more time, once for each.' }, moves: [rest()], rule: { times(_, p) { p.times++ } },
    soft: { line: 'Bring them home', text: 'Bring them home 2 times.', goal: 2, rule: { home(h) { h.soft() } } },
    gift: { line: 'Your second trick: [again]', text: 'The second trick you play on every customer happens one more time.', rule: { times(h, p) { if (!p.flipped && h.s.all.played === 2) { h.acts(); p.times++ } } } },
  },
  {
    id: 'magician', name: 'The Magician', day: 3, habit: { line: 'Every move: 127 becomes 721', text: 'Every move he turns the price around: 127 becomes 721.' },
    moves: [{ sign: 'turn', do(h) { const from = h.price; h.set(reversed(from)); if (h.price > from) h.soft() } }],
    soft: { line: 'Turned up twice', text: 'Let the turning raise the price twice.', goal: 2 },
    gift: { line: '[shake]: digits, highest first', text: 'When you take a customer’s hand, the digits of the price line up, highest first.', rule: { hands(h) { h.acts(); h.set(highestFirst(h.price)) } } },
  },
  {
    id: 'ghost', name: 'The Ghost', day: 3, habit: { line: '[charm] goes through him, he through walls. [back] 1', text: 'CHARM tricks go through him. So do walls: a step past the doorstep brings him home. Every move: 1 back.' }, moves: [back(1)],
    rule: {
      beforeTrick(h, p) { if (p.types.includes('CHARM')) p.struck = h.by },
      // A flipped CHARM trick goes through him, too.
      steps(_, s) { if (s.why === 'trick' && s.types.includes('CHARM')) s.n = 0 },
      goes(h, g) { if (g.why === 'trick' && g.types.includes('CHARM')) g.to = h.tile },
      leave(h) { h.soft(); return 0 },
    },
    soft: { line: 'Through the wall', text: 'Send him through the wall 2 times.', goal: 2 },
    gift: {
      line: 'Once a day: out, and [home]', text: 'Once a day, a customer who walks out comes home through the wall.',
      rule: { leave(h) { if (h.keep.day === h.run.day) return false; h.keep.day = h.run.day; h.acts(); return 0 } },
    },
  },
  {
    id: 'rival', name: 'The Rival in a Moustache', day: 3, habit: { line: 'Undoes what your last trick paid', text: 'He is a shopkeeper too. Every move he undoes what your last trick did to the price.' },
    moves: [{
      sign: 'undo',
      do(h) {
        const { coins = 0, mult = 1 } = h.mem
        h.mem.coins = 0
        h.mem.mult = 1
        if (!coins && mult === 1) return h.soft()
        h.putBack(h.s.coins - coins, h.s.mult / mult)
      },
    }],
    rule: {
      beforeTrick(h) { h.mem.from = [h.s.coins, h.s.mult] },
      afterTrick(h) { h.mem.coins = h.s.coins - h.mem.from[0]; h.mem.mult = h.s.mult / h.mem.from[1] },
    },
    soft: { line: 'Leave him nothing to undo', text: 'Twice, leave him nothing to undo.', goal: 2 },
    // The offer belongs to the week, not to the table.
    gift: { line: 'Trick rewards: 1 more', text: 'Trick rewards show 1 more to choose from.', rule: {} },
  },

  {
    id: 'carat', name: 'Madam Carat, Appraiser', day: 0, big: true, habit: { line: 'Names a ceiling. [home]: three times as high. [back] 1', text: 'Names a ceiling the price cannot pass (at first 3 times the worth). Every homecoming triples it. Every move: 1 back.' }, moves: [back(1)],
    rule: { start(h) { h.cap(3 * h.s.worth) }, bring(h) { h.cap(3 * h.s.cap) } },
    soft: { line: 'Touch the ceiling', text: 'Touch the ceiling 2 times.', goal: 2, rule: { price(h, _, to) { if (to >= Math.round(h.s.cap)) h.soft() } } },
    gift: {
      line: 'First past 20 × worth each day: ×1.5', text: 'The first time each day a price passes 20 times its worth: ×1.5.',
      rule: { price(h, _, to) { if (h.keep.day === h.run.day || to <= 20 * h.s.worth) return; h.keep.day = h.run.day; h.acts(); h.mul(1.5) } },
    },
  },
  {
    id: 'envoy', name: 'The Ambassador and the Interpreter', day: 1, big: true, habit: { line: 'Every trick works when you play the next', text: 'Your tricks have to be translated: each one works when you play the next. The last one of a string works on the move.' },
    moves: [{ sign: 'again', do(h) { h.release() } }], rule: { beforeTrick(h, p) { h.release(); p.held = h.by } },
    soft: { line: 'Bring them home', text: 'Bring them home 2 times.', goal: 2, rule: { home(h) { h.soft() } } },
    gift: { line: 'Last trick of a string: half [again]', text: 'The last trick of every string happens again at half strength.', rule: { stringEnd(h) { if (h.onString.includes(h.last()!)) { h.acts(); h.repeat(h.last(), { strength: 0.5 }) } } } },
  },
  {
    id: 'matriarch', name: 'The Matriarch', day: 1, big: true, habit: { line: '[charm]: another plate. Not eaten: [back] 2', text: 'Every CHARM trick you play, she answers: Another Plate goes into your pile. Every move: 2 back unless you ate on that string.' },
    moves: (h) => (h.onString.some((p) => p.id === 'plate') ? rest() : back(2)), rule: { afterTrick(h, p) { if (p.types.includes('CHARM')) { h.acts(); h.junk('plate') } } },
    soft: { line: 'Eat 3 plates', text: 'Eat 3 plates.', goal: 3, rule: { afterTrick(h, p) { if (p.card.id === 'plate') h.soft() } } },
    gift: { line: 'They start with [extra] 2', text: 'Every customer starts with 2 extras, “for the road”.', rule: { start(h) { h.acts(); h.extras(2) } } },
  },
  {
    id: 'round', name: 'The Man of Round Numbers', day: 2, big: true, habit: { line: 'Rounds the price to its first digit', text: 'Every move he rounds the price to its first digit (1,376 becomes 1,000; 1,600 becomes 2,000).' },
    moves: [{ sign: 'round', do(h) { const from = h.price; h.set(firstDigit(from, Math.round)); if (h.price > from) h.soft() } }],
    soft: { line: 'Rounded up twice', text: 'Have him round up 2 times.', goal: 2 },
    gift: { line: 'Sales are rounded up', text: 'Every sale is rounded up to its first digit.', rule: { sold(h) { h.acts(); h.set(firstDigit(h.price, Math.ceil)) } } },
  },
  {
    id: 'duchess', name: 'The Duchess and the Small Dog', day: 2, big: true, two: { at: 0, home: 'first', hand: 'second' },
    habit: { line: 'You move the dog. The leash is 2 tiles long', text: 'Your tricks move the dog. The leash is two tiles long: only when it is tight does she follow. The dog comes home and the dog runs out; the hand you shake is hers. Every move the dog changes its mind: 2 back or 2 closer, shown.' },
    moves: (h) => (h.mem.back ? back(2) : closer(2)),
    rule: {
      stringStart(h) { h.mem.back = h.dice(2) === 0 },
      tile(h, tile) {
        const { other } = h.s
        h.other(Math.max(tile - 2, Math.min(tile + 2, other)))
        if (tile === 0 && h.s.other === 2) h.soft()
      },
    },
    soft: { line: 'Dog home, she on tile 2', text: 'The dog at the counter while she is on tile 2.', goal: 1 },
    gift: { line: '[back] 3 or more: 1 shorter', text: 'Steps back of 3 or more are 1 shorter.', rule: { steps(_, s) { if (s.dir === 1 && s.n >= 3) s.n-- } } },
  },
  {
    id: 'admiral', name: 'The Retired Admiral', day: 3, big: true, habit: { line: 'Numbers shift one tile. [back] 1, [closer] 2 in turn', text: 'The floor rolls. Every move the numbers on the carpet shift one tile, and he staggers: 1 back, 2 closer, 1 back, 2 closer.' },
    moves: [back(1), closer(2)].map((move) => ({ ...move, do(h: Hand) { h.shift(1); move.do(h) } })),
    soft: { line: 'Home from a wandering ×2.5', text: 'Bring him home from the ×2.5 while it is not the doorstep.', goal: 1, rule: { bring(h, b) { if (h.s.runner[b.tile]!.x === 2.5 && b.tile !== h.lastTile) h.soft() } } },
    gift: { line: '[tile] 1 and 2: 0.3 more', text: 'The numbers on tiles 1 and 2 are 0.3 higher.', rule: { setup(h) { h.runner((tiles) => { for (const tile of [tiles[1]!, tiles[2]!]) if (tile.x) tile.x = Math.round((tile.x + 0.3) * 100) / 100 }) } } },
  },
  {
    id: 'philosopher', name: 'The Philosopher', day: 3, big: true, habit: { line: 'Every move the numbers are shuffled', text: 'Every move he asks whether far is not also near, and the numbers on the carpet are shuffled.' },
    moves: [{ sign: 'shuffle', do(h) { h.shuffleNumbers() } }],
    soft: { line: 'A string in silence', text: 'A whole string in silence.', goal: 1, rule: { stringEnd(h) { if (h.s.on.silent && h.s.on.silent === h.s.on.beads) h.soft() } } },
    gift: { line: '[silent]: +10%', text: 'Every silent bead: +10%.', rule: { silent(h) { h.acts(); h.mul(1.1) } } },
  },
  {
    id: 'landlord', name: 'The Landlord, Shopping', day: 3, big: true, habit: { line: '[price]: half until the rent is paid, then ×1.5. [back] 1', text: 'He pays himself, and reminds you: PRICE tricks bring half the coins until the rent is paid, one and a half times as much after. Every move: 1 back.' },
    moves: [back(1)], rule: { coin(h, c) { if (c.types.includes('PRICE')) c.times *= h.price < h.s.rent ? 0.5 : 1.5 } },
    soft: { line: '4 times the rent', text: 'Sell to him for 4 times the rent.', goal: 1, rule: { sold(h) { if (h.price >= 4 * h.s.rent) h.soft() } } },
    gift: { line: 'Rent: −10%', text: 'Rent is 10% lower.', rule: { rent: (rent) => rent * 0.9 } },
  },
  {
    id: 'cat', name: 'The Cat', day: 0, noRent: true, habit: { line: 'Does what it wants. [silent]: [closer] 1', text: 'Every move it goes to a tile of its choice (odds shown). Your tricks do not move it; every silent bead brings it 1 closer. Pays with a dead mouse.' },
    moves: [{
      sign: 'tile', odds: (h) => h.s.runner.map((_, n) => ({ sign: 'tile', n, p: 1 / h.s.runner.length })),
      do(h) { h.go(h.dice(h.s.runner.length)) },
    }],
    rule: {
      steps(_, s) { if (s.why === 'trick') s.n = 0 },
      goes(h, g) { if (g.why === 'trick') g.to = h.tile },
      silent(h) { h.closer(1) },
      sold(h) { h.set(1) },
    },
    soft: { line: 'A string in silence', text: 'A whole string in silence.', goal: 1, rule: { stringEnd(h) { if (h.s.on.silent && h.s.on.silent === h.s.on.beads) h.soft() } } },
    gift: { line: 'Every string: [bead] +1', text: 'Customers start with 1 more bead on every string, because there is a cat to pet.', rule: { setup(h) { h.s.strings.forEach((_, i, strings) => { strings[i]!++ }) } } },
  },
]
