/**
 * Hands with a shelf and four neighbours: what `tests/day/play.ts` needs to live twenty days in a street
 * where a part has to come from somewhere. How somebody shops is a `Taste`.
 */
import { market } from '../../src/content/stock.ts';
import { findsOn, HOWS } from '../../src/sim/index.ts';
import type { Act, CarId, Game, Grade, KindId, MaterialId, Neighbour, SlotId, Thing, ToolId, Trade, Visit, Wish } from '../../src/sim/index.ts';
import { leftOf, weekOf } from '../../src/sim/day/calendar.ts';
import type { Supplies } from '../day/play.ts';
import { jobOn } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';

export interface Taste {
  /** Which grade is offered to somebody who could pay for this one, or goes in where nobody pays for any: then `pays` is a copy. */
  grade(own: Shop, job: Visit, kind: KindId, pays: Grade): Grade;
  /** What is believed at Rıza's table: one's own hands, unless somebody `trusts` him. */
  trusts?: boolean;
}

/** What everybody wants to have, and what one buys on a Saturday when there isn't enough for it. */
const DREAM: ToolId = 'torque';
const TOOLS: readonly ToolId[] = ['test_lamp', 'feeler', 'timing', 'compression'];
/** Nobody who wants to buy this shop spends more of the tin than this on a tool, or buys two in a week. */
const SHARE = 0.2;

export const tradeIn = ({ game }: Shop): Trade => game.state.trade!;
const kindIn = ({ game }: Shop, slot: SlotId): KindId => game.content.cars['keklik']!.slots[slot]!.kind;
export const onShelf = (own: Shop, kind: KindId, grade?: Grade): Thing | undefined =>
  tradeIn(own).things.find((one) => one.at === 'shelf' && one.kind === kind && (grade === undefined || one.grade === grade));

/** Over, whatever has to be done there, and home. Null if the shutter is down. */
export function visit<T>(own: Shop, to: Neighbour, what: () => T): T | null {
  own.do({ type: 'trade.go', to });
  if (tradeIn(own).out?.to !== to) return null;
  const done = what();
  own.do({ type: 'trade.go', to: null });
  return done;
}

/** By the number, out of the tin or onto the book. */
const buys = (own: Shop, what: Wish): boolean => visit(own, 'nurten', () => {
  const before = own.heard.length;
  own.do({ type: 'trade.buy', what });
  const short = own.heard.slice(before).find((event) => event.type === 'trade.short');
  if (short?.type === 'trade.short' && short.credit) own.do({ type: 'trade.buy', what, book: true });
  return own.heard.slice(before).some(({ type }) => type === 'trade.got' || type === 'trade.stocked' || type === 'trade.tool');
}) ?? false;

/** A used one, if there is one that these hands would take. He has come down three times by then. */
const fromRiza = (own: Shop, kind: KindId, trusts: boolean): boolean => visit(own, 'riza', () => {
  for (const { no } of tradeIn(own).things.filter((one) => one.at === 'riza' && one.kind === kind)) {
    const it = (): Thing => tradeIn(own).things.find((one) => one.no === no)!;
    if (!trusts) {
      const found = HOWS.flatMap((way) => {
        own.do({ type: 'offer.try', thing: no, how: way });
        return findsOn(market, { kind, own: it().own! }, way);
      });
      if (found.includes('damage') || (found.includes('wear') && it().own!.wear > 0.7)) continue;
      for (let n = 0; n < 2; n++) own.do({ type: 'offer.bid', thing: no, price: Math.max(1, Math.round(it().offer!.ask * 0.75)) });
    }
    own.do({ type: 'offer.take', thing: no });
    if (it().at === 'shelf') return true;
  }
  return false;
}) ?? false;

export function supplies({ grade, trusts = false }: Taste): Supplies {
  /** What was fetched for which place. */
  const meant = new Map<string, number>();

  function fetch(own: Shop, slot: SlotId, asked: Grade, car: CarId): boolean {
    const kind = kindIn(own, slot);
    const job = jobOn(own.game, car);
    // Before a price is named, whoever fetches it knows what they will ask for it.
    const billed = job.owed || job.claim === null || [job.claim, ...(job.also ?? [])].some((line) => line?.slot === slot && line.action === 'replace');
    const wants = billed ? asked : grade(own, job, kind, 'copy');
    const got = (): boolean => {
      const one = onShelf(own, kind, wants) ?? onShelf(own, kind);
      if (one !== undefined) meant.set(`${car} ${slot}`, one.no);
      return one !== undefined;
    };
    if (onShelf(own, kind, wants) !== undefined) return got();
    if (wants === 'used' && fromRiza(own, kind, trusts)) return got();
    // Nobody pays for less than what they get, and who has promised a used one gives a new one if there is none.
    const by: readonly Grade[] = wants === 'original' ? ['original', 'copy'] : ['copy'];
    if (by.some((one) => buys(own, { kind, grade: one as 'original' | 'copy' }))) return got();
    return onShelf(own, kind) !== undefined && got();
  }

  return {
    fetch,
    grade: (own, job, slot, pays) => grade(own, job, kindIn(own, slot), pays),
    costs(own, slot, wants) {
      const kind = kindIn(own, slot);
      if (onShelf(own, kind) !== undefined) return 0;
      const { part } = own.game.content.prices!.kinds[kind]!;
      // Whoever has credit is never short of a belt.
      return own.game.state.trade!.book.late ? part[wants === 'used' ? 'copy' : wants] : 0;
    },
    hands(own, car, hands) {
      const dispatch: Game['dispatch'] = (command) => {
        const act = command as Act;
        if (act.type === 'patch.put') {
          for (const one of [act.material, ...(act.tie === undefined ? [] : [act.tie])]) restock(own, one);
        }
        // A poor copy of a belt jumps off on the road, and then it is off.
        if (act.type === 'part.off' && !own.game.state.cars[car]!.parts[act.slot]!.fitted) return;
        if (act.type !== 'part.fit') return hands.dispatch(command);
        const { slot } = act;
        const no = meant.get(`${car} ${slot}`);
        const mine = tradeIn(own).things.find((one) => one.no === no && one.at === 'shelf');
        if (mine === undefined && !fetch(own, slot, 'original', car)) return hands.dispatch({ type: 'part.on', slot, car: 'car', by: 'you' });
        const thing = meant.get(`${car} ${slot}`)!;
        meant.delete(`${car} ${slot}`);
        return hands.dispatch({ type: 'part.fit', slot, thing, car: 'car', by: 'you' });
      };
      return Object.assign(Object.create(hands) as Game, { dispatch });
    },
    evening,
  };
}

/** A roll of something, before the last of it is gone. */
function restock(own: Shop, material: MaterialId): void {
  const { from } = own.game.content.trade!.stock.materials[material]!;
  if ((tradeIn(own).materials[material] ?? 0) > 0 || from === 'house') return;
  if (from === 'nurten') buys(own, { material });
  else visit(own, from, () => own.do({ type: 'trade.buy', what: { material } }));
}

/** The box goes to Rıza, the book is settled, and some of what is left goes into a tool. */
function evening(own: Shop): void {
  const { state, content } = own.game;
  const sells = tradeIn(own).things.filter((one) => one.at === 'box' && content.trade!.table.kinds[one.kind] !== undefined);
  if (sells.length > 1) visit(own, 'riza', () => sells.forEach(({ no }) => own.do({ type: 'offer.sell', thing: no })));
  const { book, tools } = tradeIn(own);
  const { number } = state.days;
  const affords = (id: ToolId): boolean => !tools.includes(id) && content.trade!.tools[id]!.price <= SHARE * (state.money - book.owes);
  const next = affords(DREAM) ? DREAM : leftOf(content.plan!, number) === 0 ? TOOLS.find(affords) : undefined;
  const begins = own.heard.findLastIndex((event) => event.type === 'day.began' && event.number === weekOf(content.plan!, number)[0]);
  const wants = next !== undefined && !own.heard.slice(begins).some((event) => event.type === 'trade.tool' && event.paid > 0);
  if (!wants && (book.owes === 0 || state.money < book.owes + 60)) return;
  visit(own, 'nurten', () => {
    if (book.owes > 0) own.do({ type: 'trade.settle' });
    if (wants) own.do({ type: 'trade.buy', what: { tool: next } });
  });
}

/** Whatever this person can pay for without having to sit down, and that is an original if it can be. */
export const AS_THEY_PAY: Taste = { grade: (_own, _job, _kind, pays) => pays };

export const TASTES = {
  'as they pay': AS_THEY_PAY,
  /** For everybody, whoever it is. */
  'only originals': { grade: () => 'original' },
  'only copies': { grade: (_own, _job, _kind, pays) => (pays === 'used' ? 'used' : 'copy') },
  'used ones, tested': { grade: () => 'used' },
  'used ones, and trusts him': { grade: () => 'used', trusts: true },
} satisfies Record<string, Taste>;
export type TasteName = keyof typeof TASTES;
