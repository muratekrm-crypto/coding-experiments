import { back, closer, rest } from '../../../src/core/index.ts'
import type { Content, CustomerDef, GoodsDef, Hand, KeeperDef, RibbonDef, SeasonDef, TrickDef } from '../../../src/core/index.ts'

/** Written the way content files look; tasks 06 and 08 move these there. */
const tricks: TrickDef[] = [
  {
    id: 'special', name: 'Special Price', set: 'base', type: 'PRICE', rarity: 'C', n: { add: 25, back: 1 }, line: '+{add}  [back] {back}', text: '+{add}. {back} back.',
    play(t) { t.add('add'); t.back('back') },
  },
  {
    id: 'silly', name: 'Silly Price', set: 'base', type: 'PRICE', rarity: 'C', n: { add: 60, back: 2 }, line: '+{add}  [back] {back}', text: '+{add}. {back} back.',
    play(t) { t.add('add'); t.back('back') },
  },
  {
    id: 'tea', name: 'Pour Tea', set: 'base', type: 'CHARM', rarity: 'C', n: { closer: 2, add: 15 }, line: '[closer] {closer}', text: '{closer} closer. At the counter: +{add}.',
    play(t) { if (t.tile === 0) t.add('add'); else t.closer('closer') },
  },
  {
    id: 'sit', name: 'Sit, Sit!', set: 'base', type: 'CHARM', rarity: 'C', n: { closer: 1 }, line: '[closer] {closer}  [skip]', text: '{closer} closer. They skip their next move.',
    play(t) { t.closer('closer'); t.skip() },
  },
  {
    id: 'loss', name: 'I Sell at a Loss!', set: 'base', type: 'SCHEME', rarity: 'C', n: { less: 0.8, closer: 1, times: 1 },
    line: '×{less}  [closer] {closer}  [price][again]', text: '×{less}. {closer} closer. Your next PRICE trick happens {times} more time(s).',
    play(t) { t.mul('less'); t.closer('closer'); t.more('times', 'PRICE') },
  },
  { id: 'stitch', name: 'Look at the Stitching', set: 'base', type: 'PRICE', rarity: 'C', quick: true, n: { add: 20 }, line: '+{add}', text: 'Quick. +{add}.', play(t) { t.add('add') } },
  {
    id: 'friend', name: 'For You, My Friend', set: 'base', type: 'CHARM', rarity: 'C', quick: true, n: { closer: 3, less: 0.9 }, line: '[closer] {closer}  ×{less}', text: 'Quick. {closer} closer. ×{less}.',
    play(t) { t.closer('closer'); t.mul('less') },
  },
  { id: 'walk', name: 'Walk With Me', set: 'base', type: 'SCHEME', rarity: 'U', line: '[tile] 3', text: 'They go to tile 3, from wherever they are.', play(t) { t.go(3) } },
  { id: 'again', name: 'Say It Again', set: 'base', type: 'SCHEME', rarity: 'U', repeats: true, line: '[again]', text: 'Your last trick happens again.', play(t) { t.repeat(t.last()) } },
  { id: 'go', name: 'Fine. Go.', set: 'doorstep', type: 'SCHEME', rarity: 'C', quick: true, n: { back: 3 }, line: '[back] {back}', text: 'Quick. {back} back.', play(t) { t.back('back') } },
  { id: 'come', name: 'Come Back, My Friend!', set: 'signatures', type: 'CHARM', rarity: 'S', n: { closer: 4 }, line: '[closer] {closer}', text: '{closer} closer.', play(t) { t.closer('closer') } },
  {
    id: 'doubt', name: 'Really?', set: 'junk', type: 'SCHEME', rarity: 'C', junk: true, line: '[bead]', text: 'Takes a bead. Gone after. Flipped: 2 back.',
    play() {}, flip(t) { t.back(2) },
  },
]

const sameType = (h: Hand): boolean => {
  const [a, b] = h.history.slice(-2)
  return Boolean(a && b && a.types.some((type) => b.types.includes(type)))
}

const customers: CustomerDef[] = [
  {
    id: 'looker', name: 'Miss Just-Looking', day: 0, at: 3, habit: { line: 'Every move: [back] 1', text: 'Every move: 1 back.' }, moves: [back(1, 'Just looking.')],
    soft: { line: 'Bring her home', text: 'Bring her home 2 times.', goal: 2, rule: { home(h) { h.soft() } } },
    gift: {
      line: 'First way out: [stay]', text: 'The first time each customer would walk out, they stop on the doorstep.',
      rule: {
        leave(h) {
          if (h.mem.used) return false
          h.mem.used = true
          h.acts()
          return true
        },
      },
    },
  },
  {
    id: 'phone', name: 'The Man on the Phone', day: 0, at: 1, habit: { line: 'His wife’s orders take turns', text: 'His wife’s orders take turns.' }, moves: [back(3, 'Come home!'), closer(2, 'Fine, buy it!')],
    soft: { line: 'To the doorstep', text: 'Get him to the doorstep once.', goal: 1, rule: { tile(h) { if (h.onDoorstep) h.soft() } } },
    gift: { line: 'At the doorstep: ×1.2', text: 'Whenever a customer reaches the doorstep: ×1.2.', rule: { tile(h) { if (h.onDoorstep) { h.acts(); h.mul(1.2) } } } },
  },
  {
    id: 'half', name: 'Mr. Half-Price', day: 0, habit: { line: 'Your PRICE tricks bring half', text: 'Your PRICE tricks bring half the coins. Every move he walks half the way back to you.' },
    moves: [closer((h) => Math.ceil(h.tile / 2))],
    rule: { coin(_, c) { if (c.types.includes('PRICE')) c.times *= 0.5 } },
    soft: { line: 'Lower the price', text: 'Lower the price yourself once.', goal: 1, rule: { fell(h) { h.soft() } } },
    gift: { line: '[price] brings half as much again', text: 'Your PRICE tricks add half as much again.', rule: { coin(_, c) { if (c.types.includes('PRICE')) c.share += 0.5 } } },
  },
  {
    id: 'contra', name: 'The Contrarian', day: 0, at: 1, habit: { line: 'Every move he changes direction', text: 'After every move he changes direction: closer means back, back means closer.' },
    moves: [{ sign: 'turn', do(h) { h.mem.turned = !h.mem.turned } }],
    rule: { steps(h, s) { if (h.mem.turned && (s.why === 'trick' || s.why === 'rule')) s.dir = s.dir === 1 ? -1 : 1 } },
    soft: { line: 'Home by a PRICE trick', text: 'Bring him home with a PRICE trick.', goal: 1, rule: { home(h, _, types) { if (types.includes('PRICE')) h.soft() } } },
    gift: {
      line: 'First homecoming: one tile farther', text: 'The first homecoming with each customer counts one tile farther.',
      rule: {
        bring(h, b) {
          if (h.mem.used) return
          h.mem.used = true
          h.acts()
          b.farther++
        },
      },
    },
  },
  {
    id: 'napper', name: 'The Napper', day: 0, habit: { line: 'Sleeps twice, then wakes with a jump', text: 'Sleeps through two moves; on the third he wakes with a jump: 4 back.' }, moves: [rest('sleep'), rest('sleep'), back(4, 'WHAT?')],
    soft: { line: 'Hand before he wakes', text: 'Take his hand before he ever wakes.', goal: 1, rule: { hands(h) { if (h.s.string < 3) h.soft() } } },
    gift: { line: 'They sleep through the first move', text: 'Every customer sleeps through their first move.', rule: { move: (h) => h.s.string === 0 } },
  },
  {
    id: 'critic', name: 'The Critic', day: 0, at: 2, habit: { line: 'Same type twice: [back] 2. If not: [closer] 1', text: 'If your last two tricks were the same type: 2 back. If not: 1 closer.' },
    moves: (h) => (sameType(h) ? back(2) : closer(1)),
    soft: {
      line: 'All three on one string', text: 'PRICE, CHARM and SCHEME on one string.', goal: 1,
      rule: { afterTrick(h) { if (new Set(h.onString.flatMap((p) => p.types)).size === 3) h.soft() } },
    },
    gift: {
      line: 'Three types in a row: ×1.2', text: 'Whenever your last three tricks are three different types: ×1.2.',
      rule: { afterTrick(h) { if (new Set(h.history.slice(-3).map((p) => p.types[0])).size === 3) { h.acts(); h.mul(1.2) } } },
    },
  },
  {
    id: 'gambler', name: 'The Gambler', day: 0, at: 2, habit: { line: 'Every move he flips a trick', text: 'Flips the top trick of your pile: PRICE ×1.3, CHARM 2 closer, SCHEME 2 back.' },
    moves: [{
      sign: 'flip',
      do(h) {
        const types = h.flip()
        if (types.includes('PRICE')) h.mul(1.3)
        if (types.includes('CHARM')) h.closer(2)
        if (types.includes('SCHEME')) h.back(2)
      },
    }],
    soft: { line: 'Hold a risky shake', text: 'Hold 2 risky shakes.', goal: 2, rule: { hold(h, p) { if (p.risky) h.soft() } } },
    gift: { line: 'Risky shakes pay 15% more', text: 'Every risky shake pays 15% more.', rule: { pay(_, p) { if (p.risky) p.more += 0.15 } } },
  },
  {
    id: 'auntie', name: 'Auntie Pockets', day: 0, habit: { line: 'Pockets the trick on the left', text: 'Every move she pockets the trick on the left of your hand and takes its steps. When she comes home, everything is back in your hand.' },
    moves: [{
      sign: 'pocket',
      do(h) {
        const [left] = h.hand
        if (!left) return
        h.move(left.uid, 'pocket')
        h.feet(left.uid)
      },
    }],
    rule: { home(h) { for (const uid of [...h.s.pocket]) h.move(uid, 'hand') } },
    soft: { line: 'Let her pocket one', text: 'Let her pocket 3.', goal: 3, rule: { moved(h, did) { if (did) h.soft() } } },
    gift: {
      line: '2 free swallows on every string', text: 'Tricks you swallow for free go into her pocket until the customer is gone, and you may swallow 2 for free on every string.',
      rule: { setup(h) { h.s.freeSwallows = Math.max(2, h.s.freeSwallows) }, swallow(h, card, free) { if (free) h.move(card.uid, 'pocket') } },
    },
  },
  {
    id: 'kid', name: 'The Kid With One Coin', day: 0, noRent: true, habit: { line: 'One coin is all he has', text: 'He has one coin, and that is the price. Every homecoming and every risky shake is worth a favour.' },
    moves: [rest()],
    rule: { setup(h) { h.cap(1) }, home(h) { h.favours(1) }, hold(h, p) { if (p.risky) h.favours(1) } },
    soft: { line: 'Sell to him', text: 'Sell to him.', goal: 1, rule: { sold(h) { h.soft() } } },
    gift: { line: 'Every sale: [favour] 1', text: 'After every sale: 1 favour.', rule: { over(h, result) { if (result.way !== 'lost') h.favours(1) } } },
  },
  {
    id: 'shy', name: 'The Shy One', day: 0, at: 5, habit: { line: 'PRICE tricks push 1 step more', text: 'Starts on the doorstep. PRICE tricks push 1 step more. Every move: 1 closer.' }, moves: [closer(1)],
    rule: { steps(_, s) { if (s.why === 'trick' && s.dir === 1 && s.types.includes('PRICE')) s.n++ } },
    soft: {
      line: 'Never past tile 3 again', text: 'After the first homecoming, never past tile 3 again.', goal: 1,
      rule: { home(h) { if (!h.mem.past) h.soft() }, pass(h, tile) { if (tile > 3 && h.s.all.homes) { h.mem.past = true; h.softTo(0) } } },
    },
    gift: { line: 'They start on tile 2', text: 'Customers start on tile 2.', rule: { setup(h) { h.s.tile = 2 } } },
  },
]

const goods: GoodsDef[] = [
  {
    id: 'backgammon', name: 'Backgammon Set', day: 0, worth: 90, twist: { line: 'Risky shakes roll dice: doubles pay twice', text: 'Every risky shake rolls two dice; doubles pay twice as much.' },
    rule: { hold(h, p) { if (p.risky && h.dice(6) === h.dice(6)) { h.acts(); p.times *= 2 } } },
  },
  {
    id: 'clock', name: 'Clock, Right Twice a Day', day: 1, worth: 90, twist: { line: '[bead] 6 and 12: ×1.2', text: 'Beads 6 and 12 are ×1.2.' },
    rule: { bead(h, n) { if (n === 6 || n === 12) { h.acts(); h.mul(1.2) } } },
  },
]

const ribbons: RibbonDef[] = [
  { id: 'red', name: 'Red', text: 'Quick.', quick: true },
  { id: 'gold', name: 'Gold', text: 'The first time you play it on each customer, it happens one more time.', rule: { times(h, p) { if (!p.flipped && h.first) p.times++ } } },
  { id: 'black', name: 'Black', text: '1 back as well.', play(t) { t.back(1) } },
]

export const everyday: Content = {
  tricks: list(tricks), customers: list(customers), goods: list(goods), ribbons: list(ribbons),
  keepers: list<KeeperDef>([]), seasons: list<SeasonDef>([]),
}

export function list<T extends { id: string }>(defs: T[]): Record<string, T> {
  return Object.fromEntries(defs.map((def) => [def.id, def]))
}
