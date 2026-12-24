import type { Kit, Limits } from './acts/act.ts';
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
  /** The same without what nobody pays for: the part of the load that is people, against the room; and that dead load by the act it is from. */
  packed: number;
  dead: Readonly<Record<string, number>>;
  /** Room that an ordinary shove takes: what one can expect of those who come here. */
  unit: number;
  /** Seconds until a hand that presses lets go by itself. */
  tired: number;
  /** Strain of the crowd, and how much of it comes and goes with the breath. */
  crowd: number;
  swing: number;
  effects: readonly InForce[];
}

/** Always in the order of the data, never in that of purchase: sums of fractions depend on it. */
export function look(w: World, bus: Bus): Live {
  const { book, state } = w;
  const kit = kitOf(w, bus);
  let effects: InForce[] = [];
  let limits: Limits = {};
  const aboard = new Map<string, number>();
  const board = (kind: string, n: number): void => void aboard.set(kind, (aboard.get(kind) ?? 0) + n);
  for (const p of bus.riders) board(p.kind, 1);
  for (const act of w.acts) for (const [kind, n] of Object.entries(act.kinds?.(w, w.layer(act), bus) ?? {})) board(kind, n);
  const base = { ...BASE };
  const tally = new Tally(aboard);
  for (const from of kit ? [kit] : w.acts.map((act) => act.content)) {
    Object.assign(base, from.base);
    for (const o of from.openings) tally.open(o);
  }
  const parts = kit?.parts ?? state.parts;
  for (const part of book.parts.values()) {
    const n = parts[part.id] ?? 0;
    if (n > 0) for (const b of book.effects.get(part.id)!) effects.push({ ...b, n });
  }
  for (const kind of book.kinds.keys()) {
    const n = aboard.get(kind) ?? 0;
    if (n > 0) for (const b of book.effects.get(kind)!) effects.push({ ...b, n });
  }
  if (bus.trip.mood !== null) effects.push(...(book.effects.get(bus.trip.mood) ?? []));
  let people = heads(bus.riders);
  let load = room(bus.riders);
  const dead: Record<string, number> = {};
  tally.times('room', 1 + FEEL.patch.room * bus.patches);
  if (!kit) for (const act of w.acts) for (const m of act.content.milestones) if (m.room && state.best >= m.at) tally.times('room', m.room);
  for (const act of w.acts) {
    const layer = w.layer(act);
    if (act.effects) effects.push(...act.effects(w, layer, bus));
    act.numbers?.(w, layer, bus, tally);
    limits = act.limits?.(w, layer, bus) ?? limits;
    const more = act.aboard?.(w, layer, bus);
    if (more) {
      people += more.people;
      load += more.load + (more.dead ?? 0);
      if (more.dead) dead[act.id] = more.dead;
    }
  }
  const { mutes } = limits;
  if (mutes) effects = effects.filter((x) => !mutes.includes(x.effect.type));
  for (const x of effects) x.rule.numbers?.(x.effect, x, tally, bus);
  const sheet = tally.total(base);
  const fill = Math.max(0, load) / sheet.room;
  const alive = load - Object.values(dead).reduce((a, b) => a + b, 0);
  return {
    sheet, openings: limits.openings ?? tally.openings, people, load, fill, packed: Math.max(0, alive) / sheet.room, dead, unit: limits.unit ?? sheet.hands * (kit ? sheet.bundle : usualSize(w, sheet)),
    tired: limits.tired ?? FEEL.hand.tired,
    crowd: pressure(fill), swing: FEEL.strain.swing * sheet.swing * fill * fill, effects,
  };
}

/** A bus that is not the one in the street may be of another make. */
function kitOf(w: World, bus: Bus): Kit | null {
  if (bus.level === 0) return null;
  for (const act of w.acts) {
    const kit = act.kit?.(w, w.layer(act), bus);
    if (kit) return kit;
  }
  return null;
}

/** Room of an average party. Ordinary people count as one each, so that it is simply the armful as long as nobody comes as a whole team. */
function usualSize(w: World, { bundle, groups }: Sheet): number {
  let [sum, all] = [0, 0];
  for (const id of w.state.met) {
    const kind = w.book.kinds.get(id);
    if (!kind) continue;
    sum += kind.weight * (kind.whole ? (kind.room ?? 1) * groups : bundle);
    all += kind.weight;
  }
  return all > 0 ? sum / all : bundle;
}
