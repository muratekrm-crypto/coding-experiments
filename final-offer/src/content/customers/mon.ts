import { back, closer, customerDef, rest, trickDef } from '../../core/index.ts'
import type { CustomerDef, Hand, Move, Played, TrickType } from '../../core/index.ts'

/** Miss Just-Looking: time itself carries her away. */
const looker: CustomerDef = {
  id: 'looker', name: 'Miss Just-Looking', day: 0, goesWith: ['phone', 'doorstep'], at: 3,
  habit: { line: 'Every move: [back] 1', text: 'She starts on tile 3. Every move: 1 back.' },
  moves: [back(1, 'Just looking.')],
  soft: { line: 'Bring her [home]', text: 'Bring her home 2 times.', goal: 2, rule: { home(h) { h.soft() } } },
  gift: {
    line: 'First way out: [stay]', text: 'The first time each customer would walk out, they stop on the doorstep instead.',
    rule: {
      leave(h) {
        if (h.mem.used) return false
        h.mem.used = true
        h.acts()
        return true
      },
    },
  },
}

/** The Man on the Phone: a string that throws him out, then one that brings him back. */
const phone: CustomerDef = {
  id: 'phone', name: 'The Man on the Phone', day: 0, goesWith: ['looker', 'doorstep'], at: 1,
  habit: { line: 'His wife, in turns: [back] 3, [closer] 2', text: 'He starts on tile 1. His wife’s orders take turns: 3 back, then 2 closer, then 3 back again.' },
  moves: [back(3, 'Come home!'), closer(2, 'Fine, buy it!')],
  soft: { line: 'To the [door]', text: 'Get him to the doorstep once.', goal: 1, rule: { tile(h) { if (h.onDoorstep) h.soft() } } },
  gift: {
    line: 'At the doorstep: ×1.2', text: 'Whenever a customer reaches the doorstep: ×1.2, even if they walk on through the door.',
    rule: {
      tile(h) {
        if (!h.onDoorstep) return
        h.acts()
        h.mul(1.2)
      },
    },
  },
}

/** Mr. Half-Price: coins are thin, but he always comes back, so numbers from the carpet are thick. */
const half: CustomerDef = {
  id: 'half', name: 'Mr. Half-Price', day: 0, goesWith: ['crowd', 'cousin'],
  habit: { line: '[price] brings half. Every move: half way [closer]', text: 'Your PRICE tricks bring half the coins. Every move he walks half the way back to you, rounded up.' },
  moves: (h) => closer(Math.ceil(h.tile / 2), h.tile ? 'Let’s meet half way.' : 'Half of nothing.'),
  rule: { coin(_, c) { if (c.types.includes('PRICE')) c.times *= 0.5 } },
  soft: {
    line: 'Make the price fall', text: 'Lower the price once, with one of your tricks.', goal: 1,
    rule: { fell(h, _from, _to, by) { if (by.startsWith('trick:')) h.soft() } },
  },
  gift: {
    line: '[price]: half as much again', text: 'Your PRICE tricks bring half as many coins again.',
    rule: { coin(_, c) { if (c.types.includes('PRICE')) c.share += 0.5 } },
  },
}

/** The Contrarian: every other string the hand means its opposite. */
const contra: CustomerDef = {
  id: 'contra', name: 'The Contrarian', day: 0, goesWith: ['shy', 'doorstep', 'throwin'], at: 1,
  habit: {
    line: 'Every move [closer] and [back] change places',
    text: 'He starts on tile 1. Every move he turns around: from then on closer takes him back and back brings him closer, until his next move. His pull in a handshake and tricks that send him home or to a tile work as always.',
  },
  moves: (h) => ({
    sign: 'return', say: h.mem.turned ? 'After this, closer is closer again.' : 'After this, closer means back.',
    do(own) { own.mem.turned = !own.mem.turned },
  }),
  rule: { steps(h, s) { if (h.mem.turned && (s.why === 'trick' || s.why === 'rule')) s.dir = s.dir === 1 ? -1 : 1 } },
  soft: {
    line: '[home] by a [price]', text: 'Bring him home with a PRICE trick.', goal: 1,
    rule: { home(h, _, types) { if (types.includes('PRICE')) h.soft() } },
  },
  gift: {
    line: 'First [home]: one [tile] farther', text: 'The first number each customer brings home counts one tile farther: ×2 becomes ×2.5, ×2.5 becomes ×3.',
    rule: {
      bring(h, b) {
        if (h.mem.used || !b.tile || b.nothing) return
        h.mem.used = true
        h.acts()
        b.farther++
      },
    },
  },
}

/** The Napper: all the time in the world, and then none. Whoever stands on tile 1 when he wakes gets the best number for nothing. */
const napper: CustomerDef = {
  id: 'napper', name: 'The Napper', day: 0, goesWith: ['teahouse', 'silence'],
  habit: { line: 'Sleeps through two moves, then [back] 4', text: 'He sleeps through two moves. On the third he wakes with a jump: 4 back. Then he goes back to sleep.' },
  moves: [rest('skip', 'Zzz.'), rest('skip', 'Five more minutes.'), {
    ...back(4, 'WHAT?'),
    do(h) {
      h.mem.awake = true
      h.back(4)
    },
  }],
  rule: { hands(h) { if (!h.mem.awake) h.soft() } },
  soft: { line: '[shake] before he wakes', text: 'Take his hand before he has woken for the first time.', goal: 1 },
  gift: {
    line: 'First move: [skip]', text: 'Every customer sleeps through the move at the end of their first string.',
    rule: { move: (h) => h.s.string === 0 },
  },
}

const sameType = (h: Hand): boolean => {
  const [a, b] = h.history.slice(-2)
  return Boolean(a && b && a.types.some((type) => b.types.includes(type)))
}

/** Three tricks that can be read as three different types; a trick may count as more than one. */
export function threeTypes(played: readonly Played[]): boolean {
  const [a, b, c] = played.slice(-3)
  if (!a || !b || !c) return false
  const differs = (...taken: TrickType[]) => (type: TrickType): boolean => !taken.includes(type)
  return a.types.some((x) => b.types.filter(differs(x)).some((y) => c.types.some(differs(x, y))))
}

/** The Critic: the last two tricks of a string are a decision of their own. */
const critic: CustomerDef = {
  id: 'critic', name: 'The Critic', day: 0, goesWith: ['patter'], at: 2,
  habit: { line: 'Same type twice: [back] 2. If not: [closer] 1', text: 'He starts on tile 2. If the last two tricks you played were the same type, his move is 2 back. If not: 1 closer.' },
  moves: (h) => (sameType(h) ? back(2, 'I have seen this one.') : closer(1, 'Go on.')),
  soft: {
    line: '[price] [charm] [scheme] on one string', text: 'Play a PRICE, a CHARM and a SCHEME trick on one string.', goal: 1,
    rule: { afterTrick(h) { if (new Set(h.onString.flatMap((p) => p.types)).size === 3) h.soft() } },
  },
  gift: {
    line: 'Three types in a row: ×1.2', text: 'Whenever the last three tricks you played on a customer are three different types: ×1.2.',
    rule: {
      afterTrick(h) {
        if (!threeTypes(h.history)) return
        h.acts()
        h.mul(1.2)
      },
    },
  },
}

/** How likely the trick he is going to flip counts as this type. */
function chanceOf(h: Hand, type: TrickType): number {
  const { pile, discard, hand } = h.s
  const share = (uids: readonly number[]): number => uids.filter((uid) => h.typesOf(uid).includes(type)).length
  const draws = h.beadsLeft
  // Every trick until his move draws another one. If the pile lasts, he flips one of these.
  if (pile.length > draws) return share(pile) / pile.length
  // If not, the discard is shuffled first, together with what you will have played by then: nobody knows what, so all of your hand counts a little.
  const plays = hand.length ? Math.min(pile.length + 1, draws) : 0
  const all = discard.length + plays
  return all ? (share(discard) + (plays && (share(hand) * plays) / hand.length)) / all : 0
}

const bet: Move = {
  sign: 'flipped', say: 'Whatever is next!',
  odds: (h) => [
    { sign: 'multiplied', n: 1.3, p: chanceOf(h, 'PRICE') },
    { sign: 'closer', n: 2, p: chanceOf(h, 'CHARM') },
    { sign: 'back', n: 2, p: chanceOf(h, 'SCHEME') },
  ],
  do(h) {
    const types = h.flip()
    if (types.includes('PRICE')) h.mul(1.3)
    if (types.includes('CHARM')) h.closer(2)
    if (types.includes('SCHEME')) h.back(2)
  },
}

/** The Gambler: your deck is his dice, and you know what is in it. */
const gambler: CustomerDef = {
  id: 'gambler', name: 'The Gambler', day: 0, goesWith: ['grip'], at: 2,
  habit: {
    line: 'Flips a trick: [price] ×1.3 [charm] [closer] 2 [scheme] [back] 2',
    text: 'He starts on tile 2. Every move he flips the next trick of your pile. PRICE: ×1.3. CHARM: 2 closer. SCHEME: 2 back. The trick itself does nothing and goes to the discard.',
  },
  moves: [bet],
  soft: { line: 'Hold a risky [shake]', text: 'Hold 2 risky shakes.', goal: 2, rule: { hold(h, p) { if (p.risky) h.soft() } } },
  gift: { line: 'Risky [shake]: 15% more', text: 'Every risky shake pays 15% more.', rule: { pay(_, p) { if (p.risky) p.more += 0.15 } } },
}

/** Auntie Pockets: what lies on the left of your hand is her next move. */
const auntie: CustomerDef = {
  id: 'auntie', name: 'Auntie Pockets', day: 0, goesWith: ['patter', 'silence'],
  habit: {
    line: 'Pockets your left trick and takes its steps',
    text: 'Every move she pockets the trick on the left of your hand, and it works on her: she takes its steps, nothing else in it happens. When she comes home, everything in her pockets is back in your hand (in a handshake: in the pile).',
  },
  moves: (h) => {
    const [left] = h.hand
    return {
      sign: 'swallow', say: left ? `In here, my lamb: ${trickDef(left.id).name}` : 'Nothing for Auntie?',
      do(own) {
        if (!left || !own.move(left.uid, 'pocket')) return
        own.soft()
        own.feet(left.uid)
      },
    }
  },
  rule: { home(h) { for (const uid of [...h.s.pocket]) h.move(uid, h.s.phase === 'shake' ? 'pile' : 'hand') } },
  soft: { line: 'Fill her pockets', text: 'Let her pocket 3 of your tricks.', goal: 3 },
  gift: {
    line: '2 free [swallow] on every string',
    text: 'You may swallow 2 tricks for free on every string. Tricks you swallow for free go into her pocket until the customer is gone.',
    rule: {
      setup(h) { h.s.freeSwallows = Math.max(2, h.s.freeSwallows) },
      swallow(h, card, free) { if (free) h.move(card.uid, 'pocket') },
    },
  },
}

/** The Kid With One Coin: nothing to lose, so for once you may shake until it breaks. */
const kid: CustomerDef = {
  id: 'kid', name: 'The Kid With One Coin', day: 0, noRent: true,
  habit: {
    line: 'One coin. [home]: [favour] 1. Risky [shake]: [favour] 1',
    text: 'He has one coin, and that is the price, whatever you do. The landlord wants no rent from him. Every number he brings home is worth 1 favour, and so is every risky shake that holds.',
  },
  moves: [{ sign: 'coin', n: 1, say: 'I have a coin.', do() {} }],
  rule: {
    setup(h) { h.cap(1) },
    home(h, tile) { if (tile) h.favours(1) },
    hold(h, p) { if (p.risky) h.favours(1) },
  },
  soft: { line: 'Sell to him', text: 'Sell to him.', goal: 1, rule: { sold(h) { h.soft() } } },
  gift: { line: 'Every sale: [favour] 1', text: 'After every sale: 1 favour.', rule: { over(h, result) { if (result.way !== 'lost') h.favours(1) } } },
}

/** As far as he may go. */
const FAR = 3

/** He has kept to this side of the carpet until the hands meet. */
function stayed(h: Hand): void {
  if (h.mem.home && !h.mem.past) h.softTo(2)
}

/** The Shy One: starts with the best number in his hand, and every price frightens him. */
const shy: CustomerDef = {
  id: 'shy', name: 'The Shy One', day: 0, goesWith: ['contra', 'throwin'], at: 5,
  habit: { line: '[price]: [back] 1 more. Every move: [closer] 1', text: 'He starts on the doorstep. PRICE tricks that push him back push 1 step more. Every move: 1 closer.' },
  moves: [closer(1, 'The plant would like to see.')],
  rule: { steps(_, s) { if (s.why === 'trick' && s.dir === 1 && s.types.includes('PRICE')) s.n++ } },
  soft: {
    line: '[home], then never past 3', text: 'Bring him home. From then until you take his hand, he is never past tile 3.', goal: 2,
    rule: {
      home(h) {
        if (h.s.phase !== 'talk' || h.mem.home) return
        h.mem.home = true
        h.soft()
      },
      pass(h, tile) {
        if (tile <= FAR || !h.mem.home || h.s.phase !== 'talk' || h.s.soft.now === h.s.soft.goal) return
        h.mem.past = true
        h.softTo(0)
      },
      hands: stayed,
      sold(h, way) { if (way === 'dizzy') stayed(h) },
    },
  },
  gift: {
    line: 'They start on [tile] 2', text: 'Every customer starts on tile 2, and carries its number.',
    rule: {
      setup(h) {
        h.s.tile = 2
        if (customerDef(h.s.cust).two) h.s.other = 2
      },
    },
  },
}

export const customers: CustomerDef[] = [looker, phone, half, contra, napper, critic, gambler, auntie, kid, shy]
