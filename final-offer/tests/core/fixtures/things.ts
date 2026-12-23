import { customerDef, trickDef } from '../../../src/core/index.ts'
import type { GoodsDef, Hand, KeeperDef, RibbonDef, SeasonDef } from '../../../src/core/index.ts'

/** "The first … on each string": true once, then not until the next string. */
const oncePerString = (h: Hand): boolean => h.mem.string !== h.s.string && ((h.mem.string = h.s.string), true)
const threeKinds = (h: Hand): boolean => new Set(h.history.slice(-3).map((p) => p.types[0])).size === 3
const higher = (h: Hand, by: number, ...tiles: number[]): void => h.runner((runner) => { for (const i of tiles) if (runner[i]?.x) runner[i].x = Math.round((runner[i].x + by) * 100) / 100 })

export const goods: GoodsDef[] = [
  { id: 'lamp', name: 'Brass Lamp', day: 0, worth: 60, twist: { line: '', text: '' } },
  { id: 'pot', name: 'Copper Coffee Pot', day: 0, worth: 90, twist: { line: 'First [charm]: [quick]', text: 'Your first CHARM trick is Quick.' }, rule: { beads(h, b) { if (b.types.includes('CHARM') && h.history.filter((p) => p.types.includes('CHARM')).length === 1) b.n = 0 } } },
  { id: 'pillow', name: 'Feather Pillow', day: 0, worth: 80, twist: { line: '[back] 3 or more: 1 shorter', text: 'Steps back of 3 or more are 1 shorter.' }, rule: { steps(_, s) { if (s.dir === 1 && s.n >= 3) s.n-- } } },
  { id: 'spoon', name: 'Silver Spoon, One of Six', day: 0, worth: 70, twist: { line: 'Sold: the next one is worth double', text: 'Sell it, and the next one you meet in this run is worth twice as much.' }, rule: { setup(h) { h.worth(2 ** (h.keep.sold ?? 0)) }, sold(h) { h.keep.sold = (h.keep.sold ?? 0) + 1 } } },
  { id: 'slippers', name: 'Woollen Slippers', day: 0, worth: 60, twist: { line: 'First [closer] of a string: +1', text: 'The first step closer on each string is 1 longer.' }, rule: { steps(h, s) { if (s.dir === -1 && s.n > 0 && oncePerString(h)) s.n++ } } },
  { id: 'mirror', name: 'Tall Mirror', day: 1, worth: 100, twist: { line: 'First trick of string 2: [again]', text: 'The first trick of the second string happens one more time.' }, rule: { times(h, p) { if (!p.flipped && h.s.string === 1 && h.onString.length === 1) { h.acts(); p.times++ } } } },
  { id: 'umbrella', name: 'Umbrella', day: 1, worth: 80, twist: { line: 'First string: [stay]', text: 'Nobody can leave on the first string.' }, rule: { leave: (h) => h.s.string === 0 } },
  { id: 'spice', name: 'Spice Sack', day: 1, worth: 70, twist: { line: 'Every 3rd trick: [back] 1', text: 'The third trick of every string makes them sneeze: 1 back.' }, rule: { afterTrick(h) { if (h.onString.length === 3) { h.acts(); h.back(1) } } } },
  { id: 'musicbox', name: 'Music Box', day: 1, worth: 110, twist: { line: 'Three types in a row: +{30}', text: 'Three different types in a row: +{30}.' }, rule: { afterTrick(h) { if (threeKinds(h)) { h.acts(); h.add(30) } } } },
  {
    id: 'glasses', name: 'Reading Glasses', day: 1, worth: 90, twist: { line: 'First junk of a string is gone', text: 'The first piece of junk you draw on each string is gone at once.' },
    rule: { drawn(h, card) { if (trickDef(card.id).junk && oncePerString(h)) { h.acts(); h.lose(card.uid) } } },
  },
  {
    id: 'chess', name: 'Chess Set, Missing a King', day: 1, worth: 120, twist: { line: 'First string: no number. Next: +0.5', text: 'No homecoming pays on the first string; the next one pays 0.5 more.' },
    rule: {
      bring(h, b) {
        if (h.s.string === 0) b.nothing = true
        else if (!h.mem.paid) { h.mem.paid = true; h.acts(); b.plus += 0.5 }
      },
    },
  },
  { id: 'carpet', name: 'Rolled-Up Carpet', day: 2, worth: 140, twist: { line: 'One more tile, ×3', text: 'One more tile on the runner, ×3.' }, rule: { setup(h) { h.lengthen() } } },
  { id: 'birdcage', name: 'Empty Birdcage', day: 2, worth: 100, twist: { line: 'After every [home]: [quick]', text: 'The first trick after every homecoming is Quick.' }, rule: { home(h) { h.mem.free = true }, beads(h, b) { if (h.mem.free) { h.mem.free = false; b.n = 0 } } } },
  { id: 'chandelier', name: 'Half a Chandelier', day: 2, worth: 150, twist: { line: 'Worth double. [shake]: half the price', text: 'Worth double, but the price is halved when you take their hand.' }, rule: { setup(h) { h.worth(2) }, hands(h) { h.acts(); h.mul(0.5) } } },
  { id: 'telescope', name: 'Telescope', day: 2, worth: 120, twist: { line: '[tile] 4, 5: 0.5 more. 1, 2: none', text: 'The numbers on tiles 4 and 5 are 0.5 higher; tiles 1 and 2 have none.' }, rule: { setup(h) { higher(h, 0.5, 4, 5); h.runner((tiles) => { for (const i of [1, 2]) tiles[i] = { ...tiles[i]!, x: 0, here: false } }) } } },
  { id: 'samovarset', name: 'Samovar With Opinions', day: 2, worth: 130, twist: { line: '[glass] 2', text: 'Starts with 2 glasses.' }, rule: { start(h) { h.glasses(2) } } },
  { id: 'map', name: 'Map of the Bazaar, Wrong', day: 2, worth: 110, twist: { line: 'The numbers are in any order', text: 'The numbers on the carpet are in a random order.' }, rule: { setup(h) { h.shuffleNumbers() } } },
  { id: 'puppet', name: 'Shadow Puppet', day: 2, worth: 120, twist: { line: 'Repeats your first trick', text: 'Repeats your first trick at the end of the first string.' }, rule: { stringEnd(h) { if (h.s.string === 0 && h.history[0]) { h.acts(); h.repeat(h.history[0]) } } } },
  { id: 'antique', name: 'Antique, From Tuesday', day: 3, worth: 160, twist: { line: '[doubt] 2. −[doubt]: ×1.15', text: 'Starts with 2 Doubts; every Doubt removed: ×1.15.' }, rule: { start(h) { h.junk('doubt', 2) }, gone(h, card) { if (card.id === 'doubt') { h.acts(); h.mul(1.15) } } } },
  { id: 'piano', name: 'Grand Piano, Part One', day: 3, worth: 200, twist: { line: 'Last string: [bead] −1', text: 'The last string has 1 bead less.' }, rule: { setup(h) { h.s.strings[h.s.strings.length - 1]!-- } } },
  { id: 'bathtub', name: 'Bathtub With Feet', day: 3, worth: 180, twist: { line: '[bead] at the counter: +{10}', text: 'Every bead that falls while they are at the counter: +{10}.' }, rule: { bead(h) { if (h.tile === 0) { h.acts(); h.add(10) } } } },
  { id: 'peacock', name: 'Peacock (Not for Sale)', day: 3, worth: 150, twist: { line: '[onlooker] 5, one fewer every string', text: 'Starts with 5 onlookers; one leaves on every string.' }, rule: { start(h) { h.onlookers(5) }, stringEnd(h) { h.onlookers(-1) } } },
  { id: 'door', name: 'Door From Another Shop', day: 3, worth: 140, twist: { line: '[door]: ×4 instead of ×3', text: 'A shout through the door pays ×4 instead of ×3.' }, rule: { lastCall(h, way) { if (way === 'door') h.s.last!.full = 4 } } },
  { id: 'portrait', name: 'Portrait of Somebody’s Uncle', day: 3, worth: 130, twist: { line: '[again]: 20% more coins', text: 'A trick you have already played on this customer adds 20% more coins.' }, rule: { coin(h, c) { if (c.card && h.played(c.card.id) > 1) c.share += 0.2 } } },
  { id: 'suitcase', name: 'Suitcase, Locked', day: 3, worth: 100, twist: { line: '[shake]: ×0.5, ×1, ×2 or ×4', text: 'Nobody knows what is inside: opened at the handshake, it is worth ×0.5, ×1, ×2 or ×4, one in four each.' }, rule: { hands(h) { h.acts(); h.mul([0.5, 1, 2, 4][h.dice(4)]!) } } },
]

export const ribbons: RibbonDef[] = [
  { id: 'blue', name: 'Blue', text: 'The first time you play it on each customer, it comes back to your hand.', rule: { afterTrick(h, p) { if (h.first) h.move(p.card.uid, 'hand') } } },
  { id: 'green', name: 'Green', text: '{closer} closer as well.', n: { closer: 1 }, play(t) { t.closer('closer') } },
  { id: 'bead', name: 'Evil-Eye Bead', text: 'Flipped in a handshake, it can never break the grip.', rule: { broke: () => true } },
  { id: 'bell', name: 'Bell', text: 'Then look at the next {look} tricks in your pile and take one.', n: { look: 3 }, play(t) { t.look('look') } },
  { id: 'coins', name: 'Coin String', text: '+{add} as well.', n: { add: 30 }, play(t) { t.add('add') } },
  { id: 'knot', name: 'Slip Knot', text: 'Always in your first hand.', first: true },
  { id: 'tassel', name: 'Tassel', text: 'If it brings them home, the homecoming counts one tile farther.', rule: { bring(_, b) { b.farther++ } } },
  { id: 'patchwork', name: 'Patchwork', text: 'Counts as all three types.', all: true },
  { id: 'thread', name: 'Loose Thread', text: 'Every number on it is doubled. Once.', strength: 2, once: true },
]

export const keepers: KeeperDef[] = [
  {
    id: 'rifat', name: 'Rıfat', shop: 'lamps', signature: 'come', text: 'Every homecoming lights a lamp. The fifth lamp of a day pays ×2 on that homecoming, and they all go out.',
    rule: {
      home(h) {
        if (h.keep.day !== h.run.day) Object.assign(h.keep, { day: h.run.day, lamps: 0 })
        h.keep.lamps++
        h.acts()
        if (h.keep.lamps < 5) return
        h.keep.lamps = 0
        h.mul(2)
      },
    },
  },
  { id: 'nazli', name: 'Nazlı', shop: 'tea and copper', signature: 'onthehouse', text: 'Every customer starts with 1 glass. When you take a hand, each full glass is +10%.', rule: { start(h) { h.glasses(1) }, hands(h) { if (h.s.glasses) { h.acts(); h.mul(1 + 0.1 * h.s.glasses) } } } },
  { id: 'feride', name: 'Feride', shop: 'carpets', signature: 'unroll', text: 'Her runner has 7 tiles (the last is ×3), but she reaches only tiles 0 and 1.', tiles: [1, 1.2, 1.4, 1.7, 2, 2.5, 3], reach: 1 },
  { id: 'mumtaz', name: 'Mümtaz', shop: 'antiques', signature: 'genuine', text: 'Goods are worth 25% more. Every customer starts with 1 Doubt.', rule: { setup(h) { h.worth(1.25) }, start(h) { h.junk('doubt') } } },
  { id: 'prompter', name: 'The Prompter', shop: 'the puppet theatre', signature: 'intermission', text: 'Holds 6 tricks, has 3 stools.', hand: 6, stools: 3 },
]

/** The trick used most on the day before, the first of them if there are several. */
function favourite(h: Hand): string {
  const played = Object.entries((h.keep[h.run.day - 1] ?? {}) as Record<string, number>)
  return played.reduce((best, now) => (now[1] > best[1] ? now : best), ['', 0])[0]
}
/** Ordinary customers whose whole habit is a rule and a move. */
export const lendable = ['critic', 'half', 'contra', 'tax', 'poet', 'hiccup']

export const seasons: SeasonDef[] = [
  { id: 'wax', name: 'Freshly Waxed', text: 'Tile 3 is slippery: whoever steps back onto it slides to tile 4.', rule: { tile(h, tile, from) { if (tile === 3 && from < 3) { h.acts(); h.go(4) } } } },
  {
    id: 'word', name: 'Word Gets Around', text: 'The trick you used most yesterday takes 1 more bead today.',
    rule: {
      beads(h, b) { if (b.card.id === favourite(h)) b.n++ },
      over(h) {
        const today = (h.keep[h.run.day] ??= {}) as Record<string, number>
        for (const { id } of h.history) today[id] = (today[id] ?? 0) + 1
      },
    },
  },
  { id: 'moon', name: 'Full Moon', text: 'Every Big Name also has the habit of an ordinary customer.', rule: { setup(h) { if (customerDef(h.s.cust).big) h.habit(lendable[h.dice(lendable.length, 'street')]!) } } },
  { id: 'draught', name: 'A Draught in the Shop', text: 'Whenever somebody steps onto the doorstep, the wind takes one trick out of your hand, any one.', rule: { tile(h) { if (h.onDoorstep) { h.acts(); h.draught() } } } },
  { id: 'everycousin', name: 'Everybody Has a Cousin', text: 'Every customer brings one, who stands on tile 3: the first time they pass, −10%.', rule: { pass(h, tile) { if (tile !== 3 || h.mem.met) return; h.mem.met = true; h.acts(); h.mul(0.9) } } },
]
