/** What a person is: a set of plates and, for every mood, where they lie. Plain data and drawings; how to add one: docs/engine/people.md. */
import { CUTS, noise, type Kit, type PlateDef } from '../render/kit.ts';
import { LOOK } from '../render/cuts.ts';
import { corner, type Draw, type Pt } from './draw.ts';
import { HANDS, hand, handDraw, type HandPose, type HandStyle } from './hands.ts';

/** Switches of a plate. `mood` chooses the pose, `lids` 0..1 closes the eyes (1 as they are), `say` is a mouth in the middle of a word. */
export type Look = { mood?: string; lids?: number; say?: number; [name: string]: unknown };
/** `at` is the pivot in px of the plate: the spot that comes to lie on x, y of a Place, and round which it is turned. */
export interface PersonPlate extends PlateDef<Look> {
  at: [x: number, y: number];
  /** Only so much of the plate is shown: x0, y0, x1, y1 in its px. What lies outside is there so that the shader finds something beyond the edge. */
  show?: [x0: number, y0: number, x1: number, y1: number];
}

/** Where a plate lies. Stage px from the middle of the person at the counter edge: x to the right, y down, so nearly every y is negative. */
export interface Place {
  plate: string; x: number; y: number; rot?: number; v?: Look;
  /** In front of the counter edge and of what stands there: hands, cuffs, things in the hands. Everything else ends at y = 0 behind the counter. */
  front?: boolean;
}
export interface PersonDef {
  id: string;
  /** Which way they look, for the viewer. */
  looks: 'L' | 'R';
  /** The first one is what they do when nothing else is said. `speak` always exists. */
  moods: string[];
  plates: Record<string, PersonPlate>;
  /** For every mood the plates from back to front. */
  layout: Record<string, Place[]>;
  /** Small pieces of the head with other parameters, laid exactly over it. Frames in the order of a blink; mouths to be mixed while speaking. */
  patches: { blink: { plate: string; frames: Look[] }; speech: { plate: string; frames: Look[] } };
  /** Everything that can be pointed at, in the order of the cast sheet. */
  regions: string[];
  /** The head as laid out: patches go to the same place. */
  head: string;
}

/** The places of the patches that turn a mood into one frame of a blink or of a word. */
export function frame(p: PersonDef, mood: string, kind: 'blink' | 'speech', i: number): Place[] {
  const h = p.layout[mood]!.find(q => q.plate === p.head), t = p.patches[kind]; return h ? [{ ...h, plate: t.plate, v: { ...h.v, ...t.frames[i % t.frames.length]! } }] : [];
}

/** Lays things on a plate that is moved and turned: a hat on a head. `dx`, `dy`, `rot` as if the head stood straight. */
export function on(base: Place, ...rest: [plate: string, dx: number, dy: number, rot?: number, v?: Look][]): Place[] {
  const a = (base.rot ?? 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [base, ...rest.map(([plate, dx, dy, rot = 0, v]) => ({ plate, x: base.x + dx * c - dy * s, y: base.y + dx * s + dy * c, rot: (base.rot ?? 0) + rot, ...(v ? { v } : {}) }))];
}

const NX = new Float32Array(256), NY = new Float32Array(256); for (let i = 0; i < 256; i++) { const a = (i / 255 - .5) * Math.PI; NX[i] = -Math.sin(a); NY[i] = Math.cos(a); }
const WAVER = CUTS.map(c => LOOK[c].waver), MARGIN = 24;
/**
 * A window of a plate as a plate of its own: the same drawing with other switches, only the px inside `box` (px of the big plate, rounded to fours).
 * The engraved lines go on without a seam, because their phase is counted from the corner of the big plate.
 */
export function patch(big: PersonPlate, box: [x0: number, y0: number, x1: number, y1: number]): PersonPlate {
  const X = Math.floor(box[0] / 4) * 4 - MARGIN, Y = Math.floor(box[1] / 4) * 4 - MARGIN, w = Math.ceil((box[2] - X + MARGIN) / 4) * 4, h = Math.ceil((box[3] - Y + MARGIN) / 4) * 4;
  return { w, h, at: [big.at[0] - X, big.at[1] - Y], show: [MARGIN, MARGIN, w - MARGIN, h - MARGIN], draw(k: Kit, v: Look) {
    corner.set(k, [X, Y]); k.push(); k.translate(-X, -Y); big.draw(k, v); k.pop();
    const W = k.pw, s = k.scale, O = (k.O ??= new Float32Array(W * k.ph)), A = k.A;
    for (let y = 0, j = 0; y < k.ph; y++) for (let x = 0; x < W; x++, j++) {
      const a = A[j * 2]!, px = (x + .5) / s, py = (y + .5) / s; if (O[j] === 0) O[j] = X * NX[a]! + Y * NY[a]!; // lines with a flow of their own are counted from the drawing already
      const m = WAVER[A[j * 2 + 1]! >> 4]!; if (m) O[j]! += (noise((px + X) * .01, (py + Y) * .01) - noise(px * .01, py * .01)) * m;
    }
  } };
}

/**
 * Plates of hands: { 'nora.fold', 'nora.flat.r', … }. `.r` is the person's right hand, on the left of the picture; `.l` the other one.
 * `more` draws on top, for instance a ring; it gets the Draw of that hand.
 */
export function handPlates(id: string, st: HandStyle, list: Record<string, HandPose | [pose: HandPose, more: (d: Draw) => void]>): Record<string, PersonPlate> {
  const out: Record<string, PersonPlate> = {};
  for (const [name, q] of Object.entries(list)) {
    const [pose, more] = typeof q === 'string' ? [q, undefined] : q, H = HANDS[pose], left = name.endsWith('.l'), x = left ? H.w - H.at[0] : H.at[0], all: Pt[] = [[-90, -90], [H.w + 90, -90], [H.w + 90, H.h + 90], [-90, H.h + 90]];
    out[`${id}.${name}`] = { w: H.w / 2, h: H.h / 2, at: [x / 2, H.at[1] / 2], draw(k) { const d = handDraw(k, pose, left); hand(d, pose, st); if (pose === 'fold') d.region('left-hand', all).region('right-hand', [[-90, -90], [215, -90], [240, 90], [370, 120], [330, 190], [200, 175], [130, 172], [-90, 200]]); else d.region(left ? 'left-hand' : 'right-hand', all); more?.(d); } };
  }
  return out;
}
/** Short for a place in front of the counter edge. */
export const front = (plate: string, x: number, y: number, rot = 0): Place => ({ plate, x, y, rot, front: true });
