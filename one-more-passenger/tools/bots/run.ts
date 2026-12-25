import { readFileSync } from 'node:fs';
import { Game, play, TRICK, WHOLE } from '../../src/core/index.ts';
import type { Effect, GameEvent } from '../../src/core/index.ts';
import type { Moment } from './evening.ts';
import { Human } from './human.ts';
import { BOTS } from './roster.ts';

// The bots play what is to come. `--plain` leaves the tricks of Act III out.
TRICK.on = !process.argv.includes('--plain');

export interface TripLog {
  /** The door opened, and the cord was pulled or the bus burst. Seconds of the game. */
  from: number;
  to: number;
  burst: boolean;
  saved: boolean;
  /** By the player's own hand, wherever they were. */
  shoves: number;
  perfect: number;
  dull: number;
  /** Into the dough; pockets that got out; share of the room that was air at the end; how many the conductors shoved in. */
  strokes: number;
  pffts: number;
  air: number;
  crew: number;
  /** Act III: how often they went in, for how many seconds in all, and their shoves in there; loads of their own that became parcels, and those of apprentices; bursts in there. */
  dives: number;
  inside: number;
  inner: number;
  loads: number;
  helped: number;
  pops: number;
  /** Parcels lifted to the roof, and those that slid off; loads that were folded twice; and parcels that ticked: how many got away in time, and how many rang. */
  lifts: number;
  slides: number;
  doubles: number;
  express: number;
  rings: number;
  /** Act IV: giants, or parts of them, that were folded; how often the apprentices called; and how many were outside again after the burst. */
  giants: number;
  jams: number;
  lost: number;
  people: number;
  fill: number;
  cram: number;
  streak: number;
  /** Coins: plain fares, the bonus for the squeeze, applause, tips that parts and people bring, and what a burst left. */
  plain: number;
  squeeze: number;
  applause: number;
  tips: number;
  /** The part of the tips that was thrown for pffffts; and what the loads in there have paid at once. */
  laughs: number;
  atOnce: number;
  salvage: number;
  coins: number;
  /** Things on the wall that can be bought now or within three minutes, as the door opens. */
  choice: number;
  /** Hooks on the wall with something on them, as the door opens. */
  hooks: number;
}

export interface Run {
  bot: string;
  seed: number;
  act: number;
  done: boolean;
  seconds: number;
  best: number;
  milestones: { id: string; at: number }[];
  trips: TripLog[];
  bought: { id: string; owned: number; price: number; /** Share of the full price that was left after haggling. */ share: number; at: number; trip: number }[];
  /** The most people aboard so far, each time that it grew: the number that the player watches. */
  records: { at: number; people: number; trip: number }[];
  /** Things on the wall as the door opens for the last time. */
  wall: number;
  /** Every load that they have packed in there themselves: seconds from the open door to the cord, shoves, and how tight it was. */
  packed: { seconds: number; shoves: number; cram: number }[];
  /** New kinds and parts that behave, milestones too. */
  news: { what: string; id: string; at: number }[];
  /** Act IV: when they came to each district. */
  districts: { id: string; at: number }[];
  /** All that is new, all purchases and all stamps, for `--all`. */
  moments: Moment[];
  refused: number;
}

/** Nothing but more room or more money. */
export const plain = (effects: readonly Effect[]): boolean => effects.every((e) => e.type === 'space' || e.type === 'bite' || (e.type === 'mod' && (e.stat === 'fare' || e.stat === 'room') && e.with === undefined));

/** Before the first one, or before the first of the acts that are asked for. */
export type Start = { save: string } | null;

/** Evenings that got as far as the beginning of an act, all by the average player: `report.mjs --evenings` plays them anew. After a change of prices they are not true any more. */
export const EVENINGS = 3;
export const eveningFile = (act: number, seed: number): string => `tools/bots/evenings/act${act}-${((seed - 1) % EVENINGS) + 1}.txt`;
export const evening = (act: number, seed: number): Start => (act > 1 ? { save: readFileSync(eveningFile(act, seed), 'utf8') } : null);

/** Bots look and act forty times a second. That is still finer than any hand, and a third faster than the picture. */
const STEP = 1 / 40;

/** One game from the start, or from a save, to the end of the act. All times count from the beginning of the act. */
export function run(bot: string, seed: number, act = 1, most = 3 * 3600, start: Start = null): Run {
  const all = runs(bot, seed, act, most, start);
  return all[all.length - 1]!;
}

/** The same game act by act, up to this one. Whoever does not get to the end of one of them has no next one. */
export function runs(bot: string, seed: number, acts: number, most = 3 * 3600, start: Start = null, keep?: (act: number, save: string) => void): Run[] {
  const game = start ? loaded(start.save) : Game.start(seed, WHOLE);
  // Somebody else's evening: with other dice from here on.
  if (start) game.tamper((s) => (s.rng = [s.rng[0] ^ seed, s.rng[1], s.rng[2], s.rng[3]].map((x) => x >>> 0) as typeof s.rng));
  const hands = new Human(bot, BOTS[bot]!, seed);
  const list: Run[] = [];
  const first = game.book.acts.findIndex((a) => a.content.milestones.at(-1)!.at > game.state.best) + 1;
  for (let act = first; act <= acts; act++) {
    const log = follow(game, bot, seed, act);
    const goal = game.book.acts[act - 1]!.content.milestones.at(-1)!.at;
    const played = play(game, hands, { until: (g) => g.state.best >= goal, most, dt: STEP });
    log.off();
    list.push({ ...log.run, done: played.done, seconds: played.seconds, best: game.state.best, refused: played.refused });
    if (!played.done) break;
    keep?.(act + 1, game.save());
  }
  return list;
}

function loaded(save: string): Game {
  const read = Game.load(save, WHOLE);
  if (!read.ok) throw new Error(`${read.why}: ${read.detail}`);
  return read.game;
}

/** Writes down what happens from now on. */
function follow(game: Game, bot: string, seed: number, act: number): { run: Run; off: () => void } {
  const begin = game.state.time;
  const now = (): number => game.state.time - begin;
  const log: Run = { bot, seed, act, done: false, seconds: 0, best: 0, milestones: [], trips: [], bought: [], records: [], wall: 0, packed: [], news: [], districts: [], moments: [], refused: 0 };
  const none = { shoves: 0, perfect: 0, dull: 0, strokes: 0, pffts: 0, crew: 0, dives: 0, inside: 0, inner: 0, loads: 0, helped: 0, pops: 0, lifts: 0, slides: 0, doubles: 0, express: 0, rings: 0, giants: 0, jams: 0, lost: 0, streak: 0, laughs: 0, atOnce: 0 };
  let from = 0;
  let count = { ...none };
  let [choice, hooks, fill, air, share] = [0, 0, 0, 0, 1];
  let down: number | null = null;
  let door: { at: number; shoves: number }[] = [];
  const within = (): number => {
    // By what the last three trips brought in the time that they took.
    const last = log.trips.slice(-3);
    const coins = last.reduce((n, t) => n + t.coins, 0);
    const minutes = last.length > 0 ? (now() - last[0]!.from) / 60 : 0;
    return game.wall.offers.filter((o) => (o.price - game.state.money) * minutes <= 3 * coins).length;
  };
  const over = (t: Partial<TripLog>): void => {
    if (down !== null) [count.inside, down] = [count.inside + now() - down, now()];
    log.trips.push({
      from, to: now(), burst: false, saved: false, people: 0, fill, air, cram: 1, plain: 0, squeeze: 0, applause: 0, tips: 0, salvage: 0, choice, hooks, ...count, ...t, coins: (t.coins ?? 0) + count.atOnce,
    });
    count = { ...none };
  };
  const moment = (what: Moment['what'], id: string): void => void log.moments.push({ at: now(), what, id, people: game.state.best });
  const note = (e: GameEvent): void => {
    switch (e.type) {
      case 'shoved':
        if (e.level === 0) [fill, air] = [game.live(game.state.bus).fill, game.belly?.air ?? 0];
        if (e.shove.by !== 'you') return void (count.crew += e.level === 0 ? 1 : 0);
        count.shoves++;
        if (e.level > 0) count.inner++;
        if (door[e.level]) door[e.level]!.shoves++;
        if (e.shove.grade !== 'good') count[e.shove.grade]++;
        count.streak = Math.max(count.streak, e.shove.streak);
        return;
      case 'phase':
        if (e.phase !== 'board') return;
        if (e.level > 0) return void (door[e.level] = { at: now(), shoves: 0 });
        [from, choice, hooks, count] = [now(), within(), game.wall.offers.length, { ...none }];
        log.wall = hooks;
        return;
      case 'pfft':
        count.pffts++;
        count.laughs += e.coins;
        return;
      case 'paid': {
        const r = e.receipt;
        count.strokes = game.state.bus.trip.strokes;
        return over({
          coins: r.total, saved: r.saved, people: r.people, cram: r.cram, plain: r.plain, squeeze: r.total - r.tips - r.plain, applause: r.applause, tips: r.tips - r.applause,
        });
      }
      case 'dived':
        if (e.from === 0) [count.dives, down] = [count.dives + 1, now()];
        if (e.to === 0 && down !== null) [count.inside, down] = [count.inside + now() - down, null];
        return;
      case 'folding': {
        count.atOnce += e.receipt.tips;
        if (e.by !== 'you') return void count.helped++;
        count.loads++;
        // A door that was open before the act began has not been watched.
        const since = door[e.level];
        if (since) log.packed.push({ seconds: now() - since.at, shoves: since.shoves, cram: e.receipt.cram });
        return;
      }
      case 'folded':
        count.atOnce += e.coins;
        count.doubles += +e.twice;
        return;
      case 'hoisted':
        return void count.lifts++;
      case 'slid':
        return void count.slides++;
      case 'rings':
        return void count.rings++;
      case 'express':
        return void count.express++;
      case 'burst':
        if (e.level > 0) return void count.pops++;
        count.strokes = game.state.bus.trip.strokes;
        return over({ burst: true, people: e.people, salvage: e.coins, coins: e.coins, laughs: 0 });
      case 'swallowed':
        count.giants++;
        count.atOnce += e.coins;
        return;
      case 'jam':
        return void count.jams++;
      case 'spatOut':
        return void (count.lost += e.people - e.back);
      case 'district':
        return void log.districts.push({ id: e.district, at: now() });
      case 'haggled':
        share = e.share;
        return;
      case 'bought':
        moment('buy', e.part);
        log.bought.push({ id: e.part, owned: e.owned, price: e.price, share, at: now(), trip: log.trips.length });
        share = 1;
        return;
      case 'record':
        return void log.records.push({ at: now(), people: e.people, trip: log.trips.length });
      case 'milestone':
        return void log.milestones.push({ id: e.id, at: now() });
      case 'stamp':
        return moment('stamp', e.id);
      case 'news':
        // One more ferry is not news, and an empty district is the end of some.
        if (!['done', 'giant', 'emptied'].includes(e.what)) moment('news', `${e.what} ${e.id}`);
        if (['first', 'done', 'giant', 'emptied'].includes(e.what)) return;
        if (e.what !== 'part' || !plain(game.book.parts.get(e.id)!.effects)) log.news.push({ what: e.what, id: e.id, at: now() });
    }
  };
  return { run: log, off: game.watch(note) };
}
