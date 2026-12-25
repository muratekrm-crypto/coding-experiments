import type { Refusal } from './commands.ts';
import { meets, type PartDef } from './content.ts';
import { FEEL } from './data/feel.ts';
import { news } from './goals.ts';
import type { Bus } from './state.ts';
import type { World } from './world.ts';

/** Hooks on the garage wall. */
export const HOOKS = 4;

/** One part on the wall. */
export interface Offer {
  part: PartDef;
  hook: number;
  /** Level it has, and the most it can have. null = no end. */
  owned: number;
  levels: number | null;
  price: number;
  /** What was on the tag before you began to haggle. Struck through if it is more than the price. */
  full: number;
  affordable: boolean;
  /** About how many trips until it can be bought. 0 = now, null = no trip yet to go by. */
  trips: number | null;
}

export interface Wall {
  offers: Offer[];
  /** Only its outline is shown: what follows. */
  next: PartDef | null;
}

export const levelsOf = (part: PartDef): number => (part.more ? Infinity : part.price.length);

/** Price of the next level. Beyond the listed ones two digits are enough for a painted tag. */
export function priceOf(part: PartDef, owned: number): number {
  const last = part.price.length - 1;
  if (owned <= last) return part.price[owned]!;
  const x = Math.min(Number.MAX_SAFE_INTEGER, part.price[last]! * Math.pow(part.more ?? 1, owned - last));
  const unit = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) - 1));
  return Math.round(x / unit) * unit;
}

/** Share of the price that is left after so many breaths with a shove in them, and no purchase: 1, 0.9, 0.8 … */
export function haggled(waited: number): number {
  const { after, each, off, least } = FEEL.haggle;
  return Math.max(least, 1 - off * Math.max(0, Math.ceil((waited - after) / each)));
}

/**
 * One more breath of shoving without a new part, or a burst. Only an empty purse softens the mechanic: whoever can pay for something and waits, waits for
 * nothing. So nobody is stuck, and nobody plays better by not buying.
 */
export function haggle(w: World, by = 1): void {
  if (w.state.hooks.some((id) => id !== null && w.state.money >= tagOf(w, w.book.parts.get(id)!))) return;
  const before = haggled(w.state.waited);
  const share = haggled((w.state.waited += by));
  if (share < before) w.emit({ type: 'haggled', share });
}

const HEARD = 'shop.heard';
/**
 * A shove of the player, as the mechanic hears it: one a breath. He gives in to patience and not to noise, or whoever hammers at the door would
 * have everything at half price.
 */
export function heard(w: World, bus: Bus): void {
  const { used } = bus.trip;
  const { bar } = w.state.breath;
  if (used[HEARD] === bar) return;
  used[HEARD] = bar;
  haggle(w);
}

/** What the next level costs today. */
const tagOf = (w: World, part: PartDef): number => Math.max(1, Math.round(priceOf(part, ownedOf(w, part)) * haggled(w.state.waited)));

/** The garage no longer has it. */
const isOver = (w: World, part: PartDef): boolean => part.until !== undefined && meets(w.state, part.until);

const ownedOf = (w: World, part: PartDef): number => w.state.parts[part.id] ?? 0;

/** Everything that could hang on the wall now, the cheapest first. */
function onSale(w: World): PartDef[] {
  const parts = w.acts.flatMap((act) => act.content.parts);
  return parts
    .filter((p) => ownedOf(w, p) < levelsOf(p) && !isOver(w, p) && meets(w.state, p.shown) && (p.needs ?? []).every((id) => (w.state.parts[id] ?? 0) > 0))
    .sort((a, b) => priceOf(a, ownedOf(w, a)) - priceOf(b, ownedOf(w, b)));
}

/** At each stop the garage hangs out the cheapest parts there are. What hangs already keeps its hook. */
export function restock(w: World): void {
  if (w.state.bus.phase === 'recover') {
    const { after, each, pity, drop } = FEEL.haggle;
    const { waited } = w.state;
    haggle(w, Math.min(pity, Math.max(after, waited) + drop * each - waited));
  }
  const wanted = onSale(w).slice(0, HOOKS);
  const { hooks } = w.state;
  for (let i = 0; i < HOOKS; i++) if (!wanted.some((p) => p.id === hooks[i])) hooks[i] = null;
  fillHooks(w, wanted);
}

function fillHooks(w: World, wanted: readonly PartDef[]): void {
  const { hooks } = w.state;
  for (const part of wanted) {
    if (hooks.includes(part.id)) continue;
    const hook = hooks.indexOf(null);
    if (hook < 0) return;
    hooks[hook] = part.id;
    w.emit({ type: 'hung', part: part.id, hook });
  }
}

/** An act begins. Nobody shops for shoehorns with a thousand people waiting: the mechanic bolts on what is left of the old wall, and clears it. */
export function clearWall(w: World): void {
  const { state } = w;
  const parts = w.acts.slice(0, -1).flatMap((act) => act.content.parts).filter((p) => !p.more && ownedOf(w, p) < levelsOf(p));
  for (const part of parts) state.parts[part.id] = levelsOf(part);
  state.hooks.fill(null);
  w.emit({ type: 'gifts', parts: parts.map((p) => p.id) });
}

export function buy(w: World, id: string): Refusal | null {
  const { state } = w;
  const part = w.book.parts.get(id);
  const hook = state.hooks.indexOf(id);
  if (!part || hook < 0) return 'not-on-sale';
  const price = tagOf(w, part);
  if (state.money < price) return 'too-dear';
  state.money -= price;
  state.waited = 0;
  const owned = ownedOf(w, part) + 1;
  state.parts[id] = owned;
  w.touch();
  w.emit({ type: 'bought', part: id, owned, price });
  news(w, 'part', id);
  if (owned >= levelsOf(part)) state.hooks[hook] = null;
  fillHooks(w, onSale(w));
  w.emit({ type: 'save', why: 'purchase' });
  return null;
}

export function wallOf(w: World): Wall {
  const { state } = w;
  const { incomes } = state.stats;
  const income = incomes.reduce((a, b) => a + b, 0) / incomes.length;
  const offers: Offer[] = [];
  state.hooks.forEach((id, hook) => {
    const part = id === null ? undefined : w.book.parts.get(id);
    if (!part) return;
    const owned = ownedOf(w, part);
    const price = tagOf(w, part);
    const short = price - state.money;
    const trips = short <= 0 ? 0 : incomes.length === 0 ? null : Math.ceil(short / income);
    offers.push({ part, hook, owned, levels: part.more ? null : part.price.length, price, full: priceOf(part, owned), affordable: short <= 0, trips });
  });
  const next = w.acts.flatMap((act) => act.content.parts).find((p) => ownedOf(w, p) === 0 && !isOver(w, p) && !state.hooks.includes(p.id));
  return { offers, next: next ?? null };
}
