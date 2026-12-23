import { heads, room } from './crowd.ts';
import { BASE, FEEL } from './data/feel.ts';
import type { InForce } from './effects.ts';
import { Tally, type Sheet } from './sheet.ts';
import type { Bus } from './state.ts';
import { pressure } from './strain.ts';
import type { World } from './world.ts';

/** What follows from the state of a bus. Worked out anew after `w.touch(bus)`, never saved. */
export interface Live {
  sheet: Sheet;
  openings: readonly string[];
  /** Everybody aboard, and the room they take. */
  people: number;
  load: number;
  /** load / room */
  fill: number;
  /** Strain of the crowd, and how much of it comes and goes with the breath. */
  crowd: number;
  swing: number;
  effects: readonly InForce[];
}

/** Always in the order of the data, never in that of purchase: sums of fractions depend on it. */
export function look(w: World, bus: Bus): Live {
  const { book, state } = w;
  const effects: InForce[] = [];
  const base = { ...BASE };
  const tally = new Tally();
  for (const act of w.acts) {
    Object.assign(base, act.content.base);
    for (const o of act.content.openings) tally.open(o);
  }
  for (const part of book.parts.values()) {
    const n = state.parts[part.id] ?? 0;
    if (n > 0) for (const b of book.effects.get(part.id)!) effects.push({ ...b, n });
  }
  const aboard = new Map<string, number>();
  for (const p of bus.riders) aboard.set(p.kind, (aboard.get(p.kind) ?? 0) + 1);
  for (const kind of book.kinds.keys()) {
    const n = aboard.get(kind) ?? 0;
    if (n > 0) for (const b of book.effects.get(kind)!) effects.push({ ...b, n });
  }
  if (bus.trip.mood !== null) effects.push(...(book.effects.get(bus.trip.mood) ?? []));
  let people = heads(bus.riders);
  let load = room(bus.riders);
  tally.times('room', 1 + FEEL.patch.room * bus.patches);
  for (const act of w.acts) for (const m of act.content.milestones) if (m.room && state.best >= m.at) tally.times('room', m.room);
  for (const act of w.acts) {
    const layer = w.layer(act);
    if (act.effects) effects.push(...act.effects(w, layer, bus));
    act.numbers?.(w, layer, bus, tally);
    const more = act.aboard?.(w, layer, bus);
    if (more) {
      people += more.people;
      load += more.load;
    }
  }
  for (const x of effects) x.rule.numbers?.(x.effect, x, tally, bus);
  const sheet = tally.total(base);
  const fill = Math.max(0, load) / sheet.room;
  return { sheet, openings: tally.openings, people, load, fill, crowd: pressure(fill), swing: FEEL.strain.swing * sheet.swing * fill * fill, effects };
}
