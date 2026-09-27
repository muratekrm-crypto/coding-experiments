// Low-poly boats. Body frame: bow → −Z, up → +Y, starboard → +X; ORIGIN = waterline at mid-ships.
// Hull sides extend a little below the waterline so waves/bobbing never show a gap.
import { GeoBuilder, PART, rgb } from './geomkit.js';
import { mulberry32 } from '../rng.js';

const WHITE = rgb(0xf2f3f4);
const OFFWHITE = rgb(0xe3e1da);
const WINDOW = rgb(0x1f2a33);
const DARK = rgb(0x22262b);
const DECK = rgb(0x9da3a8);
const ANTIFOUL = rgb(0x7a2424);

/** Window band on both sides of a box superstructure (+ front/back when asked). */
function windowBand(b, x, y0, y1, z0, z1, { front = false, back = false } = {}) {
  b.set({ part: PART.WINDOW, color: WINDOW, accent: 0 });
  const e = 0.03;
  b.quad([x + e, y0, z1], [x + e, y1, z1], [x + e, y1, z0], [x + e, y0, z0]);
  b.quad([-x - e, y0, z0], [-x - e, y1, z0], [-x - e, y1, z1], [-x - e, y0, z1]);
  if (front) b.quad([-x * 0.9, y0, z0 - e], [-x * 0.9, y1, z0 - e], [x * 0.9, y1, z0 - e], [x * 0.9, y0, z0 - e]);
  if (back) b.quad([x * 0.9, y0, z1 + e], [x * 0.9, y1, z1 + e], [-x * 0.9, y1, z1 + e], [-x * 0.9, y0, z1 + e]);
  b.reset();
}

/** Pointed hull planform (bow at z0, transom at z1) for prisms. */
function hullPlan(halfBeam, z0, z1, bowLen, sternTaper = 0.85) {
  return [
    [0, z0],
    [halfBeam * 0.55, z0 + bowLen * 0.35],
    [halfBeam, z0 + bowLen],
    [halfBeam, z1 - (z1 - z0) * 0.08],
    [halfBeam * sternTaper, z1],
    [-halfBeam * sternTaper, z1],
    [-halfBeam, z1 - (z1 - z0) * 0.08],
    [-halfBeam, z0 + bowLen],
    [-halfBeam * 0.55, z0 + bowLen * 0.35],
  ];
}

/** High-speed passenger catamaran (~40 m × 11 m). */
export function buildFerry() {
  const b = new GeoBuilder();
  // twin hulls (accent colour), their tops slightly above the waterline
  for (const sx of [1, -1]) {
    const cx = sx * 4.1;
    const plan = hullPlan(1.2, -19.5, 19, 7, 0.9).map(([x, z]) => [cx + x, z]);
    b.set({ color: WHITE, accent: 1 });
    b.prism(plan, -1.2, 1.4, { topColor: DECK });
  }
  // bridging deck + main cabin + upper cabin + wheelhouse (white, dark window bands)
  b.set({ color: WHITE, accent: 0 });
  b.prism(hullPlan(5.4, -16.5, 19, 5, 0.95), 1.3, 2.3, { topColor: DECK, sideColor: WHITE });
  b.set({ color: WHITE, accent: 1 });
  b.box(-5.45, 5.45, 1.35, 2.15, -16.3, 18.8); // accent sheer band around the deck edge
  b.set({ color: WHITE, accent: 0 });
  b.box(-5.1, 5.1, 2.3, 5.0, -12.5, 16.0, { top: { x0: -5.0, x1: 5.0, z0: -11.8, z1: 15.8 } });
  windowBand(b, 5.08, 3.2, 4.4, -11.8, 15.2, { front: true, back: true });
  b.set({ color: WHITE });
  b.box(-4.2, 4.2, 5.0, 7.3, -8.5, 9.0, { top: { x0: -4.1, x1: 4.1, z0: -7.9, z1: 8.8 } });
  windowBand(b, 4.18, 5.7, 6.7, -7.9, 8.4, { front: true });
  b.set({ color: WHITE });
  b.box(-2.5, 2.5, 7.3, 9.1, -8.2, -4.4, { top: { x0: -2.3, x1: 2.3, z0: -7.8, z1: -4.5 } });
  windowBand(b, 2.48, 7.9, 8.7, -7.9, -4.6, { front: true });
  // mast
  b.set({ color: DARK });
  b.box(-0.12, 0.12, 9.1, 11.2, -6.3, -6.0);
  b.reset();
  return b.build();
}

/** ~10 m sloop: hull, cabin, mast, boom + mainsail and jib that swing with the boom angle. */
export function buildSailboat() {
  const b = new GeoBuilder();
  b.set({ color: WHITE, accent: 0.9 });
  b.prism(hullPlan(1.7, -5.2, 5.0, 3.2, 0.78), -0.5, 1.0, { topColor: rgb(0xb8b1a3) });
  b.set({ color: DARK, accent: 0 });
  b.box(-0.12, 0.12, -1.6, -0.5, -1.2, 0.9); // keel stub (visible when heeling)
  b.set({ color: OFFWHITE });
  b.box(-1.05, 1.05, 1.0, 1.55, -1.8, 1.9, { top: { x0: -0.95, x1: 0.95, z0: -1.4, z1: 1.8 } });
  b.set({ part: PART.WINDOW, color: WINDOW });
  b.quad([1.04, 1.12, 1.4], [1.04, 1.4, 1.4], [1.04, 1.4, -1.2], [1.04, 1.12, -1.2]);
  b.quad([-1.04, 1.12, -1.2], [-1.04, 1.4, -1.2], [-1.04, 1.4, 1.4], [-1.04, 1.12, 1.4]);
  b.reset();
  // mast
  b.set({ color: rgb(0xc9ced3) });
  b.box(-0.08, 0.08, 1.0, 14.0, -1.12, -0.96);
  // boom + mainsail pivot about the mast; jib pivots about the forestay foot (swings less)
  const mastPivot = [0, 0, -1.04];
  b.set({ part: PART.SAIL, pivot: mastPivot, param: 1, color: rgb(0xbfc4c8) });
  b.box(-0.06, 0.06, 1.95, 2.08, -1.0, 3.3);
  b.set({ part: PART.SAIL, pivot: mastPivot, param: 1, color: rgb(0xf3f1ea) });
  b.tri2([0, 2.1, -0.95], [0, 13.7, -0.95], [0, 2.1, 3.25]);
  b.set({ part: PART.SAIL, pivot: [0, 0, -4.7], param: 0.75, color: rgb(0xeeebe2) });
  b.tri2([0, 1.25, -4.75], [0, 12.2, -1.2], [0, 1.45, -0.7]);
  b.reset();
  return b.build();
}

const CONTAINER_COLORS = [0x1f4f8f, 0x2f6fb2, 0xb03a2e, 0x8c2b22, 0x7d8a93, 0x3e7f4f, 0xd07a2a, 0xe4e4df, 0x6b4a36, 0x2a2e33, 0xc49a2c, 0x4f5f75];

/** ~300 m container ship with stacked containers, aft superstructure and funnel. */
export function buildContainerShip() {
  const b = new GeoBuilder();
  const rnd = mulberry32(4242);
  // hull (accent), dark red boot-top just above the waterline, grey deck
  b.set({ color: DARK, accent: 1 });
  b.prism(hullPlan(22.5, -150, 150, 42, 0.82), 1.2, 13.0, { topColor: rgb(0x6d7378) });
  b.set({ color: ANTIFOUL, accent: 0 });
  b.prism(hullPlan(22.3, -149.5, 149.5, 42, 0.82), -3.0, 1.2, { topColor: ANTIFOUL });
  // forecastle
  b.set({ color: WHITE, accent: 0 });
  b.prism(hullPlan(16, -148, -128, 20, 1), 13.0, 15.5, { topColor: DECK, sideColor: rgb(0xd9dbdd) });
  // container bays (40 ft ≈ 12.2 m) from the bow to the bridge, and a few aft of the funnel
  const bays = [];
  for (let z = -124; z < 88; z += 13.2) bays.push(z);
  bays.push(126.5, 139.5);
  for (const z0 of bays) {
    const narrow = z0 < -110 ? 0.6 : z0 > 120 ? 0.75 : 1;
    const half = 21 * narrow;
    const groups = 5;
    for (let g = 0; g < groups; g++) {
      const x0 = -half + (2 * half * g) / groups + 0.25;
      const x1 = -half + (2 * half * (g + 1)) / groups - 0.25;
      const tiers = 2 + Math.floor(rnd() * 5 * (z0 < -110 ? 0.6 : 1));
      let y = 13.0;
      for (let t = 0; t < tiers; t += 1 + Math.floor(rnd() * 2)) {
        const h = Math.min(2.6 * (1 + Math.floor(rnd() * 2)), 2.6 * (tiers - t));
        const col = rgb(CONTAINER_COLORS[Math.floor(rnd() * CONTAINER_COLORS.length)]);
        b.set({ color: col });
        b.box(x0, x1, y, y + h, z0, z0 + 12.2);
        y += h;
      }
    }
  }
  // accommodation block + bridge wings, windows
  b.set({ color: WHITE });
  b.box(-15, 15, 13.0, 40.0, 97.5, 116.5);
  b.box(-22.5, 22.5, 37.2, 40.2, 97.0, 103.0);
  for (let y = 16.5; y < 36; y += 3.4) windowBand(b, 15.0, y, y + 1.1, 98.5, 115.5, { front: true });
  windowBand(b, 22.5, 38.0, 39.4, 97.2, 102.8, { front: true });
  b.set({ color: WHITE });
  b.box(-1.2, 1.2, 40.2, 50.0, 106.0, 108.0); // radar mast
  // funnel (accent top)
  b.set({ color: rgb(0xd9d4c7) });
  b.box(-4.5, 4.5, 13.0, 42.0, 118.5, 127.0, { top: { x0: -4.0, x1: 4.0, z0: 119.5, z1: 127.0 } });
  b.set({ color: DARK, accent: 1 });
  b.box(-4.05, 4.05, 42.0, 46.5, 119.5, 127.0);
  b.reset();
  return b.build();
}

/** ~30 m harbour tug. */
export function buildTug() {
  const b = new GeoBuilder();
  b.set({ color: DARK, accent: 1 });
  b.prism(hullPlan(5.0, -15, 14.5, 7, 0.9), -1.0, 2.6, { topColor: DECK });
  b.set({ color: rgb(0x151515), accent: 0 });
  b.box(-5.15, 5.15, 0.9, 1.6, -9, 13.5); // fender band
  b.set({ color: WHITE });
  b.box(-3.6, 3.6, 2.6, 5.8, -7.5, 3.5);
  windowBand(b, 3.6, 4.1, 5.0, -7.0, 3.0);
  b.set({ color: WHITE });
  b.box(-3.0, 3.0, 5.8, 8.6, -7.2, -2.4, { top: { x0: -2.8, x1: 2.8, z0: -6.9, z1: -2.5 } });
  windowBand(b, 3.0, 6.9, 8.1, -7.0, -2.6, { front: true, back: true });
  b.set({ color: DARK, accent: 1 });
  b.box(-0.9, 0.9, 5.8, 9.8, 0.5, 2.3); // funnel/exhaust stack
  b.set({ color: DARK });
  b.box(-0.1, 0.1, 8.6, 12.8, -5.2, -4.9); // mast
  b.reset();
  return b.build();
}

// --- light layouts (body frame): masthead (white, forward), sidelights (red port / green stbd), stern
const S = Math.sin((56 * Math.PI) / 180);
const C = Math.cos((56 * Math.PI) / 180);
export const BOAT_LIGHTS = {
  ferry: [
    { kind: 'mast', p: [0, 11.35, -6.15], dir: [0, 0, -1] },
    { kind: 'port', p: [-2.55, 8.2, -6.0], dir: [-S, 0, -C] },
    { kind: 'stbd', p: [2.55, 8.2, -6.0], dir: [S, 0, -C] },
    { kind: 'stern', p: [0, 2.6, 19.1], dir: [0, 0, 1] },
    { kind: 'deck', p: [0, 5.3, 10.0] },
  ],
  sailboat: [
    { kind: 'mast', p: [0, 14.1, -1.04] },
    { kind: 'port', p: [-0.75, 1.15, -4.2], dir: [-S, 0, -C] },
    { kind: 'stbd', p: [0.75, 1.15, -4.2], dir: [S, 0, -C] },
    { kind: 'stern', p: [0, 1.1, 5.0], dir: [0, 0, 1] },
  ],
  container: [
    { kind: 'mast', p: [0, 24.0, -138.0], dir: [0, 0, -1] },
    { kind: 'mast', p: [0, 50.3, 107.0], dir: [0, 0, -1] },
    { kind: 'port', p: [-22.4, 40.5, 99.0], dir: [-S, 0, -C] },
    { kind: 'stbd', p: [22.4, 40.5, 99.0], dir: [S, 0, -C] },
    { kind: 'stern', p: [0, 14.5, 150.2], dir: [0, 0, 1] },
    { kind: 'deck', p: [0, 41.5, 110.0] },
    { kind: 'deck', p: [-14, 30.0, 96.8] },
    { kind: 'deck', p: [14, 30.0, 96.8] },
    { kind: 'deck', p: [0, 16.0, -140.0] },
  ],
  tug: [
    { kind: 'mast', p: [0, 13.0, -5.05], dir: [0, 0, -1] },
    { kind: 'mast', p: [0, 12.2, -5.05], dir: [0, 0, -1] },
    { kind: 'port', p: [-3.05, 8.0, -6.0], dir: [-S, 0, -C] },
    { kind: 'stbd', p: [3.05, 8.0, -6.0], dir: [S, 0, -C] },
    { kind: 'stern', p: [0, 3.0, 14.6], dir: [0, 0, 1] },
  ],
};
