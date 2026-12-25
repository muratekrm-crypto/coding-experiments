import { judge, type Moment } from './breath.ts';
import type { Refusal } from './commands.ts';
import { join, room } from './crowd.ts';
import { FEEL } from './data/feel.ts';
import { setOff } from './effects.ts';
import { applauseFor } from './fares.ts';
import { countHeads, news } from './goals.ts';
import { refill } from './queue.ts';
import { heard } from './shop.ts';
import type { Bus, Grade, Party, Shove } from './state.ts';
import { bump, chargeOf, leanOf, pressure, shockOf, strainOf } from './strain.ts';
import type { World } from './world.ts';

const H = FEEL.hand;

/** A shove that is about to go in. Effects in force may change it. */
export interface Push extends Moment {
  by: string;
  parties: Party[];
  opening: string;
  phase: number;
  charge: number;
  /** Seconds that they were pressed. */
  held: number;
  /** Multiplies the shock. */
  rough: number;
}

// The hand

/** Some acts do not let everybody in just like that. */
function heldBack(w: World, bus: Bus, party: Party): Refusal | null {
  for (const act of w.acts) {
    const no = act.allow?.(w, w.layer(act), bus, party);
    if (no) return no;
  }
  return null;
}

/** Some wait until the player asks for them. */
const stays = (w: World, bus: Bus, party: Party): boolean => w.live(bus).effects.some((x) => x.rule.stays?.(x.effect, party));

export function beginShove(w: World, bus: Bus, person?: number, opening?: string): Refusal | null {
  // One may take hold while the last walk-ons are still going in; the hand waits for them.
  const wait = bus.phase === 'board' ? 0 : bus.phase === 'arrive' || bus.phase === 'recover' ? FEEL.time[bus.phase] - bus.since : null;
  if (wait === null) return 'not-now';
  if (bus.hand) return 'hand-full';
  const { sheet, openings } = w.live(bus);
  const hole = opening ?? openings[0]!;
  if (!openings.includes(hole)) return 'no-such-opening';
  // When nobody else is left, whoever waits to be asked comes, too.
  const place = person === undefined ? Math.max(0, bus.queue.findIndex((p) => !stays(w, bus, p))) : bus.queue.findIndex((p) => p.id === person);
  const party = bus.queue[place];
  if (!party) return 'nobody';
  if (place >= sheet.reach) return 'out-of-reach';
  const no = heldBack(w, bus, party);
  if (no) return no;
  bus.queue.splice(place, 1);
  const way = place * H.fetch + (hole === openings[0] ? 0 : H.carry);
  bus.hand = { party, opening: hole, reach: Math.max(bus.next, wait, way), held: 0, down: true };
  w.emit({ type: 'took', level: bus.level, party, opening: hole, reach: bus.hand.reach });
  refill(w, bus);
  return null;
}

export function aim(w: World, bus: Bus, opening: string | null): Refusal | null {
  const h = bus.hand;
  if (!h?.down) return 'hand-empty';
  if (opening !== null && !w.live(bus).openings.includes(opening)) return 'no-such-opening';
  if (opening === h.opening) return null;
  h.opening = opening;
  h.held = 0;
  h.reach = Math.max(h.reach, opening === null ? 0 : H.carry);
  w.emit({ type: 'aimed', level: bus.level, party: h.party, opening, reach: h.reach });
  return null;
}

export function endShove(w: World, bus: Bus): Refusal | null {
  const h = bus.hand;
  if (!h?.down) return 'hand-empty';
  h.down = false;
  if (h.opening === null) putBack(w, bus);
  else if (bus.phase === 'board' && h.held >= H.least) release(w, bus);
  return null;
}

/** Whoever is in the hand goes back to the front of the queue. */
export function putBack(w: World, bus: Bus): void {
  if (!bus.hand) return;
  const { party } = bus.hand;
  bus.hand = null;
  bus.queue.unshift(party);
  w.emit({ type: 'putBack', level: bus.level, party });
}

export function stepHand(w: World, bus: Bus, dt: number): void {
  bus.next = Math.max(0, bus.next - dt);
  const h = bus.hand;
  if (!h) return;
  const late = h.reach - dt;
  h.reach = Math.max(0, late);
  if (late > 0 || h.opening === null || bus.phase !== 'board') return;
  h.held += Math.min(dt, -late);
  if ((!h.down && h.held >= H.least) || h.held >= w.live(bus).tired) release(w, bus);
}

/** The shove that letting go now would make. */
function pushOf(w: World, bus: Bus): Push {
  const { party, opening, held } = bus.hand!;
  const { phase } = w.state.breath;
  const { effects, sheet } = w.live(bus);
  let chain = 0;
  for (const x of effects) chain += x.rule.along?.(x.effect, x, w, bus, held) ?? 0;
  const moment = judge(phase, sheet.window * w.state.options.window);
  // With more hands the next in line go in along with them. Into full lungs only the first gets through, and the others bounce back;
  // but whoever hangs on to somebody comes in with them, whatever it costs.
  const along = bus.queue.filter((p) => !stays(w, bus, p)).slice(0, chain + Math.round((sheet.hands - 1) * moment.quality)).filter((p) => !heldBack(w, bus, p));
  return bitten(w, bus, { by: 'you', parties: [party, ...along], opening: opening!, phase, charge: chargeOf(w, bus), held, rough: 1, ...moment });
}

/** Of a giant only so much goes in as this shove is good for. Nobody at all: `parties` is empty. */
function bitten(w: World, bus: Bus, push: Push): Push {
  for (const act of w.acts) {
    const heads = act.bite?.(w, w.layer(act), bus, push);
    if (heads !== undefined) return { ...push, parties: heads > 0 ? [part(push.parties[0]!, heads)] : [] };
  }
  return push;
}

/** So many of them, with their share of the room and the fare. */
export function part(party: Party, heads: number): Party {
  if (heads >= party.people) return party;
  const share = heads / party.people;
  return { ...party, people: heads, load: party.load * share, fare: party.fare * share };
}

function release(w: World, bus: Bus): void {
  const { sheet, fill } = w.live(bus);
  const push = pushOf(w, bus);
  const { party } = bus.hand!;
  const [first] = push.parties;
  bus.hand = null;
  bus.queue = bus.queue.filter((p) => !push.parties.includes(p));
  if (first !== party) {
    // The rest of a giant stays in the door, and is itself. What has gone in is somebody new.
    bus.queue.unshift(part(party, party.people - (first?.people ?? 0)));
    if (!first) {
      bus.next = H.step / sheet.pace;
      for (const act of w.acts) act.bounced?.(w, w.layer(act), bus, push);
      return refill(w, bus);
    }
    first.id = w.state.nextId++;
  }
  const { grade, quality: felt } = goIn(w, bus, push);
  // For a giant the rule of the place knows better than the breath what was good.
  const quality = first === party ? push.quality : felt;
  bus.next = ((grade === 'perfect' ? H.flow : H.step) + H.stuck * (1 - quality) * (0.2 + 0.8 * fill)) / sheet.pace;
  refill(w, bus);
}

/** What the strain would be right after letting go now. Without anybody in the hand it is what it is. */
export function riskOf(w: World, bus: Bus): number {
  const strain = strainOf(w, bus);
  if (!bus.hand || bus.hand.opening === null) return strain;
  const { load, crowd, sheet } = w.live(bus);
  const push = pushOf(w, bus);
  if (push.parties.length === 0) return strain - leanOf(w, bus);
  let more = room(push.parties);
  for (const act of w.acts) more += act.drags?.(w, w.layer(act), bus, push) ?? 0;
  return strain - leanOf(w, bus) + tryOut(w, bus, push).shock + pressure((load + more) / sheet.room) - crowd;
}

/**
 * Somebody else shoves: takes one from the back of the queue, or brings somebody along (`own`), to the opening that is least crowded.
 * `rough`: their share of the shock that such a shove of yours would make.
 */
export function helpingHand(w: World, bus: Bus, by: string, quality: number, { rough = 1, own }: { rough?: number; own?: Party | null } = {}): Shove | null {
  const party = own === undefined ? bus.queue.findLast((p) => !stays(w, bus, p) && !heldBack(w, bus, p)) : own;
  if (!party) return null;
  if (!own) bus.queue.splice(bus.queue.indexOf(party), 1);
  const { openings } = w.live(bus);
  const opening = openings.reduce((a, b) => ((bus.sore[b] ?? 0) < (bus.sore[a] ?? 0) ? b : a));
  goIn(w, bus, { by, parties: [party], opening, phase: w.state.breath.phase, charge: 0.5, held: 0, rough, quality, best: false });
  refill(w, bus);
  return bus.trip.last;
}

// The shove itself

/** 0 = room here, 1 = jammed. */
export function tightness(w: World, bus: Bus, opening: string): number {
  const { fill } = w.live(bus);
  return Math.min(1, FEEL.opening.pack * fill * fill + (bus.sore[opening] ?? 0) * (0.35 + fill));
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The same shove as all effects in force have changed it. */
export function judged(w: World, bus: Bus, plan: Push): Push {
  const push = { ...plan };
  for (const x of w.live(bus).effects) x.rule.judge?.(x.effect, x, w, bus, push);
  return push;
}

/** How a shove goes. Changes nothing, so it can be asked beforehand. */
function tryOut(w: World, bus: Bus, plan: Push): Push & { grade: Grade; shock: number } {
  const { sheet, fill } = w.live(bus);
  const push = judged(w, bus, plan);
  const grade = push.best && push.charge >= H.perfect ? 'perfect' : push.quality >= 0.5 ? 'good' : 'dull';

  const S = FEEL.strain;
  const kinds = push.parties.reduce((sum, p) => sum + (w.book.kinds.get(p.kind)!.shock ?? 1), 0) / push.parties.length;
  const moment = mix(S.onInhale, S.onExhale, push.quality) * (grade === 'perfect' ? S.perfect : 1);
  const hold = mix(H.rough, H.smooth, push.charge);
  const place = mix(FEEL.opening.free, FEEL.opening.jammed, tightness(w, bus, push.opening));
  return { ...push, grade, shock: (S.shove + S.shoveFull * fill) * moment * hold * place * kinds * push.rough * sheet.shock };
}

export function goIn(w: World, bus: Bus, push: Push): Shove {
  const { state } = w;
  const { trip } = bus;
  const { by, parties, opening, phase, charge, quality, grade, shock } = tryOut(w, bus, push);
  const before = shockOf(bus);
  bump(w, bus, 'shove', shock);
  bus.sore[opening] = (bus.sore[opening] ?? 0) + FEEL.opening.sore * w.live(bus).sheet.sore;

  let applause = 0;
  if (by === 'you') {
    trip.shoves++;
    if (grade === 'dull') trip.streak = 0;
    if (grade === 'perfect') {
      trip.perfect++;
      trip.streak++;
      trip.longest = Math.max(trip.longest, trip.streak);
      applause = applauseFor(w, bus, parties);
      trip.applause += applause;
    }
    if (bus.level === 0) heard(w, bus);
    state.stats[grade]++;
    state.stats.longestStreak = Math.max(state.stats.longestStreak, trip.streak);
    for (const p of parties) state.stats.shoved[p.kind] = (state.stats.shoved[p.kind] ?? 0) + 1;
    news(w, 'first', 'shove');
  }
  for (const p of parties) join(bus.riders, p);
  w.touch(bus);
  const shove: Shove = { by, parties, opening, grade, quality, phase, charge, shock, before, streak: by === 'you' ? trip.streak : 0, applause };
  trip.last = shove;
  w.emit({ type: 'shoved', level: bus.level, shove });

  setOff(w, bus, shove);
  for (const act of w.acts) act.shoved?.(w, w.layer(act), bus, shove);
  countHeads(w, bus);
  return shove;
}
