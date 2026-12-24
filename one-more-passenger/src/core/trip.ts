import type { Exit } from './acts/act.ts';
import { actOver, nextAct } from './acts/change.ts';
import { lookAhead, makeReady, tellGone, walkOn } from './boarding.ts';
import type { Refusal } from './commands.ts';
import { FEEL } from './data/feel.ts';
import { doorOpens } from './effects.ts';
import { coinsLeft, earn, hangingOut, receiptOf, type Receipt } from './fares.ts';
import { news } from './goals.ts';
import { introduce } from './queue.ts';
import { restock } from './shop.ts';
import { putBack, stepHand } from './shove.ts';
import type { Bus, Party, Phase } from './state.ts';
import { explain, fade, strainOf } from './strain.ts';
import type { World } from './world.ts';

/** The order of things. Whatever is not in here goes on until something happens. */
const AFTER: Partial<Record<Phase, Phase>> = { pull: 'ride', ride: 'arrive', arrive: 'board', burst: 'recover', recover: 'board', change: 'arrive' };

const seconds = (phase: Phase): number => (phase === 'board' ? 0 : FEEL.time[phase]);

export function stepBus(w: World, bus: Bus, dt: number): void {
  // Whoever cannot wait gets there sooner.
  bus.since += bus.rush && (bus.phase === 'pull' || bus.phase === 'ride') ? dt * FEEL.rush : dt;
  cool(w, bus, dt);
  stepHand(w, bus, dt);
  if (bus.phase === 'board') {
    stepScream(w, bus, dt);
    if (bus.phase === 'board') for (const x of w.live(bus).effects) x.rule.step?.(x.effect, x, w, bus);
    return;
  }
  const long = seconds(bus.phase);
  if (bus.phase === 'arrive' || bus.phase === 'recover') walkOn(w, bus, bus.since / long);
  if (bus.since >= long && !(bus.phase === 'ride' && roams(w, bus))) enter(w, bus, AFTER[bus.phase]!, bus.since - long);
}

function cool(w: World, bus: Bus, dt: number): void {
  const left = fade(dt, FEEL.strain.halfLife / w.live(bus).sheet.settle);
  for (const k in bus.shock) if ((bus.shock[k]! *= left) < 1e-4) delete bus.shock[k];
  const sore = fade(dt, FEEL.opening.halfLife);
  for (const k in bus.sore) if ((bus.sore[k]! *= sore) < 1e-3) delete bus.sore[k];
}

const roams = (w: World, bus: Bus): boolean => w.acts.some((act) => act.roams?.(w, w.layer(act), bus));

export function enter(w: World, bus: Bus, phase: Phase, since = 0): void {
  if (phase === 'ride' && !roams(w, bus)) lookAhead(w, bus, bus.place + 1);
  if (phase === 'arrive' && bus.phase === 'ride') {
    getOff(w, bus, bus.riders, 'arrived');
    bus.place++;
  }
  // The old body is neither parked nor mended when the next act has one of its own.
  if (bus.level === 0 && (phase === 'arrive' || phase === 'recover') && bus.phase !== 'change' && actOver(w)) phase = 'change';
  bus.phase = phase;
  bus.since = since;
  w.emit({ type: 'phase', level: bus.level, phase, seconds: seconds(phase) });
  if (phase === 'board') doorOpens(w, bus);
  if (phase === 'change') nextAct(w);
  if (phase === 'arrive' || phase === 'recover') {
    // Whoever bursts at every stop gets to know new people at the same stop.
    bus.rush = false;
    for (const act of w.acts) act.stands?.(w, w.layer(act), bus);
    makeReady(w, bus, bus.trip.debut ?? (phase === 'recover' && bus.level === 0 ? introduce(w) : null), phase === 'arrive' ? bus.trip.mood : null);
    if (bus.level === 0) restock(w);
  }
}

// The end of a trip

const stays = (w: World, bus: Bus): boolean => w.acts.some((act) => act.holds?.(w, w.layer(act), bus));

export function mayPullAway(w: World, bus: Bus): boolean {
  if (bus.phase !== 'board' || stays(w, bus)) return false;
  // The driver does not leave a stop before anybody was shoved in, as long as there is anybody.
  return bus.scream !== null || bus.trip.last !== null || (bus.queue.length === 0 && !bus.hand);
}

export function pullAway(w: World, bus: Bus): Refusal | null {
  if (bus.phase !== 'board') return 'not-now';
  if (stays(w, bus)) return 'not-now';
  if (!mayPullAway(w, bus)) return 'too-empty';
  const { stats } = w.state;
  for (const act of w.acts) act.leaves?.(w, w.layer(act), bus, 'away');
  const fallen = hangingOut(bus, w.live(bus).sheet.spill);
  const receipt = receiptOf(w, bus, bus.riders.slice(0, bus.riders.length - fallen.length), fallen);
  if (fallen.length > 0) {
    getOff(w, bus, fallen, 'spilled');
    w.emit({ type: 'spilled', level: bus.level, parties: fallen });
  }
  shut(w, bus);
  if (!settledByAct(w, bus, receipt, 'away')) {
    earn(w, receipt.total);
    stats.trips++;
    stats.unlucky = 0;
    if (receipt.saved) stats.saves++;
    stats.carried += receipt.people;
    stats.bestCram = Math.max(stats.bestCram, receipt.cram);
    stats.bestTrip = Math.max(stats.bestTrip, receipt.total);
    remember(stats.incomes, receipt.total);
    w.emit({ type: 'paid', level: bus.level, receipt });
    news(w, 'first', 'fares');
  }
  moodOver(w, bus, receipt.mood);
  enter(w, bus, 'pull');
  w.emit({ type: 'save', why: 'trip' });
  return null;
}

function stepScream(w: World, bus: Bus, dt: number): void {
  if (bus.scream === null) {
    if (strainOf(w, bus) < 1) return;
    bus.scream = 0;
    bus.trip.cause = explain(w, bus, dt);
    w.emit({ type: 'scream', level: bus.level, seconds: w.live(bus).sheet.scream, cause: bus.trip.cause });
    return;
  }
  bus.scream += dt;
  if (bus.scream < w.live(bus).sheet.scream) return;
  for (const x of w.live(bus).effects) {
    if (!x.rule.rescue?.(x.effect, x, w, bus)) continue;
    bus.scream = null;
    bus.trip.cause = null;
    w.touch(bus);
    w.emit({ type: 'rescued', level: bus.level, part: x.from });
    return;
  }
  burst(w, bus);
}

function burst(w: World, bus: Bus): void {
  const { stats } = w.state;
  const cause = bus.trip.cause!;
  for (const act of w.acts) act.leaves?.(w, w.layer(act), bus, 'burst');
  const { people } = w.live(bus);
  const receipt = receiptOf(w, bus);
  shut(w, bus);
  const patched = bus.patches < FEEL.patch.most;
  if (patched) bus.patches++;
  let coins = 0;
  if (!settledByAct(w, bus, receipt, 'burst')) {
    coins = coinsLeft(w, bus, receipt);
    earn(w, coins);
    stats.bursts++;
    stats.unlucky++;
    remember(stats.incomes, coins);
  }
  w.emit({ type: 'burst', level: bus.level, people, coins, cause, patched });
  getOff(w, bus, bus.riders, 'burst');
  news(w, 'first', 'burst');
  moodOver(w, bus, 0);
  enter(w, bus, 'burst');
  w.emit({ type: 'save', why: 'burst' });
}

function moodOver(w: World, bus: Bus, won: number): void {
  if (bus.trip.mood !== null) w.emit({ type: 'moodOver', level: bus.level, id: bus.trip.mood, won });
}

/** Come on! */
export function rush(w: World, bus: Bus): Refusal | null {
  if ((bus.phase !== 'pull' && bus.phase !== 'ride') || bus.rush) return 'not-now';
  bus.rush = true;
  return null;
}

const settledByAct = (w: World, bus: Bus, receipt: Receipt, why: 'away' | 'burst'): boolean =>
  w.acts.some((act) => act.settle?.(w, w.layer(act), bus, receipt, why));

function shut(w: World, bus: Bus): void {
  putBack(w, bus);
  bus.scream = null;
  bus.shock = {};
  bus.sore = {};
  bus.hit = null;
  bus.next = 0;
}

function getOff(w: World, bus: Bus, parties: readonly Party[], why: Exit): void {
  bus.riders = bus.riders.filter((p) => !parties.includes(p));
  w.touch(bus);
  tellGone(w, bus, parties, why);
}

function remember(list: number[], x: number): void {
  list.push(x);
  if (list.length > 3) list.shift();
}
