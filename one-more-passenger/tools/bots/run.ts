import { Game, play } from '../../src/core/index.ts';
import type { Effect } from '../../src/core/index.ts';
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
  people: number;
  fill: number;
  cram: number;
  streak: number;
  /** Coins: plain fares, the bonus for the squeeze, applause, tips that parts and people bring, and what a burst left. */
  plain: number;
  squeeze: number;
  applause: number;
  tips: number;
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

/** One game from the start to the end of the act. */
export function run(bot: string, seed: number, act = 1, most = 3 * 3600): Run {
  const game = Game.start(seed);
  const { milestones } = game.book.acts[act - 1]!.content;
  const goal = milestones[milestones.length - 1]!.at;
  const log: Run = { bot, seed, act, done: false, seconds: 0, best: 0, milestones: [], trips: [], bought: [], records: [], wall: 0, news: [], refused: 0 };
  let from = 0;
  let [shoves, perfect, dull, streak, choice, fill] = [0, 0, 0, 0, 0, 0];
  let share = 1;
  const within = (): number => {
    // By what the last three trips brought in the time that they took.
    const last = log.trips.slice(-3);
    const coins = last.reduce((n, t) => n + t.coins, 0);
    const minutes = last.length > 0 ? (game.state.time - last[0]!.from) / 60 : 0;
    return game.wall.offers.filter((o) => (o.price - game.state.money) * minutes <= 3 * coins).length;
  };
  const over = (t: Partial<TripLog>): void => {
    log.trips.push({
      from, to: game.state.time, burst: false, saved: false, shoves, perfect, dull, people: 0, fill, cram: 1, streak, plain: 0, squeeze: 0, applause: 0, tips: 0, salvage: 0,
      coins: 0, choice, ...t,
    });
    [shoves, perfect, dull, streak] = [0, 0, 0, 0];
  };
  game.watch((e) => {
    const { time } = game.state;
    if (e.type === 'shoved') {
      fill = game.live().fill;
      if (e.shove.by !== 'you') return;
      shoves++;
      if (e.shove.grade === 'perfect') perfect++;
      if (e.shove.grade === 'dull') dull++;
      streak = Math.max(streak, e.shove.streak);
    } else if (e.type === 'phase' && e.phase === 'board') {
      [from, choice] = [time, within()];
      log.wall = game.wall.offers.length;
    }
    else if (e.type === 'paid') {
      const r = e.receipt;
      over({
        coins: r.total, saved: r.saved, people: r.people, cram: r.cram, plain: r.plain, squeeze: r.total - r.tips - r.plain, applause: r.applause, tips: r.tips - r.applause,
      });
    } else if (e.type === 'burst') over({ burst: true, people: e.people, salvage: e.coins, coins: e.coins });
    else if (e.type === 'haggled') share = e.share;
    else if (e.type === 'bought') {
      log.bought.push({ id: e.part, owned: e.owned, price: e.price, share, at: time, trip: log.trips.length });
      share = 1;
    }
    else if (e.type === 'record') log.records.push({ at: time, people: e.people, trip: log.trips.length });
    else if (e.type === 'milestone') log.milestones.push({ id: e.id, at: time });
    else if (e.type === 'news' && e.what !== 'first') {
      if (e.what !== 'part' || !plain(game.book.parts.get(e.id)!.effects)) log.news.push({ what: e.what, id: e.id, at: time });
    }
  });
  const played = play(game, new Human(bot, BOTS[bot]!, seed), { until: (g) => g.state.best >= goal, most });
  return { ...log, done: played.done, seconds: played.seconds, best: game.state.best, refused: played.refused };
}
