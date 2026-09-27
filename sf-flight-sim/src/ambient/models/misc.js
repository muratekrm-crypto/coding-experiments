// Road vehicles (one geometry holding a car AND a truck variant — the shader collapses the unused one,
// so ~3000 mixed vehicles stay a single draw call) and a seagull with hinged wings.
// Body frame: front → −Z, up → +Y, right → +X; origin = road surface under the vehicle centre.
import { GeoBuilder, PART, rgb } from './geomkit.js';

const GLASS = rgb(0x1b232b);

/**
 * aParam = 0 for car-only vertices, 1 for truck-only vertices. aAccent = 1 → per-vehicle paint colour.
 * Kept lean (~90 vertices per variant, no bottom faces): thousands are drawn every frame.
 */
export function buildRoadVehicles() {
  const b = new GeoBuilder();
  const PAINT = rgb(0xffffff);
  // ---- car (4.5 m): lower body + glasshouse whose top face is the painted roof
  b.set({ param: 0, color: PAINT, accent: 1 });
  b.box(-0.9, 0.9, 0.18, 0.95, -2.25, 2.25, { top: { x0: -0.88, x1: 0.88, z0: -2.05, z1: 2.15 }, skip: ['bottom'] });
  b.set({ color: GLASS, accent: 0 });
  // top face painted (accent), sides glass
  const cabinTop = b.pos.length;
  b.box(-0.8, 0.8, 0.95, 1.4, -0.95, 1.25, { top: { x0: -0.72, x1: 0.72, z0: -0.45, z1: 1.05 }, skip: ['bottom'] });
  for (let v = cabinTop / 3; v < cabinTop / 3 + 6; v++) {
    b.col[v * 3] = PAINT[0];
    b.col[v * 3 + 1] = PAINT[1];
    b.col[v * 3 + 2] = PAINT[2];
    b.accent[v] = 1;
  }
  b.set({ part: PART.HEADLAMP, color: rgb(0xe8e8e0) });
  b.quad([-0.75, 0.62, -2.26], [-0.75, 0.8, -2.26], [-0.35, 0.8, -2.26], [-0.35, 0.62, -2.26]);
  b.quad([0.35, 0.62, -2.26], [0.35, 0.8, -2.26], [0.75, 0.8, -2.26], [0.75, 0.62, -2.26]);
  b.set({ part: PART.TAILLAMP, color: rgb(0x7a1010) });
  b.quad([0.75, 0.68, 2.26], [0.75, 0.84, 2.26], [0.4, 0.84, 2.26], [0.4, 0.68, 2.26]);
  b.quad([-0.4, 0.68, 2.26], [-0.4, 0.84, 2.26], [-0.75, 0.84, 2.26], [-0.75, 0.68, 2.26]);
  b.reset();
  // ---- truck (16 m): cab + trailer
  b.set({ param: 1, color: PAINT, accent: 1 });
  b.box(-1.25, 1.25, 0.35, 3.1, -8.0, -5.7, { top: { x0: -1.2, x1: 1.2, z0: -7.6, z1: -5.7 }, skip: ['bottom'] });
  b.set({ param: 1, color: GLASS, accent: 0 });
  b.quad([-1.1, 2.0, -8.02], [-1.1, 2.8, -7.72], [1.1, 2.8, -7.72], [1.1, 2.0, -8.02]);
  b.set({ param: 1, color: rgb(0xe9eaec), accent: 0.25 });
  b.box(-1.28, 1.28, 0.9, 4.05, -5.5, 8.0, { skip: ['bottom'] });
  b.set({ param: 1, part: PART.HEADLAMP, color: rgb(0xe8e8e0) });
  b.quad([-1.1, 0.75, -8.02], [-1.1, 0.95, -8.02], [-0.6, 0.95, -8.02], [-0.6, 0.75, -8.02]);
  b.quad([0.6, 0.75, -8.02], [0.6, 0.95, -8.02], [1.1, 0.95, -8.02], [1.1, 0.75, -8.02]);
  b.set({ param: 1, part: PART.TAILLAMP, color: rgb(0x7a1010) });
  b.quad([1.2, 1.2, 8.02], [1.2, 1.45, 8.02], [0.7, 1.45, 8.02], [0.7, 1.2, 8.02]);
  b.quad([-0.7, 1.2, 8.02], [-0.7, 1.45, 8.02], [-1.2, 1.45, 8.02], [-1.2, 1.2, 8.02]);
  b.reset();
  return b.build();
}

/** Herring-gull sized bird (~1.3 m span); wings are PART.WING hinged at the shoulders. */
export function buildGull() {
  const b = new GeoBuilder();
  const W = rgb(0xf4f4f2);
  const G = rgb(0xa9b0b6);
  const K = rgb(0x1e1e1e);
  b.set({ color: W });
  // body: elongated diamond
  const n = [0, 0.0, -0.26];
  const t = [0, 0.01, 0.24];
  const l = [-0.065, 0, -0.02];
  const r = [0.065, 0, -0.02];
  const u = [0, 0.065, -0.03];
  const d = [0, -0.055, -0.02];
  b.tri(n, u, r).tri(n, r, d).tri(n, d, l).tri(n, l, u);
  b.tri(t, r, u).tri(t, d, r).tri(t, l, d).tri(t, u, l);
  b.set({ color: rgb(0xe0b030) });
  b.tri([0, 0.0, -0.33], [0.015, 0.01, -0.25], [-0.015, 0.01, -0.25]);
  for (const sx of [1, -1]) {
    const pivot = [sx * 0.05, 0.02, -0.04];
    b.set({ part: PART.WING, pivot, color: G });
    // inner panel
    b.quad2([sx * 0.05, 0.02, -0.1], [sx * 0.36, 0.03, -0.08], [sx * 0.36, 0.03, 0.06], [sx * 0.05, 0.02, 0.06]);
    // outer panel (swept back, black tip)
    b.set({ part: PART.WING, pivot, color: G });
    b.quad2([sx * 0.36, 0.03, -0.08], [sx * 0.52, 0.02, -0.02], [sx * 0.5, 0.02, 0.07], [sx * 0.36, 0.03, 0.06]);
    b.set({ part: PART.WING, pivot, color: K });
    b.tri2([sx * 0.52, 0.02, -0.02], [sx * 0.64, 0.015, 0.06], [sx * 0.5, 0.02, 0.07]);
  }
  b.reset();
  return b.build();
}
