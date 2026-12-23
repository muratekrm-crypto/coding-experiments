/** A thing on the stage: a tree of parts with joints, built from a ThingDef. What a hand does with it is in desk/hold.ts. */
import { BufferAttribute, Euler, Group, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { clock, ease, type Tween } from '../core/clock.ts';
import { FaceObj, geometry } from './face.ts';
import { facesOf, Sheet, type FaceMesh } from './geo.ts';
import { hitFace } from './pick.ts';
import { PRIO, type Plate } from './plates.ts';
import { plateDef, sidesOf, thingDef } from './registry.ts';
import type { ReliefMesh } from './relief.ts';
import type { Hit, Layer, Rect, Stage } from './stage.ts';
import type { Face, Flags, Geo, Joint, Move, Part, Plain, Skin, Slot, ThingDef, V3 } from './types.ts';

const RAD = Math.PI / 180, UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), FAR = new Vector3(0, 0, 1);
/** Times when nothing else is given, ms, and how much shorter they are from the second time on. */
const MS = { hinge: 280, slide: 220, lift: 320, spin: 170, fold: 160 }, AGAIN = .38, LAP = 40;
const NOTHING: Plain = { ink: '#2c2720', cut: 'plain' };

/** Where a thing is and how it is turned. */
export interface Pose {
  x: number; y: number; z: number; scale: number;
  /** Turned around its upright axis, then tipped towards the player. See Side in types.ts. */
  yaw: number; pitch: number;
  /** Turned on the desk like the hand of a clock. */
  roll: number;
  /** Small lean from being moved: right side and lower side away from the player, degrees. */
  leanX: number; leanY: number;
  /** The point of the thing that lies at x, y, z: usually the middle of what is seen now. */
  cx: number; cy: number; cz: number;
}
export interface PartObj { def: Part; node: Group; arm: Group; faces: FaceObj[]; sheet: Sheet | null; up: PartObj | null; move: MoveObj | null; there: boolean }
export interface MoveObj {
  name: string; def: Move; kind: Joint['type']; parts: PartObj[];
  /** 0 shut, 1 open; for spin the number of stops it has gone. */
  at: number; to: number;
  /** Small shift under the pointer, in the same measure. */
  nudge: number;
  ms: number; done: [shut: number, open: number]; run: Tween | null;
}
export interface SlotObj { def: Slot; node: Group; thing: Thing | null }
export interface MoveEvent { thing: Thing; move: string; phase: 'start' | 'end'; open: boolean; ms: number; sound: string | undefined; again: boolean }

const shapes = new Map<string, { f: FaceMesh; g: BufferGeometry }[]>();
/** Meshes of a shape; things of the same shape share them. */
function shape(g: Geo) { const k = JSON.stringify(g); let s = shapes.get(k); if (!s) shapes.set(k, (s = facesOf(g).map(f => ({ f, g: geometry(f) })))); return s; }

/** Brings a relief from the worker into place: `turn` 'back' faces away from the player, 'mirror' is the front seen from behind. */
function reliefGeometry(m: ReliefMesh, turn: 'front' | 'back' | 'mirror', depth: number, bend: number, w: number): BufferGeometry {
  const n = m.pos.length / 3, pos = new Float32Array(m.pos), nor = new Float32Array(m.nor), tu = new Float32Array(m.tu), idx = new Uint32Array(m.idx), sx = turn === 'back' ? -1 : 1, sz = turn === 'front' ? 1 : -1, R = bend ? w / (bend * RAD) : 0;
  if (turn === 'mirror') for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]!; idx[i + 1] = idx[i + 2]!; idx[i + 2] = t; }
  for (let i = 0; i < n; i++) {
    const j = i * 3; let x = pos[j]! * sx, z = pos[j + 2]! * depth * sz, nx = nor[j]! * sx, nz = nor[j + 2]! * sz, ux = tu[j]! * sx, uz = 0;
    if (R) { const a = x / R, c = Math.cos(a), s = Math.sin(a), k = 1 / (1 + z / R); x = (R + z) * s; z = (R + z) * c - R; [nx, nz] = [nx * c + nz * s, nz * c - nx * s]; uz = -ux * s * k; ux *= c * k; }
    pos[j] = x; pos[j + 2] = z; nor[j] = nx; nor[j + 2] = nz; tu[j] = ux; tu[j + 2] = uz;
  }
  return geometry({ face: 'front', w: 0, h: 0, pos, uv: m.uv, nor, tu, tv: m.tv, idx });
}

const holds = (flags: Flags, cond: string | undefined) => !cond || (cond[0] === '!' ? !flags[cond.slice(1)] : !!flags[cond]);

export class Thing {
  readonly node = new Group(); layer: Layer | null = null; order = 0;
  readonly pose: Pose = { x: 0, y: 0, z: 0, scale: 1, yaw: 0, pitch: 0, roll: 0, leanX: 0, leanY: 0, cx: 0, cy: 0, cz: 0 };
  readonly parts = new Map<string, PartObj>(); readonly moves = new Map<string, MoveObj>(); readonly slots = new Map<string, SlotObj>();
  readonly flags: Flags;
  /** The thing and slot this one is in. */
  within: { thing: Thing; slot: string } | null = null;
  /** Hears about every movement, for the sound. */
  onMove: ((e: MoveEvent) => void) | null = null;
  /** Has been given its plates. */
  dressed = false;
  /** Texels per px the plates are wanted at. */
  private fine = 1; private bounds: [V3, V3] | null = null;

  constructor(readonly stage: Stage, readonly id: string, readonly def: ThingDef, flags: Flags = {}) {
    this.flags = { ...def.flags, ...flags }; this.node.matrixAutoUpdate = false;
    const build = (p: Part, up: PartObj | null) => {
      const node = new Group(), arm = new Group(), o: PartObj = { def: p, node, arm, faces: [], sheet: null, up, move: null, there: true };
      if (this.parts.has(p.id)) throw new Error(`${id}: two parts are called ${p.id}`); this.parts.set(p.id, o);
      node.position.set(...(p.at ?? [0, 0, 0])); if (p.rot) node.setRotationFromEuler(new Euler(p.rot[0] * RAD, p.rot[1] * RAD, p.rot[2] * RAD, 'ZYX')); if (p.scale) node.scale.setScalar(p.scale);
      arm.matrixAutoUpdate = false; node.add(arm); (up?.arm ?? this.node).add(node); if (p.geo) this.shell(o, p.geo); if (p.joint) this.join(o, p.joint); for (const c of p.parts ?? []) build(c, o);
    };
    for (const p of def.parts) build(p, null);
    // Movements stand in the order in which the author has written them down: the E key goes through them that way.
    const names = Object.keys(def.moves ?? {}), place = (m: MoveObj) => (names.includes(m.name) ? names.indexOf(m.name) : 99), all = [...this.moves.values()].sort((a, b) => place(a) - place(b)); this.moves.clear(); for (const m of all) this.moves.set(m.name, m);
    for (const s of def.slots ?? []) { const on = this.parts.get(s.part); if (!on) throw new Error(`${id}: slot ${s.id} is on a part that does not exist`); const n = new Group(); n.position.set(...(s.at ?? [0, 0, 0])); if (s.rot) n.setRotationFromEuler(new Euler(s.rot[0] * RAD, s.rot[1] * RAD, s.rot[2] * RAD, 'ZYX')); if (s.scale) n.scale.setScalar(s.scale); on.arm.add(n); this.slots.set(s.id, { def: s, node: n, thing: null }); }
    for (const m of this.moves.values()) this.bend(m); this.stand();
  }

  // ───────────────────────────────────────────────────────────── building

  private shell(o: PartObj, g: Geo) {
    const { shared } = this.stage, add = (face: Face, geo: BufferGeometry, w: number, h: number, cutOut: boolean) => { const f = new FaceObj(shared, geo, w, h, { cutOut }); f.name = face; f.casts(this.def.casts !== false); f.bright(this.def.casts === false); o.faces.push(f); o.arm.add(f); return f; };
    if (g.kind === 'sheet') { o.sheet = new Sheet(g.w, g.h, g.thick ?? 1, g.folds ?? []); for (const m of o.sheet.faces) add(m.face, geometry(m), g.w, g.h, true); return; }
    if (g.kind !== 'relief') { for (const { f, g: geo } of shape(g)) add(f.face, geo, f.w, f.h, false); return; }
    // A relief gets its mesh together with its plate.
    const own = !!(o.def.skin?.back ?? o.def.skin?.all);
    for (const face of ['front', 'back'] as const) {
      const f = add(face, geometry({ face, w: 0, h: 0, pos: new Float32Array(9), uv: new Float32Array(6), nor: new Float32Array(9), tu: new Float32Array(9), tv: new Float32Array(9), idx: new Uint32Array(3) }), 1, 1, false); let had: Plate | null = null;
      f.onDressed = () => { const p = f.plate; this.stage.invalidate(); if (!p?.mesh || p === had) return; had = p; f.natural(p.w, p.h); f.geometry.dispose(); f.geometry = reliefGeometry(p.mesh, face === 'front' ? 'front' : own ? 'back' : 'mirror', g.depth ?? 1, g.bend ?? 0, p.w); this.bounds = null; };
    }
  }
  private join(o: PartObj, j: Joint) {
    const name = j.move ?? o.def.id, def = this.def.moves?.[name] ?? {}; let m = this.moves.get(name);
    if (!m) { const n = j.type === 'fold' ? (o.sheet?.folds.length ?? 1) : 1, at = def.open ? 1 : 0; this.moves.set(name, (m = { name, def, kind: j.type, parts: [], at, to: at, nudge: 0, ms: def.ms ?? (j.type === 'fold' ? foldTimes(o.sheet!).total : MS[j.type] * n), done: [0, 0], run: null })); }
    m.parts.push(o); o.move = m;
  }

  // ───────────────────────────────────────────────────────────── plates and flags

  private skin(o: PartObj, face: string): Skin { const s = o.def.skin, own = s?.[face as Face] ?? s?.all; return own ?? (o.def.geo?.kind === 'relief' && s?.front ? s.front : NOTHING); }
  /** The switches among the flags of the thing that a plate listens to. */
  private pick(id: string, v: Flags = {}): Plate { const f: Flags = { ...v }; for (const n of plateDef(id)?.flags ?? []) if (this.flags[n] !== undefined) f[n] = this.flags[n]!; return this.stage.plates.get(id, f); }
  /** Puts the right plates on all faces, for a size of so many stage px per px of the thing. */
  dress(scale = this.pose.scale, prio = PRIO.seen): this {
    this.fine = scale; this.dressed = true; for (const o of this.parts.values()) {
      o.there = holds(this.flags, o.def.if) && (o.up?.there ?? true); let k = scale; for (let q: PartObj | null = o; q; q = q.up) k *= q.def.scale ?? 1;
      for (const f of o.faces) { f.want(o.there); if (!o.there) continue; const s = this.skin(o, f.name), relief = o.def.geo?.kind === 'relief'; if (typeof s === 'string') f.wear(this.pick(s), this.stage.density(k), prio, relief); else if ('plate' in s) f.wear(this.pick(s.plate, s.v), this.stage.density(k), prio, relief); else f.wear(s, 1); }
    }
    for (const s of this.slots.values()) s.thing?.dress(scale * (s.def.scale ?? 1), prio); this.bounds = null; this.stage.invalidate(); return this;
  }
  /** Change a flag: scratched, burnt, without its button. Parts and plates follow. */
  set(flag: string, value: Flags[string]) { if (this.flags[flag] === value) return; this.flags[flag] = value; this.dress(this.fine); }

  // ───────────────────────────────────────────────────────────── standing

  /** Writes the pose down. Call it after changing `pose`. */
  stand() {
    const p = this.pose, q = new Quaternion().setFromAxisAngle(FAR, p.roll * RAD).multiply(new Quaternion().setFromAxisAngle(UP, p.leanX * RAD)).multiply(new Quaternion().setFromAxisAngle(RIGHT, -(p.pitch + p.leanY) * RAD)).multiply(new Quaternion().setFromAxisAngle(UP, p.yaw * RAD));
    this.node.matrix.compose(new Vector3(p.x, p.y, p.z), q, new Vector3(p.scale, p.scale, p.scale)).multiply(new Matrix4().makeTranslation(-p.cx, -p.cy, -p.cz)); this.node.matrixWorldNeedsUpdate = true;
    for (const o of this.parts.values()) for (const f of o.faces) f.order(this.order); this.stage.invalidate();
  }
  /** Corners of the box around everything, in the coordinates of the thing. */
  extent(): [min: V3, max: V3] {
    if (this.bounds) return this.bounds; const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9], c = new Vector3(), grow = (v: Vector3) => { lo[0] = Math.min(lo[0], v.x); lo[1] = Math.min(lo[1], v.y); lo[2] = Math.min(lo[2], v.z); hi[0] = Math.max(hi[0], v.x); hi[1] = Math.max(hi[1], v.y); hi[2] = Math.max(hi[2], v.z); };
    this.each((o, f, m) => { const g = f.geometry; if (!g.boundingBox) g.computeBoundingBox(); let { min, max } = g.boundingBox!; if (o.def.geo?.kind === 'relief' && min.x === max.x) { const p = plateSize(this.skin(o, f.name)); min = new Vector3(-p[0] / 2, -p[1] / 2, -10); max = new Vector3(p[0] / 2, p[1] / 2, 10); } for (let i = 0; i < 8; i++) grow(c.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(m)); });
    return (this.bounds = lo[0] > hi[0] ? [[0, 0, 0], [0, 0, 0]] : [lo, hi]);
  }
  /** Every face that is there, with its place in the thing. */
  each(fn: (o: PartObj, f: FaceObj, m: Matrix4) => void, base = new Matrix4()) {
    const m = new Matrix4(), go = (g: Group, at: Matrix4) => { g.updateMatrix(); return at.clone().multiply(g.matrix); };
    const walk = (o: PartObj, at: Matrix4): void => { if (!o.there) return; const a = go(o.node, at).multiply(o.arm.matrix); for (const f of o.faces) fn(o, f, m.copy(a)); for (const c of o.def.parts ?? []) walk(this.parts.get(c.id)!, a); for (const s of this.slots.values()) if (s.thing && s.def.part === o.def.id) s.thing.each(fn, go(s.node, a).multiply(s.thing.node.matrix)); };
    for (const p of this.def.parts) walk(this.parts.get(p.id)!, base);
  }
  /** The thing that this one is in, or in turn the one around that: what a hand takes hold of. */
  get outermost(): Thing { let t: Thing = this; while (t.within) t = t.within.thing; return t; }
  /** Box on the stage that it covers now, to the pixel; also while it is inside another thing. */
  box(): Rect {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const v = new Vector3(), out = this.outermost, dx = out.layer ? this.stage.shift(out.layer) : 0, at = out.node.matrix.clone();
    if (out !== this) { this.node.updateWorldMatrix(true, false); at.multiply(out.node.matrixWorld.clone().invert()).multiply(this.node.matrixWorld); }
    this.each((_o, f, m) => { const p = f.geometry.attributes.position!.array; for (let i = 0; i < p.length; i += 3) { v.set(p[i]!, p[i + 1]!, p[i + 2]!).applyMatrix4(m); const [x, y] = this.stage.project(v.x + dx, v.y, v.z); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }, at);
    return [x0, y0, x1 - x0, y1 - y0];
  }
  /** Height of its highest point above the desk, at most. */
  get top() { const [a, b] = this.extent(); return this.pose.z + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 * this.pose.scale; }
  get casts() { return this.def.casts !== false; }
  get sides() { return sidesOf(this.def); }

  // ───────────────────────────────────────────────────────────── pointing

  hit(eye: Vector3, dir: Vector3): Omit<Hit, 'layer'> | null {
    let best: Omit<Hit, 'layer'> | null = null, near = Infinity;
    for (const o of this.parts.values()) if (o.there) for (const f of o.faces) { const h = hitFace(f, eye, dir, !!o.def.region); if (h && h.d < near) { near = h.d; best = { thing: this, picture: null, part: o.def.id, face: f.name as Face, region: h.region || (o.def.region ?? ''), u: h.u, v: h.v, x: h.x, y: h.y, z: h.z }; } }
    for (const s of this.slots.values()) if (s.thing) { const h = s.thing.hit(eye, dir); if (h) { const d = Math.hypot(h.x - eye.x, -h.y - eye.y, h.z - eye.z); if (d < near) { near = d; best = h; } } }
    return best;
  }
  /** The movement that a part belongs to: its own, or that of a part that carries it. */
  moveOf(part: string): MoveObj | null { for (let o = this.parts.get(part) ?? null; o; o = o.up) if (o.move && o.move.def.hand !== false) return o.move; return null; }

  // ───────────────────────────────────────────────────────────── moving

  isOpen(name: string) { return (this.moves.get(name)?.to ?? 0) >= 1; }
  /** Why a movement cannot be worked now, or null if it can. */
  stuck(m: MoveObj): 'needs' | null { return holds(this.flags, m.def.needs) ? null : 'needs'; }
  /**
   * Work a movement: open what is shut, shut what is open, or go one stop further. What must open before it opens first.
   * Resolves when it has come to rest; false if it cannot be worked.
   */
  async work(name: string, to?: number, now = false): Promise<boolean> {
    const m = this.moves.get(name); if (!m || this.stuck(m)) return false; const spin = m.kind === 'spin', goal = to ?? (spin ? m.to + 1 : m.to >= 1 ? 0 : 1); if (goal === m.to && !m.def.back) return true;
    m.to = m.def.back ? m.to : goal; // before waiting, so that a second click finds it on its way
    if (!spin && goal >= 1 && m.def.after && !this.isOpen(m.def.after)) await this.work(m.def.after, 1, now);
    if (!spin && goal < 1) for (const o of this.moves.values()) if (o.def.after === name && this.isOpen(o.name)) await this.work(o.name, 0, now);
    m.run?.finish(); const open = goal >= 1, k = open ? 1 : 0, again = m.done[k] > 0, ms = now ? 0 : m.ms * (again ? AGAIN : 1) * (open || spin ? 1 : .7), from = m.at; m.done[k]++;
    const e = (phase: MoveEvent['phase']) => this.onMove?.({ thing: this, move: name, phase, open, ms, sound: m.def.sound, again }); e('start');
    const go = m.def.back ? (t: number) => { m.at = Math.sin(t * Math.PI * 3) * (1 - t) ** 1.4; } : (t: number) => { m.at = from + (goal - from) * t; }, curve = m.def.back || m.kind === 'fold' ? ease.linear : spin || m.kind === 'slide' ? ease.out : open ? ease.knock : (t: number) => t * t;
    await new Promise<void>(done => { const step = (t: number) => { go(t); this.bend(m); }, end = () => { m.run = null; if (m.def.back) m.at = 0; this.bend(m); e('end'); done(); }; if (ms <= 0) { step(1); end(); } else m.run = clock.tween(ms, step, curve, end); }); return true;
  }
  /** Puts a movement where the game wants it, at once: a needle, the hands of a clock. */
  place(name: string, at: number) { const m = this.moves.get(name); if (!m || m.at === at) return; m.at = m.to = at; this.bend(m); }
  /** Ends every running movement at once. True if there was one. */
  finish(): boolean { let any = false; for (const m of this.moves.values()) if (m.run) { any = true; m.run.finish(); } return any; }
  get moving() { return [...this.moves.values()].some(m => m.run); }

  /** Writes the state of a movement into its parts. */
  bend(m: MoveObj) {
    for (const o of m.parts) {
      const j = o.def.joint!, [a, b] = j.span ?? [0, 1], raw = m.at + m.nudge, t = m.kind === 'spin' || m.def.back ? raw : Math.max(-.2, Math.min(1.2, (raw - a) / (b - a))), M = o.arm.matrix;
      if (j.type === 'fold') { if (o.sheet) { foldTo(o.sheet, t); refresh(o); } }
      else if (j.type === 'slide') M.makeTranslation(j.by[0] * t, j.by[1] * t, j.by[2] * t);
      else if (j.type === 'lift') { const u = Math.min(1, t / .4), q = Math.max(0, (t - .3) / .7), s = q * q * (3 - 2 * q); M.makeRotationZ((j.turn ?? 0) * RAD * s).setPosition(j.by[0] * s, j.by[1] * s, j.up * Math.sin(u * Math.PI / 2) * (1 - s) + j.by[2] * s); }
      else { const at = j.at ?? [0, 0, 0], ax = j.axis ?? 'z', v = typeof ax === 'string' ? (ax === 'x' ? RIGHT : ax === 'y' ? UP : FAR) : new Vector3(...ax).normalize(), an = j.type === 'hinge' ? j.to * t : 360 / j.stops * t; M.makeTranslation(...at).multiply(new Matrix4().makeRotationAxis(v, an * RAD)).multiply(new Matrix4().makeTranslation(-at[0], -at[1], -at[2])); }
      o.arm.matrixWorldNeedsUpdate = true;
    }
    this.changed();
  }
  private changed() { this.bounds = null; this.within?.thing.changed(); this.stage.invalidate(); }
  /** How far a movement must go (in its own measure) so that this spot of the part moves by `px`. */
  shiftFor(m: MoveObj, at: V3, px: number): number {
    const o = m.parts[0]; if (!o) return 0; this.node.updateWorldMatrix(true, true); const p = new Vector3(at[0], -at[1], at[2]), l = p.clone().applyMatrix4(o.arm.matrixWorld.clone().invert()), was = m.nudge, e = .02, dir = m.kind !== 'spin' && m.at > .5 ? -1 : 1;
    m.nudge = was + e * dir; this.bend(m); o.arm.updateWorldMatrix(true, false); const d = l.applyMatrix4(o.arm.matrixWorld).distanceTo(p); m.nudge = was; this.bend(m); return dir * Math.min(.12, e * px / Math.max(.05, d));
  }

  // ───────────────────────────────────────────────────────────── what is inside

  /** Put a thing into a slot. */
  fill(slot: string, t: Thing) { const s = this.slots.get(slot); if (!s) throw new Error(`${this.id}: no slot ${slot}`); if (t.layer) this.stage.put(t, null); s.thing = t; t.within = { thing: this, slot }; Object.assign(t.pose, { x: 0, y: 0, z: 0, scale: 1, yaw: 0, pitch: 0, roll: 0, leanX: 0, leanY: 0, cx: 0, cy: 0, cz: 0 }); s.node.add(t.node); t.order = this.order; t.stand(); t.dress(this.fine * (s.def.scale ?? 1)); this.changed(); }
  /** Can it be reached now? */
  reach(slot: string) { const s = this.slots.get(slot); return !!s?.thing && (!s.def.when || this.isOpen(s.def.when)); }
  /** Take it out of its slot. It keeps its place in the world; stage.put() gives it a layer. */
  empty(slot: string): Thing | null {
    const s = this.slots.get(slot), t = s?.thing; if (!s || !t) return null; t.node.updateWorldMatrix(true, false); const m = t.node.matrixWorld.clone(), p = new Vector3(), q = new Quaternion(), k = new Vector3(); m.premultiply(new Matrix4().makeScale(1, -1, 1)).decompose(p, q, k);
    s.thing = null; t.within = null; t.node.removeFromParent(); const o = this.pose; Object.assign(t.pose, { x: p.x, y: p.y, z: p.z, scale: Math.abs(k.x), yaw: o.yaw, pitch: o.pitch, roll: o.roll }); this.changed(); return t;
  }
  drop() { for (const s of this.slots.values()) s.thing?.drop(); this.finish(); for (const o of this.parts.values()) for (const f of o.faces) f.drop(); if (this.layer) this.stage.put(this, null); else this.node.removeFromParent(); }
}

const plateSize = (s: Skin): [number, number] => { const d = typeof s === 'string' ? plateDef(s) : 'plate' in s ? plateDef(s.plate) : null; return d ? [d.w, d.h] : [10, 10]; };

/** When each fold has its turn while a sheet opens: the last one made comes first; those that lie side by side overlap. */
function foldTimes(s: Sheet): { from: number; total: number }[] & { total: number } {
  const n = s.folds.length, out = Object.assign([] as { from: number; total: number }[], { total: 0 }); let t = 0;
  for (let i = n - 1; i >= 0; i--) { const next = s.folds[i + 1], beside = next && (next.x != null) === (s.folds[i]!.x != null); if (beside) t -= LAP; out[i] = { from: t, total: MS.fold }; t += MS.fold; } out.total = Math.max(1, t); return out;
}
/** t = 0: folded up, 1: spread out. */
function foldTo(s: Sheet, t: number) { const T = foldTimes(s), at = t * T.total; s.folds.forEach((f, i) => { const u = Math.max(-.2, Math.min(1, (at - T[i]!.from) / MS.fold)), v = u < 0 ? u * .3 : ease.inOut(u), shut = f.shut ?? 180, open = f.open ?? 7 * Math.sign(shut); s.angles[i] = shut + (open - shut) * v; }); s.update(); }
function refresh(o: PartObj) { for (const f of o.faces) { for (const a of ['position', 'normal', 'tanu', 'tanv']) (f.geometry.attributes[a] as BufferAttribute).needsUpdate = true; f.geometry.boundingBox = null; f.geometry.computeBoundingSphere(); } }

/** A thing from the registry, with whatever its slots hold at the beginning. */
export function makeThing(stage: Stage, id: string, flags: Flags = {}): Thing { const t = new Thing(stage, id, thingDef(id), flags); for (const s of t.def.slots ?? []) if (s.holds) t.fill(s.id, makeThing(stage, s.holds)); return t; }
