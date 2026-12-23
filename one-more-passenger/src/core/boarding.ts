import type { Exit } from './acts/act.ts';
import { REGULAR } from './content.ts';
import { join } from './crowd.ts';
import { FEEL } from './data/feel.ts';
import { countHeads } from './goals.ts';
import { fromActs, introduce, makeParty, refill } from './queue.ts';
import type { Bus, Party, Trip } from './state.ts';
import { pickMood } from './stops.ts';
import type { World } from './world.ts';

// A stop, until its door opens: who waits there, and who walks on without being shoved.

const newTrip = (): Trip => ({ walkOns: 0, walked: 0, comfort: 0, shoves: 0, strokes: 0, streak: 0, longest: 0, perfect: 0, applause: 0, debut: null, mood: null, last: null, cause: null, used: {} });

export const emptyBus = (level: number): Bus => ({
  level, phase: 'arrive', since: 0, place: 0, patches: 0, riders: [], queue: [], hand: null, next: 0, shock: {}, hit: null, scream: null, rush: false, sore: {},
  trip: newTrip(),
});

/** One more bus that arrives at its first stop. The act that wants it keeps it in its state and gives it to the core with `buses`. */
export function newBus(w: World, level: number): Bus {
  const bus = emptyBus(level);
  w.touch(bus);
  makeReady(w, bus, null);
  return bus;
}

/** `mood`: what is going on there. After a burst it is over: everybody has other worries. */
export function makeReady(w: World, bus: Bus, debut: string | null, mood: string | null = null): void {
  const { sheet, load, unit, effects } = w.live(bus);
  const helped = effects.reduce((n, x) => n + (x.rule.helps?.(x.effect, x, w, bus) ?? 0), 0);
  const walkOns = planWalkOns(sheet.room - load, unit, sheet.work, helped);
  bus.trip = { ...newTrip(), walkOns, comfort: (load + walkOns) / sheet.room, debut, mood };
  w.touch(bus);
  for (const x of w.live(bus).effects) x.rule.ready?.(x.effect, x, w, bus);
  refill(w, bus);
}

/** Routine people walk on by themselves, so that whatever the numbers are there is about the same left for the hand to do. */
export function planWalkOns(room: number, unit: number, shoves: number = FEEL.trip.shoves, helped = 0): number {
  const { most, walkOns } = FEEL.trip;
  const usual = Math.min(room * walkOns[1], Math.max(room * walkOns[0], room - helped - shoves * unit));
  return Math.max(0, Math.round(Math.max(usual, room - helped - shoves * most * unit)));
}

/** They come one by one while they are few and in bunches when they are many. */
export function walkOn(w: World, bus: Bus, share: number): void {
  const { trip } = bus;
  const due = Math.floor(trip.walkOns * Math.min(1, share));
  for (;;) {
    const heads = Math.min(Math.ceil(trip.walkOns / 60), trip.walkOns - trip.walked);
    if (heads <= 0 || trip.walked + heads > due) return;
    const theirs = fromActs(w, bus, heads, true);
    const party = theirs === undefined ? makeParty(w, w.book.kinds.get(REGULAR)!, heads) : theirs;
    if (!party) {
      trip.walkOns = trip.walked;
      return;
    }
    party.season = true;
    trip.walked += Math.max(1, party.people);
    join(bus.riders, party);
    w.touch(bus);
    w.emit({ type: 'walkedOn', level: bus.level, party });
    countHeads(w, bus);
  }
}

/** A stop comes into sight, with other people waiting. */
export function lookAhead(w: World, bus: Bus, place: number): void {
  leaveBehind(w, bus);
  bus.trip.debut = bus.level === 0 ? introduce(w) : null;
  w.emit({ type: 'stop', level: bus.level, place });
  bus.trip.mood = bus.level === 0 ? pickMood(w, bus) : null;
  w.touch(bus);
  for (const x of w.live(bus).effects) x.rule.comes?.(x.effect, x, w, bus);
  refill(w, bus);
}

export function leaveBehind(w: World, bus: Bus): void {
  const { queue } = bus;
  bus.queue = [];
  tellGone(w, bus, queue, 'missed');
}

export function tellGone(w: World, bus: Bus, parties: readonly Party[], why: Exit): void {
  if (parties.length > 0) for (const act of w.acts) act.gone?.(w, w.layer(act), bus, parties, why);
}
