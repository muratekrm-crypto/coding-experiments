import { air as lungs, ease, EXHALE } from '../breath.ts';
import { AIR } from '../data/act2.ts';
import type { World } from '../world.ts';

// Pockets of air in the dough, and the hand that moves them. Places are parts of the belly: x from 0 (cab) to 1 (door), y from 0 (floor) to 1
// (roof). Distances, sizes and speeds are in belly heights, and the belly counts as `AIR.long` times as long as it is high.

/** Air among the people. */
export interface Pocket {
  id: number;
  x: number;
  y: number;
  /** Belly heights per second. */
  vx: number;
  vy: number;
  /** Room that it takes. One regular = 1. */
  size: number;
  /** The hand has had it. */
  mine: boolean;
  /** Seconds that it still flies: a swipe has sent it. */
  fly: number;
}

/** A pocket on its way out. It stays where it is and gets smaller. */
export interface Leak {
  id: number;
  x: number;
  y: number;
  size: number;
  left: number;
  /** How long all of it takes. */
  seconds: number;
  /** Number of the vent, or -1 = the door. */
  via: number;
}

/** The hand in the dough. */
export interface Palm {
  x: number;
  y: number;
  /** Where the player wants it. It follows as fast as an arm can. */
  toX: number;
  toY: number;
  vx: number;
  vy: number;
  /** How hard it is meant to press, 0..1, and how far in it is by now. */
  force: number;
  press: number;
  /** The way that it was told to go in the last moment, in belly heights: over `AIR.swipe.memory` that is the speed of the player's own hand, however fast it is. */
  wayX: number;
  wayY: number;
}

export interface Dough {
  pockets: Pocket[];
  leaving: Leak[];
  palm: Palm | null;
  /** Where the player has put the vents, along the roof. Those that are not in here are where the welder left them. */
  vents: number[];
  /** Seconds since the player has done anything: after a while the conductors have a cord of their own. */
  idle: number;
}

/** What the parts make of the dough and of the hand. */
export interface Grip {
  /** Reach and strength of the hand, and how far things slide. */
  wide: number;
  force: number;
  glide: number;
  /** Pull towards the lacing in the middle, and towards the vents. Speeds. */
  lace: number;
  suck: number;
  /** Something leans on the roof: down with the air that is under it. */
  roof: number;
  /** How much of its strength the hand keeps while they breathe out, and what is left of the shock that it makes then. */
  warm: number;
  gentle: number;
  vents: readonly number[];
}

/** Radius of so much air, in belly heights. `share` = of the room. */
export const radiusOf = (share: number): number => Math.sqrt((Math.max(0, share) * AIR.long) / Math.PI);

export const apart = (ax: number, ay: number, bx: number, by: number): number => Math.hypot((ax - bx) * AIR.long, ay - by);

/** How willingly the dough gives, 0..1: while they fill up it presses the air along; while they let go the hand only shakes them. */
export function givesAt(phase: number, onExhale: number = AIR.hand.onExhale): number {
  const { soft } = AIR.hand;
  const out = ease((phase - EXHALE) / soft) * (1 - ease((phase - 1 + soft) / soft));
  return 1 - (1 - onExhale) * out;
}

const clamp = (x: number, least: number, most: number): number => Math.min(most, Math.max(least, x));

/** A place where air of this size can be: not in the walls. */
export function keepIn(p: { x: number; y: number }, r: number): void {
  const side = Math.min(0.5, r / AIR.long);
  const up = Math.min(0.5, r);
  p.x = clamp(p.x, side, 1 - side);
  p.y = clamp(p.y, up, 1 - up);
}

/** From how far the door draws it out. One that is so large that its middle never comes near the wall (`keepIn`) goes when it lies against it. */
const doorway = (r: number): number => Math.max(AIR.exit.door + 0.7 * r, r + 0.02);

/** Into the nearest exit: the number of a vent, -1 = the door, null = not there yet. */
export function exitAt(p: Pocket, r: number, vents: readonly number[]): number | null {
  if (p.x > 1 - doorway(r) / AIR.long) return -1;
  if (p.y < 1 - r - AIR.exit.roof) return null;
  const near = vents.findIndex((x) => Math.abs(x - p.x) * AIR.long < AIR.exit.vent + 0.5 * r);
  return near < 0 ? null : near;
}

/** The nearest way out for air that is here, as a place. */
export function wayOut(x: number, y: number, vents: readonly number[]): { x: number; y: number; via: number } {
  let best = { x: 1, y, via: -1 };
  let least = apart(x, y, best.x, best.y);
  vents.forEach((v, via) => {
    const d = apart(x, y, v, 1);
    if (d < least) [best, least] = [{ x: v, y: 1, via }, d];
  });
  return best;
}

/** A push, in belly heights per second. */
export function nudge(p: Pocket, dx: number, dy: number, speed: number): void {
  const d = Math.hypot(dx * AIR.long, dy) || 1;
  p.vx += ((dx * AIR.long) / d) * speed;
  p.vy += (dy / d) * speed;
}

export function stepPalm(h: Palm, dt: number): void {
  const [dx, dy] = [(h.toX - h.x) * AIR.long, h.toY - h.y];
  const d = Math.hypot(dx, dy);
  const go = Math.min(1, (AIR.hand.speed * dt) / (d || 1));
  // Smoothed, so that it does not matter how often the mouse tells where it is.
  const k = 1 - Math.exp(-dt / 0.05);
  h.vx += ((dx * go) / dt - h.vx) * k;
  h.vy += ((dy * go) / dt - h.vy) * k;
  h.x += (dx * go) / AIR.long;
  h.y += dy * go;
  h.press += (h.force - h.press) * (1 - Math.exp(-dt / AIR.hand.sink));
  const left = Math.exp(-dt / AIR.swipe.memory);
  h.wayX *= left;
  h.wayY *= left;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** What a swipe has done to a pocket. */
export interface Flick {
  pocket: Pocket;
  /** Its direction, in belly heights, and how hard, 0..1. */
  dx: number;
  dy: number;
  hard: number;
  /** Where it will get out if nothing stops it: the number of a vent, -1 = the door, null = nowhere. */
  to: number | null;
}

/**
 * The player's hand has been told to go from where it was to (x, y). It is faster than an arm in the dough: what counts for a swipe is the
 * player's own way, not that of the arm. Whatever lies on it flies. Returns those that did not fly before.
 */
export function swipe(s: Dough, h: Palm, x: number, y: number, room: number, grip: Grip, phase: number): Flick[] {
  const S = AIR.swipe;
  const [ax, ay] = [h.toX * AIR.long, h.toY];
  const [bx, by] = [x * AIR.long, y];
  [h.toX, h.toY] = [x, y];
  h.wayX += bx - ax;
  h.wayY += by - ay;
  const way = Math.hypot(h.wayX, h.wayY);
  const speed = way / S.memory;
  const done: Flick[] = [];
  if (speed < S.from || h.force < 0.1) return done;
  const [ux, uy] = [h.wayX / way, h.wayY / way];
  const hard = clamp((speed - S.from) / (S.full - S.from), 0, 1);
  const gives = mix(S.onExhale, 1, (givesAt(phase, grip.warm) - AIR.hand.onExhale) / (1 - AIR.hand.onExhale));
  const long = Math.hypot(bx - ax, by - ay);
  for (const p of s.pockets) {
    const share = p.size / room;
    const r = radiusOf(share);
    // How near this piece of the way comes to its middle.
    const [px, py] = [p.x * AIR.long - ax, p.y - ay];
    const t = long > 0 ? clamp((px * (bx - ax) + py * (by - ay)) / (long * long), 0, 1) : 0;
    if (Math.hypot(px - (bx - ax) * t, py - (by - ay) * t) > r + S.near * grip.wide) continue;
    const go = mix(S.speed[0], S.speed[1], hard) * gives * Math.sqrt(grip.force) * (1.12 - share / AIR.full * 0.22);
    const far = go * AIR.dough.lag * grip.glide * (S.glide * (1 - Math.exp(-mix(S.seconds[0], S.seconds[1], hard) / (AIR.dough.lag * grip.glide * S.glide))) + 0.4);
    // Nearly at a vent is at the vent: nobody can aim at a hole of that size through a crowd.
    let [dx, dy, to] = [ux, uy, null as number | null];
    let best: number = S.aim;
    grip.vents.forEach((v, i) => {
      const [vx, vy] = [(v - p.x) * AIR.long, 1 - p.y];
      const d = Math.hypot(vx, vy) || 1;
      const cos = (vx * ux + vy * uy) / d;
      if (cos > best && far >= d - r) [best, dx, dy, to] = [cos, vx / d, vy / d, i];
    });
    if (to === null && dx > 0 && far * dx >= (1 - p.x) * AIR.long - doorway(r)) to = -1;
    const fresh = p.fly <= 0 || p.vx * dx + p.vy * dy < 0;
    p.mine = true;
    p.fly = mix(S.seconds[0], S.seconds[1], hard);
    if (p.vx * dx + p.vy * dy < go) [p.vx, p.vy] = [dx * go, dy * go];
    if (fresh) done.push({ pocket: p, dx, dy, hard, to });
  }
  return done;
}

/** All pockets for one step. `room` is that of the bus. */
export function stepPockets(w: World, s: Dough, room: number, grip: Grip, dt: number): void {
  const { hand, dough } = AIR;
  const h = s.palm;
  const { phase } = w.state.breath;
  const gives = givesAt(phase, grip.warm);
  for (const p of s.pockets) {
    const share = p.size / room;
    const r = radiusOf(share);
    const mass = dough.light + share / dough.heavy;
    if (h) {
      const [dx, dy] = [(p.x - h.x) * AIR.long, p.y - h.y];
      const d = Math.hypot(dx, dy);
      const reach = hand.reach * grip.wide + r;
      if (d < reach) {
        const q = Math.sqrt(1 - d / reach) * h.press * grip.force * gives;
        const [ux, uy] = d > 1e-4 ? [dx / d, dy / d] : [0, 1];
        // Right in the middle of it a hand that lies still pushes it nowhere: it has it.
        const beside = Math.min(1, d / (0.06 + 0.3 * r));
        // Away from the hand, and along with it: most of all in front of it, less beside and behind.
        const speed = Math.hypot(h.vx, h.vy);
        const ahead = speed > 0.05 ? 0.3 + 0.7 * Math.max(0, (h.vx * ux + h.vy * uy) / speed) : 0;
        if (q > 0.15) p.mine = true;
        let [ax, ay] = [ux, uy];
        const holds = speed > hand.still && d < hand.hold * grip.wide + r;
        if (holds) {
          // A hand on its way never pushes anything back where it comes from: what it has run into it takes along.
          const back = Math.min(0, (ux * h.vx + uy * h.vy) / speed);
          ax -= (back * h.vx) / speed;
          ay -= (back * h.vy) / speed;
        }
        const a = ((hand.push * q * beside) / mass) * dt;
        const k = Math.min(1, ((hand.take * q * ahead) / mass) * dt);
        p.vx += ax * a + (h.vx - p.vx) * k;
        p.vy += ay * a + (h.vy - p.vy) * k;
        if (holds && p.fly <= 0) {
          // As fast as the hand, or as fast as the dough lets it. Then the dough does not brake it: it goes along.
          const goes = speed * Math.min(1, mix(hand.crawl / speed, 1, clamp((gives - 0.5) * 2, 0, 1))) * h.press;
          const on = p.vx * h.vx + p.vy * h.vy < goes * speed ? 1 - Math.exp((-dt * 22) / Math.sqrt(mass)) : 0;
          p.vx += ((h.vx / speed) * goes - p.vx) * on;
          p.vy += ((h.vy / speed) * goes - p.vy) * on;
        }
      }
    }
    const drag = Math.exp(-dt / (dough.lag * grip.glide * (p.fly > 0 ? AIR.swipe.glide : 1)));
    p.fly = Math.max(0, p.fly - dt);
    // Air rises, slowly, and a little faster the fuller their lungs are.
    p.vy += (dough.rise * (1 + 0.5 * lungs(phase)) * dt) / dough.lag;
    if (grip.lace > 0) p.vx += (clamp((0.5 - p.x) * 8, -1, 1) * grip.lace * dt) / dough.lag;
    if (grip.suck > 0 && grip.vents.length > 0) {
      const at = grip.vents.reduce((a, b) => (Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a));
      const d = apart(p.x, p.y, at, 1);
      if (d < dough.suckFrom) nudge(p, at - p.x, 1 - p.y, ((grip.suck * (1 - d / dough.suckFrom)) / dough.lag) * dt);
    }
    if (grip.roof > 0 && p.y > 0.5) p.vy -= (grip.roof * (p.y - 0.5) * dt) / dough.lag;
    p.vx *= drag;
    p.vy *= drag;
    const v = Math.hypot(p.vx, p.vy);
    const most = p.fly > 0 ? AIR.swipe.speed[1] * 1.3 : dough.fastest;
    const k = v > most ? most / v : 1;
    p.x += (p.vx * k * dt) / AIR.long;
    p.y += p.vy * k * dt;
    const { x, y } = p;
    keepIn(p, r);
    // Along the wall, not into it.
    if (p.x !== x) p.vx = 0;
    if (p.y !== y) p.vy = 0;
  }
}

/** Two that touch are one. The larger keeps its name. Returns who went into whom. */
export function merge(s: Dough, room: number): { into: Pocket; gone: number; small: number }[] {
  const done: { into: Pocket; gone: number; small: number }[] = [];
  for (let i = 0; i < s.pockets.length; i++) {
    for (let k = i + 1; k < s.pockets.length; k++) {
      const [a, b] = [s.pockets[i]!, s.pockets[k]!];
      if (apart(a.x, a.y, b.x, b.y) > AIR.dough.touch * (radiusOf(a.size / room) + radiusOf(b.size / room))) continue;
      const [into, gone] = b.size > a.size ? [b, a] : [a, b];
      swallow(into, gone, room);
      s.pockets.splice(gone === b ? k : i, 1);
      done.push({ into, gone: gone.id, small: gone.size });
      // Start again with the one that has grown.
      i = -1;
      break;
    }
  }
  return done;
}

/** `into` takes all of `gone`, and moves a little towards it. */
export function swallow(into: Pocket, gone: Pocket, room: number): void {
  const size = into.size + gone.size;
  const t = gone.size / size;
  for (const k of ['x', 'y', 'vx', 'vy'] as const) into[k] += (gone[k] - into[k]) * t;
  into.size = size;
  into.fly += (gone.fly - into.fly) * t;
  into.mine ||= gone.mine;
  keepIn(into, radiusOf(size / room));
}
