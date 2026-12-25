// What the Glazier is made of: a ride-on machine a fifties works might have built for a very large donut, part ice
// resurfacer, part floor polisher, part soda fountain. Booth-teal enamel on a rubber bumper, chrome trim, butter-yellow
// coachlines, a cherry vinyl bench; a glass hopper behind it in which the candy piles up, fed by a hose from the deck;
// and, because the player follows it for two hours, a back worth looking at: the hopper between two chrome stacks, a
// spare wheel, lamps, louvres and a number plate.
//
// The machine's frame: x forward, y to the left, z up the normal, the origin on the glaze under the seat, where the
// rules put the player. vehicles.ts puts these together, moves them and lights them.

import { TOOL_TUNING } from '../content/tools.ts';
import { addBit, against, bitColours, deepColours, fills, tint } from './bits.ts';
import { MeshBuilder, curve, rect, shape, type Outline } from './build.ts';

const TEAL = '#1F7A78';
const TEAL_DARK = '#165B59';
/** Darker and cooler than the Pass's: out on the pale glaze polished metal shows a pale room, and would pass for cream paint. */
const CHROME = '#A9B6C6';
const CHERRY = '#D7263D';
const BUTTER = '#FFD25A';
const CREAM = '#F7EBD2';
const RUBBER = '#2A2A2E';
const INK = '#2B2220';
const AMBER = '#FFB13B';

/** A small fixed-seed generator, so the candy lies the same in every game and every picture. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** One sprinkle lying along local x, its ends tapered: four triangles a side. */
export function jimmy(b: MeshBuilder, len: number, r: number, seg = 3): void {
  b.push().rotate(1, Math.PI / 2).turn([[0, -len / 2], [r, -len / 2 + r * 0.8], [r, len / 2 - r * 0.8], [0, len / 2]], seg, { grain: 'along' }).pop();
}

/** The hopper: a glass tank behind the seat. Its middle (x), its half sizes, the floor of it and the rim (z). */
export const TANK = { x: -0.835, hx: 0.215, hy: 0.4, floor: 0.565, rim: 0.985, full: 0.93 } as const;

/** Facing out of the machine's back, its left or its right side, or its front, at a point on it. */
const facing = (b: MeshBuilder, x: number, y: number, z: number, turn: number): MeshBuilder => b.push().translate(x, y, z).rotate(2, turn).face();
const BACK = Math.PI;

/** The same outline, but no edge for the paint to wear at: its corners are wide curves. */
function soft(o: Outline): Outline {
  return {
    n: o.n,
    at(k, out, p) {
      o.at(k, out, p);
      p.e = 0;
    },
  };
}

/** The plan of the machine's tub: a round nose, a square stern with round corners. */
const PLAN = soft(shape([[0.99, -0.455, 0.4], [0.99, 0.455, 0.4], [-1.09, 0.455, 0.17], [-1.09, -0.455, 0.17]], 5));

/** A wheel standing on the glaze: a tyre with a whitewall, a chrome cap with a cherry button. Its axle along y, `side` 1 with the cap to the left. */
function wheel(b: MeshBuilder, x: number, y: number, z: number, r: number, w: number, side: number): void {
  b.push().translate(x, y, z).rotate(0, (-Math.PI / 2) * side);
  wheelFace(b, r, w);
  b.pop();
}

/** The same lying at the origin, looking out along z. */
function wheelFace(b: MeshBuilder, r: number, w: number): void {
  const h = w / 2;
  b.mat('rubber', RUBBER).turn([[r * 0.88, -h], [r, -h * 0.45], [r, h * 0.45], [r * 0.87, h]], 16);
  b.mat('rubber', CREAM, 0.4).turn([[r * 0.87, h], [r * 0.58, h * 1.04]], 16);
  b.mat('chrome', CHROME).turn([[r * 0.59, h * 0.96], [r * 0.53, h * 1.12], [r * 0.34, h * 1.04], [r * 0.25, h * 1.36], [0, h * 1.44]], 14);
  b.mat('enamel', CHERRY).turn([[r * 0.17, h * 1.34], [r * 0.12, h * 1.52], [0, h * 1.56]], 9);
}

/** A lamp in a chrome bezel at the origin, looking out along z: its glass lit or not. */
function lamp(b: MeshBuilder, r: number, glass: string, gloss: number, dome = 0.5): void {
  const seg = r > 0.04 ? 14 : 8;
  b.mat('chrome', CHROME).turn([[r * 1.3, -r * 0.4], [r * 1.27, r * 0.16], [r * 1.1, r * 0.3], [r * 0.98, r * 0.12]], seg);
  b.mat('glass', glass, gloss).turn([[r, r * 0.08], [r * 0.72, r * (0.12 + dome * 0.7)], [0, r * (0.12 + dome)]], seg);
}

/** A round dial in a chrome bezel, looking out along z: a cream face, its ticks, a cherry needle at `at` radians. */
function dial(b: MeshBuilder, r: number, at: number, big: boolean): void {
  b.mat('chrome', CHROME).turn([[r * 1.24, -0.012], [r * 1.24, 0.004, 0.003], [r * 1.1, 0.013], [r, 0.007]], 16, { steps: 1 });
  b.mat('paper', CREAM, 0.3).turn([[r, 0.004], [0, 0.0045]], 16);
  const n = big ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * 1.22 - (i / (n - 1)) * Math.PI * 1.44;
    const last = i >= n - 2;
    b.push().rotate(2, a).mat('paper', last ? CHERRY : INK, 0.3);
    b.quad([r * 0.74, -r * 0.032, 0.0055], [r * 0.92, -r * 0.032, 0.0055], [r * 0.92, r * 0.032, 0.0055], [r * 0.74, r * 0.032, 0.0055]).pop();
  }
  b.push().rotate(2, at).mat('enamel', CHERRY);
  b.tri(-r * 0.16, -r * 0.05, 0.008, r * 0.72, 0, 0.008, -r * 0.16, r * 0.05, 0.008).pop();
  b.mat('chrome', CHROME).turn([[r * 0.13, 0.005], [0, 0.0145]], 8);
}

/** What stands on wheels: skirt, tub, trim, and what is let into them. */
function tub(b: MeshBuilder): void {
  // under it all, a dark tray; round it a rubber bumper
  b.mat('rubber', RUBBER).plate(PLAN, [[-0.035, 0.08], [-0.012, 0.125], [-0.03, 0.19]], { open: 'both' });
  // the tub, bellied a little, its top edge turned in over the deck plate
  b.mat('enamel', TEAL).plate(PLAN, [[-0.05, 0.135], [-0.004, 0.15, 0.02], [0.012, 0.3], [0.004, 0.44], [-0.018, 0.532, 0.05], [-0.085, 0.557]], { open: 'back', steps: 2 });
  // a chrome belt with a cherry line let into it, and a butter-yellow coachline over it
  b.mat('chrome', CHROME).plate(PLAN, [[0.006, 0.197], [0.03, 0.203], [0.036, 0.222], [0.03, 0.241], [0.008, 0.247]], { open: 'both' });
  b.mat('enamel', BUTTER).plate(PLAN, [[0.0135, 0.397], [0.0122, 0.421]], { open: 'both' });
  b.mat('enamel', BUTTER).plate(PLAN, [[0.0115, 0.434], [0.0105, 0.443]], { open: 'both' });
}

/** The wheels, each rear one under a wing as round as a scooter's, the front ones under smaller ones. */
function wheels(b: MeshBuilder): void {
  for (const s of [-1, 1]) {
    wheel(b, -0.4, 0.485 * s, 0.215, 0.215, 0.15, s);
    wheel(b, 0.62, 0.43 * s, 0.15, 0.15, 0.11, s);
    // the wings: only what stands out of the tub
    for (const [x, y, z, rx, ry, rz] of [[-0.42, 0.435, 0.3, 0.46, 0.195, 0.255], [0.62, 0.385, 0.215, 0.25, 0.15, 0.16]] as const) {
      const big = rx > 0.3;
      const [from, to] = s > 0 ? [-0.1 * Math.PI, 1.1 * Math.PI] : [0.9 * Math.PI, 2.1 * Math.PI];
      const dome: number[][] = [[0.985, -0.05]];
      for (let i = 0; i <= 5; i++) dome.push([Math.cos((i / 5) * Math.PI * 0.5), Math.sin((i / 5) * Math.PI * 0.5)]);
      b.push().translate(x, y * s, z).scale(rx, ry, rz).mat('enamel', TEAL).turn(dome, big ? 18 : 12, { from, to }).pop();
      // a chrome bead round the arch, and a butter-yellow line over it
      const line = (k: number, h: number, n: number): number[][] => {
        const out: number[][] = [];
        for (let i = 0; i <= n; i++) {
          const a = ((i / n) * 1.08 - 0.04) * Math.PI;
          out.push([x + Math.cos(a) * rx * k, (y + Math.sin(a) * ry * k) * s, z + h]);
        }
        return out;
      };
      b.mat('chrome', CHROME).tube(line(1.01, -0.012, big ? 13 : 9), 0.011, 5, { ends: 'open' });
      if (big) b.mat('enamel', BUTTER).tube(line(0.968, rz * 0.27, 13), 0.0055, 4, { ends: 'open' });
    }
  }
}

/**
 * The cowl from above, at any distance inside itself: its back corners are rounder than it is drawn in at the top, and
 * drawn in further than they are round their points would cross and stick out at the sides. From there on each corner moves
 * as one, in with its side, and the back edge stays under the ledge of the dashboard.
 */
export function cowlPlan(): Outline {
  const plan = soft(shape([[0.955, -0.37, 0.35], [0.955, 0.37, 0.35], [0.43, 0.37, 0.06], [0.43, -0.37, 0.06]], 5));
  const most = -0.05;
  return {
    n: plan.n,
    at(k, out, p) {
      plan.at(k, 0, p);
      const back = p.x < 0.5;
      plan.at(k, back ? Math.max(out, most) : out, p);
      if (!back || out >= most) return;
      p.x -= (out - most) * 0.25;
      p.y += (out - most) * Math.sign(p.y);
    },
  };
}

/** The nose: a round cowl with the dashboard let into its back, two lamps for eyes, a chrome mouth. */
function nose(b: MeshBuilder): void {
  const cowl = cowlPlan();
  b.mat('enamel', TEAL).plate(cowl, [[0.03, 0.53], [0.01, 0.56, 0.04], [0, 0.68], [-0.03, 0.765, 0.07], [-0.12, 0.806, 0.1], [-0.2, 0.81]], { open: 'back', steps: 2 });
  b.mat('enamel', BUTTER).plate(cowl, [[0.0055, 0.656], [0.0042, 0.676]], { open: 'both' });
  // a chrome spear down the middle of it, and the works' mascot: a ring with glaze on it
  b.mat('chrome', CHROME).tube(curve([[0.5, 0, 0.812], [0.72, 0, 0.812], [0.86, 0, 0.785], [0.935, 0, 0.71], [0.968, 0, 0.6]], 2), 0.0115, 6, { ends: 'round' });
  b.push().translate(0.8, 0, 0.845).rotate(1, Math.PI / 2 - 0.25);
  const ring = (r: number, a0 = 0, a1 = Math.PI * 2, n = 14): number[][] => Array.from({ length: n + 1 }, (_, k) => [Math.cos(a0 + ((a1 - a0) * k) / n) * r, Math.sin(a0 + ((a1 - a0) * k) / n) * r, 0]);
  b.mat('brass', '#E0B25A').tube(ring(0.038), 0.0185, 7, { closed: true });
  b.pop();
  for (const s of [-1, 1]) {
    // the lamps, a chrome lid over each
    facing(b, 0.918, 0.185 * s, 0.615, 0.36 * s);
    b.mat('enamel', TEAL).turn([[0.114, -0.13], [0.112, -0.02], [0.104, 0.012]], 14);
    lamp(b, 0.084, '#FFF0C9', 2.55, 0.42);
    b.mat('chrome', CHROME).sheet(9, 1, (a, q) => {
      const t = Math.PI * (0.94 - a * 0.88);
      const r = 0.114 - 0.006 * q;
      return [Math.cos(t) * r, Math.sin(t) * r * (1 + 0.04 * q), -0.02 + 0.075 * q * Math.sin(t) ** 0.8];
    }, { size: [0.3, 0.07], both: true });
    b.pop();
  }
  // the mouth: three chrome bars, a little curled up at the ends, over a dark slot in the tub
  const across = (y: number, out: number): number => {
    // where the round nose of the tub is, `out` off it, at y
    const p = { x: 0, y: 0, nx: 0, ny: 0, s: 0, e: 0, o: 1 };
    let best = 0;
    let near = Infinity;
    for (let k = 0; k < PLAN.n; k++) {
      PLAN.at(k, out, p);
      if (p.x > 0.3 && Math.abs(p.y - y) < near) {
        near = Math.abs(p.y - y);
        best = p.x;
      }
    }
    return best;
  };
  const nx = across(0, 0);
  const bow = (y: number, out: number): number => nx + out - Math.max(0, Math.abs(y) - 0.055) ** 2 * 1.32;
  b.mat('rubber', INK).shade(0.35).sheet(8, 1, (a, q) => {
    const y = (0.5 - a) * -0.6;
    return [bow(y, 0.016), y, 0.285 + 0.075 * q + 0.35 * y * y];
  }, { size: [0.6, 0.08] }).shade(1);
  for (let i = 0; i < 3; i++) {
    const w = 0.3 - Math.abs(i - 1) * 0.012;
    const path: number[][] = [];
    for (let k = 0; k <= 9; k++) {
      const y = (k / 9 - 0.5) * 2 * w;
      path.push([bow(y, 0.024), y, 0.29 + i * 0.033 + 0.35 * y * y]);
    }
    b.mat('chrome', CHROME).tube(path, 0.0085, 5, { ends: 'round' });
  }
  // the dashboard: a chrome-edged ledge that looks up at the driver, two dials, two lamps, a row of taps' levers
  b.push().translate(0.455, 0, 0.772).rotate(1, -0.62);
  b.mat('enamel', TEAL_DARK).slab(rect(0.17, 0.68, 0.05, 2), -0.03, 0.012, 0.01, { steps: 1, open: 'back' });
  b.mat('enamel', CREAM).plate(rect(0.145, 0.655, 0.04, 2), [[0, 0.011], [-0.003, 0.0145]], { open: 'back' });
  for (const s of [-1, 1]) {
    b.push().translate(0.002, 0.235 * s, 0.014).rotate(2, -Math.PI / 2);
    dial(b, 0.052, s > 0 ? 0.55 : 2.1, s > 0);
    b.pop();
    b.push().translate(0.03, 0.13 * s, 0.014);
    lamp(b, 0.0125, s > 0 ? '#5FE3C9' : AMBER, 2.35);
    b.pop();
    b.push().translate(-0.03, 0.13 * s, 0.014).mat('chrome', CHROME).turn([[0.011, 0], [0.0105, 0.01], [0, 0.012]], 7).pop();
  }
  b.pop();
  // the horn, on the left of the cowl: a brass trumpet and its rubber ball
  b.push().translate(0.5, 0.4, 0.795).rotate(2, 0.16).rotate(1, Math.PI / 2 - 0.08);
  b.mat('rubber', RUBBER).ball(0, 0, -0.095, 0.036, 9, 6, 0.036, 0.045);
  b.mat('brass', '#E0B25A').turn([[0.012, -0.06], [0.016, -0.045], [0.011, -0.03], [0.012, 0.07], [0.02, 0.13], [0.036, 0.167], [0.058, 0.19]], 12);
  b.shade(0.3).turn([[0.055, 0.188], [0.012, 0.13]], 12).shade(1);
  b.pop();
  b.mat('chrome', CHROME).tube([[0.51, 0.375, 0.74], [0.51, 0.4, 0.785]], 0.009, 6);
}

/** The floor the shoes stand on, and the bench: cherry vinyl in stitched rolls with a white piping, on a chrome frame. */
function bench(b: MeshBuilder): void {
  b.mat('rubber', '#3A393D').plate(rect(0.5, 0.66, 0.05, 1), [[0, 0.555], [-0.004, 0.561]], { open: 'back' });
  b.mat('rubber', '#5B595E');
  for (let i = 0; i < 9; i++) b.quad([0.045 + i * 0.026, -0.3, 0.5625], [0.058 + i * 0.026, -0.3, 0.5625], [0.058 + i * 0.026, 0.3, 0.5625], [0.045 + i * 0.026, 0.3, 0.5625]);
  // the box under it, enamel with a chrome foot
  b.push().translate(-0.2, 0, 0);
  b.mat('chrome', CHROME).plate(rect(0.44, 0.53, 0.06), [[0, 0.552], [-0.002, 0.571], [-0.014, 0.576]], { open: 'both' });
  b.mat('enamel', TEAL).plate(rect(0.42, 0.51, 0.05), [[0, 0.57], [0, 0.65]], { open: 'both' });
  b.pop();
  const rolls = 6;
  const w = 0.54;
  // the seat: rolls that run fore and aft over its front edge, swept into one skin
  const seam = (a: number): number => Math.abs(Math.sin(a * Math.PI * rolls)) ** 0.55;
  const skirt = curve([[0.045, 0.64], [0.062, 0.685], [0.035, 0.722], [-0.06, 0.733], [-0.36, 0.722]], 1);
  const along = (l: readonly number[][], q: number): number[] => {
    const at = q * (l.length - 1);
    const i = Math.min(l.length - 2, Math.floor(at));
    return l[i].map((x, d) => x + (l[i + 1][d] - x) * (at - i));
  };
  const lines: number[] = [];
  for (let i = 0; i < rolls; i++) for (const f of [0, 0.2, 0.8]) lines.push((i + f) / rolls);
  lines.push(1);
  b.mat('plastic', CHERRY, 0.72).sheet(lines, skirt.length - 1, (a, q) => {
    const [x, z] = along(skirt, q);
    const puff = 0.017 * seam(a);
    const near = Math.max(0, 0.5 - Math.abs(a - 0.5) - 0.0);
    const round = 0.02 * (1 - Math.min(1, near / 0.07)) ** 2 * Math.min(1, q / 0.35);
    return [x + (q < 0.35 ? puff * (1 - q / 0.35) : 0), (a - 0.5) * w, z + puff * Math.min(1, q / 0.3) - round];
  }, { size: [w, 0.42], upright: true });
  // closed at its sides, along the edge of the rolls
  const edge = skirt.map(([x, z], i) => [x, z - 0.02 * Math.min(1, i / (skirt.length - 1) / 0.35)]);
  edge.push([-0.36, 0.622], [0.04, 0.622]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < edge.length; i++) {
      const [p, q] = [edge[i], edge[(i + 1) % edge.length]];
      const [c, d] = s > 0 ? [q, p] : [p, q];
      b.tri(-0.1, (w / 2) * s, 0.66, c[0], (w / 2) * s, c[1], d[0], (w / 2) * s, d[1]);
    }
  }
  // its back: the same rolls standing up, low enough to show the apron's bow over it
  const rise = curve([[-0.352, 0.73], [-0.372, 0.82], [-0.398, 0.905], [-0.418, 0.945], [-0.445, 0.95]], 1);
  b.sheet(lines, rise.length - 1, (a, q) => {
    const [x, z] = along(rise, q);
    const near = 0.5 - Math.abs(a - 0.5);
    const round = (1 - Math.min(1, near / 0.09)) ** 2;
    return [x + 0.017 * seam(a) * Math.min(1, (1 - q) * 5), (a - 0.5) * w, z - 0.035 * round * q];
  }, { size: [w, 0.26], upright: true });
  // behind the rolls a shell of teal with a chrome rail round it and a hand hold: what shows of the seat from behind
  const shell = shape([[-0.265, 0.6], [0.265, 0.6], [0.28, 0.955, 0.07], [-0.28, 0.955, 0.07]], 3);
  b.push().translate(-0.428, 0, 0).rotate(1, -0.13).translate(0.09, 0, 0).face();
  b.mat('enamel', TEAL).plate(shell, [[-0.02, -0.034], [0, -0.027], [0.004, 0.0]], { open: 'front' });
  b.mat('enamel', BUTTER).plate(shell, [[-0.045, -0.0355], [-0.062, -0.0355]], { open: 'both' });
  b.pop();
  const hoop: number[][] = [];
  for (const [y, z] of curve([[0.278, 0.6], [0.28, 0.8], [0.262, 0.925], [0.2, 0.962], [0, 0.966], [-0.2, 0.962], [-0.262, 0.925], [-0.28, 0.8], [-0.278, 0.6]], 2)) hoop.push([-0.355 - (z - 0.6) * 0.235, y, z]);
  b.mat('chrome', CHROME).tube(hoop, 0.013, 6, { ends: 'open' });
}

/** Three soda taps at the driver's right hand, on a chrome pillar: cherry, butter, mint. */
function taps(b: MeshBuilder): void {
  b.push().translate(0.02, -0.36, 0.555);
  b.mat('chrome', CHROME).turn([[0.05, 0], [0.047, 0.014], [0.026, 0.024], [0.022, 0.12]], 10);
  b.push().translate(0, 0, 0.135).rotate(1, Math.PI / 2).turn([[0, -0.1], [0.028, -0.088], [0.028, 0.088], [0, 0.1]], 9).pop();
  for (const [i, hex] of [CHERRY, BUTTER, '#8FD8B6'].entries()) {
    b.push().translate(-0.06 + i * 0.06, 0, 0.155).rotate(1, i === 1 ? 0.42 : -0.16);
    b.mat('chrome', CHROME).turn([[0.008, 0], [0.006, 0.075]], 5);
    b.mat('enamel', hex).ball(0, 0, 0.092, 0.0215, 8, 5, 0.0215, 0.027).pop();
  }
  b.pop();
}

/** The hose from the deck to the hopper: over the right-hand wing, up, and in over the rim. */
function hose(b: MeshBuilder): void {
  const way = curve([[1.3, -0.3, 0.22], [1.16, -0.43, 0.32], [0.95, -0.535, 0.45], [0.55, -0.585, 0.53], [0.1, -0.6, 0.57], [-0.32, -0.6, 0.68], [-0.63, -0.555, 0.93], [-0.79, -0.44, 1.115], [-0.835, -0.3, 1.125], [-0.84, -0.225, 1.04]], 5);
  // ribbed, wide and narrow by turns, and striped like a soda straw
  const n = way.length - 1;
  for (let i = 0; i < n; i += 2) {
    const wide = (i / 2) % 2 === 0;
    b.mat('rubber', wide ? CHERRY : CREAM, 0.5).tube(way.slice(i, i + 3), 0.053, 8, { size: (t) => 0.87 + 0.13 * Math.sin(t * Math.PI), ends: 'open', grain: 'round' });
  }
  const collar = (i: number, j: number): void => {
    const [p, q] = [way[i], way[j]];
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    b.push().translate(p[0], p[1], p[2]).rotate(2, Math.atan2(d[1], d[0])).rotate(1, Math.PI / 2 - Math.atan2(d[2], Math.hypot(d[0], d[1])));
    b.mat('chrome', CHROME).turn([[0.052, -0.024], [0.063, -0.017], [0.063, 0.017], [0.052, 0.024]], 12).pop();
  };
  collar(1, 2);
  collar(way.length - 3, way.length - 1);
  // what carries it past the wing
  for (const [x, y, z] of [[0.36, -0.59, 0.55], [-0.6, -0.565, 0.9]] as const) b.mat('chrome', CHROME).tube([[x, y, z - 0.05], [x + 0.01, -0.45, z - 0.07 > 0.7 ? 0.6 : 0.5]], 0.01, 5, { ends: 'open' });
}

/** The strokes of a figure on the number plate, in a cell one wide and two high. */
const FIGURES: Readonly<Record<string, readonly (readonly (readonly [number, number])[])[]>> = {
  '3': [[[0.05, 1.8], [0.5, 2], [0.95, 1.75], [0.95, 1.3], [0.45, 1.05], [0.95, 0.8], [0.95, 0.25], [0.5, 0], [0.05, 0.2]]],
  '1': [[[0.2, 1.6], [0.55, 2], [0.55, 0]]],
  '4': [[[0.72, 0], [0.72, 2], [0.02, 0.6], [1, 0.6]]],
  '5': [[[0.95, 2], [0.15, 2], [0.1, 1.15], [0.55, 1.25], [0.95, 0.95], [0.95, 0.3], [0.5, 0], [0.05, 0.2]]],
};

/** What the player sees for two hours: the stern. */
function stern(b: MeshBuilder): void {
  const x = -1.09 - 0.014;
  for (const s of [-1, 1]) {
    // louvres over the works, either side of the spare wheel
    for (let i = 0; i < 4; i++) {
      facing(b, x + 0.001, 0.235 * s, 0.302 + i * 0.03, BACK).mat('enamel', TEAL).louvre(0.105, 0.026, 0.017).pop();
    }
    // two lamps a side: a big cherry one that is always lit, a small white one under it
    facing(b, -1.078, 0.345 * s, 0.378, BACK - 0.3 * s);
    lamp(b, 0.05, '#FF3B49', 2.3, 0.62);
    b.pop();
    facing(b, -1.072, 0.352 * s, 0.285, BACK - 0.35 * s);
    lamp(b, 0.021, '#FFF3D8', 1.0, 0.5);
    b.pop();
    // the stacks: chrome pipes that rise on either side of the hopper, cut off aslant
    const pipe = curve([[-0.98, 0.4 * s, 0.35], [-1.085, 0.472 * s, 0.4], [-1.12, 0.492 * s, 0.54], [-1.115, 0.496 * s, 0.8], [-1.118, 0.5 * s, 1.08], [-1.15, 0.508 * s, 1.24]], 2);
    b.mat('chrome', CHROME).tube(pipe, 0.03, 9, { ends: 'open' });
    b.push().translate(-1.15, 0.508 * s, 1.24).rotate(1, -0.32);
    b.turn([[0.03, -0.03], [0.038, -0.014], [0.038, 0.002], [0.03, 0.006]], 10).mat('rubber', INK).shade(0.2).turn([[0.031, 0.002], [0, -0.004]], 10).shade(1).pop();
    b.mat('chrome', CHROME);
    for (const z of [0.62, 1.0]) b.push().translate(-1.114, 0.4965 * s, z).turn([[0.03, -0.016], [0.0365, -0.01], [0.0365, 0.01], [0.03, 0.016]], 9).pop();
    b.tube([[-1.112, 0.49 * s, 0.62], [-1.02, 0.37 * s, 0.62]], 0.0095, 5, { ends: 'open' });
  }
  // the spare wheel, strapped on
  facing(b, -1.158, 0, 0.372, BACK);
  wheelFace(b, 0.158, 0.09);
  b.pop();
  // the bumper: a chrome bar round the stern on two irons, with two horns on it
  const bar = curve([[-0.96, 0.505, 0.158], [-1.07, 0.482, 0.158], [-1.142, 0.38, 0.157], [-1.162, 0.18, 0.155], [-1.166, 0, 0.154], [-1.162, -0.18, 0.155], [-1.142, -0.38, 0.157], [-1.07, -0.482, 0.158], [-0.96, -0.505, 0.158]], 2);
  b.mat('chrome', CHROME).sweep(bar, rect(0.09, 0.036, 0.016, 1), { up: [0, 0, 1], ends: 'round' });
  for (const s of [-1, 1]) {
    b.push().translate(-1.18, 0.25 * s, 0.168).ball(0, 0, 0, 0.03, 9, 6, 0.03, 0.075).pop();
  }
}

/** The number plate, hung at the middle of the hopper's foot: 31 415, as far as it goes. */
function numberPlate(b: MeshBuilder): void {
  facing(b, TANK.x - TANK.hx - 0.052, 0, 0.608, BACK).rotate(0, -0.14);
  b.mat('chrome', CHROME).plate(rect(0.292, 0.094, 0.018), [[0, -0.008], [0, 0.002], [-0.004, 0.005]], { open: 'back' });
  b.mat('enamel', BUTTER).plate(rect(0.276, 0.078, 0.012), [[0, 0.003], [-0.002, 0.0065]], { open: 'back' });
  b.mat('enamel', INK);
  const text = '31415';
  for (const [i, c] of [...text].entries()) {
    b.push().translate(-0.118 + i * 0.046 + (i > 1 ? 0.012 : 0), -0.0235, 0.0068).scale(0.026, 0.0235, 1);
    for (const line of FIGURES[c]) for (let k = 0; k + 1 < line.length; k++) stroke(b, line[k], line[k + 1], 0.15);
    b.pop();
  }
  b.pop();
}

/** A painted stroke from p to q in the plane z = 0, `w` wide. */
function stroke(b: MeshBuilder, p: readonly [number, number], q: readonly [number, number], w: number): void {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const l = Math.hypot(dx, dy) || 1;
  const ex = (dx / l) * w * 0.45;
  const ey = (dy / l) * w * 0.45;
  const nx = (-dy / l) * w * 0.5;
  const ny = (dx / l) * w * 0.5;
  b.quad([p[0] - ex - nx, p[1] - ey - ny, 0], [q[0] + ex - nx, q[1] + ey - ny, 0], [q[0] + ex + nx, q[1] + ey + ny, 0], [p[0] - ex + nx, p[1] - ey + ny, 0]);
}

/** The hopper without its glass: a cream foot with a cherry line, a floor of steel, the chrome rim, two chrome ribs. */
function hopper(b: MeshBuilder): void {
  const plan = rect(TANK.hx * 2, TANK.hy * 2, 0.11, 4);
  b.push().translate(TANK.x, 0, 0);
  b.mat('enamel', CREAM).plate(plan, [[0.02, 0.545], [0.032, 0.556], [0.03, 0.594], [0.012, 0.612], [0.0, 0.612]], { open: 'both' });
  b.mat('enamel', CHERRY).plate(plan, [[0.0345, 0.565], [0.0335, 0.582]], { open: 'both' });
  b.mat('steel', '#AEB7C0').shade(0.75).cap(plan, 0, TANK.floor, 1).shade(1);
  // the ribs: at the corners where the glass turns, and one each side of the middle at the back
  b.mat('chrome', CHROME);
  for (const s of [-1, 1]) for (const [x, y] of [[-TANK.hx - 0.003, 0.2], [-TANK.hx - 0.003 + 0.034, TANK.hy - 0.03], [TANK.hx - 0.031, TANK.hy - 0.03]] as const) b.push().translate(x, y * s, 0).turn([[0.0085, 0.6], [0.0085, TANK.rim]], 5).pop();
  // the rim, and the clips the lid would close on, if anyone had ever closed it
  b.plate(plan, [[0.004, TANK.rim - 0.026], [0.02, TANK.rim - 0.013], [0.02, TANK.rim + 0.012], [0.004, TANK.rim + 0.024], [-0.014, TANK.rim + 0.014], [-0.014, TANK.rim - 0.022]], { open: 'both' });
  b.pop();
}

/** The machine without its deck, its glass and its driver. */
export function bodyModel(): MeshBuilder {
  const b = new MeshBuilder();
  tub(b);
  wheels(b);
  bench(b);
  nose(b);
  hopper(b);
  stern(b);
  numberPlate(b);
  taps(b);
  hose(b);
  wingLamps(b);
  // the column the wheel stands on
  b.mat('chrome', CHROME).tube([[0.5, 0, 0.74], [0.318, 0, 1.027]], 0.019, 9, { ends: 'open' });
  b.mat('rubber', RUBBER).push().translate(0.493, 0, 0.751).rotate(1, -0.565).turn([[0.052, -0.01], [0.045, 0.02], [0.03, 0.045], [0.022, 0.07]], 10).pop();
  // the arms that carry the deck
  for (const s of [-1, 1]) {
    b.mat('chrome', CHROME).tube(curve([[0.86, 0.3 * s, 0.24], [1.08, 0.34 * s, 0.25], [TOOL_TUNING.deckAhead - 0.16, 0.36 * s, 0.2]], 2), 0.022, 7, { ends: 'open' });
    b.mat('rubber', RUBBER).tube([[0.88, 0.302 * s, 0.241], [0.965, 0.317 * s, 0.246]], 0.036, 8, { ends: 'round' });
  }
  return b.occlude(0.022, { floor: 0 });
}

/** The hopper's glass, seen through (solid.ts: glass in the material that gives way). */
export function glassModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().translate(TANK.x, 0, 0).mat('glass', '#DDF1EE');
  b.plate(rect(TANK.hx * 2, TANK.hy * 2, 0.11, 6), [[0, 0.6], [0, TANK.rim - 0.015]], { open: 'both' });
  // what a pane of glass is known by: a slanted gleam across it, broad and narrow (veiled where it is closed in: solid.ts)
  b.shade(0);
  const gleam = (face: number, from: number, w: number): void => {
    b.push().rotate(2, face * (Math.PI / 2));
    const x = (face % 2 === 0 ? TANK.hx : TANK.hy) + 0.0015;
    b.quad([x, from, 0.64], [x, from + w, 0.64], [x, from + w + 0.12, 0.93], [x, from + 0.12, 0.93]).pop();
  };
  gleam(2, -0.17, 0.055);
  gleam(2, -0.085, 0.018);
  gleam(1, -0.13, 0.04);
  gleam(3, -0.13, 0.04);
  gleam(0, -0.2, 0.05);
  b.shade(1);
  return b.pop();
}

/** Layers of candy in the hopper from the floor up: how high one is, and how many there are. */
const LAYER = 0.0243;
export const LAYERS = Math.round((TANK.full - TANK.floor) / LAYER);

/** The way round the inside of the tank's glass, by its length. */
const ROUND = (() => {
  const plan = rect(TANK.hx * 2, TANK.hy * 2, 0.11, 4);
  const p = { x: 0, y: 0, nx: 0, ny: 0, s: 0, e: 0, o: 1 };
  const at: { x: number; y: number; nx: number; ny: number; s: number }[] = [];
  let s = 0;
  for (let k = 0; k < plan.n; k++) {
    plan.at(k, -0.012, p);
    if (k > 0) s += Math.hypot(p.x - at[k - 1].x, p.y - at[k - 1].y);
    at.push({ x: p.x, y: p.y, nx: p.nx, ny: p.ny, s });
  }
  return at;
})();
const GIRTH = ROUND[ROUND.length - 1].s;
function where(d: number): { x: number; y: number; nx: number; ny: number } {
  const q = ((d % GIRTH) + GIRTH) % GIRTH;
  let i = 0;
  while (i < ROUND.length - 2 && ROUND[i + 1].s < q) i++;
  const f = (q - ROUND[i].s) / Math.max(1e-6, ROUND[i + 1].s - ROUND[i].s);
  const mix = (u: number, v: number): number => u + (v - u) * f;
  return { x: mix(ROUND[i].x, ROUND[i + 1].x), y: mix(ROUND[i].y, ROUND[i + 1].y), nx: mix(ROUND[i].nx, ROUND[i + 1].nx), ny: mix(ROUND[i].ny, ROUND[i + 1].ny) };
}

/** One layer of candy against the hopper's glass, the `n`th from the floor, of a topping (`safe`: in its colour-blind colours). */
export function layerModel(n: number, topping = 0, safe = false): MeshBuilder {
  const b = new MeshBuilder();
  const rnd = seeded(31 + n * 7);
  const z0 = TANK.floor + n * LAYER;
  const cols = bitColours(topping, safe);
  // what shows between the pieces: darker candy, a colour a patch
  const deep = deepColours(topping, safe);
  const cells = 18;
  const from = rnd();
  for (let c = 0; c < cells; c++) {
    const [q, r] = [where(((c + from) / cells) * GIRTH), where(((c + from + 1) / cells) * GIRTH)];
    const at = b.col.length / 4;
    b.mat('plastic', '#FFFFFF', 0.3).shade(0.78 + rnd() * 0.3);
    b.quad([q.x, q.y, z0], [r.x, r.y, z0], [r.x, r.y, z0 + LAYER], [q.x, q.y, z0 + LAYER]);
    tint(b, at, deep[Math.floor(rnd() * deep.length)]);
  }
  // the pieces against the glass, lying any way
  b.shade(0.92);
  const pieces = fills(topping, 13);
  for (let c = 0; c < pieces; c++) {
    const d = ((c + (n % 2) * 0.5 + (rnd() - 0.5) * 0.8) / pieces) * GIRTH;
    const q = where(d);
    // nobody looks at the side toward the seat's back, close as it is
    if (q.nx > 0.7 && rnd() < 0.6) continue;
    b.push().translate(q.x - q.nx * 0.001, q.y - q.ny * 0.001, z0 + LAYER * rnd());
    against(b, topping, Math.atan2(q.ny, q.nx), (rnd() - 0.5) * 2.4, 0.5, rnd);
    const variant = Math.floor(rnd() * cols.length);
    addBit(b, topping, cols[variant], 1.1 + rnd() * 0.15, { far: true, variant });
    b.pop();
  }
  return b.shade(1);
}

/** A full tank of one topping, layer on layer (for a picture). */
export function candyModel(topping = 0): MeshBuilder {
  const b = new MeshBuilder();
  // (the geometry turns the order round, build.ts `join`: made from the top layer down, drawn from the floor up)
  for (let n = LAYERS - 1; n >= 0; n--) b.append(layerModel(n, topping));
  return b;
}

/** What lies on top of the candy: a heap with its middle under the hose, z = 0 where it meets the glass. */
export function heapModel(topping = 0, safe = false): MeshBuilder {
  const b = new MeshBuilder();
  const rnd = seeded(7);
  const cols = bitColours(topping, safe);
  const deep = deepColours(topping, safe);
  const high = (x: number, y: number): number => 0.052 * Math.exp(-((x + 0.01) ** 2 / 0.03 + (y + 0.12) ** 2 / 0.05)) + 0.018 * (1 - (x / TANK.hx) ** 2) * (1 - (y / TANK.hy) ** 2);
  const [w, d] = [TANK.hx - 0.014, TANK.hy - 0.014];
  // rounded into the corners as the tank is
  const inside = (a: number, q: number): [number, number] => {
    const x = (a - 0.5) * 2;
    const y = (q - 0.5) * 2;
    return [x * w * (1 - 0.12 * y ** 8), y * d * (1 - 0.06 * x ** 8)];
  };
  b.shade(0.6).mat('plastic', '#FFFFFF', 0.3);
  b.sheet(5, 9, (a, q) => {
    const [x, y] = inside(a, q);
    return [x, y, high(x, y) - 0.006];
  }, { size: [0.4, 0.8] });
  for (let i = 0; i < b.col.length; i += 4) {
    const c = deep[Math.floor(rnd() * deep.length)];
    for (let k = 0; k < 3; k++) b.col[i + k] = c[k];
  }
  b.shade(1);
  for (let i = fills(topping, 84); i > 0; i--) {
    const [x, y] = inside(0.04 + rnd() * 0.92, 0.03 + rnd() * 0.94);
    b.push().translate(x, y, high(x, y) + 0.004).rotate(2, rnd() * Math.PI * 2).rotate(1, (rnd() - 0.5) * 0.5).rotate(0, (rnd() - 0.5) * 0.5);
    const variant = Math.floor(rnd() * cols.length);
    addBit(b, topping, cols[variant], 1.1 + rnd() * 0.15, { far: true, variant });
    b.pop();
  }
  return b;
}

/** Where the deck's brush turns: how far ahead of the deck's middle, how high, and how thick it is. */
export const BRUSH = { ahead: 0.122, z: 0.093, r: 0.09 } as const;

/** Where the small lamps along the deck stand, from its right end to its left. */
function bulbs(width: number): number[] {
  const n = Math.max(6, Math.round((width - 0.3) / 0.27));
  return Array.from({ length: n }, (_, i) => -width / 2 + 0.15 + ((width - 0.3) * i) / (n - 1));
}
const BULB = { x: 0.045, z: 0.251, r: 0.0185, tip: 0.05 } as const;
/** Domes on the rear wings that blink with the deck's lamps. */
const WING_LAMP = [-0.56, 0.47, 0.548] as const;
const WING_DOME: readonly (readonly number[])[] = [[0.032, 0], [0.0265, 0.017], [0.013, 0.027], [0, 0.03]];

/** Half a bulb at the origin, looking out along z. */
function bulb(b: MeshBuilder, r: number, glass: string, gloss: number): void {
  b.mat('glass', glass, gloss).turn([[r, 0.006], [r * 0.78, 0.006 + r * 0.72], [0, 0.006 + r * 1.05]], 7);
}

/** The deck for a given width: a long enamel hood over the brush, chrome along its lip and at its ends, a roller behind it that smooths the glaze. */
export function deckModel(width: number): MeshBuilder {
  const b = new MeshBuilder();
  const x = TOOL_TUNING.deckAhead;
  const d = TOOL_TUNING.deckDepth / 2;
  const half = width / 2;
  // lines across it every 40 cm or so, for its shade and its shine to lie on
  const n = Math.ceil(width / 0.42);
  const path = (y0: number, y1: number, zz = 0, xx = 0): number[][] => Array.from({ length: n + 1 }, (_, i) => [x + xx, y0 + ((y1 - y0) * i) / n, zz]);
  // the roller, in a steel fork at each end, and the rubber blade before it
  b.mat('chrome', CHROME).push().translate(x - d + 0.035, 0, 0.044).rotate(0, Math.PI / 2).turn([[0, -half + 0.06], [0.034, -half + 0.058], [0.034, half - 0.058], [0, half - 0.06]], 10, { grain: 'along' }).pop();
  b.mat('rubber', RUBBER).box(x - d + 0.092, 0, 0.06, 0.018, width - 0.1, 0.1);
  // the hood: closed underneath, open to the front so that the brush shows (the outline is [z, x])
  const hood = soft(shape([[0.086, -d + 0.012], [0.165, -d + 0.004, 0.035], [0.226, -d + 0.09, 0.09], [0.243, 0.02, 0.2], [0.232, d - 0.085, 0.07], [0.178, d - 0.02, 0.02], [0.156, d - 0.018, 0.008], [0.2, d - 0.09], [0.2, -d + 0.1]], 2));
  b.mat('enamel', TEAL).sweep(path(-half + 0.028, half - 0.028), hood, { up: [0, 0, 1], ends: 'open' });
  // coachlines along it, chrome on its lip
  const trim = (xx: number, z: number, w: number, tilt: number): void => {
    b.sweep(path(-half + 0.03, half - 0.03, z, xx), FLAT(0.0035, w / 2), { up: [Math.sin(tilt), 0, Math.cos(tilt)], ends: 'open' });
  };
  b.mat('enamel', BUTTER);
  trim(-0.135, 0.2235, 0.022, -0.42);
  trim(-0.1, 0.236, 0.007, -0.3);
  b.mat('chrome', CHROME).tube(path(-half + 0.03, half - 0.03, 0.168, d - 0.017), 0.0145, 6, { ends: 'open' });
  // a cherry flash on the front every metre or so, so that the width reads at a glance
  const flashes = Math.max(2, Math.round(width / 1.1));
  for (let i = 0; i < flashes; i++) {
    const y = -half + ((i + 0.5) * width) / flashes;
    b.push().translate(x + d - 0.048, y, 0.2075).rotate(1, 0.92);
    b.mat('chrome', CHROME).plate(shape([[-0.024, -0.085, 0.02], [0.024, -0.06, 0.012], [0.024, 0.06, 0.012], [-0.024, 0.085, 0.02]], 1), [[0, -0.01], [0, 0.004], [-0.004, 0.006]], { open: 'back' });
    b.mat('enamel', CHERRY).plate(shape([[-0.018, -0.074, 0.016], [0.018, -0.052, 0.01], [0.018, 0.052, 0.01], [-0.018, 0.074, 0.016]], 1), [[0, 0.005], [-0.002, 0.009]], { open: 'back' });
    b.pop();
  }
  // the ends: chrome cheeks, a cherry reflector in each, just as far out as the rules clear
  for (const s of [-1, 1]) {
    const cheek = shape([[-d - 0.002, 0.03, 0.02], [d - 0.004, 0.03, 0.05], [d + 0.004, 0.13, 0.05], [d - 0.06, 0.262, 0.1], [-d + 0.07, 0.262, 0.1], [-d - 0.002, 0.17, 0.05]], 2);
    b.push().translate(x, (half - 0.03) * s, 0);
    if (s > 0) b.rotate(2, Math.PI);
    b.rotate(0, Math.PI / 2);
    // looking out along z, x along the machine (backward on the left side), y up
    const line = s > 0 ? mirrored(cheek) : cheek;
    b.mat('chrome', CHROME).plate(line, [[-0.012, -0.012], [0, 0], [0, 0.018], [-0.004, 0.026], [-0.012, 0.03]], { open: 'back' });
    b.push().translate(0, 0.15, 0.0185).mat('glass', '#E8364F', 0.95).turn([[0.036, 0.004], [0.03, 0.01], [0, 0.0115]], 10).pop();
    b.pop();
  }
  // the collar where the hose goes in, the hinge plates of the arms
  b.mat('chrome', CHROME).push().translate(x - 0.13, -0.27, 0.2).rotate(1, -0.7).turn([[0.075, 0.0], [0.072, 0.022], [0.058, 0.03]], 11).pop();
  for (const s of [-1, 1]) b.mat('chrome', CHROME).block(x - 0.155, 0.36 * s, 0.208, 0.09, 0.07, 0.03, 0.01, { no: '-z -x' });
  // the small lamps along the front of the hood, unlit (lampModel lights them)
  for (const y of bulbs(width)) {
    b.push().translate(x + BULB.x, y, BULB.z - 0.014).rotate(1, BULB.tip);
    b.mat('chrome', CHROME).turn([[BULB.r * 1.55, -0.004], [BULB.r * 1.05, 0.009]], 7);
    bulb(b, BULB.r, '#C98A3A', 0.9);
    b.pop();
  }
  return b.occlude(0.02, { floor: 0 });
}

/** The same outline seen from its other side. */
function mirrored(o: Outline): Outline {
  return {
    n: o.n,
    at(k, out, p) {
      o.at(o.n - 1 - k, out, p);
      p.x = -p.x;
      p.nx = -p.nx;
    },
  };
}

/** A flat strip laid on something: its face and its two edges, `h` high and `w` to either side (for `sweep` and `loft`, whose x is the way out). */
export const FLAT = (h: number, w: number): Outline => ({
  n: 4,
  at(k, _out, p) {
    const side = k < 2 ? -1 : 1;
    const top = k === 1 || k === 2;
    p.x = top ? h : -h;
    p.y = side * w * (top ? 0.93 : 1);
    p.nx = top ? 0.94 : 0.5;
    p.ny = side * (top ? 0.34 : 0.87);
    p.s = side * w;
    p.e = 0;
    p.o = 1;
  },
});

/** The deck's brush, its axle along y through the origin: bristles in a cherry and cream spiral, so that its turning shows. */
export function brushModel(width: number): MeshBuilder {
  const b = new MeshBuilder();
  const half = width / 2 - 0.05;
  const rows = Math.ceil((half * 2) / 0.14);
  const stripes = 6;
  const twist = (half * 2) / 0.62;
  b.grain(1);
  for (let k = 0; k < stripes; k++) {
    b.mat('bristle', k % 2 === 0 ? CHERRY : '#FFF1D6', 0.35);
    b.sheet([0, 0.5, 1], rows, (a, q) => {
      const t = ((k + a) / stripes + q * twist) * Math.PI * 2;
      // each tuft stands out a little in its middle
      const r = BRUSH.r * (0.93 + 0.07 * Math.sin(a * Math.PI));
      return [Math.sin(t) * r, (q - 0.5) * 2 * half, Math.cos(t) * r];
    }, { size: [0.09, half * 2], upright: true, both: false });
  }
  return b;
}

/** The lamps that blink with the work, lit: every other one along the deck and one wing's, then the rest. `split` triangles are the first half's. */
export function lampModel(width: number): { b: MeshBuilder; split: number } {
  const b = new MeshBuilder();
  let first = 0;
  // the geometry turns the order round (build.ts `join`): what is made last is drawn first
  for (const half of [1, 0]) {
    for (const [i, y] of bulbs(width).entries()) {
      if (i % 2 !== half) continue;
      b.push().translate(TOOL_TUNING.deckAhead + BULB.x, y, BULB.z - 0.014).rotate(1, BULB.tip);
      bulb(b, BULB.r * 1.15, AMBER, 2.85);
      b.pop();
    }
    const s = half === 1 ? 1 : -1;
    b.push().translate(WING_LAMP[0], WING_LAMP[1] * s, WING_LAMP[2] + 0.012).mat('glass', AMBER, 2.85).turn(WING_DOME.map(([x, z]) => [x * 1.07, z * 1.07]), 11).pop();
    if (half === 1) first = b.idx.length / 3;
  }
  return { b, split: b.idx.length / 3 - first };
}

/** The unlit domes on the rear wings: part of the body. */
function wingLamps(b: MeshBuilder): void {
  for (const s of [-1, 1]) {
    b.push().translate(WING_LAMP[0], WING_LAMP[1] * s, WING_LAMP[2]);
    b.mat('chrome', CHROME).turn([[0.044, -0.012], [0.041, 0.009], [0.032, 0.012]], 11);
    b.mat('glass', '#C98A3A', 0.95).translate(0, 0, 0.012).turn(WING_DOME, 11).pop();
  }
}
