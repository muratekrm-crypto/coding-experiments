/** Days that are played in Node and shown in the page: every command with its tick, and the moments worth a picture. */
import * as exact from '../../src/shared/exact';
import type { Command, CommandResult, ReasonCode, Sim, SimEvent } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { servedAt } from '../../src/sim/state/tills';
import type { CharacterId } from './characters';
import { listenToDot, type Said } from './notes';
import { hire, playDay, type DayRecord } from './week';

/** What a day has to have in it, in the order in which it usually happens. Pictures are named after them. */
export const MOMENTS = ['unpack', 'stock', 'price', 'open', 'browse', 'cash', 'card', 'refill', 'close', 'order', 'sleep', 'delivery'] as const;
export type Moment = (typeof MOMENTS)[number];

/** Ticks to go back for things that are done with the hands, so that one sees them being done. */
const RUN_UP: Partial<Record<Moment, number>> = { unpack: 3, stock: 3, price: 2, refill: 3 };

export interface Film {
  game: { preset: string; seed: number };
  /** With the reason if the shop said no: a bot, like a player, tries things that do not work. */
  commands: [tick: number, command: Command, refused?: ReasonCode][];
  /** The state a moment before, as text, and the number of the next command from there; `tick` is when it happens. */
  moments: { name: Moment; day: number; hour: number; at: number; tick: number; state: string }[];
  days: DayRecord[];
  /** The notes of Dot that stood there while the shop was open. */
  notes: Said[];
  /** The tick at which it begins. */
  start: number;
  /** The states at any ticks, once everything is done that is done in them. */
  worldsAfter(ticks: readonly number[]): string[];
  /** Tick and state at the end, and after another minute of the open shop, for whoever goes on from a saved game. */
  end: { tick: number; state: string };
  later: { ticks: number; state: string };
  problems: string[];
}

export function film({ who = 'average', seed = 3, preset = 'day1', days = 1 }: { who?: CharacterId; seed?: number; preset?: string; days?: number } = {}): Film {
  const recorded = startPreset(preset, { seed }, { record: true });
  const { recording } = recorded;
  if (!recording) throw new Error('Nothing is recorded');
  /** By the number of the command. */
  const refusals = new Map<number, ReasonCode>();
  const sim: Sim = {
    ...recorded,
    do(command) {
      const result: CommandResult = recorded.do(command as Command);
      if (!result.ok) refusals.set(recording.commands.length - 1, result.reason);
      return result as never;
    },
  };
  const before = recording.commands.length;
  const start = sim.state.tick;
  const keeper = hire(sim, who, seed, { writes: 3, leaves: 2 });
  const seen: { name: Moment; day: number; hour: number; tick: number }[] = [];
  const problems: string[] = [];
  const records: DayRecord[] = [];

  const dot = listenToDot(sim);
  const mark = (name: Moment) => {
    const { clock, tick } = sim.state;
    if (!seen.some((moment) => moment.name === name)) seen.push({ name, day: clock.day, hour: clock.time / 3600, tick });
  };
  const each = (events: readonly SimEvent[]) => {
    dot.hear(events);
    const { phase, day, time } = sim.state.clock;
    const isTrading = phase === 'open' || phase === 'closing';
    for (const { type } of events) {
      if (type === 'carton.opened') mark('unpack');
      if (type === 'slot.poured') mark(isTrading ? 'refill' : 'stock');
      if (type === 'price.changed') mark('price');
      if (type === 'order.sent') mark('order');
    }
    if (phase === 'open' && time > 8.2 * 3600) mark('open');
    if (phase === 'evening') mark('close');
    if (isTrading && Object.values(sim.state.shoppers).filter(({ doing }) => doing !== 'comes' && doing !== 'leaves').length >= 2) mark('browse');
    if (phase === 'evening' && seen.some(({ name }) => name === 'close') && exact.length(sim.state.player.x - 0.6, sim.state.player.z + 8) < 0.3) mark('sleep');
    const stage = Object.values(sim.state.tills).map((till) => servedAt(till)?.stage)[0];
    if (stage === 'cash') mark('cash');
    if (stage === 'laid') mark('card');
    if (phase === 'morning' && seen.some(({ name, day: on }) => name === 'sleep' && on < day) && Object.values(sim.state.shop.cartons).some(({ at }) => at.where === 'pavement')) mark('delivery');
  };

  for (let i = 0; i < days; i++) {
    const { record, ends } = playDay(sim, keeper, { each, alwaysTicks: true });
    records.push(record);
    if (!ends) {
      problems.push(`Day ${record.day} does not end`);
      break;
    }
  }
  // The next morning: what was ordered has come.
  each([]);
  const commands = recording.commands.slice(before).map(([tick, command], i): Film['commands'][number] => {
    const refused = refusals.get(before + i);
    return refused ? [tick, command, refused] : [tick, command];
  });
  const end = { tick: sim.state.tick, state: JSON.stringify(sim.state) };
  sim.do({ type: 'shop.open' });
  for (let i = 0; i < 600; i++) sim.tick();
  const states = statesAt({ preset, seed }, commands, seen.map(({ name, tick }) => Math.max(0, tick - (RUN_UP[name] ?? 0))));
  const moments = seen.map((moment, i) => ({ ...moment, ...(states[i] as Still) }));
  return { game: { preset, seed }, commands, moments, days: records, notes: dot.said, start, worldsAfter: (ticks) => statesAt({ preset, seed }, commands, ticks, true).map(({ state }) => state), end, later: { ticks: 600, state: JSON.stringify(sim.state) }, problems };
}

export interface Still {
  state: string;
  /** Number of the first command from here on. */
  at: number;
}

/** Plays the commands once more and takes the state at each of these ticks, before anything is done in them, or after it. */
export function statesAt({ preset, seed }: Film['game'], commands: Film['commands'], ticks: readonly number[], isAfter = false): Still[] {
  const sim = startPreset(preset, { seed });
  const stills = new Map<number, Still>();
  let next = 0;
  const catchUp = () => {
    for (; next < commands.length && (commands[next] as Film['commands'][number])[0] <= sim.state.tick; next++) sim.do((commands[next] as Film['commands'][number])[1]);
  };
  for (const tick of [...new Set(ticks)].toSorted((a, b) => a - b)) {
    while (sim.state.tick < tick) {
      catchUp();
      sim.tick();
    }
    if (isAfter) catchUp();
    stills.set(tick, { state: JSON.stringify(sim.state), at: next });
  }
  return ticks.map((tick) => stills.get(tick) as Still);
}
