import { back, closer, goTo, rest } from '../../../src/core/index.ts'
import type { CustomerDef, Hand, Move, Played, TrickType } from '../../../src/core/index.ts'

const alike = (a: Played | undefined, b: Played | undefined): boolean => Boolean(a && b && a.types.some((type) => b.types.includes(type)))
const count = (h: Hand, type: TrickType): number => h.onString.filter((p) => p.types.includes(type)).length
const types: TrickType[] = ['PRICE', 'CHARM', 'SCHEME']

/** The Tour Guide's stops. Whoever is there already has read the brochure. */
const stop = (tile: number): Move => ({ ...goTo(tile), do(h) { if (h.tile === tile) h.soft(); h.go(tile) } })

export const tueWed: CustomerDef[] = [
  {
    id: 'poet', name: 'The Poet', day: 1, habit: { line: 'Two alike rhyme: ×1.1. No rhyme: [back] 2', text: 'Two tricks in a row of the same type rhyme: ×1.1. A string without a rhyme: 2 back.' },
    moves: (h) => (h.mem.rhymed ? rest() : back(2)),
    rule: {
      stringStart(h) { h.mem.rhymed = false },
      afterTrick(h) {
        if (!alike(...(h.history.slice(-2) as [Played, Played]))) return
        h.mem.rhymed = true
        h.acts()
        h.mul(1.1)
      },
    },
    soft: { line: 'Three alike in a row', text: 'Three of one type in a row.', goal: 1, rule: { afterTrick(h) { const three = h.history.slice(-3); if (three.length === 3 && types.some((type) => three.every((p) => p.types.includes(type)))) h.soft() } } },
    gift: { line: 'Two alike in a row: +8%', text: 'Two tricks in a row of the same type: +8%.', rule: { afterTrick(h) { if (alike(...(h.history.slice(-2) as [Played, Played]))) { h.acts(); h.mul(1.08) } } } },
  },
  {
    id: 'parrot', name: 'The Lady With the Parrot', day: 1, habit: { line: 'The parrot repeats your last trick', text: 'The parrot repeats your last trick.' },
    moves: [{ sign: 'again', do(h) { h.mem.talks = true; h.repeat(h.last()); h.mem.talks = false } }],
    rule: { home(h) { if (h.mem.talks) h.soft() } },
    soft: { line: 'Home by the parrot', text: 'Let the parrot bring her home.', goal: 1 },
    gift: { line: 'First string: the last trick [again]', text: 'With every customer, the parrot repeats the last trick of the first string.', rule: { stringEnd(h) { if (h.s.string === 0) { h.acts(); h.repeat(h.last()) } } } },
  },
  {
    id: 'strong', name: 'The Strong Man', day: 1, reach: 4, habit: { line: 'Hand up to tile 4. 3 risky [shake] first. [back] 1', text: 'You can take his hand up to tile 4, but he does not let go: 3 risky shakes before you may say “Sold”. Every move: 1 back.' },
    moves: [back(1)], rule: { maySell: (h) => h.s.shook!.risky >= 3 },
    soft: { line: 'Hold all 3', text: 'Hold all 3.', goal: 3, rule: { hold(h, p) { if (p.risky) h.soft() } } },
    gift: { line: 'You reach one tile farther', text: 'You can reach one tile farther.', rule: { setup(h) { h.s.reach++ } } },
  },
  {
    id: 'gloves', name: 'The Man in White Gloves', day: 1, reach: 0, habit: { line: 'Hand only at the counter. Risky: +40%. [back] 1', text: 'Shakes hands only at the counter. Every risky shake pays 40% more. Every move: 1 back.' },
    moves: [back(1)], rule: { pay(_, p) { if (p.risky) p.more += 0.4 } },
    soft: { line: 'Two risky shakes', text: 'Two risky shakes without a break.', goal: 2, rule: { hold(h, p) { if (p.risky) h.soft() } } },
    gift: { line: 'Safe shakes pay 15%', text: 'Shakes that nobody can lose pay 15% instead of 5%.', rule: { pay(_, p) { if (!p.risky) p.r = 0.15 } } },
  },
  {
    id: 'seer', name: 'The Fortune Teller', day: 1, habit: { line: 'Names your next first trick. Right: ×1.25. Wrong: [back] 2', text: 'Names the type of the next string’s first trick. Right: ×1.25. Wrong: 2 back.' },
    // The bubble shows what she has seen until you have played it.
    moves: (h) => ({ sign: h.mem.vision?.toLowerCase() ?? 'eye', do() {} }),
    rule: {
      stringStart(h) { h.mem.vision = types[h.dice(3)] },
      afterTrick(h, p) {
        if (!h.mem.vision) return
        const right = p.types.includes(h.mem.vision as TrickType)
        h.mem.vision = null
        h.acts()
        if (!right) return h.back(2)
        h.soft()
        h.mul(1.25)
      },
    },
    soft: { line: '3 visions come true', text: 'Make 3 of her visions come true.', goal: 3 },
    gift: { line: '[eye] the next trick of your pile', text: 'You always see the next trick in your pile. In a handshake, only before the first shake.', rule: { sees: (h) => (h.s.shook?.shakes ? 0 : 1) } },
  },
  {
    id: 'tax', name: 'The Tax Inspector', day: 1, habit: { line: 'Every move: [back] 1 for each [price]', text: '1 back for each PRICE trick on that string.' },
    moves: [back((h) => count(h, 'PRICE'))],
    soft: { line: 'A string without [price]', text: 'A whole string without a PRICE trick.', goal: 1, rule: { stringEnd(h) { if (!count(h, 'PRICE')) h.soft() } } },
    gift: {
      line: 'Every evening: [favour] for each rent paid', text: 'Every evening: 1 favour for each customer who paid the rent that day.',
      rule: { over(h) { const { run } = h; if (run.slot === 2) h.favours(run.sales.filter((sale) => sale.day === run.day && sale.rent > 0 && sale.price >= sale.rent).length) } },
    },
  },
  {
    id: 'guide', name: 'The Tour Guide', day: 1, shows: 4, habit: { line: 'Follows a printed route', text: 'Follows a printed route, shown from the start: tile 4, tile 1, tile 5, tile 2.' },
    moves: [stop(4), stop(1), stop(5), stop(2)],
    soft: { line: 'There before she says so', text: 'Be on the right tile before she says so, twice.', goal: 2 },
    gift: { line: 'Once: send them to tile 3', text: 'Once with every customer, you may send them to tile 3.', rule: { usable: (h) => !h.mem.used, use(h) { h.mem.used = true; h.go(3) } } },
  },
  {
    id: 'judge', name: 'The Retired Judge', day: 1, habit: { line: 'Every 4th trick does nothing. [back] 1', text: '“Objection!” Every fourth trick does nothing. Every move: 1 back.' },
    moves: [back(1)],
    rule: {
      beforeTrick(h, p) {
        if (h.s.all.played % 4) return
        const would = h.wouldBe(p.card.uid, h.history.at(-1)!.pick)
        if (would.out || would.price < h.price) h.soft()
        p.struck = h.by
      },
    },
    soft: { line: 'A bad trick struck down', text: 'Have him strike down a trick that would have lowered the price or driven him out.', goal: 1 },
    gift: { line: 'The second move is struck down', text: 'The second move of every customer is struck down.', rule: { move: (h) => h.s.string === 1 } },
  },
  {
    id: 'hiccup', name: 'The Hiccupper', day: 1, habit: { line: 'After every 2nd trick: [back] 1', text: 'After the second trick of every string: hic! 1 back. A fright cures him: the price doubles at once.' },
    moves: [rest()],
    rule: {
      price(h, from, to) { if (to >= 2 * from) { h.mem.cured = true; h.soft() } },
      afterTrick(h) { if (h.mem.cured || h.onString.length !== 2) return; h.acts(); h.back(1) },
    },
    soft: { line: 'Cure him', text: 'Cure him.', goal: 1 },
    gift: { line: 'Every 6th trick: [again]', text: 'Every sixth trick happens one more time. Hic!', rule: { times(h, p) { if (!p.flipped && h.s.all.played % 6 === 0) { h.acts(); p.times++ } } } },
  },
  {
    id: 'hurry', name: 'The Man in a Hurry', day: 1, strings: [2, 2, 2, 2, 2, 2], habit: { line: 'Six strings of 2. Every move: [back] 1', text: 'Six strings of 2. Every move: 1 back.' }, moves: [back(1)],
    soft: { line: 'At the counter for the last string', text: 'Have him at the counter when the last string starts.', goal: 1, rule: { stringStart(h) { if (h.s.string === h.s.strings.length - 1 && h.tile === 0) h.soft() } } },
    gift: { line: 'First string: [bead] +2', text: 'The first string has 2 more beads.', rule: { setup(h) { h.s.strings[0]! += 2 } } },
  },

  {
    id: 'painter', name: 'The Painter', day: 2, habit: { line: 'First time on a tile: ×1.12. [back] 1', text: 'The first time he stands on a tile: ×1.12 (“Hold that light!”). Every move: 1 back.' }, moves: [back(1)],
    rule: {
      start(h) { h.mem.seen = [h.tile]; h.soft() },
      tile(h, tile) {
        if (h.mem.seen.includes(tile)) return
        h.mem.seen.push(tile)
        h.acts()
        h.soft()
        h.mul(1.12)
      },
    },
    soft: { line: 'On all six tiles', text: 'Stand him on all six tiles.', goal: 6 },
    gift: {
      line: 'Tile 3 and 4, first time: ×1.1', text: 'The first time each customer stands on tile 3, and on tile 4: ×1.1.',
      rule: { tile(h, tile) { if ((tile !== 3 && tile !== 4) || h.mem[tile]) return; h.mem[tile] = true; h.acts(); h.mul(1.1) } },
    },
  },
  {
    id: 'general', name: 'The General', day: 2, shows: 4, habit: { line: 'Shows his whole battle plan', text: 'Shows his whole battle plan: 2 back, 3 closer, 3 back, 4 back.' }, moves: [back(2), closer(3), back(3), back(4)],
    soft: { line: 'Home on a retreat', text: 'Bring him home on a string that was planned as a retreat.', goal: 1, rule: { home(h) { if (h.s.string % 4 !== 1) h.soft() } } },
    gift: {
      line: 'First push back: [closer] instead', text: 'The first move that would push a customer back brings them closer instead.',
      rule: { steps(h, s) { if (s.why !== 'move' || s.dir !== 1 || h.mem.used) return; h.mem.used = true; h.acts(); s.dir = -1 } },
    },
  },
  {
    id: 'couple', name: 'The Couple Who Disagree', day: 2, two: { at: 0, home: 'both', hand: 'both' },
    habit: { line: 'Your tricks move her and him in turn', text: 'Two people, two places. Your tricks move her and him in turn. They come home when both are at the counter; you need both within reach; if one walks out, both do. Every move: the one who is farther away takes 1 back.' },
    moves: [{
      sign: 'back', n: 1,
      do(h) {
        const other = h.s.other > h.s.tile
        if (other) h.turn()
        h.back(1)
        if (other && h.live) h.turn()
      },
    }],
    rule: { afterTrick(h) { h.turn() } },
    soft: { line: 'On the same tile', text: 'Have them on the same tile (not the counter) when a string ends.', goal: 1, rule: { stringEnd(h) { if (h.tile > 0 && h.tile === h.s.other) h.soft() } } },
    gift: { line: '[charm]: [closer] 1 more', text: 'CHARM tricks bring customers 1 step closer still.', rule: { steps(_, s) { if (s.why === 'trick' && s.dir === -1 && s.types.includes('CHARM')) s.n++ } } },
  },
  {
    id: 'parents', name: 'The Parents With the Sleeping Baby', day: 2, habit: { line: '[price] by half or more: [back] 3', text: 'If one PRICE trick raises the price by half or more, the baby wakes: 3 back.' }, moves: [rest('sleep')],
    rule: {
      beforeTrick(h) { h.mem.price = h.price },
      afterTrick(h, p) {
        const wakes = p.types.includes('PRICE') && h.price >= 1.5 * h.mem.price
        if (wakes) {
          h.mem.woken = true
          h.acts()
          h.back(3)
        } else if (!h.mem.woken && h.price >= 2 * h.s.rent) h.soft()
      },
    },
    soft: { line: 'Twice the rent, asleep', text: 'Reach twice the rent without waking the baby.', goal: 1 },
    gift: {
      line: 'First [price] of a string: no [back]', text: 'The first PRICE trick of every string pushes nobody back.',
      rule: { steps(h, s) { if (h.s.phase === 'talk' && s.why === 'trick' && s.dir === 1 && s.types.includes('PRICE') && count(h, 'PRICE') === 1) s.n = 0 } },
    },
  },
  {
    id: 'story', name: 'The Storyteller', day: 2, strings: [6, 6], hand: 7, habit: { line: 'Two strings of 6, 7 tricks. Each: [back] 4', text: 'Two strings of 6, and you hold 7 tricks. At the end of each: 4 back.' }, moves: [back(4)],
    soft: { line: '5 different tricks', text: '5 different tricks on one string.', goal: 1, rule: { afterTrick(h) { if (new Set(h.onString.map((p) => p.id)).size >= 5) h.soft() } } },
    gift: { line: 'You hold 1 more trick', text: 'You hold 1 more trick.', rule: { setup(h) { h.s.handSize++ } } },
  },
  {
    id: 'waiting', name: 'The Man Waiting for His Wife', day: 2, strings: [3, 3, 3, 3, 3, 3], habit: { line: 'Nobody knows when she comes', text: 'Nobody knows when she comes: after 3, 4, 5 or 6 strings, odds shown. His move: he looks at the clock.' },
    // One in four after the third string, one in three after the fourth …
    moves: (h) => {
      const left = 6 - h.s.string
      return left > 4 ? rest('eye') : {
        sign: 'eye', odds: [{ sign: 'home', p: 1 / left }, { sign: 'eye', p: 1 - 1 / left }],
        do(h) {
          if (h.dice(left) > 0) return
          h.lastString()
          h.soft()
        },
      }
    },
    soft: { line: 'Still haggling when she comes', text: 'Still be haggling when she walks in.', goal: 1 },
    gift: {
      line: 'After the last [bead]: 2 more', text: 'When the last bead falls, there is one more string of 2.',
      rule: { stringEnd(h) { if (h.mem.used || h.s.string < h.s.strings.length - 1) return; h.mem.used = true; h.acts(); h.string(2) } },
    },
  },
]
