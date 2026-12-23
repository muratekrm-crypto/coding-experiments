/**
 * Clippings. snap() cuts a small picture out of the stage as it is now: the thing with its turn and its open lid, in the light
 * that is on it. With the picture comes a recipe, a few hundred letters of JSON: whatever could be seen or threw a shadow there.
 * develop() draws the same picture again from the recipe, on another day and at any density. A save keeps only recipes.
 */
import { Vector3 } from 'three';
import { thingDef } from './registry.ts';
import { eachSpot } from './pick.ts';
import type { Inked } from './plates.ts';
import { EYE, Picture, STAGE, type Hit, type LayerId, type Place, type Rect, type Stage } from './stage.ts';
import { Thing, type Pose } from './things.ts';
import type { Flags, V2 } from './types.ts';

/** A thing in its state: switches that differ from its definition, movements that are not where they begin, what is inside. */
interface State { id: string; flags?: Flags; open?: Record<string, number>; holds?: Record<string, State | null> }
type Kept = { on: LayerId; order?: number } & ((State & { pose: number[] }) | { plate: string; v?: Flags; place: number[]; casts?: 1 });
/** Plain data for the save. */
export interface Recipe { box: Rect; lamp: number[]; air: number[]; view?: number; dim?: Partial<Record<LayerId, number>>; items: Kept[] }
/** A clipping, ready to be shown: stage.picture(layer, { print }). Give it back with drop(). */
export type Print = Inked & { drop(): void };
/** `w`: width at which it will be shown, stage px; default: as large as it was. `ratio`: device px per stage px; default: that of the screen. `rim`: white edge around it, stage px. */
export interface PrintSize { w?: number; ratio?: number; rim?: number }

const POSE = ['x', 'y', 'z', 'scale', 'yaw', 'pitch', 'roll', 'leanX', 'leanY', 'cx', 'cy', 'cz'] as const satisfies readonly (keyof Pose)[];
const PLACE = ['x', 'y', 'z', 'scale', 'rot', 'ax', 'ay', 'light', 'gone'] as const satisfies readonly (keyof Place)[];
const LAMP = ['x', 'y', 'z', 'power', 'reach'] as const, AIR = ['x', 'y', 'z', 'fill', 'ambient'] as const;
/** The white of an edge, four bytes in one: the paper of kit.ts. */
const RIM = 0xffc9e2ed;
const round = (v: number) => Math.round(v * 1000) / 1000, some = <T extends object>(o: T) => (Object.keys(o).length ? o : undefined);
const read = <K extends string>(o: Record<K, number>, keys: readonly K[]) => keys.map(k => round(o[k]));
const write = <K extends string>(o: Record<K, number>, keys: readonly K[], v: readonly number[]) => { keys.forEach((k, i) => { o[k] = v[i]!; }); };

// ───────────────────────────────────────────────────────────── what to cut out

/** Box on the stage around the region that was hit: with a margin, not smaller than `least`; of a region larger than `most` the piece around the pointer. */
export function frame(stage: Stage, hit: Hit, x: number, y: number, o: { margin?: number; least?: V2; most?: V2 } = {}): Rect {
  const { margin = 14, least = [96, 72], most = [360, 280] } = o, face = hit.picture?.face ?? hit.thing?.parts.get(hit.part)?.faces.find(f => f.name === hit.face), eye = new Vector3(STAGE.w / 2 + stage.view.x, -STAGE.h / 2, EYE); let x0 = x, x1 = x, y0 = y, y1 = y;
  face?.updateWorldMatrix(true, false); if (face) eachSpot(face, hit.region, eye, (wx, wy, wz) => { const [px, py] = stage.project(wx, wy, wz); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); });
  const fit = (a: number, b: number, at: number, lo: number, hi: number): [number, number] => { const s = b - a + 2 * margin; if (s > hi) { const m = Math.max(a - margin + hi / 2, Math.min(b + margin - hi / 2, at)); return [m - hi / 2, hi]; } const n = Math.max(lo, s); return [(a + b) / 2 - n / 2, n]; };
  const [bx, bw] = fit(x0, x1, x, least[0], most[0]), [by, bh] = fit(y0, y1, y, least[1], most[1]); return [Math.round(bx), Math.round(by), Math.round(bw), Math.round(bh)];
}

// ───────────────────────────────────────────────────────────── writing the recipe

function state(t: Thing): State {
  const flags: Flags = {}, open: Record<string, number> = {}, holds: Record<string, State | null> = {};
  for (const [k, v] of Object.entries(t.flags)) if (t.def.flags?.[k] !== v) flags[k] = v;
  for (const m of t.moves.values()) if (m.at !== (m.def.open ? 1 : 0)) open[m.name] = round(m.at);
  for (const s of t.slots.values()) { const i = s.thing && state(s.thing); if (i ? i.id !== s.def.holds || Object.keys(i).length > 1 : s.def.holds) holds[s.def.id] = i; } // only what is not as it was in the beginning
  return { id: t.id, ...(some(flags) && { flags }), ...(some(open) && { open }), ...(some(holds) && { holds }) };
}
/** Can any of it, or of its shadow on the desk, be seen in the box? */
function touches(stage: Stage, it: Thing | Picture, [bx, by, bw, bh]: Rect): boolean {
  const [x, y, w, h] = it.box(), meets = (x0: number, y0: number, x1: number, y1: number) => x0 < bx + bw && x1 > bx && y0 < by + bh && y1 > by; if (meets(x, y, x + w, y + h)) return true;
  const { lamp: l, view } = stage, z = it.top; if (!it.casts || z < 1) return false; if (z > l.z * .9) return true;
  const k = l.z / (l.z - z), lx = l.x - view.x, far = (v: number, o: number) => o + (v - o) * k; return meets(Math.min(x, far(x, lx)), Math.min(y, far(y, l.y)), Math.max(x + w, far(x + w, lx)), Math.max(y + h, far(y + h, l.y)));
}
export function recipe(stage: Stage, box: Rect): Recipe {
  const items: Kept[] = [], dim: Recipe['dim'] = {};
  for (const l of Object.values(stage.layers)) for (const it of l.items) {
    if (!l.root.visible || !touches(stage, it, box)) continue; const head = { on: l.id, ...(it.order && { order: it.order }) }; if (l.dim !== 1) dim[l.id] = round(l.dim);
    if (it instanceof Thing) items.push({ ...head, ...state(it), pose: read(it.pose, POSE) }); else if (it.plate && it.place.shown) items.push({ ...head, plate: it.plate.id, ...(some(it.plate.v) && { v: it.plate.v }), place: read(it.place, PLACE), ...(it.casts && { casts: 1 as const }) });
  }
  return { box, lamp: read(stage.lamp, LAMP), air: [...read(stage.air, AIR), ...stage.air.tint.map(round)], ...(stage.view.x && { view: round(stage.view.x) }), ...(some(dim) && { dim }), items };
}

// ───────────────────────────────────────────────────────────── making the picture

function print(stage: Stage, box: Rect, o: PrintSize): Print {
  const ratio = o.ratio ?? stage.full, k = (o.w ?? box[2]) / box[2], c = stage.capture(box, k * ratio, ratio), e = Math.round((o.rim ?? 0) * ratio), w = c.w + 2 * e, h = c.h + 2 * e; let { data } = c;
  if (e) { data = new Uint8Array(new Uint32Array(w * h).fill(RIM).buffer); for (let y = 0; y < c.h; y++) data.set(c.data.subarray(y * c.w * 4, (y + 1) * c.w * 4), ((y + e) * w + e) * 4); }
  return stage.plates.print(data, w, h, w / ratio, h / ratio);
}

/** Cut this box out of the stage, now. */
export function snap(stage: Stage, box: Rect, o: PrintSize = {}): { recipe: Recipe; print: Print } { return { recipe: recipe(stage, box), print: print(stage, box, o) }; }

function build(stage: Stage, s: State): Thing {
  const t = new Thing(stage, s.id, thingDef(s.id), s.flags); for (const { id, holds } of t.def.slots ?? []) { const i = s.holds && id in s.holds ? s.holds[id] : holds ? { id: holds } : null; if (i) t.fill(id, build(stage, i)); }
  for (const [name, at] of Object.entries(s.open ?? {})) { const m = t.moves.get(name); if (m) { m.at = m.to = at; t.bend(m); } } return t;
}
/** The same picture again, from its recipe. Waits until the plates for it have been drawn. */
export async function develop(stage: Stage, r: Recipe, o: PrintSize = {}): Promise<Print> {
  // Everything is set up out of sight. Only when all of it is there, the stage is cleared, the picture taken and the stage put back, within one frame.
  const fine = stage.density(1, (o.w ?? r.box[2]) / r.box[2] * (o.ratio ?? stage.full)) / stage.density(1), made = r.items.map(k => {
    if ('plate' in k) { const p = stage.picture(k.on, k.v ? { plate: k.plate, v: k.v } : k.plate, { shown: false, order: k.order ?? 0 }, { casts: !!k.casts }); write(p.place, PLACE, k.place); stage.plates.want(p.plate!, stage.density(p.place.scale * fine)); return { it: p, in: () => { p.set({ shown: true }); } }; }
    const t = build(stage, k); write(t.pose, POSE, k.pose); t.dress(t.pose.scale * fine); return { it: t, in: () => stage.put(t, k.on, k.order) };
  });
  try {
    await stage.plates.ready();
    const { lamp, air, view } = stage, layers = Object.values(stage.layers), was = { lamp: { ...lamp }, air: { ...air }, view: view.x }, dims = layers.map(l => l.dim), shown = layers.flatMap(l => [l.root, ...[...l.items].map(i => i.node)].map(n => [n, n.visible] as const));
    try {
      view.x = r.view ?? 0; write(lamp, LAMP, r.lamp); write(air, AIR, r.air); air.tint = r.air.slice(AIR.length) as typeof air.tint; for (const l of layers) l.dim = r.dim?.[l.id] ?? 1;
      for (const [n] of shown) n.visible = false; for (const l of layers) l.root.visible = true; for (const m of made) m.in(); return print(stage, r.box, o);
    } finally { Object.assign(lamp, was.lamp); Object.assign(air, was.air); view.x = was.view; layers.forEach((l, i) => { l.dim = dims[i]!; }); for (const [n, v] of shown) n.visible = v; }
  } finally { for (const m of made) m.it.drop(); }
}
