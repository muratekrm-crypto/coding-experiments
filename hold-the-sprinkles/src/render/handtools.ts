// The models of the tools in the hand (hand.ts holds and moves them): ordinary kitchen equipment, simple and well
// made, as a good toy is. Each lies in its own frame with x along the tool from the grip to the working end, y up
// (toward the eye) and z across, in metres; what the hand has to know of a model's measures is exported with it.

import { FORK_ACCENT, TOOLS, TOOL_BRUSH, TOOL_FAN, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../content/tools.ts';
import { MeshBuilder, curve, loop, profile, rect, shape, type Outline } from './build.ts';

/** The tools' accents, from the tool table. */
export const STEEL = TOOLS[TOOL_TWEEZERS].accent;
export const BUTTER = TOOLS[TOOL_BRUSH].accent;
export const AQUA = TOOLS[TOOL_SCRAPER].accent;
export const CHERRY = TOOLS[TOOL_VAC].accent;
export const PINK = TOOLS[TOOL_FAN].accent;
export const MINT = FORK_ACCENT;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The section of a strip lying across z, w wide and t thick, its outer face (up, y from 0 to t) a little domed. */
function strip(w: number, t: number, dome = 0.3): Outline {
  const h = w / 2;
  const r = Math.min(t * 0.42, h * 0.5);
  const side = t * (1 - dome);
  return loop(
    profile(
      [
        [-h, 0, r],
        [h, 0, r],
        [h, side, r],
        [h * 0.5, t * (1 - dome * 0.3)],
        [0, t],
        [-h * 0.5, t * (1 - dome * 0.3)],
        [-h, side, r],
      ],
      { closed: true, seg: 2 },
    ),
  );
}

// ---- the plating tweezers ----

/** An arm's length from the hinge to its tip, metres. */
export const ARM = 0.186;
/** Half the gap at the tips when open and when pinched, metres. */
export const ARM_OPEN = 0.0155;
export const ARM_SHUT = 0.0004;
/** How far the joined heel reaches behind the hinge. */
const HEEL = 0.016;
const ARM_T = 0.0036;

/** An arm's shape `s` of the way to its tip: how wide, how thick, and how far its inner face bows out. */
function arm(s: number): { w: number; t: number; y: number } {
  const w = mix(0.0118, 0.0138, smooth(0.05, 0.36, s)) - 0.0106 * smooth(0.46, 0.97, s) - 0.0007 * smooth(0.95, 1, s);
  const t = mix(ARM_T, 0.0024, smooth(0.45, 1, s));
  // out from the heel, a long shallow bow, and the tips set in at the end
  const y = 0.0062 * smooth(0, 0.42, s) - 0.0062 * smooth(0.6, 0.97, s);
  return { w, t, y };
}

/** Points `from` to `to` of an outline, as an open line. */
const partOf = (line: Outline, from: number, to: number): Outline => ({ n: to - from + 1, at: (k, out, p) => line.at((from + k) % (line.n - 1), out, p) });

/** The tips' black, the shade of an arm's inner face, the ground edges, and the chrome of the beads. */
const TIP = '#23282F';
const INSIDE = '#8A95A2';
const EDGE = '#EEF3F8';
const BEAD = '#77828F';
/** Where the black tips begin, a share of the arm. */
const TIP_AT = 0.81;

/**
 * One arm of the tweezers, on the side the tweezers open to (1: up): a slim bowed strip of steel, brushed along its
 * length, knurled where the fingers go, with a fine black tip set in, as on the ones that must not scratch a plate.
 * Both edges are ground bright from end to end, and the inner face is darker than the outer: a light line and a dark
 * one side by side, so that the arms and their tips stand off candy of any colour. (Not mirrors: what looks up shows
 * the lamplit ceiling, and flat chrome that shows nothing else is a white stripe. The beads are round for that.)
 */
export function tweezerArm(side: 1 | -1): MeshBuilder {
  const b = new MeshBuilder();
  b.push().scale(1, side, 1);
  const row = (s: number, over = 0, wide = 0): { at: number[]; u: number[]; v: number[]; line: Outline } => {
    const { w, t, y } = arm(s);
    return { at: [s * ARM, y - over, 0], u: [0, 0, 1], v: [0, 1, 0], line: strip(w + wide, t + over * 2) };
  };
  /** The arm along `list`, a part of its section: 'out' its outer face, 'in' its inner one, 'edges' both edges. */
  const skin = (list: readonly number[], part: 'out' | 'in' | 'edges', over = 0): void => {
    const of = (from: number, to: number): MeshBuilder => b.loft(list.map((s) => ({ ...row(s, over), line: partOf(row(s, over).line, from, to) })), { open: true });
    // the section's corners: 0-2 and 3-5 the inner two, 6-8 and 12-14 the outer two, 9-11 the face between those
    if (part === 'out') of(8, 12);
    else if (part === 'in') of(2, 3);
    else {
      of(3, 8);
      of(12, 16);
    }
  };
  const back = [0, 0.05, 0.1, 0.16, 0.22, 0.28];
  const front = [0.44, 0.5, 0.58, 0.64, 0.7, 0.75, TIP_AT];
  const tip = [TIP_AT, 0.84, 0.88, 0.92, 0.96, 0.985, 1];
  b.grain(0).mat('steel', STEEL, 0.78);
  for (const list of [back, front]) skin(list, 'out');
  b.mat('steel', INSIDE, 0.66);
  for (const list of [back, front]) skin(list, 'in');
  b.mat('steel', EDGE, 0.94);
  skin([...back, 0.36, ...front, ...tip.slice(1)], 'edges');
  b.mat('plastic', TIP, 0.82);
  skin(tip, 'out', 0.00016);
  skin(tip, 'in', 0.00016);
  // the end of the tip
  const end = row(1);
  b.loft([end, { ...end, at: [ARM + 0.00004, end.at[1], 0] }]);
  // the grip: a knurled band, a hair proud of the strip, between two plain beads; a third holds the tip
  const [g0, g1] = [0.25, 0.47];
  b.mat('knurl', '#A3ACB8');
  b.loft([g0, 0.3, 0.36, 0.42, g1].map((s) => row(s, 0.00045, 0.0009)));
  b.mat('chrome', BEAD);
  for (const [g, d] of [[g0, 0.0075], [g1, 0.0075], [TIP_AT, 0.006]]) b.loft([-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((k) => row(g + k * d, 0.0001 + 0.0011 * Math.sqrt(1 - k * k), 0.0022 * Math.sqrt(1 - k * k))));
  b.pop();
  return b.occlude(0.0016, { strength: 0.8 });
}

/** The heel both arms are welded into: a smooth rounded end, a hole to hang it by; it runs out as a tongue between the arms. */
export function tweezerHeel(): MeshBuilder {
  const b = new MeshBuilder();
  b.grain(0).mat('steel', STEEL, 0.78);
  const rows = [];
  for (const [q, f, thin] of [
    [-1, 0.2, 1],
    [-0.965, 0.42, 1],
    [-0.87, 0.68, 1],
    [-0.7, 0.87, 1],
    [-0.45, 0.98, 1],
    [-0.1, 1, 1],
    [0.25, 0.96, 0.97],
    [0.7, 0.86, 0.72],
    [1.15, 0.7, 0.4],
  ] as const) {
    const w = 0.0122 * f;
    const t = ARM_T * 2.24 * Math.sqrt(f) * thin;
    rows.push({ at: [q * HEEL, 0, 0], u: [0, 0, 1], v: [0, 1, 0], line: rect(w, t, Math.min(w, t) * 0.36, 3) });
  }
  b.loft(rows);
  // a band round the place where the arms come out of it
  const band = [-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((k) => [0.0057 + 0.0021 * k, 0.0008 * Math.sqrt(1 - k * k)]).map(([x, over]) => ({ at: [x, 0, 0], u: [0, 0, 1], v: [0, 1, 0], line: rect(0.0126 + over * 2, ARM_T * 2.3 + over * 2, 0.0022, 3) }));
  b.mat('chrome', BEAD).loft(band).mat('steel', STEEL, 0.78);
  // the hole, its rim turned
  b.push().translate(-HEEL * 0.42, ARM_T * 1.12, 0).rotate(0, -Math.PI / 2);
  b.mat('chrome', BEAD).turn([[0.0034, -0.0004], [0.0034, 0.0004, 0.0003], [0.0024, 0.0004, 0.0003], [0.0022, -0.0006]], 18);
  b.shade(0.05).mat('steel', '#5A626C').turn([[0.0024, 0.0003], [0, 0.0003]], 18).shade();
  b.pop();
  return b;
}

// ---- the pastry brush ----

const WOOD = '#B07A4A';
const BUTTER_TIP = '#E9B23C';
const RUBBER = '#33373E';
const WHITE = '#FAFAF7';
const CHROME = '#D2D7DE';

/** The brush's length from the grip end to the tips of the bristles, metres. */
export const BRUSH_LEN = 0.205;

/** A section w across (along `v`) and t thick (along `u`) standing at x, its corners rounded by r. */
const across = (x: number, w: number, t: number, r: number, y = 0, seg = 2): { at: number[]; u: number[]; v: number[]; line: Outline } => ({ at: [x, y, 0], u: [0, 0, 1], v: [0, 1, 0], line: rect(w, t, Math.min(r, w * 0.49, t * 0.49), seg) });

/**
 * The pastry brush along +x from the grip end: a turned wooden handle dipped in yellow at the end, a flat steel
 * ferrule crimped and riveted on, and a wide flat head of yellow bristles, tuft by tuft. The head's broad face is the
 * model's y (it faces the eye, as the tweezers' V does).
 */
export function brushModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  // the handle: an acorn end, a waist for two fingers, a swell, and a shoulder in the ferrule
  const handle = curve([[0.0001, 0], [0.0062, 0.0012], [0.0092, 0.0075], [0.0091, 0.016], [0.0072, 0.03], [0.0062, 0.042], [0.0069, 0.06], [0.0088, 0.08], [0.0091, 0.094], [0.0078, 0.106]], 2);
  const dip = handle.findIndex((p) => p[1] > 0.0235);
  b.mat('wood', WOOD, 0.6).turn(handle.slice(dip - 1), 18, { grain: 'along' });
  b.mat('enamel', BUTTER).turn([...handle.slice(0, dip).map(([r, z]) => [r + (r > 0.001 ? 0.00035 : 0), z]), [handle[dip - 1][0], handle[dip - 1][1] + 0.0004]], 18);
  b.pop();
  // the ferrule: round at the wood, flat at the bristles, two crimps, three rivets a side
  b.grain(2).mat('steel', '#C9CED6');
  const T = 0.0128;
  b.loft([across(0.0965, 0.0195, 0.0188, 0.009, 0, 3), across(0.099, 0.0212, 0.0196, 0.009, 0, 3), across(0.104, 0.0225, 0.0182, 0.008, 0, 3), across(0.118, 0.032, 0.0142, 0.0058, 0, 3), across(0.128, 0.0392, T, 0.005, 0, 3), across(0.141, 0.0412, T, 0.005, 0, 3)]);
  b.mat('chrome', CHROME);
  for (const x of [0.1255, 0.1385]) b.loft([[-0.0014, 0], [-0.0006, 0.0009], [0.0006, 0.0009], [0.0014, 0]].map(([d, over]) => across(x + d, 0.0398 + (x - 0.1255) * 0.1 + over * 2, T + over * 2, 0.005 + over, 0, 3)), { open: true });
  for (const side of [-1, 1]) for (const z of [-0.012, 0, 0.012]) b.push().translate(0.132, side * (T / 2), z).rotate(0, (-side * Math.PI) / 2).rivet(0.0019, 8).pop();
  // the bristles: a core to look into, and tufts over it that end where they like
  b.grain(0).mat('bristle', '#DDA538').shade(0.7);
  b.loft([across(0.139, 0.036, 0.009, 0.003), across(0.17, 0.042, 0.0086, 0.003), across(0.193, 0.045, 0.0066, 0.003)]);
  b.shade();
  const rnd = seeded(77);
  const ROWS = 4;
  const N = 26;
  for (let r = 0; r < ROWS; r++) {
    for (let i = 0; i < N; i++) {
      const k = (i + (r % 2) * 0.5 - 0.25) / (N - 0.5) - 0.5;
      const q = (r / (ROWS - 1) - 0.5) * 2;
      const z0 = k * 0.0365;
      const y0 = q * 0.0043;
      const end = BRUSH_LEN - 0.0015 - rnd() * 0.007 - k * k * 0.012;
      const splay = k * 0.0165 + (rnd() - 0.5) * 0.0035;
      const bow = q * 0.0013 + (rnd() - 0.5) * 0.002;
      b.mat('bristle', [BUTTER, BUTTER_TIP, '#F6C44C', '#FFDF86'][(i * 3 + r) % 4]);
      b.tube([[0.1395, y0, z0], [0.168, y0 * 1.12 + bow * 0.4, z0 + splay * 0.45], [end, y0 * 0.7 + bow, z0 + splay]], 0.00125, 4, { size: (t) => 1 - 0.4 * t * t, ends: 'flat' });
    }
  }
  b.grain();
  return b.occlude(0.0024, { strength: 0.6 });
}

/** A small fixed-seed generator: the bristles lie the same way in every game. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1_664_525) + 1_013_904_223) >>> 0;
    return a / 4_294_967_296;
  };
}

// ---- the bench scraper ----

/** Its blade's width follows the upgrades: the model is one metre across (y) and scaled, so nothing on it is round in y. It stands on z = 0. */
export function bladeModel(): MeshBuilder {
  const b = new MeshBuilder();
  const path = [-0.5, -0.47, -0.2, 0, 0.2, 0.47, 0.5].map((y) => [0, y, 0]);
  const up = [0, 0, 1];
  // spring steel, ground to an edge along the bottom, its foot turned a little forward ([height, forward])
  b.mat('steel', '#C9CED6').sweep(path, shape([[0.112, -0.0032, 0.001], [0.112, 0.0032, 0.001], [0.03, 0.0032], [0.012, 0.0052], [0.0, 0.0094], [0.0, 0.0082], [0.012, -0.0004], [0.03, -0.0032]], 1), { up });
  // the ground bevel, brighter, behind and in front
  b.mat('chrome', CHROME).sweep(path, shape([[0.013, -0.0009], [0.0135, 0.0056], [0.0, 0.0098], [0.0, 0.0079]], 1), { up });
  // the rail along the top the pole is bolted to: an aqua grip with a flat back and a bead under it
  b.mat('plastic', AQUA, 0.72).sweep([-0.505, -0.5, -0.2, 0, 0.2, 0.5, 0.505].map((y) => [0, y, 0]), shape([[0.106, -0.012, 0.004], [0.106, 0.009, 0.004], [0.122, 0.012, 0.006], [0.135, 0.004, 0.006], [0.135, -0.012, 0.006], [0.122, -0.019, 0.007]], 3), { up, size: (t) => (t === 0 || t === 1 ? 0.985 : 1) });
  b.mat('steel', '#C9CED6').sweep(path, shape([[0.099, -0.0055, 0.0015], [0.099, 0.0055, 0.0015], [0.108, 0.0055], [0.108, -0.0055]], 1), { up });
  // a rule stamped into the back of the blade, as on a baker's
  b.color('#4A525C', 0.4);
  for (let i = 0; i <= 40; i++) {
    const y = -0.48 + i * 0.024;
    const l = i % 10 === 0 ? 0.028 : i % 5 === 0 ? 0.02 : 0.012;
    b.quad([-0.00335, y + 0.0011, 0.036], [-0.00335, y - 0.0011, 0.036], [-0.00335, y - 0.0011, 0.036 + l], [-0.00335, y + 0.0011, 0.036 + l]);
  }
  return b.occlude(0.006, { floor: 0, strength: 0.8 });
}

/** The scraper's pole, one metre long along +x from the blade's bracket to the grip. */
export function poleModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.mat('chrome', CHROME).ball(0, 0, 0, 0.026, 18, 10);
  b.push().rotate(1, Math.PI / 2);
  b.mat('steel', '#C9CED6').turn([[0.015, 0.008], [0.025, 0.014, 0.004], [0.025, 0.062, 0.003], [0.0205, 0.075, 0.003], [0.0165, 0.078]], 20);
  b.mat('wood', WOOD, 0.6).turn([[0.0163, 0.07], [0.0163, 0.2], [0.0172, 0.5], [0.0163, 0.85], [0.0163, 0.985], [0, 0.9855]], 16, { grain: 'along' });
  b.mat('steel', '#C9CED6').turn([[0.016, 0.93], [0.0187, 0.934, 0.002], [0.0187, 0.985, 0.002], [0.016, 0.99]], 18);
  for (const a of [0.4, 0.4 + Math.PI]) b.push().rotate(2, a).translate(0.0246, 0, 0.038).rotate(1, Math.PI / 2).screw(0.0055, 0.6).pop();
  b.pop();
  return b.occlude(0.007, { strength: 0.8 });
}

/** How far the scraper's D-grip reaches past the top of the pole, metres. */
const DGRIP_LEN = 0.085;

/**
 * The scraper's D-grip in its own frame: x on along the pole past its top, y across (the blade's width). The top of a
 * snow shovel, in aqua: a socket, one bow bent round to a D, and a ribbed rubber sleeve on the bar the hand closes on.
 */
export function dGripModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  b.mat('plastic', AQUA, 0.72).turn([[0.0165, -0.036], [0.0212, -0.034, 0.0025], [0.0212, 0.002], [0.018, 0.018, 0.008], [0.0095, 0.03, 0.004], [0, 0.0318]], 22);
  b.pop();
  const L = DGRIP_LEN;
  const bow = curve([[0.012, -0.004, 0], [0.034, -0.026, 0], [0.062, -0.0445, 0], [L - 0.004, -0.0455, 0], [L + 0.001, -0.035, 0], [L + 0.001, 0, 0], [L + 0.001, 0.035, 0], [L - 0.004, 0.0455, 0], [0.062, 0.0445, 0], [0.034, 0.026, 0], [0.012, 0.004, 0]], 3);
  b.tube(bow, 0.0088, 12);
  b.push().translate(L + 0.001, 0, 0).rotate(0, -Math.PI / 2);
  const sleeve: number[][] = [[0.0085, -0.031]];
  for (let i = 0; i <= 10; i++) sleeve.push([i % 2 === 0 ? 0.0128 : 0.0114, -0.03 + i * 0.006]);
  sleeve.push([0.0085, 0.031]);
  b.mat('rubber', RUBBER).turn(profile(sleeve, { crease: 1.4 }), 16);
  b.pop();
  b.mat('steel', '#C9CED6').push().translate(-0.012, 0, 0.0208).screw(0.0055, 0.9).pop();
  return b.occlude(0.0035, { strength: 0.85 });
}

// ---- the table-crumb vac ----

const CHERRY_DARK = '#A51D2F';
const LAMP = '#6FF0DD';

/** The vac's length from the grip end to its mouth, metres. */
export const VAC_LEN = 0.34;

/**
 * The table-crumb vac along +x from the grip end: a ribbed rubber grip, a cherry body with vents round its back and a
 * carry loop over it, a clear bin with what it has picked up, a bellows and a chrome nozzle with a dark mouth.
 */
export function vacModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  const grip: number[][] = [[0, 0], [0.0115, 0.0005], [0.0145, 0.004]];
  for (let i = 0; i <= 14; i++) grip.push([i % 2 === 0 ? 0.0154 : 0.0143, 0.01 + i * 0.0048]);
  grip.push([0.0135, 0.084]);
  b.mat('rubber', RUBBER).turn(profile(grip, { crease: 1.4 }), 20);
  b.mat('chrome', CHROME).turn([[0.0135, 0.081], [0.0172, 0.083, 0.0015], [0.0172, 0.09, 0.0015], [0.014, 0.092]], 22);
  const body = curve([[0.0155, 0.088], [0.0205, 0.097], [0.0275, 0.114], [0.0338, 0.14], [0.0362, 0.165], [0.0358, 0.186]], 3);
  b.mat('enamel', CHERRY).turn(body, 30);
  // how far out the body is, x along it
  const cover = (x: number): number => {
    const k = Math.max(1, body.findIndex((p) => p[1] >= x));
    const [p, q] = [body[k - 1], body[k]];
    return mix(p[0], q[0], (x - p[1]) / (q[1] - p[1]));
  };
  // the seam where the motor's cover meets the body, and vents behind it
  b.mat('chrome', CHROME).turn([[0.0333, 0.1385], [0.0349, 0.1395], [0.0352, 0.1425], [0.0341, 0.1445]], 30);
  b.shade(0.05).color('#14060A', 0.1);
  for (let i = 0; i < 12; i++) {
    const turn = (i / 12) * Math.PI * 2 + 0.13;
    b.sheet(1, 6, (p, q) => {
      const x = 0.1035 + q * 0.0285;
      const wide = 0.0024 * Math.sqrt(Math.max(0, 1 - (q * 2 - 1) ** 6));
      const r = cover(x) + 0.0004;
      const a2 = turn + ((p - 0.5) * 2 * wide) / r;
      return [Math.cos(a2) * r, Math.sin(a2) * r, x];
    });
  }
  b.shade();
  // the bin: two chrome rings, and behind the glass the crumbs, heaped to the lower side
  b.mat('chrome', CHROME);
  for (const z of [0.186, 0.24]) b.turn([[0.034, z - 0.001], [0.0374, z, 0.0018], [0.0374, z + 0.0075, 0.0018], [0.034, z + 0.0085]], 32);
  b.mat('glass', '#8FA9B2').turn([[0.0342, 0.19], [0.0347, 0.215], [0.0342, 0.243]], 32);
  const rnd = seeded(5);
  const crumbs = ['#E8B867', '#C98B45', '#F0A7B8', '#8C5A33', '#7FC4B0', '#F3DFB6', '#E08A5A', '#9C7FC0'];
  for (let i = 0; i < 96; i++) {
    // round the far side from the carry loop (the model's -y is the lathe's -y here), thinning out up the glass
    const up = rnd() ** 1.25;
    const a = (rnd() < 0.5 ? -1 : 1) * (0.05 + up * 2.5) - Math.PI / 2;
    const z = 0.197 + rnd() * 0.041;
    const r = 0.0024 + rnd() * 0.0021;
    b.push().rotate(2, a).translate(0.0349, 0, z).face().rotate(2, rnd() * 3);
    b.mat('glass', crumbs[i % crumbs.length]);
    const n = 5;
    const pts = Array.from({ length: n }, (_, k) => {
      const q = (k / n) * Math.PI * 2;
      const l = r * (0.75 + 0.5 * rnd());
      return [Math.cos(q) * l * 1.3, Math.sin(q) * l];
    });
    for (let k = 1; k + 1 < n; k++) b.tri(pts[0][0], pts[0][1], 0, pts[k][0], pts[k][1], 0, pts[k + 1][0], pts[k + 1][1], 0);
    b.pop();
  }
  // the front of the bin, the bellows, and the nozzle
  b.mat('plastic', '#3A4048').turn([[0.0345, 0.2455], [0.03, 0.2475], [0.026, 0.2478]], 24);
  const hose: number[][] = [[0.03, 0.2485], [0.0265, 0.2525]];
  for (let i = 0; i <= 12; i++) hose.push([(i % 2 === 0 ? 0.0238 : 0.0204) - i * 0.00052, 0.2555 + i * 0.0032]);
  hose.push([0.0145, 0.297]);
  b.mat('rubber', RUBBER).turn(profile(hose, { crease: 1.5 }), 24);
  b.mat('chrome', CHROME).turn([[0.0148, 0.294], [0.0184, 0.296, 0.0015], [0.0184, 0.302, 0.0015], [0.0152, 0.306, 0.003], [0.0126, 0.328], [0.0133, 0.3375], [0.0136, VAC_LEN, 0.0004], [0.0112, VAC_LEN, 0.0004], [0.0106, VAC_LEN - 0.012, 0, 0.2]], 24);
  b.shade(0.05).color('#14100E', 0.1).turn([[0.0108, VAC_LEN - 0.01], [0, VAC_LEN - 0.01]], 14).shade();
  b.pop();
  // the carry loop over the motor, on two chrome feet, and the switch by the thumb
  b.mat('plastic', CHERRY_DARK, 0.75).sweep(curve([[0.099, 0.021, 0], [0.098, 0.034, 0], [0.105, 0.049, 0], [0.122, 0.058, 0], [0.143, 0.0588, 0], [0.16, 0.052, 0], [0.169, 0.042, 0], [0.172, 0.034, 0]], 3), rect(0.0125, 0.0085, 0.0034, 2), { up: [0, 0, 1], ends: 'open' });
  b.mat('chrome', CHROME);
  for (const [x, y, r] of [[0.0985, 0.0235, 0.0105], [0.1725, 0.0362, 0.0105]]) b.push().translate(x, y, 0).rotate(0, -Math.PI / 2).turn([[r, -0.002], [r, 0.002, 0.0014], [0.006, 0.0036]], 14, { steps: 1 }).pop();
  // the strip along the top of the bin that carries the lamp (vacLamp)
  b.mat('steel', '#C9CED6').block(0.217, 0.0358, 0, 0.052, 0.0032, 0.013, 0.0012);
  b.mat('chrome', CHROME).push().translate(0.2035, 0.0372, 0).rotate(0, -Math.PI / 2).turn([[0.0058, 0], [0.0058, 0.0016, 0.0008], [0.0044, 0.0016]], 14, { steps: 1 }).pop();
  b.mat('rubber', RUBBER).block(0.228, 0.0378, 0, 0.0125, 0.003, 0.0075, 0.0014);
  return b.occlude(0.0042, { strength: 0.85 });
}

/** The vac's lamp on top of the bin: lit (glowing) or not. */
export function vacLamp(lit: boolean): MeshBuilder {
  return new MeshBuilder().mat('glass', lit ? LAMP : '#2C5E59', lit ? 2.7 : 0.95).ball(0.2035, 0.0384, 0, 0.0046, 12, 8);
}

// ---- the Fan Remote ----

/** The remote's length from the grip end to its window, metres. */
export const REMOTE_LEN = 0.15;
/** The antenna: where it leaves the case (x, y), its angle up from the case toward the front (radians) and its length. */
const ANT_X = REMOTE_LEN - 0.014;
const ANT_Y = 0.0095;
const ANT_UP = 0.85;
const ANT_LEN = 0.06;
const CASE = '#3A3F47';

/**
 * The Fan Remote along +x from the grip end, buttons up (+y): a dark case with a soft waist, a brushed plate let into
 * its top, one big pink rubber button worn pale by a thumb, six small ones, a lamp, a dark window at the front and a
 * telescopic antenna with a pink ball on its tip.
 */
export function remoteModel(): MeshBuilder {
  const b = new MeshBuilder();
  const L = REMOTE_LEN;
  const row = (x: number, w: number, t: number): ReturnType<typeof across> => across(x, w, t, 0.0062, 0, 3);
  b.grain(0).mat('plastic', CASE, 0.55);
  b.loft([row(0, 0.03, 0.013), row(0.0012, 0.0355, 0.0175), row(0.0045, 0.0405, 0.0208), row(0.011, 0.0432, 0.0222), row(0.04, 0.0418, 0.0222), row(0.075, 0.0405, 0.022), row(0.11, 0.0428, 0.0222), row(0.137, 0.0448, 0.0224), row(0.1455, 0.0432, 0.0212), row(0.149, 0.0405, 0.0188), row(L, 0.037, 0.016)]);
  b.push().rotate(0, -Math.PI / 2);
  // local: x along, y = -z of the model, z up out of the top
  const top = 0.0109;
  b.mat('steel', '#8E97A3').push().translate(0.075, 0, 0).slab(rect(0.122, 0.0335, 0.006, 3), top - 0.001, top + 0.0007, 0.0005, { steps: 1, open: 'back' }).pop();
  // the pink line round the plate
  b.mat('plastic', PINK, 0.7).push().translate(0.075, 0, 0).plate(rect(0.122, 0.0335, 0.006, 3), [[0.0012, top - 0.0006], [0.0012, top + 0.0009, 0.0004], [-0.0004, top + 0.0009, 0.0004], [-0.0006, top]], { open: 'both', steps: 1 }).pop();
  // the big button in its chrome ring
  const at = L * 0.6;
  b.push().translate(at, 0, top);
  b.mat('chrome', CHROME).turn([[0.0142, 0], [0.0142, 0.002, 0.0011], [0.0121, 0.002, 0.0008], [0.0119, 0.0004]], 26, { steps: 1 });
  const dome = [[0.0118, 0.0006, 0, 0.5], [0.0116, 0.0034, 0.0016], [0.0092, 0.005], [0.0072, 0.0055], [0.0052, 0.0055], [0.003, 0.0053], [0, 0.0052]];
  b.mat('rubber', PINK, 0.35).turn(dome.slice(0, 3), 24);
  for (const [i, worn] of ['#FF5AA9', '#FF6BB2', '#FF7ABA', '#FF85C0'].entries()) b.mat('rubber', worn, 0.4 + i * 0.05).turn(dome.slice(2 + i, 4 + i), 24);
  b.pop();
  // two rows of small ones nearer the grip, one of them pressed more than the others
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const worn = r === 1 && c === 1;
      b.mat('rubber', worn ? '#D9D4C6' : WHITE, 0.4).push().translate(L * (0.22 + r * 0.115), (c - 1) * 0.0108, top).slab(rect(0.0105, 0.0076, 0.0026, 2), 0, worn ? 0.002 : 0.0028, 0.0011, { steps: 2, open: 'back' }).pop();
    }
  }
  // the lamp's ring (its light is remoteLights), and three engraved lines beside it
  b.mat('chrome', CHROME).push().translate(L * 0.795, 0.0102, top).turn([[0.0036, 0], [0.0036, 0.0013, 0.0006], [0.0026, 0.0013]], 14, { steps: 1 }).pop();
  b.color('#3A3F47', 0.4);
  for (let i = 0; i < 3; i++) b.quad([L * 0.765 + i * 0.0032, -0.0125, top + 0.00085], [L * 0.765 + i * 0.0032 + 0.0014, -0.0125, top + 0.00085], [L * 0.765 + i * 0.0032 + 0.0014, 0.0035 - i * 0.003, top + 0.00085], [L * 0.765 + i * 0.0032, 0.0035 - i * 0.003, top + 0.00085]);
  // underneath: the battery door with its catch, two screws
  b.push().rotate(0, Math.PI).translate(0, 0, 0.0106);
  b.mat('plastic', '#2C3037', 0.4).push().translate(0.05, 0, 0).slab(rect(0.062, 0.031, 0.004), 0, 0.0011, 0.0006, { steps: 1, open: 'back' }).translate(0.022, 0, 0.0011).slab(rect(0.008, 0.013, 0.002), 0, 0.0009, 0.0005, { steps: 1, open: 'back' }).pop();
  b.mat('steel', '#C9CED6');
  for (const y of [-0.014, 0.014]) b.push().translate(0.125, y, 0.0002).screw(0.0024, y * 60).pop();
  b.pop().pop();
  // the window at the front, in a dark rim (its light is remoteLights)
  b.push().translate(L, 0, 0).face();
  b.mat('plastic', '#22252A', 0.8).plate(rect(0.0125, 0.031, 0.003), [[0, -0.001], [0, 0.0022, 0.0008], [-0.0016, 0.0022, 0.0004], [-0.0018, 0.0004]], { steps: 1, open: 'back' });
  b.pop();
  // the antenna, standing up and forward from the front corner, the way the remote points
  b.push().translate(ANT_X, ANT_Y, 0.012).rotate(2, ANT_UP).rotate(1, Math.PI / 2);
  b.mat('steel', '#C9CED6').turn([[0.0052, -0.003], [0.0052, 0.0045, 0.0012], [0.0034, 0.0068], [0.0034, 0.0095, 0.0006], [0.0028, 0.0095]], 14, { steps: 1 });
  b.mat('chrome', CHROME).turn([[0.0027, 0.009], [0.0027, 0.0275, 0.0004], [0.0021, 0.0278], [0.0021, 0.0445, 0.0004], [0.0015, 0.0448], [0.0015, ANT_LEN]], 12, { steps: 1 });
  b.pop();
  return b.occlude(0.0026, { strength: 0.8 });
}

/** The remote's window, its lamp and the ball on its antenna: lit for a moment when a gust is called, or not. */
export function remoteLights(lit: boolean): MeshBuilder {
  const b = new MeshBuilder();
  b.push().translate(REMOTE_LEN + 0.0014, 0, 0).face().mat('glass', lit ? PINK : '#3A1A1C', lit ? 2.8 : 0.95).cap(rect(0.009, 0.0275, 0.002), 0, 0, 1).pop();
  b.mat('glass', lit ? PINK : '#5A2438', lit ? 2.8 : 0.95).ball(REMOTE_LEN * 0.795, 0.0118, -0.0102, 0.0024, 10, 6);
  b.push().translate(ANT_X, ANT_Y, 0.012).rotate(2, ANT_UP).rotate(1, Math.PI / 2);
  if (lit) b.mat('glass', PINK, 2.6);
  else b.mat('plastic', PINK, 0.85);
  b.ball(0, 0, ANT_LEN + 0.004, 0.0068, 16, 10);
  b.pop();
  return b;
}

// ---- the dowsing fork ----

/**
 * A dinner fork in its own frame: x from the end of the handle to the tips of the tines, y across, z through.
 * A diner's fork: a thick mint handle pinned with brass, a steel neck and four polished tines with a little spring in them.
 */
export function forkModel(): MeshBuilder {
  const b = new MeshBuilder();
  // how the fork is bent along its length: the neck dips, the tines come up again
  const bend = (x: number): number => (x < 0.1 ? 0 : -0.0042 * Math.sin(((x - 0.1) / 0.105) * Math.PI) + 0.0026 * ((x - 0.1) / 0.105) ** 3);
  const flat = (x: number, w: number, t: number, r = 0.4, y = 0): { at: number[]; u: number[]; v: number[]; line: Outline } => {
    const s = (bend(x + 0.002) - bend(x - 0.002)) / 0.004;
    const l = Math.hypot(1, s);
    return { at: [x, y, bend(x)], u: [0, 1, 0], v: [-s / l, 0, 1 / l], line: rect(w, t, Math.min(w, t) * r, 2) };
  };
  b.grain(0).mat('plastic', MINT, 0.85);
  b.loft([flat(0, 0.0125, 0.0045), flat(0.0012, 0.0168, 0.0066), flat(0.005, 0.0205, 0.0082), flat(0.014, 0.0222, 0.0088), flat(0.035, 0.02, 0.0084), flat(0.06, 0.0168, 0.0078), flat(0.085, 0.0138, 0.0074), flat(0.0985, 0.0128, 0.0072), flat(0.1002, 0.0118, 0.0062)]);
  // the steel shows between the two scales of the handle, and three pins go through it
  b.mat('steel', STEEL).loft([flat(0.0008, 0.0176, 0.0016), flat(0.005, 0.0212, 0.0016), flat(0.014, 0.0228, 0.0016), flat(0.035, 0.0206, 0.0016), flat(0.06, 0.0174, 0.0016), flat(0.085, 0.0144, 0.0016), flat(0.1, 0.013, 0.0016)]);
  b.mat('brass', '#E2CB94');
  for (const x of [0.02, 0.05, 0.08]) for (const side of [-1, 1]) b.push().translate(x, 0, side * 0.0038).rotate(0, side < 0 ? Math.PI : 0).rivet(0.0021, 10).pop();
  // bolster, neck and the shoulders the tines grow from
  b.mat('chrome', STEEL);
  b.loft([flat(0.0985, 0.0128, 0.0078), flat(0.1, 0.0136, 0.0084), flat(0.1035, 0.0132, 0.008), flat(0.106, 0.0098, 0.0056)]);
  b.loft([flat(0.104, 0.0092, 0.0052), flat(0.115, 0.0078, 0.0043), flat(0.128, 0.0076, 0.0038), flat(0.137, 0.0098, 0.0034), flat(0.144, 0.0172, 0.0031), flat(0.15, 0.0228, 0.0029), flat(0.156, 0.0251, 0.0028), flat(0.1605, 0.0253, 0.0027)]);
  // four tines, each a little narrower toward a rounded point
  for (let i = 0; i < 4; i++) {
    const y = (i - 1.5) * 0.0069;
    b.loft([[0.159, 0.0046, 0.0027], [0.172, 0.0043, 0.0026], [0.186, 0.0038, 0.0024], [0.197, 0.0031, 0.002], [0.2025, 0.0023, 0.0016], [0.205, 0.001, 0.0008]].map(([x, w, t]) => flat(x, w, t, 0.45, y)));
  }
  return b.occlude(0.0022, { strength: 0.7 });
}
