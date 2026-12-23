/** A person on the stage: lays out the plates of a mood and puts the patches of blink and speech over the head. Only for the page; workers import index.ts. */
import type { Vector4 } from 'three';
import { FaceObj, geometry } from '../render/face.ts';
import type { LayerId, Picture, Stage } from '../render/stage.ts';
import type { Flags } from '../render/types.ts';
import { frame, type PersonDef, type Place } from './person.ts';

export interface FigureOptions {
  /** Middle of the person at the counter edge. */
  x?: number; y?: number; scale?: number; mood?: string;
  /** Layers for what stands behind the counter and for the hands on it, and where the plates begin in the order of each. */
  back?: LayerId; front?: LayerId; order?: number;
  /** Light on this person alone. */
  light?: number;
}
/**
 * The hall behind the counter gets little of the lamp, and a face in that light is lines all over: so whoever stands at the hatch gets this much more of it.
 * When the lamp goes down to the desk, the eye gets used to the dark by so much (0 not at all, 1 altogether), at most up to `most`. The direction of the light stays as it is.
 */
const FACE = { more: 1.5, used: .9, most: 2.7, at: .87 };
interface Piece { place: Place; pic: Picture }

export class Figure {
  mood = ''; x: number; y: number; scale: number; light: number;
  private pieces: Piece[] = []; private readonly patches = new Map<string, FaceObj>(); private turn = 0; private lids = -1; private word = -1;
  private readonly back: LayerId; private readonly front: LayerId; private readonly order: number;

  constructor(readonly stage: Stage, readonly def: PersonDef, o: FigureOptions = {}) {
    this.x = o.x ?? 905; this.y = o.y ?? 500; this.scale = o.scale ?? 1; this.light = o.light ?? 1; this.back = o.back ?? 'person'; this.front = o.front ?? 'counter'; this.order = o.order ?? 100; void this.pose(o.mood ?? def.moods[0]!);
  }

  /** Changes the mood. The old one stays until every plate of the new one has been drawn; then all change in the same frame. */
  async pose(mood: string): Promise<void> {
    const list = this.def.layout[mood]; if (!list) throw new Error(`${this.def.id} has no mood ${mood}`); if (mood === this.mood && this.pieces.length) return;
    const turn = ++this.turn, { plates } = this.stage, wants = list.map(p => plates.get(p.plate, this.flags(p))), d = this.stage.density(this.scale); this.mood = mood; for (const p of wants) plates.want(p, d);
    await Promise.all(wants.map(p => p.tex || new Promise<void>(r => { const f = () => { p.onReady.delete(f); r(); }; p.onReady.add(f); }))); if (turn !== this.turn) return;
    const old = this.pieces; this.pieces = list.map((place, i) => ({ place, pic: this.stage.picture(place.front ? this.front : this.back, { plate: place.plate, v: this.flags(place) }, { order: this.order + i }, { name: this.def.id }) })); for (const p of old) p.pic.drop();
    for (const f of this.patches.values()) f.drop(); this.patches.clear(); this.set(); this.patch();
  }
  /** Draws what this mood needs ahead of time: its plates and its patches. */
  warm(mood: string) { const { stage, def } = this, l = [...def.layout[mood]!, ...(['blink', 'speech'] as const).flatMap(k => def.patches[k].frames.flatMap((_, i) => frame(def, mood, k, i)))]; stage.plates.warm(l.map(p => [p.plate, this.flags(p)]), stage.density(this.scale)); }
  /** Frame of the blink, or -1 for the eyes as they are. */
  blink(i: number) { if (i !== this.lids) { this.lids = i; this.patch(); } }
  /** Mouth in the middle of a word, or -1 for the mouth of the mood. */
  say(i: number) { if (i !== this.word) { this.word = i; this.patch(); } }
  /** Moves the whole person. */
  set(o: { x?: number; y?: number; scale?: number; light?: number } = {}) {
    Object.assign(this, o); const { x, y, scale, light } = this;
    for (const { place: p, pic } of this.pieces) { const at = this.def.plates[p.plate]!.at; pic.set({ x: x + p.x * scale, y: y + p.y * scale, scale, rot: p.rot ?? 0, ax: at[0] / pic.w, ay: at[1] / pic.h, light }); if (!p.front) this.lit(pic.node); }
    for (const [k, f] of this.patches) this.lay(f, JSON.parse(k) as Place); this.stage.invalidate();
  }
  drop() { this.turn++; for (const p of this.pieces) p.pic.drop(); for (const f of this.patches.values()) f.drop(); this.pieces = []; this.patches.clear(); this.stage.invalidate(); }

  /** Light on the person, from where the lamp is now. */
  private get glow() {
    const { lamp: l, air: a, layers } = this.stage, dx = l.x - this.x, dy = l.y - this.y + 270 * this.scale, d2 = dx * dx + dy * dy + l.z * l.z, t = l.power / (1 + d2 / l.reach ** 2) * layers[this.back].lamp * l.z / Math.sqrt(d2) + a.fill * a.z;
    return this.light * FACE.more * Math.max(.9, Math.min(FACE.most, (FACE.at / Math.max(.05, t)) ** FACE.used));
  }
  /** Asks for it just before the face is drawn, wherever the lamp has been carried in the meantime. */
  private lit(f: FaceObj) { if (this.shining.has(f)) return; this.shining.add(f); const old = f.onBeforeRender; f.onBeforeRender = (...a) => { (f.material.uniforms.uSelf!.value as Vector4).y = this.glow; old.apply(f, a); }; }
  private readonly shining = new WeakSet<FaceObj>();

  private flags(p: Place) { return (p.v ?? {}) as Flags; }
  private patch() {
    const shown = new Set<string>(); for (const [kind, i] of [['blink', this.lids], ['speech', this.word]] as const) if (i >= 0) for (const p of frame(this.def, this.mood, kind, i)) {
      const key = JSON.stringify(p); shown.add(key); if (this.patches.has(key) || !this.pieces.length) continue;
      // A picture shows a plate up to its silhouette, with the rim that all cut paper has. A patch is a hole in the big plate: only a part of its own is shown, and no rim.
      const d = this.def.plates[p.plate]!, [a, b, c, e] = d.show ?? [0, 0, d.w, d.h], n = (v: number[]) => new Float32Array(v), four = (x: number, y: number, z: number) => n([x, y, z, x, y, z, x, y, z, x, y, z]);
      const f = new FaceObj(this.stage.shared, geometry({ face: 'front', w: d.w, h: d.h, pos: n([a, b, 0, c, b, 0, c, e, 0, a, e, 0]), uv: n([a, b, c, b, c, e, a, e]), nor: four(0, 0, 1), tu: four(1, 0, 0), tv: four(0, 1, 0), idx: new Uint32Array([0, 1, 2, 0, 2, 3]) }), d.w, d.h, { cutOut: true, flat: true });
      f.onDressed = () => this.stage.invalidate(); this.stage.layers[this.back].root.add(f); this.patches.set(key, f); this.lay(f, p); f.wear(this.stage.plates.get(p.plate, this.flags(p)), this.stage.density(this.scale));
    }
    for (const [k, f] of this.patches) f.want(shown.has(k)); this.stage.invalidate();
  }
  private lay(f: FaceObj, p: Place) {
    const at = this.def.plates[p.plate]!.at, a = (p.rot ?? 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = this.scale; f.position.set(this.x + (p.x - at[0] * c + at[1] * s) * k, this.y + (p.y - at[0] * s - at[1] * c) * k, 0); f.rotation.z = a; f.scale.setScalar(k); this.lit(f); // over the head, under the hat
    f.renderOrder = this.order + this.def.layout[this.mood]!.findIndex(q => q.plate === this.def.head) + .5;
  }
}
