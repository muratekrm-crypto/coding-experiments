/**
 * Rıza's table: a handful of used parts, a third of them good, a third tired and a third bad, and a
 * doctor for each. He never lies about a part. He praises everything about it except what is wrong with
 * it, and lets anybody take it in their hands. Nobody is told how that works.
 */
import type { KindId } from '../car/types.ts';
import type { Rng } from '../rng.ts';
import { finds, HOWS, judged, storyOf, tryOn, wrongWith } from './feel.ts';
import { enter, gone, seen, thingOf, tradeOf } from './things.ts';
import { TRADE } from './tune.ts';
import type { Here, On, TradeShape } from './inside.ts';
import type { Offer, Own, Thing, Trade, Trait } from './types.ts';

type Content = TradeShape['content'];
type Shape = 'good' | 'tired' | 'bad';

const { riza: R } = TRADE;
const SHAPES: readonly Shape[] = ['good', 'tired', 'bad'];
const within = (roll: Rng, [low, high]: readonly [number, number]): number => roll.range(low, high);

/** What it is like. Only what a hand can find out is ever wrong with something on this table. */
function ownAs(content: Content, kind: KindId, shape: Shape, roll: Rng): Own {
  const about = judged(content, kind);
  const { good } = R;
  const from = R[shape];
  const of = (trait: Trait): number => within(roll, about.includes(trait) ? from[trait] : good[trait]);
  const own: Own = { wear: of('wear'), damage: of('damage'), dirt: of('dirt'), adjust: content.kinds[kind]!.adjust?.right ?? 0 };
  // What doesn't break wears out, and what doesn't show its years breaks.
  if (shape === 'bad' && !about.includes('damage')) own.wear = within(roll, R.spent);
  if (shape === 'tired' && !about.includes('wear')) own.damage = roll.range(0.2, 0.3);
  return own;
}

const worthOf = ({ prices }: Content, kind: KindId): number => prices.kinds[kind]!.part.used;

function offerOf(content: Content, kind: KindId, roll: Rng): Offer {
  const { doctors, lives } = content.trade.table;
  const ask = Math.max(1, Math.round(worthOf(content, kind) * within(roll, R.asks)));
  return { ask, floor: Math.max(1, Math.round(ask * R.floor)), doctor: roll.pick(doctors), life: roll.pick(lives), mornings: 0, tried: [], bids: 0 };
}

/** Another one comes out from under the tarpaulin. */
export function layOut(content: Content, trade: Trade, day: number, roll: Rng, kind: KindId = pickKind(content, trade, roll)): Thing {
  return enter(trade, day, { kind, grade: 'used', at: 'riza', own: ownAs(content, kind, roll.pick(SHAPES), roll), from: 'riza', offer: offerOf(content, kind, roll) });
}

/** What turns up is chance, but not three pumps at once. */
function pickKind({ trade: { table: { kinds } } }: Content, { things }: Trade, roll: Rng): KindId {
  const there = new Set(things.filter(({ at }) => at === 'riza').map(({ kind }) => kind));
  const all = Object.entries(kinds).filter(([kind]) => !there.has(kind));
  let left = roll.next() * all.reduce((sum, [, { often }]) => sum + often, 0);
  return (all.find(([, { often }]) => (left -= often) < 0) ?? all[0]!)[0];
}

/** Every morning. Whatever has lain there for so many nights is mostly gone, and what isn't has had another doctor since. */
export function setTable(game: Here, nights: number): void {
  const { content, state: { clock: { day } } } = game;
  const trade = tradeOf(game);
  const roll = game.rng('riza');
  const { doctors, lives } = content.trade.table;
  for (const thing of trade.things.filter(({ at }) => at === 'riza')) {
    if (!roll.chance(R.stays ** nights)) {
      gone(game, thing, 'away');
      continue;
    }
    const offer = thing.offer!;
    Object.assign(offer, { doctor: roll.pick(doctors.filter((one) => one !== offer.doctor)), life: roll.pick(lives), mornings: offer.mornings + 1, tried: [], bids: 0 });
  }
  while (trade.things.filter(({ at }) => at === 'riza').length < R.lie) layOut(content, trade, day, roll);
}

/** The street has ears. Somebody has been promised a pump, and now and then one turns up. */
export function hearsOf(game: Here, kind: KindId): void {
  const { content, state: { clock: { day } } } = game;
  const trade = tradeOf(game);
  if (content.trade.table.kinds[kind] === undefined || trade.things.some((one) => one.at === 'riza' && one.kind === kind)) return;
  const roll = game.rng('riza');
  if (roll.chance(R.has)) layOut(content, trade, day, roll, kind);
}

function onTable(game: Here, no: number): Thing & { offer: Offer; own: Own } {
  if (tradeOf(game).out?.to !== 'riza') throw new Error('For that you have to be with riza');
  return thingOf(game, no, 'riza') as Thing & { offer: Offer; own: Own };
}

/** You reach for it, and he begins to talk. */
function shows(game: Here, thing: Thing & { offer: Offer; own: Own }): void {
  const { ask, doctor, life, mornings, yours = false } = thing.offer;
  game.emit({ type: 'offer.shown', ask, doctor, life, mornings, yours, ...storyOf(game.content, thing), ...seen(thing) });
}

export function tryIt(game: Here, { thing: no, how }: On<'offer.try'>): void {
  if (!HOWS.includes(how)) throw new Error(`Nobody knows how to '${how}'`);
  const thing = onTable(game, no);
  const { offer } = thing;
  if (offer.tried.length === 0 && offer.bids === 0) shows(game, thing);
  if (!offer.tried.includes(how)) offer.tried.push(how);
  game.emit({ type: 'offer.tried', how, seen: tryOn(game.content, thing, how), minutes: TRADE.tries, ...seen(thing) });
}

/** What is wrong with it, as far as you have found it while he was watching. */
const foundOn = ({ content }: Here, thing: Thing & { offer: Offer; own: Own }): Trait[] =>
  [...new Set(thing.offer.tried.flatMap((how) => finds(content, thing, how)))];

/** He comes down a little, and further once you have both heard it grind. */
export function bid(game: Here, { thing: no, price }: On<'offer.bid'>): void {
  const thing = onTable(game, no);
  const { offer } = thing;
  if (!(price > 0)) throw new Error(`${price} isn't a price`);
  if (offer.tried.length === 0 && offer.bids === 0) shows(game, thing);
  const found = foundOn(game, thing);
  const floor = Math.max(1, Math.round(offer.floor * R.found ** found.length));
  const listens = offer.bids < R.bids;
  offer.bids++;
  const takes = price >= offer.ask || (listens && price >= floor);
  if (takes) offer.ask = Math.min(offer.ask, Math.round(price));
  else if (listens) offer.ask = Math.max(floor, Math.round(offer.ask - R.gives * (offer.ask - floor)));
  game.emit({ type: 'offer.answered', price, ask: offer.ask, takes, bids: offer.bids, found, ...seen(thing) });
}

export function take(game: Here, { thing: no }: On<'offer.take'>): void {
  const thing = onTable(game, no);
  const { state: { money, clock: { day } } } = game;
  const { ask } = thing.offer;
  if (money < ask) return game.emit({ type: 'trade.short', who: 'riza', price: ask, left: money, credit: false });
  const before = tradeOf(game).things.filter((one) => one.from === 'riza' && one.at !== 'riza' && one.kind === thing.kind).length;
  game.send({ type: 'money.move', amount: -ask, what: 'part' });
  delete (thing as Thing).offer;
  Object.assign(thing, { at: 'shelf', from: 'riza', paid: ask, day });
  game.emit({ type: 'trade.got', from: 'riza', paid: ask, book: false, before, errand: false, ...seen(thing) });
}

/** How good a thing is, to somebody who has had thirty years of them in his hands. */
const shapeOf = (own: Own): Shape => {
  const wrong = wrongWith(own);
  return wrong.includes('damage') || own.wear > R.spent[0] ? 'bad' : wrong.includes('wear') ? 'tired' : 'good';
};

/** What he gives for it. He looks at everything, and says nothing about it. */
export function offersFor({ content }: Here, { kind, own }: Thing): number {
  if (content.trade.table.kinds[kind] === undefined) return R.scrap;
  return Math.max(R.scrap, Math.round(worthOf(content, kind) * R.buys[shapeOf(own!)]));
}

/** Tomorrow it lies on his table, and has belonged to a doctor. */
export function sell(game: Here, { thing: no }: On<'offer.sell'>): void {
  if (tradeOf(game).out?.to !== 'riza') throw new Error('For that you have to be with riza');
  const thing = thingOf(game, no, 'shelf', 'box');
  const { content } = game;
  const got = offersFor(game, thing);
  const scrap = content.trade.table.kinds[thing.kind] === undefined;
  const { from } = thing;
  game.send({ type: 'money.move', amount: got, what: 'scrap' });
  game.emit({ type: 'offer.bought', got, scrap, from, ...seen(thing) });
  if (scrap) return gone(game, thing, 'riza');
  Object.assign(thing, { at: 'riza', grade: 'used', car: null, offer: { ...offerOf(content, thing.kind, game.rng('riza')), yours: true } });
}

/** You throw something away. */
export function throwAway(game: Here, { thing: no }: On<'trade.throw'>): void {
  gone(game, thingOf(game, no, 'shelf', 'box'), 'scrap');
}
