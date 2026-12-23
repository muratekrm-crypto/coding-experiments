/**
 * What hands do with things: lift them off the mat, carry, turn, open, hold two side by side, put down.
 * Every number here is a matter of feeling. If something feels wrong in the hand, change it here.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clock } from '../core/clock.ts';
import type { Drag, Input, Key, Pointer } from '../core/input.ts';
import { FEEL, Spring, type Feel } from '../core/spring.ts';
import type { Hit, LayerId, Rect, Stage } from '../render/stage.ts';
import type { MoveObj, Pose, Thing } from '../render/things.ts';
import type { Side, V2 } from '../render/types.ts';

/** Height of a held thing above the desk, and of one that is carried or only just lifted. */
export const HELD = 140, CARRIED = 44, LIFTED = 26;
/** A press becomes a drag after so many px. Degrees per px while turning. How long a turn runs on. How near a side draws it in. Nobody lets go faster than this, degrees per second. */
const DRAG = 6, TURN = .4, GLIDE = .26, NEAR = 15, FAST = 300;
const TAKE: Feel = { f: 4.2, z: .84 }, PUT: Feel = { f: 7, z: 1 }, SLIDE: Feel = { f: 5, z: 1 }, LEAN = { paper: 10, heavy: 5 }, REST = 300;
const CHANNELS = ['x', 'y', 'z', 'scale', 'roll', 'leanX', 'leanY', 'cx', 'cy', 'cz'] as const;
type Channel = (typeof CHANNELS)[number];

export interface HandEvent {
  type: 'lift' | 'take' | 'put' | 'drop' | 'turn' | 'settle' | 'work' | 'worked' | 'out' | 'in' | 'hover' | 'cannot';
  thing: Thing;
  /** Material of the thing; how hard, 0..1; how fast, px or degrees per second; where on the stage, for left and right in the ear. */
  mat: string; force: number; speed: number; x: number;
  side?: string; move?: string; open?: boolean; ms?: number; sound?: string | undefined;
}
interface Body {
  t: Thing; state: 'lies' | 'lifted' | 'carried' | 'held'; s: Record<Channel, Spring>;
  home: { x: number; y: number; roll: number };
  /** Where it is turning to, and how quickly it gets there (time constant, s). */
  yaw: number; pitch: number; tau: number; turning: boolean; side: string | null;
  zoom: number; nudges: Map<MoveObj, Spring>; falling: boolean;
  /** Number of the last time it was laid down, and the height of what it lies on. */
  laid: number; base: number;
}
export interface HoldOptions {
  /** Middle of a held thing, and the largest it gets there. */
  centre?: V2; size?: V2;
  /** Where things may lie. */
  mat?: Rect;
  /** 'flip': drag and keys go from side to side instead of turning freely. */
  mode?: 'free' | 'flip';
  /** Layers that get darker while something is in the hand. */
  dims?: LayerId[];
  /** A carried thing is let go at x, y over something else. 'stay': it lies there now, 'home': back to its place, 'gone': somebody took it. */
  drop?: (t: Thing, over: Hit | null, x: number, y: number) => 'stay' | 'home' | 'gone';
}

/** The same angle as `a`, less than half a turn away from `to`. */
const near = (a: number, to: number) => a + Math.round((to - a) / 360) * 360, between = (a: number, b: number) => Math.abs(a - near(b, a));

/** Size and middle of what is seen of a thing turned this way, in its own px. */
function spread(t: Thing, yaw: number, pitch: number) {
  const [lo, hi] = t.extent(), m = new Matrix4().makeRotationX(-pitch * Math.PI / 180).multiply(new Matrix4().makeRotationY(yaw * Math.PI / 180)), c: [number, number, number] = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], v = new Vector3(), r = [0, 0, 0];
  for (let i = 0; i < 8; i++) { v.set((i & 1 ? hi[0] : lo[0]) - c[0], (i & 2 ? hi[1] : lo[1]) - c[1], (i & 4 ? hi[2] : lo[2]) - c[2]).applyMatrix4(m); r[0] = Math.max(r[0]!, Math.abs(v.x)); r[1] = Math.max(r[1]!, Math.abs(v.y)); r[2] = Math.max(r[2]!, Math.abs(v.z)); }
  return { w: r[0]! * 2, h: r[1]! * 2, deep: r[2]!, c };
}

/** Where something lies on the mat, as a turned rectangle. */
interface Foot { x: number; y: number; w: number; h: number; a: number; top: number }
/** Do two turned rectangles overlap? They do not if some line fits between them. */
const overlap = (p: Foot, q: Foot) => ![p.a, p.a + 90, q.a, q.a + 90].some(deg => {
  const a = deg * Math.PI / 180, half = (f: Foot) => { const b = f.a * Math.PI / 180 - a; return (f.w * Math.abs(Math.cos(b)) + f.h * Math.abs(Math.sin(b))) / 2; };
  return Math.abs((q.x - p.x) * Math.cos(a) + (q.y - p.y) * Math.sin(a)) > half(p) + half(q);
});

export class Hold {
  mode: 'free' | 'flip'; readonly held: Thing[] = [];
  private readonly bodies = new Map<Thing, Body>(); private readonly ears = new Set<(e: HandEvent) => void>();
  private readonly centre: V2; private readonly size: V2; private readonly mat: Rect; private readonly dark = new Spring(1, { f: 3, z: 1 }, .002);
  private over: { b: Body; m: MoveObj } | null = null; private lastHover = -1e9; private count = 0; private readonly keep: (() => void)[];

  constructor(readonly stage: Stage, readonly input: Input, private readonly o: HoldOptions = {}) {
    this.centre = o.centre ?? [905, 650]; this.size = o.size ?? [840, 720]; this.mat = o.mat ?? [480, 520, 860, 540]; this.mode = o.mode ?? 'free';
    this.keep = [input.add({ down: p => this.press(p), move: p => this.hover(p), wheel: (p, k) => this.closer(k, p), key: k => this.key(k), leave: () => this.leave() }), clock.onStep(dt => this.step(dt), 5)];
  }
  on(fn: (e: HandEvent) => void): () => void { this.ears.add(fn); return () => this.ears.delete(fn); }
  end() { for (const f of this.keep) f(); }
  private say(type: HandEvent['type'], b: Body, more: Partial<HandEvent> = {}) { const e: HandEvent = { type, thing: b.t, mat: b.t.def.mat, force: .5, speed: 0, x: b.s.x.x, ...more }; for (const f of this.ears) f(e); }

  // ───────────────────────────────────────────────────────────── what hands can do; the desk may call all of this

  /** A thing lies on the desk from now on. */
  lay(t: Thing, x: number, y: number, roll = 0, now = true): this {
    let b = this.bodies.get(t); const l = t.def.lies ?? {};
    if (!b) {
      const s = Object.fromEntries(CHANNELS.map(c => [c, new Spring(t.pose[c], TAKE, c === 'scale' ? 5e-4 : .02)])) as Body['s']; b = { t, state: 'lies', s, home: { x, y, roll }, yaw: l.yaw ?? 0, pitch: l.pitch ?? 0, tau: .07, turning: false, side: null, zoom: 1, nudges: new Map(), falling: false, laid: 0, base: 0 }; this.bodies.set(t, b); const me = b;
      t.pose.yaw = b.yaw; t.pose.pitch = b.pitch; t.onMove = e => { if (e.phase === 'end') { this.pile(); this.aim(me, null); clock.wake(); } this.say(e.phase === 'start' ? 'work' : 'worked', me, { move: e.move, open: e.open, ms: e.ms, sound: e.sound, force: e.again ? .45 : .7 }); };
    }
    b.home = { x, y, roll }; b.state = 'lies'; b.laid = ++this.count; this.stage.put(t, 'papers', 10); this.pile(); this.aim(b, now ? null : SLIDE); if (now) this.jump(b); t.dress(b.s.scale.to); return this;
  }
  /** It is not on the desk any more. */
  forget(t: Thing) { const i = this.held.indexOf(t); if (i >= 0) this.held.splice(i, 1); this.bodies.delete(t); if (t.layer) this.stage.put(t, null); this.pile(); this.gather(); }
  /** Into the hand; beside another one that is held already. A third takes the place of the second. */
  take(t: Thing) {
    const b = this.bodies.get(t); if (!b || b.state === 'held') return; if (this.held.length > 1) this.put(this.held[1]!);
    b.state = 'held'; b.falling = false; b.zoom = 1; this.held.push(t); const [first] = t.sides; if (first && b.t.def.lies) this.turn(b, first.yaw, first.pitch, .08); b.side = first?.id ?? null; this.pile(); this.gather(TAKE); this.say('take', b);
  }
  /** Back to its place on the mat. Without a name: whatever was taken last. */
  put(t: Thing | undefined = this.held.at(-1)) {
    const b = t && this.bodies.get(t), i = t ? this.held.indexOf(t) : -1; if (!b || i < 0) return; this.held.splice(i, 1); this.lower(b); this.gather(SLIDE);
  }
  /** Turn it so that this side is seen. */
  show(t: Thing, side: string | Side, now = false) { const b = this.bodies.get(t), s = typeof side === 'string' ? t.sides.find(q => q.id === side) : side; if (!b || !s) return; this.turn(b, s.yaw, s.pitch, .085); if (now) { this.arrive(b); t.stand(); } clock.wake(); }
  /** The side that is seen now, or null while it is turned some other way. */
  side(t: Thing): string | null { return this.bodies.get(t)?.side ?? null; }
  /** Take the thing in this slot out, into the other hand. */
  pull(t: Thing, slot: string) {
    const b = this.bodies.get(t), s = t.slots.get(slot); if (!b || !s || !t.reach(slot)) return; const i = t.empty(slot)!, [ox, oy, oz] = s.def.out ?? [0, -60, 40];
    // It leaves in the direction that `out` names, seen with the thing as it is turned now.
    const v = new Vector3(ox, oy, oz).applyQuaternion(new Quaternion().setFromRotationMatrix(t.node.matrix)), p = { ...i.pose }; this.lay(i, this.mat[0] + this.mat[2] * .5, this.mat[1] + this.mat[3] * .7); const c = this.bodies.get(i)!; Object.assign(i.pose, p); for (const k of CHANNELS) c.s[k].jump(p[k]); c.yaw = near(0, p.yaw); c.pitch = 0;
    this.stage.put(i, 'held', 1); this.say('out', c, { force: .4 }); if (this.held.includes(t)) this.take(i); else this.lower(c); c.s.x.v = v.x * 9; c.s.y.v = v.y * 9; c.s.z.v = v.z * 9; this.gather();
  }
  /** Put a thing into a slot of another. */
  insert(i: Thing, t: Thing, slot: string) { const b = this.bodies.get(i), at = this.held.indexOf(i); if (at >= 0) this.held.splice(at, 1); this.bodies.delete(i); t.fill(slot, i); if (b) this.say('in', b, { force: .4 }); this.pile(); this.gather(); }
  /** Work a movable part. It shakes its head if it cannot. */
  work(t: Thing, move: string) {
    const b = this.bodies.get(t), m = t.moves.get(move); if (!b || !m) return; this.rest(b, m);
    if (t.stuck(m)) { this.shake(b, m); this.say('cannot', b, { move, force: .3 }); return; } void t.work(move);
  }
  /** End every movement at once. True if there was one. */
  finish(): boolean { let any = false; for (const b of this.bodies.values()) { if (b.t.finish()) any = true; this.aim(b, null); if (b.falling || b.turning || CHANNELS.some(c => !b.s[c].still)) { any = true; this.jump(b); } } this.dark.jump(this.dark.to); clock.wake(); return any; }

  // ───────────────────────────────────────────────────────────── targets

  private lower(b: Body) { const l = b.t.def.lies ?? {}; this.drop(b); b.zoom = 1; this.turn(b, l.yaw ?? 0, l.pitch ?? 0, .05); this.leave(); }
  /** Down on to the mat, on top of whatever lies there. */
  private drop(b: Body) { b.state = 'lies'; b.falling = true; b.laid = ++this.count; this.pile(); this.aim(b, PUT); clock.wake(); }
  /** Things lie on top of each other, not in each other: works out how high each one lies, from the bottom of the pile upwards. */
  private pile() {
    const feet: Foot[] = [];
    for (const b of [...this.bodies.values()].filter(o => o.state === 'lies').sort((p, q) => p.laid - q.laid)) {
      const l = b.t.def.lies ?? {}, e = spread(b.t, l.yaw ?? 0, l.pitch ?? 0), k = this.rests(b.t), f: Foot = { x: b.home.x, y: b.home.y, w: e.w * k, h: e.h * k, a: b.home.roll, top: 0 }, base = Math.max(0, ...feet.filter(o => overlap(o, f)).map(o => o.top));
      f.top = base + e.deep * 2 * k + .5; feet.push(f); if (b.base !== base) { b.base = base; this.aim(b, PUT); clock.wake(); }
    }
  }
  /** Finds places for what is held: one in the middle, two side by side. */
  private gather(feel: Feel | null = null) { for (const t of this.held) this.aim(this.bodies.get(t)!, feel); this.dark.to = this.held.length ? .7 : 1; clock.wake(); }
  /** Sets the targets of a body for its state. */
  private aim(b: Body, feel: Feel | null) {
    const { t, s } = b, e = spread(t, b.yaw, b.pitch), set = (c: Channel, v: number) => { s[c].to = v; if (feel) s[c].feel = feel; }; [e.c[0], e.c[1], e.c[2]].forEach((v, i) => set((['cx', 'cy', 'cz'] as const)[i]!, v));
    if (b.state === 'held') {
      const n = this.held.length, i = this.held.indexOf(t), w = n > 1 ? this.size[0] / 2 : this.size[0], h = this.size[1], k = Math.min(1, w / e.w, h / e.h) * b.zoom, [cx, cy] = this.centre, x = cx + (n > 1 ? (i - .5) * w : 0);
      // What is larger than its place slides under the pointer, so that every corner can be reached.
      const ux = Math.max(-1, Math.min(1, (this.input.x - x) / (w * .42))), uy = Math.max(-1, Math.min(1, (this.input.y - cy) / (h * .42))), out = this.input.inside;
      set('scale', k); set('z', HELD); set('x', x - (out ? ux * Math.max(0, e.w * k - w) * .5 : 0)); set('y', cy - (out ? uy * Math.max(0, e.h * k - h) * .5 : 0)); set('roll', 0); set('leanX', 0); set('leanY', 0);
      if (t.layer?.id !== 'held') this.stage.put(t, 'held', 1); if (Math.abs(k - t.pose.scale) > .02) t.dress(k, 0); return;
    }
    const k = this.rests(t), up = b.state === 'lifted' ? LIFTED : b.state === 'carried' ? CARRIED : 0; set('scale', k * (up ? 1.04 : 1)); set('z', up + b.base + e.deep * k); if (b.state !== 'carried') { set('x', b.home.x); set('y', b.home.y); set('roll', b.home.roll); }
  }
  /** Size on the mat. */
  private rests(t: Thing) { const l = t.def.lies ?? {}, e = spread(t, l.yaw ?? 0, l.pitch ?? 0); return Math.min(1, t.def.rest ?? 1, REST / Math.max(e.w, e.h)); }
  /** The turn is over: which side is it on now? */
  private arrive(b: Body): Side | null { const p = b.t.pose; p.yaw = b.yaw; p.pitch = b.pitch; b.turning = false; const side = this.nearest(b, p.yaw, p.pitch, .5); b.side = side?.id ?? null; return side; }
  private jump(b: Body) { const p = b.t.pose; for (const c of CHANNELS) { b.s[c].jump(b.s[c].to); p[c] = b.s[c].x; } this.arrive(b); if (b.falling) this.landed(b); b.t.stand(); }
  private landed(b: Body) { b.falling = false; this.stage.put(b.t, 'papers', 10); b.s.scale.v -= .55 * b.s.scale.to; b.t.dress(b.s.scale.to); this.say('put', b, { force: .25 + .6 * (b.t.def.weight ?? .3) }); }

  // ───────────────────────────────────────────────────────────── turning

  private thin(b: Body) { const e = spread(b.t, 0, 0); return e.deep * 2 < Math.max(e.w, e.h) * .12; }
  private turn(b: Body, yaw: number, pitch: number, tau: number) { b.yaw = near(yaw, b.t.pose.yaw); b.pitch = near(pitch, b.t.pose.pitch); b.tau = tau; b.turning = true; b.side = null; clock.wake(); }
  /** Let go with this speed: it runs on, and if a side is near, comes to rest on it. */
  private glide(b: Body, vy: number, vp: number) {
    const v = Math.hypot(vy, vp), c = v > FAST ? FAST / v : 1; vy *= c; vp *= c;
    const p = b.t.pose, yaw = p.yaw + vy * GLIDE, lim = this.thin(b) ? 1e9 : 90, pitch = Math.max(-lim, Math.min(lim, p.pitch + vp * GLIDE)), s = this.nearest(b, yaw, pitch, NEAR);
    b.yaw = s && !s.round ? near(s.yaw, yaw) : yaw; b.pitch = s ? near(s.pitch, pitch) : pitch; b.tau = GLIDE * (Math.hypot(vy, vp) < 60 ? .45 : 1); b.turning = true; b.side = null;
  }
  private nearest(b: Body, yaw: number, pitch: number, within: number, sides = b.t.sides): Side | null { let best: Side | null = null, d = within; for (const s of sides) { const q = Math.max(between(pitch, s.pitch), s.round ? 0 : between(yaw, s.yaw) * Math.max(.15, Math.cos(s.pitch * Math.PI / 180))); if (q <= d) { d = q; best = s; } } return best; }
  /** The next side in a direction, for the mode without free turning. Round things go on by a sixth; what has only two sides shows the other one. */
  private flip(b: Body, dx: number, dy: number) {
    const { yaw, pitch } = b, all = b.t.sides; let best: Side | null = null, d = 1e9;
    if (dx && this.nearest(b, yaw, pitch, 30)?.round) { this.turn(b, yaw + dx * 60, pitch, .075); this.say('turn', b, { speed: 500 }); return; }
    for (const s of all) {
      const aside = s.round ? 0 : between(s.yaw, yaw), on = dx ? ((((s.yaw - yaw) * dx) % 360) + 360) % 360 : (s.pitch - pitch) * dy, q = on + (dx ? between(s.pitch, pitch) * 2 : aside);
      if (on > 1 && !(dx && s.round) && q < d) { d = q; best = s; }
    }
    if (best) { this.turn(b, best.round ? yaw : best.yaw, best.pitch, .075); this.say('turn', b, { speed: 500 }); } else if (all.length < 3) this.other(b);
  }
  /** The other side. Whatever has a front and a back goes from one to the other, also from somewhere in between; everything else goes on to its next side. */
  private other(b: Body) {
    const { yaw, pitch } = b, all = b.t.sides, two = all.filter(s => s.id === 'front' || s.id === 'back'), now = this.nearest(b, yaw, pitch, 999, two.length > 1 ? two : all), s = two.length > 1 ? two.find(q => q !== now)! : all[(all.indexOf(now ?? all[0]!) + 1) % all.length]!;
    this.turn(b, s.round ? yaw : s.yaw, s.pitch, .085); this.say('turn', b, { speed: 700 });
  }

  // ───────────────────────────────────────────────────────────── pointer

  private find(p: { x: number; y: number }): { hit: Hit; b: Body } | null { const hit = this.stage.pick(p.x, p.y, { layers: ['held', 'papers'] }), b = hit?.thing && this.bodies.get(hit.thing.outermost); return hit && b ? { hit, b } : null; }
  private press(p: Pointer): Drag | boolean {
    if (p.button === 2) { if (!this.held.length) return false; this.put(this.find(p)?.b.state === 'held' ? this.find(p)!.b.t : undefined); return true; } if (p.button) return false;
    if ([...this.bodies.values()].some(b => b.t.finish())) return true; // a click ends what is running
    const f = this.find(p); if (f && f.b.state !== 'held') return this.grab(f.b, p);
    const b = f?.b ?? (this.held.length ? this.bodies.get(this.held.at(-1)!)! : null); return b ? this.handle(b, f?.hit ?? null, p) : false;
  }
  /** A thing on the mat: up at once; then either into the hand or carried about. */
  private grab(b: Body, p: Pointer): Drag {
    const from = { x: p.x, y: p.y }, off = { x: b.s.x.x - p.x, y: b.s.y.x - p.y }; let far = false, last = p.t, vx = 0, vy = 0; b.state = 'lifted'; this.pile(); this.stage.put(b.t, 'papers', 11); this.aim(b, FEEL.lift); this.say('lift', b, { force: .3 }); clock.wake();
    const heavy = (b.t.def.weight ?? .3) > .5, most = heavy ? LEAN.heavy : LEAN.paper; b.s.leanX.feel = b.s.leanY.feel = heavy ? FEEL.heavy : FEEL.paper;
    return {
      move: q => {
        if (!far && Math.hypot(q.x - from.x, q.y - from.y) < DRAG) return; if (!far) { far = true; b.state = 'carried'; this.stage.put(b.t, 'held', 5); this.aim(b, FEEL.lift); }
        b.s.x.jump(q.x + off.x); b.s.y.jump(q.y + off.y); const dt = Math.max(4, q.t - last) / 1000; last = q.t; vx += (q.dx / dt - vx) * .4; vy += (q.dy / dt - vy) * .4; const lean = (v: number) => Math.max(-most, Math.min(most, v * .012)); b.s.leanX.to = lean(vx); b.s.leanY.to = -lean(vy); this.calm(b);
      },
      up: q => {
        b.s.leanX.to = b.s.leanY.to = 0; if (!far) { this.take(b.t); return; }
        const over = this.stage.pick(q.x, q.y, { skip: i => i === b.t }), [mx, my, mw, mh] = this.mat, inMat = b.s.x.x > mx && b.s.x.x < mx + mw && b.s.y.x > my && b.s.y.x < my + mh; const t = over?.thing?.outermost;
        const slot = t && [...t.slots.values()].find(s => !s.thing && s.def.holds === b.t.id && (!s.def.when || t.isOpen(s.def.when))); if (t && slot) { this.insert(b.t, t, slot.def.id); return; }
        const say = this.o.drop?.(b.t, over, q.x, q.y) ?? (inMat ? 'stay' : 'home'); if (say === 'gone') return; if (say === 'stay') b.home = { x: b.s.x.x, y: b.s.y.x, roll: b.home.roll }; this.drop(b); this.say('drop', b, { speed: Math.hypot(vx, vy) });
      },
      cancel: () => { b.s.leanX.to = b.s.leanY.to = 0; this.drop(b); },
    };
  }
  /** The pointer has stopped although the button is down: the lean goes back to level. */
  private calmer: (() => void) | null = null;
  private calm(b: Body) { this.calmer?.(); this.calmer = clock.after(50, () => { b.s.leanX.to = b.s.leanY.to = 0; clock.wake(); }); }

  /** A held thing: drag turns it, a click works what is under the pointer, a click beside it puts it down. */
  private handle(b: Body, hit: Hit | null, p: Pointer): Drag {
    const from = { x: p.x, y: p.y }, pose = b.t.pose; let far = false, last = p.t, vy = 0, vp = 0, raw = pose.pitch, sum = 0;
    return {
      move: q => {
        if (!far) { if (Math.hypot(q.x - from.x, q.y - from.y) < DRAG) return; far = true; this.leave(); this.say('turn', b, {}); if (this.mode === 'free') { b.turning = false; b.side = null; q.dx = q.x - from.x; q.dy = q.y - from.y; } raw = pose.pitch; }
        if (this.mode === 'flip') { const x = q.x - from.x, y = q.y - from.y, side = Math.abs(x) > Math.abs(y); pose.leanX = b.s.leanX.jump(side ? Math.max(-16, Math.min(16, x * .12)) : 0).x; pose.leanY = b.s.leanY.jump(side ? 0 : Math.max(-16, Math.min(16, y * .12))).x; b.t.stand(); return; }
        const dt = Math.max(4, q.t - last) / 1000, dy = q.dx * TURN, dp = q.dy * TURN; last = q.t; vy += (dy / dt - vy) * .5; vp += (dp / dt - vp) * .5; pose.yaw += dy; raw += dp; sum += Math.abs(dy) + Math.abs(dp);
        // Thin things can be tipped right over: at the edge they change sides, so that the back is never upside down.
        if (this.thin(b)) { if (raw > 90) { raw -= 180; pose.yaw += 180; } else if (raw < -90) { raw += 180; pose.yaw += 180; } pose.pitch = raw; } else pose.pitch = Math.abs(raw) <= 90 ? raw : Math.sign(raw) * (90 + (1 - 1 / (1 + (Math.abs(raw) - 90) / 40)) * 14);
        b.yaw = pose.yaw; b.pitch = pose.pitch; if (sum > 45) { sum = 0; this.say('turn', b, { speed: Math.hypot(vy, vp) }); } b.t.stand();
      },
      up: q => {
        if (this.mode === 'flip' && far) { const x = q.x - from.x, y = q.y - from.y; b.s.leanX.to = b.s.leanY.to = 0; b.s.leanX.feel = b.s.leanY.feel = FEEL.lift; if (Math.max(Math.abs(x), Math.abs(y)) > 50) this.flip(b, Math.abs(x) > Math.abs(y) ? Math.sign(x) : 0, Math.abs(x) > Math.abs(y) ? 0 : Math.sign(y)); clock.wake(); return; }
        if (far) { const still = q.t - last > 70; this.glide(b, still ? 0 : vy, still ? 0 : vp); clock.wake(); return; }
        if (!hit) { this.put(b.t); return; }
        const inner = hit.thing !== b.t ? hit.thing : null; let i = inner; while (i?.within && i.within.thing !== b.t) i = i.within.thing; if (i?.within && b.t.reach(i.within.slot)) { this.pull(b.t, i.within.slot); return; }
        const m = b.t.moveOf(hit.part); if (m) this.work(b.t, m.name);
      },
      cancel: () => { b.s.leanX.to = b.s.leanY.to = 0; this.glide(b, 0, 0); clock.wake(); },
    };
  }

  private hover(p: Pointer): boolean {
    if (this.held.some(t => this.bodies.get(t)!.zoom > 1)) this.gather(SLIDE);
    const f = this.find(p), inner = f && f.hit.thing !== f.b.t ? f.hit.thing : null, m = f && f.b.state === 'held' && !inner ? f.b.t.moveOf(f.hit.part) : null; if (this.over && this.over.m !== m) this.leave();
    this.input.cursor(!f ? 'default' : m || f.b.state !== 'held' || (inner?.within && f.b.t.reach(inner.within.slot)) ? 'pointer' : 'grab'); if (!f) return false;
    if (m && !this.over && !m.run) { this.over = { b: f.b, m }; let s = f.b.nudges.get(m); if (!s) f.b.nudges.set(m, (s = new Spring(0, FEEL.nudge, 1e-4))); s.to = f.b.t.shiftFor(m, [f.hit.x, f.hit.y, f.hit.z], 3); if (clock.now - this.lastHover > 120) { this.lastHover = clock.now; this.say('hover', f.b, { move: m.name, force: .1 }); } clock.wake(); }
    return true;
  }
  private leave() { if (!this.over) return; const s = this.over.b.nudges.get(this.over.m); if (s) s.to = 0; this.over = null; clock.wake(); }
  private rest(b: Body, m: MoveObj) { b.nudges.delete(m); m.nudge = 0; if (this.over?.m === m) this.over = null; }
  /** Two short shakes of 3 px: this does not move now. */
  private shake(b: Body, m: MoveObj) { const h = b.t.box(), k = Math.abs(b.t.shiftFor(m, [h[0] + h[2] / 2, h[1] + h[3] / 2, HELD], 3)); clock.tween(120, t => { m.nudge = k * Math.sin(t * Math.PI * 4) * (1 - t * .4); b.t.bend(m); }, t => t, () => { m.nudge = 0; b.t.bend(m); }); }
  private closer(k: number, p: Pointer): boolean { const f = this.find(p), b = f?.b.state === 'held' ? f.b : this.held.length === 1 ? this.bodies.get(this.held[0]!)! : null; if (!b) return false; b.zoom = Math.max(1, Math.min(2.6, b.zoom * 1.13 ** k)); this.gather(SLIDE); return true; }

  private key(k: Key): boolean {
    const t = this.held.at(-1), b = t && this.bodies.get(t); if (!b || k.ctrl) return false; const dx = k.key === 'right' ? 1 : k.key === 'left' ? -1 : 0, dy = k.key === 'down' ? 1 : k.key === 'up' ? -1 : 0;
    if (dx || dy) {
      if (this.mode === 'flip') { if (!k.repeat) this.flip(b, dx, dy); return true; } const st = k.shift ? 10 : 30, to = (v: number, d: number) => (d ? (d > 0 ? Math.floor(v / st + 1.01) : Math.ceil(v / st - 1.01)) * st : v); let yaw = to(b.yaw, dx), pitch = to(b.pitch, dy);
      if (Math.abs(pitch) > 90) { if (this.thin(b)) { pitch -= Math.sign(pitch) * 180; yaw += 180; b.t.pose.pitch -= Math.sign(pitch) * -180; b.t.pose.yaw += 180; } else pitch = Math.sign(pitch) * 90; } b.yaw = yaw; b.pitch = pitch; b.tau = .07; b.turning = true; b.side = null; this.say('turn', b, { speed: 200 }); clock.wake(); return true;
    }
    if (k.key === 'f') { this.other(b); return true; } if (k.key === 'escape') { this.put(); return true; } if (k.key === '+' || k.key === '-') { b.zoom = Math.max(1, Math.min(2.6, b.zoom * (k.key === '+' ? 1.25 : .8))); this.gather(SLIDE); return true; }
    if (k.key === 'e') { if (b.t.finish()) return true; const all = [...b.t.moves.values()].filter(m => m.def.hand !== false), open = all.filter(m => m.kind !== 'spin' && !m.def.back), next = this.over?.b === b ? this.over.m : open.find(m => m.to < 1) ?? open.at(-1) ?? all[0]; if (next) this.work(b.t, next.name); return true; }
    return false;
  }

  // ───────────────────────────────────────────────────────────── every frame

  private step(dt: number): boolean {
    let busy = false; if (this.dark.step(dt)) busy = true; for (const id of this.o.dims ?? ['hall', 'bench', 'person', 'counter']) { const l = this.stage.layers[id]; if (l.dim !== this.dark.x) { l.dim = this.dark.x; this.stage.invalidate(); } }
    for (const b of this.bodies.values()) {
      const { t, s } = b, p = t.pose; let on = false;
      for (const [m, n] of b.nudges) { const was = n.x, more = n.step(dt); if (n.x !== was && !m.run) { m.nudge = n.x; t.bend(m); } if (more) on = true; else if (!n.to) b.nudges.delete(m); }
      if (t.moving) { this.aim(b, null); on = true; }
      if (b.turning) { const k = 1 - Math.exp(-dt / b.tau); p.yaw += (b.yaw - p.yaw) * k; p.pitch += (b.pitch - p.pitch) * k; on = true; if (Math.abs(b.yaw - p.yaw) + Math.abs(b.pitch - p.pitch) < .06) { const side = this.arrive(b); if (b.state === 'held') { this.aim(b, null); if (side) this.say('settle', b, { side: side.id, force: .3 }); } } }
      for (const c of CHANNELS) { if (s[c].step(dt)) on = true; if (p[c] !== s[c].x) { p[c] = s[c].x; on = true; } }
      if (b.falling && p.z - s.z.to < 5) { this.landed(b); on = true; } if (on) { t.stand(); busy = true; }
    }
    return busy;
  }
}
