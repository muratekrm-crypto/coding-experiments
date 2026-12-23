import { Game, play, WHOLE } from '../../src/core/index.ts';
import type { Effect, GameEvent } from '../../src/core/index.ts';
import { Human } from './human.ts';
import { BOTS } from './roster.ts';

export interface TripLog {
  /** The door opened, and the cord was pulled or the bus burst. Seconds of the game. */
  from: number;
  to: number;
  burst: boolean;
  saved: boolean;
  /** By the player's own hand. */
  shoves: number;
  perfect: number;
  dull: number;
  /** Into the dough; pockets that got out; share of the room that was air at the end; how many the conductors shoved in. */
  strokes: number;
  pffts: number;
  air: number;
  crew: number;
  people: number;
  fill: number;
  cram: number;
  streak: number;
  /** Coins: plain fares, the bonus for the squeeze, applause, tips that parts and people bring, and what a burst left. */
  plain: number;
  squeeze: number;
  applause: number;
  tips: number;
  /** The part of the tips that was thrown for pffffts. */
  laughs: number;
  salvage: number;
  coins: number;
  /** Things on the wall that can be bought now or within three minutes, as the door opens. */
  choice: number;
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
  /** New kinds and parts that behave, milestones too. */
  news: { what: string; id: string; at: number }[];
  refused: number;
}

/** Nothing but more room or more money. */
export const plain = (effects: readonly Effect[]): boolean => effects.every((e) => e.type === 'mod' && (e.stat === 'fare' || e.stat === 'room') && e.with === undefined);

/** Before the first one, or before the first of the acts that are asked for. */
export type Start = { save: string } | null;

/** Bots look and act forty times a second. That is still finer than any hand, and a third faster than the picture. */
const STEP = 1 / 40;

/** One game from the start, or from a save, to the end of the act. All times count from the beginning of the act. */
export function run(bot: string, seed: number, act = 1, most = 3 * 3600, start: Start = null): Run {
  const all = runs(bot, seed, act, most, start);
  return all[all.length - 1]!;
}

/** The same game act by act, up to this one. Whoever does not get to the end of one of them has no next one. */
export function runs(bot: string, seed: number, acts: number, most = 3 * 3600, start: Start = null): Run[] {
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
  const log: Run = { bot, seed, act, done: false, seconds: 0, best: 0, milestones: [], trips: [], bought: [], records: [], wall: 0, news: [], refused: 0 };
  const none = { shoves: 0, perfect: 0, dull: 0, strokes: 0, pffts: 0, crew: 0, streak: 0, laughs: 0 };
  let from = 0;
  let count = { ...none };
  let [choice, fill, air, share] = [0, 0, 0, 1];
  const within = (): number => {
    // By what the last three trips brought in the time that they took.
    const last = log.trips.slice(-3);
    const coins = last.reduce((n, t) => n + t.coins, 0);
    const minutes = last.length > 0 ? (now() - last[0]!.from) / 60 : 0;
    return game.wall.offers.filter((o) => (o.price - game.state.money) * minutes <= 3 * coins).length;
  };
  const over = (t: Partial<TripLog>): void => {
    log.trips.push({
      from, to: now(), burst: false, saved: false, people: 0, fill, air, cram: 1, plain: 0, squeeze: 0, applause: 0, tips: 0, salvage: 0, coins: 0, choice, ...count, ...t,
    });
    count = { ...none };
  };
  const note = (e: GameEvent): void => {
    switch (e.type) {
      case 'shoved':
        [fill, air] = [game.live().fill, game.belly?.air ?? 0];
        if (e.shove.by !== 'you') return void count.crew++;
        count.shoves++;
        if (e.shove.grade !== 'good') count[e.shove.grade]++;
        count.streak = Math.max(count.streak, e.shove.streak);
        return;
      case 'phase':
        if (e.phase !== 'board') return;
        [from, choice, count] = [now(), within(), { ...none }];
        log.wall = game.wall.offers.length;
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
      case 'burst':
        count.strokes = game.state.bus.trip.strokes;
        return over({ burst: true, people: e.people, salvage: e.coins, coins: e.coins, laughs: 0 });
      case 'haggled':
        share = e.share;
        return;
      case 'bought':
        log.bought.push({ id: e.part, owned: e.owned, price: e.price, share, at: now(), trip: log.trips.length });
        share = 1;
        return;
      case 'record':
        return void log.records.push({ at: now(), people: e.people, trip: log.trips.length });
      case 'milestone':
        return void log.milestones.push({ id: e.id, at: now() });
      case 'news':
        if (e.what === 'first' || e.what === 'done') return;
        if (e.what !== 'part' || !plain(game.book.parts.get(e.id)!.effects)) log.news.push({ what: e.what, id: e.id, at: now() });
    }
  };
  return { run: log, off: game.watch(note) };
}
