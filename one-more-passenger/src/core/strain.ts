import { air } from './breath.ts';
import { FEEL } from './data/feel.ts';
import type { Bus, Cause, Reason, Shove, StrainParts } from './state.ts';
import type { World } from './world.ts';

const S = FEEL.strain;

/** Share that is left after `dt` of something that halves every `halfLife` seconds. */
export const fade = (dt: number, halfLife: number): number => Math.pow(2, -dt / halfLife);

/** Steady pressure of a crowd that takes `fill` of the room. */
export const pressure = (fill: number): number => S.steady * Math.pow(fill, S.power);

/** A shock, and who made it. */
export function bump(w: World, bus: Bus, source: string, amount: number): void {
  if (!(amount > 0)) return;
  bus.shock[source] = (bus.shock[source] ?? 0) + amount;
  bus.hit = { source, at: w.state.time };
}

export function calm(bus: Bus, share: number): void {
  for (const k in bus.shock) bus.shock[k]! *= 1 - share;
}

export function shockOf(bus: Bus): number {
  let sum = 0;
  for (const k in bus.shock) sum += bus.shock[k]!;
  return sum;
}

/** How flat the hand has pressed somebody by now, 0..1. */
export function chargeOf(w: World, bus: Bus): number {
  const h = bus.hand;
  if (!h || h.opening === null || h.held <= 0) return 0;
  return 1 - Math.exp((-h.held * w.live(bus).sheet.press) / FEEL.hand.charge);
}

/** Leaning on the door strains the bus a little. */
export const leanOf = (w: World, bus: Bus): number => S.lean * chargeOf(w, bus) * (0.3 + w.live(bus).fill);

/** 0 = at ease, 1 = it screams. Also between stops, where nothing can burst. */
export function strainOf(w: World, bus: Bus): number {
  if (bus.scream !== null) return 1;
  const l = w.live(bus);
  let sum = l.crowd + l.swing * air(w.state.breath.phase) + shockOf(bus) + leanOf(w, bus);
  for (const act of w.acts) if (act.strain) sum += act.strain(w, w.layer(act), bus);
  return sum;
}

export function strainParts(w: World, bus: Bus): StrainParts {
  const l = w.live(bus);
  const acts: Record<string, number> = {};
  for (const act of w.acts) if (act.strain) acts[act.id] = act.strain(w, w.layer(act), bus);
  // The room that is lost to something dead is not the crowd's fault.
  let crowd = l.crowd;
  for (const [id, load] of Object.entries(l.dead)) {
    const without = pressure(Math.max(0, l.load - load) / l.sheet.room);
    acts[id] = (acts[id] ?? 0) + l.crowd - without;
    crowd += without - l.crowd;
  }
  return { crowd, breath: l.swing * air(w.state.breath.phase), lean: leanOf(w, bus), shock: { ...bus.shock }, acts };
}

/**
 * Why the strain has just reached 1. A shock in this very step is to blame. Otherwise it crept up: then it is the largest thing
 * that could have been spared, or, if the crowd breathing in is nearly enough by itself, the crowd.
 */
export function explain(w: World, bus: Bus, dt: number): Cause {
  const strain = strainParts(w, bus);
  const { people, fill, dead } = w.live(bus);
  const { last } = bus.trip;
  let tip = 'breath';
  let most = strain.crowd + Math.max(0, strain.breath) > 0.97 ? Infinity : 0.02;
  for (const [source, x] of [...Object.entries(strain.shock), ['lean', strain.lean] as const, ...Object.entries(strain.acts)]) {
    if (x > most) [tip, most] = [source, x];
  }
  if (bus.hit && w.state.time - bus.hit.at <= dt + 1e-9) tip = bus.hit.source;
  // A fair shove that would have gone in without all that air.
  const all = strain.crowd + strain.breath + strain.lean + Object.values(strain.shock).reduce((a, b) => a + b, 0);
  if (tip === 'shove' && last?.grade !== 'dull' && all < 0.97) for (const id of Object.keys(dead)) if (strain.acts[id]! > 0.06) tip = id;
  // The words have to be true for whoever has just done it. An ordinary hold is no long one, and where the best shove would not have fitted either, it was too full.
  if (tip === 'lean' && (bus.hand?.held ?? 0) < LONG) tip = 'breath';
  const full = tip === 'shove' && last !== null && all - last.shock * (1 - S.onExhale / S.onInhale) >= 1;
  return { reason: reasonOf(tip, last, tip in dead, full), tip, people, fill, strain, shove: last };
}
/** Seconds: whoever has held on for less has not "pressed too long". */
const LONG = 2.6;

function reasonOf(tip: string, last: Shove | null, dead: boolean, full: boolean): Reason {
  if (tip === 'breath') return 'full';
  if (dead) return 'air';
  if (tip === 'lean') return 'lean';
  if (tip !== 'shove') return 'jolt';
  if (full && last?.grade === 'dull') return 'full';
  if (last?.grade === 'dull') return 'inhale';
  return last && last.before > last.shock ? 'hurry' : 'full';
}
