import { FEEL } from '../data/feel.ts';
import { levelsOf } from '../shop.ts';
import type { Bus, Party } from '../state.ts';
import { strainOf } from '../strain.ts';
import type { World } from '../world.ts';

/** What cannot be true of a state, however well each of its numbers looks. For imported saves, and for tests after every step. */
export function faults(w: World): string[] {
  const { state, book } = w;
  const found: string[] = [];
  const need = (ok: boolean, what: string): void => void (ok || found.push(what));

  need(state.met[0] !== undefined && new Set(state.met).size === state.met.length, 'the kinds that were met');
  need(Number.isSafeInteger(state.money) && state.money >= 0, 'the money');
  need(state.breath.phase >= 0 && state.breath.phase < 1 && state.breath.rate > 0 && Number.isFinite(state.breath.rate), 'the breath');
  for (const act of book.acts) need(act.id in state.layers === w.acts.includes(act), `the layer of '${act.id}'`);
  for (const [id, n] of Object.entries(state.parts)) need(n >= 1 && n <= levelsOf(book.parts.get(id)!), `the level of '${id}'`);
  const hung = state.hooks.filter((id) => id !== null);
  need(new Set(hung).size === hung.length && hung.every((id) => (state.parts[id] ?? 0) < levelsOf(book.parts.get(id)!)), 'the garage wall');

  // The last act first, and nothing else if it does not hold: the numbers of a bus hang on the one that it is said to be in.
  for (const act of [...w.acts].reverse()) {
    found.push(...(act.faults?.(w, w.layer(act)) ?? []));
    if (found.length > 0) return found;
  }

  const ids = new Set<number>();
  const seen = (p: Party): void => {
    need(!ids.has(p.id) && p.id < state.nextId, `person ${p.id} is there twice`);
    ids.add(p.id);
    need(Number.isSafeInteger(p.people) && p.people >= 0 && p.load >= 0 && p.fare >= 0, `person ${p.id}`);
  };
  const levels = new Set<number>();
  const check = (bus: Bus): void => {
    const on = `bus ${bus.level}: `;
    const open = bus.phase === 'board' || bus.phase === 'arrive' || bus.phase === 'recover';
    need(!levels.has(bus.level), `${on}is there twice`);
    levels.add(bus.level);
    bus.riders.forEach(seen);
    bus.queue.forEach(seen);
    if (bus.hand) seen(bus.hand.party);
    const live = w.live(bus);
    need(Object.values(live.sheet).every(Number.isFinite) && live.sheet.room > 0 && Number.isFinite(live.fill), `${on}its numbers`);
    need(Number.isFinite(strainOf(w, bus)), `${on}the strain`);
    need(!bus.hand || (open && (bus.hand.opening === null || live.openings.includes(bus.hand.opening))), `${on}the hand`);
    need(bus.scream === null || (bus.phase === 'board' && bus.trip.cause !== null), `${on}the scream`);
    need(bus.phase !== 'burst' || bus.riders.length === 0, `${on}people in a bus that has burst`);
    need(bus.patches <= FEEL.patch.most, `${on}the patches`);
  };
  // Records are counted on level 0: with another number the game would go on and never notice one again.
  need(state.bus.level === 0, 'the level of the bus in the street');
  w.eachBus(check);
  need(state.best >= w.live(state.bus).people, 'the record');
  return found;
}
