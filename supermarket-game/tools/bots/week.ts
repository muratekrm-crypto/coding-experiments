/** Days played by one of the three in Node: what happened on each of them, and what that says about the game. */
import { products } from '../../src/data/index';
import type { ProductId } from '../../src/data/types';
import { daySheet } from '../../src/sim/state/daysheet';
import { forecastSunday, weeklyRent } from '../../src/sim/state/money';
import { shelvesOf } from '../../src/sim/look/shelves';
import { smallChanges } from '../../src/sim/systems/changes';
import type { Sim, SimEvent } from '../../src/sim/types';
import { audit } from '../../src/test/audit';
import { startPreset } from '../../src/test/presets';
import { STEP } from './body';
import { characters, type Character, type CharacterId } from './characters';
import { createKeeper, type Keeper } from './keeper';
import { offersOf, type Offer } from './offers';
import type { Run } from './verdicts';

export interface DayRecord {
  day: number;
  customers: number;
  buyers: number;
  /** Cents. */
  takings: number;
  goods: number;
  costs: number;
  invested: number;
  profit: number;
  cash: number;
  /** Cash that the forecast sees left on Sunday, as the player reads it in the evening. */
  forecast: number;
  /** Products that somebody wanted while they stood nowhere: sold out in the course of the day. */
  stockouts: number;
  looks: number;
  /** Products on the shelves, and the good name. */
  range: number;
  name: number;
  /** What was new. */
  unlocks: string[];
  goal: string | null;
  goalCents: number | null;
  /** Cash that is not needed for the bills until Sunday. */
  free: number;
  /** Of real time: before the shop opened, while it was open, and after it. */
  minutes: { morning: number; open: number; evening: number };
  metres: number;
  /** People who left without having paid for anything. */
  lost: number;
  /** Cash when the last one had gone, before anything was ordered or bought; and what of it is not needed for the rent. */
  closing: number;
  freeAtClosing: number;
  /** Things on people's lists, and those they went without, by the reason the game gives; `turned_away` counts people who did not even get in. */
  wanted: number;
  missed: Record<string, number>;
  /** Everything on sale that evening: tools/bots/offers.ts. */
  offers: Offer[];
  /** What the day sheet can say about things that were moved, priced, lit or paired. */
  changes: ChangesTold;
  quiet: Quiet;
}

/** How long there was nobody. Seconds of real time, hours of the clock. */
export interface Quiet {
  /** From the sign to the first who comes through the door; null if nobody came. */
  bell: number | null;
  /** Nobody inside while the shop was open: all together; and the longest between the first bell and the last guest, with the hour at which it began. */
  empty: number;
  longest: number;
  from: number;
  /** The longest with nobody at any counter, between the same two. */
  counter: number;
  /** The same from the closing hour on, until the last one is gone. */
  late: number;
  /** The hour at which the last guest came in, and how many were inside at most. */
  last: number;
  most: number;
}

/** Changes by what people did after them: looked or bought more, only fewer, the same, or too few came to tell. */
export type ChangesTold = Record<'more' | 'fewer' | 'same' | 'early', number>;

/** Real seconds after which a day that does not end is taken for a dead end. */
const LONGEST = 3600;

export interface Watch {
  /** After every step, before the events of it are taken. */
  each?: (events: readonly SimEvent[]) => void;
  /** Time goes on in the evening, too, as in the page. It changes nothing but the number of ticks. */
  alwaysTicks?: boolean;
}

/** Watches who is inside, tick by tick, while the shop is open. */
function watchQuiet({ state }: Sim): { quiet: Quiet; tick(events: readonly SimEvent[]): void } {
  const quiet: Quiet = { bell: null, empty: 0, longest: 0, from: 0, counter: 0, late: 0, last: 0, most: 0 };
  let [open, alone, idle, late, since] = [0, 0, 0, 0, 0];
  return {
    quiet,
    tick(events) {
      const { clock, bodies, tills } = state;
      if (clock.phase !== 'open' && clock.phase !== 'closing') return;
      open += STEP;
      const inside = Object.values(bodies).filter(({ role }) => role === 'shopper').length;
      quiet.most = Math.max(quiet.most, inside);
      // What comes after the last guest is the evening of the player, and no gap: it counts only once somebody comes in again.
      if (events.some(({ type }) => type === 'shopper.entered')) {
        quiet.bell ??= Math.round(open * 10) / 10;
        quiet.last = clock.time / 3600;
        if (alone > quiet.longest) [quiet.longest, quiet.from] = [alone, since];
        [alone, since] = [0, 0];
      }
      if (inside === 0 && clock.phase === 'open') {
        quiet.empty += STEP;
        if (quiet.bell !== null) {
          if (alone === 0) since = clock.time / 3600;
          alone += STEP;
        }
      }
      if (Object.values(tills).some(({ visits }) => visits.length > 0)) {
        if (quiet.bell !== null) quiet.counter = Math.max(quiet.counter, idle);
        [idle, late] = [0, 0];
        return;
      }
      if (quiet.bell !== null) idle += STEP;
      if (clock.phase === 'closing' && inside > 0) late += STEP;
      quiet.late = Math.max(quiet.late, Math.round(late * 10) / 10);
    },
  };
}

/** Plays one day. Throws nothing: a day that does not end is told by `ends`. */
export function playDay(sim: Sim, keeper: Keeper, { each, alwaysTicks = false }: Watch = {}): { record: DayRecord; ends: boolean; events: Record<string, number> } {
  const { state } = sim;
  const { day } = state.clock;
  const { body } = keeper;
  const events: Record<string, number> = {};
  const unlocks: string[] = [];
  const minutes = { morning: 0, open: 0, evening: 0 };
  const [start, from] = [body.spent, body.metres];
  const known = new Set(Object.values(state.shop.furniture).map(({ kind }) => kind as string));
  let [lost, wanted] = [0, 0];
  const missed: Record<string, number> = {};
  let evening: { closing: number; freeAtClosing: number; offers: Offer[] } | null = null;
  let sheet = daySheet(state, day);
  let forecast = 0;
  const hear = (event: SimEvent) => {
    events[event.type] = (events[event.type] ?? 0) + 1;
    if (event.type === 'line.offered') unlocks.push(`offer ${event.line}`);
    if (event.type === 'line.opened') unlocks.push(`line ${event.line}`);
    if (event.type === 'room.bought') unlocks.push(`room ${event.room}`);
    if (event.type === 'furniture.bought' && !known.has(event.kind)) {
      known.add(event.kind);
      unlocks.push(`first ${event.kind}`);
    }
    if (event.type === 'shopper.turnedAway') missed.turned_away = (missed.turned_away ?? 0) + 1;
    if (event.type === 'shopper.left') {
      if (event.cents === 0) lost++;
      wanted += event.needs;
      for (const { why } of event.without) missed[why] = (missed[why] ?? 0) + 1;
    }
  };

  const { quiet, tick: watch } = watchQuiet(sim);
  const job = keeper.day();
  let ends = true;
  const gone = new Set<ProductId>();
  while (state.clock.day === day) {
    const { phase } = state.clock;
    if (phase === 'evening') evening ??= { closing: state.money.cash, freeAtClosing: state.money.cash - weeklyRent(state), offers: offersOf(sim) };
    const step = job.next();
    if (step.done && state.clock.day === day) {
      ends = false;
      break;
    }
    const isTrading = phase === 'open' || phase === 'closing';
    if (isTrading) minutes.open += STEP;
    else if (phase === 'morning') minutes.morning += STEP;
    else minutes.evening += STEP;
    // After the shop closes the clock stands, and nobody is about. Before it opens somebody may wait outside.
    if (phase !== 'evening' || alwaysTicks) sim.tick();
    if (isTrading) {
      if (state.tick % 50 === 0) for (const product of goneFrom(sim)) gone.add(product);
    }
    const told = sim.drain();
    told.forEach(hear);
    watch(told);
    each?.(told);
    if (phase === 'evening' && state.clock.day === day) {
      sheet = daySheet(state, day);
      forecast = forecastSunday(state).left;
    }
    if (body.spent - start > LONGEST) {
      ends = false;
      break;
    }
  }
  for (const event of sim.drain()) hear(event);
  // The evening belongs to the next book; what was bought in it is told with this day all the same.
  const cents = (sum: readonly { cents: number }[] | undefined) => (sum ?? []).reduce((total, line) => total + line.cents, 0);
  const seen = state.stats.days.findLast((stats) => stats.day === day);
  return {
    ends, events,
    record: {
      day, customers: sheet?.visitors ?? 0, buyers: sheet?.buyers ?? 0, takings: sheet?.takings ?? 0, goods: sheet?.spentOnGoods ?? 0, costs: cents(sheet?.costs),
      invested: sheet?.invested ?? 0, profit: sheet?.profit ?? 0, cash: state.money.cash, forecast, stockouts: gone.size,
      looks: Object.values(seen?.products ?? {}).reduce((sum, { looks }) => sum + looks, 0),
      range: new Set(shelvesOf(sim).all.map(({ place }) => state.shop.furniture[place.piece]?.slots[place.level]?.[place.index]).flatMap((slot) => (slot && slot.count > 0 ? [slot.product] : []))).size,
      name: Math.round(state.town.reputation), unlocks, goal: keeper.goal?.what ?? null, goalCents: keeper.goal?.cents ?? null, free: state.money.cash - weeklyRent(state),
      minutes: { morning: minutes.morning / 60, open: minutes.open / 60, evening: minutes.evening / 60 }, metres: Math.round(body.metres - from), lost, wanted, missed,
      closing: evening?.closing ?? state.money.cash, freeAtClosing: evening?.freeAtClosing ?? 0, offers: evening?.offers ?? [], changes: changesTold(sim, day), quiet,
    },
  };
}

/** Goods that are new in the shop do not count: there is nothing to compare them with. */
function changesTold({ state }: Sim, day: number): ChangesTold {
  const told: ChangesTold = { more: 0, fewer: 0, same: 0, early: 0 };
  for (const { from, looks, sold } of smallChanges(state, day)) {
    if (from === null) continue;
    const isOneOf = (effect: 'more' | 'fewer' | 'same') => looks === effect || sold === effect;
    told[isOneOf('more') ? 'more' : isOneOf('fewer') ? 'fewer' : isOneOf('same') ? 'same' : 'early']++;
  }
  return told;
}

/** Products of our lines that were here once and stand on no shelf now. */
function goneFrom({ state }: Sim): ProductId[] {
  const there = new Set<ProductId>();
  for (const { slots } of Object.values(state.shop.furniture)) for (const level of slots) for (const { product, count } of level) if (product && count > 0) there.add(product);
  return products.all.filter(({ id }) => (state.stats.ever[id]?.arrived ?? 0) + (state.stats.ever[id]?.sold ?? 0) > 0 && !there.has(id)).map(({ id }) => id);
}

export function hire(sim: Sim, who: CharacterId, seed: number, changes: Partial<Character> = {}): Keeper {
  return createKeeper(sim, { ...characters[who], ...changes }, seed);
}

/** A whole run, from the first morning. `more` changes the character or the start: a poor bot, a mark-up. */
export function play({ who, seed, days, cash, markup, preset = 'day1' }: Trial): { run: Run; sim: Sim } {
  const sim = startPreset(preset, { seed, ...(cash === undefined ? {} : { cash }) });
  const keeper = hire(sim, who, seed, markup === undefined ? {} : { markup });
  const run: Run = { who, seed, days: [], stuckOn: null, refused: keeper.body.refused, lostWays: keeper.body.lost, wrong: [] };
  for (let i = 0; i < days && run.stuckOn === null; i++) {
    const { record, ends } = playDay(sim, keeper);
    run.days.push(record);
    if (!ends) {
      run.stuckOn = record.day;
      run.stuckState = JSON.stringify(sim.state);
    }
  }
  run.wrong = audit(sim);
  return { run, sim };
}

export interface Trial {
  who: CharacterId;
  seed: number;
  days: number;
  /** Cents to begin with. */
  cash?: number;
  /** Percent on top of the fair price. */
  markup?: number;
  preset?: string;
}
