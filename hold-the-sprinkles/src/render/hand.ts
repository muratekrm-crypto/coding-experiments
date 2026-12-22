// The tool in the hand, seen in first person. No arms: a chunky model with a
// short, snappy use animation. It lives in its own small scene, drawn after
// the world with a fixed field of view so the FOV setting never distorts it.
//
// Each tool reads by its outline and its one accent, the colour the tool table
// gives it (content/tools.ts), so the player knows what is in hand without
// reading (docs/SPEC.md, "In the hand"):
// - the plating tweezers (chrome): two steel blades open in a V, knurled grips,
//   held out to the reticle; a pluck jabs, pinches and flicks back;
// - the pastry brush (butter yellow): a wide flat head of yellow bristles on a
//   short handle with a yellow-dipped end; a stroke dabs down, sweeps and turns;
// - the bench scraper (aqua): its blade stands on the glaze where the rules clear
//   (bladeAhead in front of the feet), with an aqua rail along its top; the pole
//   runs up to an aqua D-grip low in the view, which shoves forward while it
//   pushes and stays leaned in while the blade is loaded;
// - the table-crumb vac (cherry): held low, its nozzle down the cone, a carry
//   loop on its back; it kicks back as it starts to pull, then hums with its
//   lamp lit;
// - the Fan Remote (neon pink): a dark remote with a pink button and a stubby
//   antenna with a pink ball, pointed ahead; a gust called clicks it forward and
//   lights the ball and the window;
// - the dowsing fork (counter mint, FORK_ACCENT): while it is held it replaces
//   them all, a dinner fork with a mint handle held out low, tines up, trembling
//   harder the warmer it is and dipping on each tick; with the needle it leans
//   toward what it feels.
// The steel is brushed (solid.ts, `brushed`): satin, with the room in it only as
// a blur, so no facet flashes white.
//
// At rest a tool only drifts with a slow breath. With reduced motion only what
// tells the player something moves: the tweezers' pinch, the brush's dab, the
// loaded scraper's lean, the vac's and the remote's lamps, the fork's lean; the
// breath, the bob, the shakes, the jabs and the kicks are gone, and a new tool
// is in hand at once.

import { Group, Matrix4, Mesh, PerspectiveCamera, Scene, Vector3, type IUniform } from 'three';
import { FORK_ACCENT, TOOLS, TOOL_BRUSH, TOOL_FAN, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../content/tools.ts';
import { saw } from '../platform/sights.ts';
import { MeshBuilder } from './build.ts';
import { makeSolidMaterial } from './solid.ts';

/** The tools' accents, from the tool table. */
const STEEL = TOOLS[TOOL_TWEEZERS].accent;
const BUTTER = TOOLS[TOOL_BRUSH].accent;
const AQUA = TOOLS[TOOL_SCRAPER].accent;
const CHERRY = TOOLS[TOOL_VAC].accent;
const PINK = TOOLS[TOOL_FAN].accent;
const MINT = FORK_ACCENT;
/** The rest of each model: steel shades, wood, rubber, the remote's dark case. */
const STEEL_DARK = '#8E97A3';
const WOOD = '#B07A4A';
const BUTTER_TIP = '#E9B23C';
const CHERRY_DARK = '#A51D2F';
const RUBBER = '#3A3F47';
const CASE = '#33373E';
const SMOKE = '#BCCDD8';
const LAMP = '#6FF0DD';
const WHITE = '#FAFAF7';

/** Gloss of the brushed steel (solid.ts): satin for bodies, nearly polished for tips and edges. */
const SATIN = 0.9;
const POLISHED = 0.98;

/** What the hand shows while the fork is held (the tools are 0 to 5). */
const SHOWN_FORK = 9;

/** A tapered flat bar along x, from width w0 at x0 to w1 at x1, thickness t, centred on y = yc. */
function taper(b: MeshBuilder, x0: number, w0: number, x1: number, w1: number, t: number, yc = 0): void {
  const h = t / 2;
  const a0 = yc - w0 / 2;
  const a1 = yc + w0 / 2;
  const c0 = yc - w1 / 2;
  const c1 = yc + w1 / 2;
  b.quad([x0, a0, h], [x1, c0, h], [x1, c1, h], [x0, a1, h]);
  b.quad([x0, a1, -h], [x1, c1, -h], [x1, c0, -h], [x0, a0, -h]);
  b.quad([x0, a0, -h], [x1, c0, -h], [x1, c0, h], [x0, a0, h]);
  b.quad([x0, a1, h], [x1, c1, h], [x1, c1, -h], [x0, a1, -h]);
  b.quad([x0, a0, h], [x0, a1, h], [x0, a1, -h], [x0, a0, -h]);
  b.quad([x1, c1, h], [x1, c0, h], [x1, c0, -h], [x1, c1, -h]);
}

/** A rod of radius r from (x0, y0) to (x1, y1) in the model's x-y plane. */
function rod(b: MeshBuilder, x0: number, y0: number, x1: number, y1: number, r: number, segs = 8): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  b.push().translate(x0, y0, 0).rotate(2, a).rotate(1, Math.PI / 2);
  b.cyl(0, 0, 0, Math.hypot(x1 - x0, y1 - y0), r, segs);
  b.pop();
}

/**
 * A dinner fork in its own frame: x from the end of the handle to the tips of the tines, y across, z through.
 * A diner's fork: a thick mint handle, a steel neck and four steel tines.
 */
function forkModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(MINT, 0.5);
  taper(b, 0, 0.021, 0.06, 0.018, 0.0062);
  taper(b, 0.06, 0.018, 0.1, 0.012, 0.0062);
  b.color(STEEL, SATIN);
  taper(b, 0.1, 0.009, 0.135, 0.0078, 0.003);
  taper(b, 0.135, 0.0078, 0.155, 0.025, 0.003);
  // four tines, each a little narrower at the tip
  b.color(STEEL, POLISHED);
  for (let i = 0; i < 4; i++) taper(b, 0.155, 0.0045, 0.205, 0.0028, 0.003, (i - 1.5) * 0.0068);
  return b;
}

/** The vac's length from the grip end to its mouth, metres. */
const VAC_LEN = 0.34;

/** Blade length, strip width at the hinge and at the tip, and thickness, metres. */
const L = 0.17;
const W0 = 0.021;
const W1 = 0.0072;
const T = 0.0046;
/** Half-gap at the tips when open and when pinched, metres. */
const OPEN = 0.0155;
const SHUT = 0.0006;
/** Length of the joined end behind the hinge. */
const BUTT = 0.02;
/** Segments along a blade; the knurled grip is every other one between GRIP0 and GRIP1 (shares of the length). */
const BLADE_N = 24;
const GRIP0 = 0.28;
const GRIP1 = 0.6;

/**
 * One blade in the tool's frame: x from the hinge toward the tip, y the side
 * the blade sits on (the tweezers open along y), z across the strip.
 */
function blade(side: 1 | -1): MeshBuilder {
  const b = new MeshBuilder();
  const n = BLADE_N;
  const pts: { x: number; c: number; w: number; t: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const x = s * L;
    // the blades leave the joint with a kink, run straight, and the tips turn back in
    const kink = Math.min(1, s / 0.16);
    const bow = 0.0028 * kink * kink * (3 - 2 * kink) - (s > 0.84 ? ((s - 0.84) / 0.16) ** 2 * 0.0026 : 0);
    pts.push({ x, c: side * (T / 2 + bow), w: W0 + (W1 - W0) * s ** 1.6, t: T });
  }
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const z = pts[i + 1];
    const mid = (i + 0.5) / n;
    // the grip: ridges standing proud of the strip, darker grooves between them
    const grip = mid > GRIP0 && mid < GRIP1;
    const ridge = grip && i % 2 === 0;
    const ta = grip ? T * (ridge ? 1.6 : 1.25) : a.t;
    const tz = grip ? ta : z.t;
    b.color(grip && !ridge ? STEEL_DARK : STEEL, mid > 0.86 ? POLISHED : SATIN);
    const ao = a.c + (side * ta) / 2;
    const ai = a.c - (side * a.t) / 2;
    const zo = z.c + (side * tz) / 2;
    const zi = z.c - (side * z.t) / 2;
    const aw = a.w / 2;
    const zw = z.w / 2;
    // outer face, inner face, and the two edges (winding flips with the side)
    const q = (p0: number[], p1: number[], p2: number[], p3: number[]): void => {
      if (side > 0) b.quad(p0, p1, p2, p3);
      else b.quad(p3, p2, p1, p0);
    };
    q([a.x, ao, aw], [z.x, zo, zw], [z.x, zo, -zw], [a.x, ao, -aw]);
    q([a.x, ai, -aw], [z.x, zi, -zw], [z.x, zi, zw], [a.x, ai, aw]);
    q([a.x, ai, aw], [z.x, zi, zw], [z.x, zo, zw], [a.x, ao, aw]);
    q([a.x, ao, -aw], [z.x, zo, -zw], [z.x, zi, -zw], [a.x, ai, -aw]);
    if (grip) {
      // the steps up and down at either end of a ridge
      q([a.x, a.c + (side * T) / 2, aw], [a.x, ao, aw], [a.x, ao, -aw], [a.x, a.c + (side * T) / 2, -aw]);
      q([z.x, zo, zw], [z.x, z.c + (side * T) / 2, zw], [z.x, z.c + (side * T) / 2, -zw], [z.x, zo, -zw]);
    }
  }
  const e = pts[n];
  b.color(STEEL, POLISHED);
  const eo = e.c + (side * e.t) / 2;
  const ei = e.c - (side * e.t) / 2;
  const q2 = (p0: number[], p1: number[], p2: number[], p3: number[]): void => {
    if (side > 0) b.quad(p0, p1, p2, p3);
    else b.quad(p3, p2, p1, p0);
  };
  q2([e.x, eo, e.w / 2], [e.x, ei, e.w / 2], [e.x, ei, -e.w / 2], [e.x, eo, -e.w / 2]);
  return b;
}

/** The brush's length from the grip end to the tips of the bristles, metres. */
const BRUSH_LEN = 0.205;

/**
 * The pastry brush along +x from the grip end: a wooden handle dipped in yellow
 * at the end, a flat steel ferrule, and a wide flat head of yellow bristles. The
 * head's broad face is the model's y (it faces the eye, as the tweezers' V does).
 */
function brushModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  b.color(WOOD, 0.35).cyl(0, 0, 0.016, 0.105, 0.0085, 10);
  b.color(BUTTER, 0.5).cyl(0, 0, 0, 0.022, 0.0093, 10);
  b.pop();
  // flat parts: width along the model's z, thickness along y
  b.push().rotate(0, Math.PI / 2);
  b.color(STEEL, SATIN);
  taper(b, 0.1, 0.019, 0.112, 0.024, 0.0125);
  taper(b, 0.112, 0.024, 0.138, 0.04, 0.0125);
  b.color(BUTTER, 0.25);
  taper(b, 0.138, 0.041, 0.19, 0.05, 0.0105);
  b.color(BUTTER_TIP, 0.2);
  taper(b, 0.19, 0.05, BRUSH_LEN, 0.048, 0.0085);
  b.pop();
  return b;
}

/**
 * The table-crumb vac along +x from the grip end: rubber grip, cherry body with
 * a carry loop on its back, smoky bin, steel nozzle, dark mouth.
 */
function vacModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  b.color(CHERRY_DARK, 0.4).cyl(0, 0, 0, 0.095, 0.014, 12);
  b.color(RUBBER, 0.1).cyl(0, 0, 0.018, 0.072, 0.0152, 12);
  b.color(CHERRY, 0.5).lathe(
    [
      [0.014, 0.09],
      [0.025, 0.115],
      [0.035, 0.143],
      [0.037, 0.176],
      [0.035, 0.19],
    ],
    18,
    false,
  );
  b.color(SMOKE, 0.7).cyl(0, 0, 0.19, 0.242, 0.034, 18);
  b.color(STEEL, SATIN).cyl(0, 0, 0.242, 0.255, 0.029, 16);
  b.color(STEEL_DARK, SATIN).lathe(
    [
      [0.024, 0.255],
      [0.017, 0.295],
      [0.0125, 0.327],
      [0.0115, VAC_LEN],
    ],
    14,
    false,
  );
  b.color('#1A1C20', 0.1).cyl(0, 0, VAC_LEN - 0.003, VAC_LEN, 0.0105, 14);
  b.pop();
  // the carry loop over the motor: a cherry arc from the back of the body to its middle
  b.color(CHERRY_DARK, 0.45);
  const cx = 0.135;
  const cy = 0.03;
  const r = 0.036;
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI;
    const a1 = ((i + 1) / segs) * Math.PI;
    rod(b, cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, 0.0055, 6);
  }
  // the switch on the loop's front foot
  b.color(RUBBER, 0.2).box(0.172, 0.036, 0, 0.012, 0.008, 0.012);
  return b;
}

/** The remote's length from the grip end to its window, metres. */
const REMOTE_LEN = 0.15;
/** The antenna: where it leaves the case (x, y), its angle up from the case toward the front (radians) and its length. */
const ANT_X = REMOTE_LEN - 0.012;
const ANT_Y = 0.011;
const ANT_UP = 0.85;
const ANT_LEN = 0.06;

/**
 * The Fan Remote along +x from the grip end, buttons up (+y): a dark case with a
 * pink stripe, one big pink button and a few small white ones, a dark window at
 * the front, and a stubby steel antenna with a pink ball on its tip.
 */
function remoteModel(): MeshBuilder {
  const b = new MeshBuilder();
  const L = REMOTE_LEN;
  b.color(CASE, 0.5).box(L / 2, 0, 0, L, 0.022, 0.044);
  b.color(RUBBER, 0.3).box(L / 2, -0.012, 0, L - 0.008, 0.004, 0.04);
  b.color(PINK, 0.5).box(L * 0.83, 0.0115, 0, 0.014, 0.0012, 0.0442);
  // the window at the front
  b.color('#1A1C20', 0.9).box(L - 0.001, 0.0, 0, 0.004, 0.012, 0.03);
  // the big button, and two rows of small ones nearer the grip
  b.color(PINK, 0.55).sphere(L * 0.6, 0.0115, 0, 0.0115, 12, 6);
  b.color(WHITE, 0.3);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) b.box(L * (0.24 + r * 0.12), 0.012, (c - 1) * 0.012, 0.008, 0.003, 0.008);
  // the antenna, standing up and forward from the front corner, the way the remote points
  b.push().translate(ANT_X, ANT_Y, 0.012).rotate(2, ANT_UP).rotate(1, Math.PI / 2);
  b.color(STEEL, SATIN).cyl(0, 0, -0.004, ANT_LEN, 0.0024, 8);
  b.color(STEEL_DARK, SATIN).cyl(0, 0, -0.004, 0.012, 0.0042, 8);
  b.pop();
  return b;
}

/** The remote's window and the ball on its antenna: lit for a moment when a gust is called, or not. */
function remoteLights(lit: boolean): MeshBuilder {
  const b = new MeshBuilder();
  b.color(lit ? PINK : '#3A1A1C', lit ? 2.8 : 0.4).box(REMOTE_LEN + 0.0015, 0.0, 0, 0.002, 0.01, 0.026);
  b.push().translate(ANT_X, ANT_Y, 0.012).rotate(2, ANT_UP).rotate(1, Math.PI / 2);
  b.color(PINK, lit ? 2.6 : 0.55).sphere(0, 0, ANT_LEN + 0.004, 0.0068, 10, 6);
  b.pop();
  return b;
}

/** The vac's lamp on top of the body: lit (glowing) or not. */
function vacLamp(lit: boolean): MeshBuilder {
  const b = new MeshBuilder();
  b.color(lit ? LAMP : '#2C5E59', lit ? 2.6 : 0.3).box(0.2, 0.036, 0, 0.012, 0.005, 0.008);
  return b;
}

/** The scraper's blade, one metre across (y) so its width can be set by scaling; it stands on z = 0. */
function bladeModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(STEEL, SATIN).box(0, 0, 0.062, 0.012, 1, 0.096);
  // the honed edge along the bottom, and the aqua rail along the top that the pole is bolted to
  b.color(STEEL_DARK, POLISHED).box(0, 0, 0.008, 0.0135, 1.0, 0.016);
  b.color(AQUA, 0.45).box(-0.004, 0, 0.12, 0.03, 1.01, 0.026);
  return b;
}

/** The scraper's pole, one metre long along +x from the blade's bracket to the grip. */
function poleModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  b.color(STEEL, SATIN).cyl(0, 0, -0.02, 0.06, 0.022, 10);
  b.color(WOOD, 0.35).cyl(0, 0, 0.06, 1.0, 0.016, 10);
  b.pop();
  return b;
}

/** How far the scraper's D-grip reaches past the top of the pole, metres. */
const DGRIP_LEN = 0.085;

/**
 * The scraper's D-grip in its own frame: x on along the pole past its top, y
 * across (the blade's width). A shaft, two cheeks opening out, and a bar across:
 * the top of a snow shovel, in aqua.
 */
function dGripModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(AQUA, 0.45);
  rod(b, -0.03, 0, 0.022, 0, 0.0175, 10);
  for (const side of [-1, 1]) rod(b, 0.02, side * 0.007, DGRIP_LEN - 0.005, side * 0.042, 0.008, 8);
  b.push().translate(DGRIP_LEN, 0, 0).rotate(0, -Math.PI / 2);
  b.cyl(0, 0, -0.05, 0.05, 0.0115, 10);
  b.pop();
  return b;
}

export interface HandMotion {
  /** Ground speed, metres per second. */
  speed: number;
  /** Look rates in radians per second, for a little lag behind the camera. */
  yawRate: number;
  pitchRate: number;
  /** 0 with full motion effects, 1 when reduced motion is on. */
  calm: number;
  /** The tool in hand (TOOL_TWEEZERS ... TOOL_FAN). */
  tool: number;
  /** World from the feet: x along the walking heading, z up the normal, origin on the glaze. */
  feet: Matrix4;
  /** The scraper: how far ahead of the feet the blade stands, its width, metres; 1 while it is loaded. */
  bladeAhead: number;
  bladeWidth: number;
  loaded: number;
  /** 1 while the scraper is pushed (its button held as the player walks). */
  pushing: number;
  /** Something is being placed: the tool rests, lowered out of view. */
  resting: boolean;
  /** 1: the tool is not in the hand yet, held below the view (a new shift's cold open); 0: in the hand. */
  away?: number;
  /** 1 while the vac pulls. */
  pulling: number;
  /** The dowsing fork: held (1) or not, its warmth 0..1, whether it ticked this frame, and where it leans (radians, + right). */
  fork: number;
  forkHeat: number;
  forkTick: boolean;
  forkLean: number;
}

/** A quick move out and a slower return: 0 at rest, 1 at the peak (at `peak` of the way through), smoothed. */
function outBack(t: number, peak: number): number {
  if (t >= 1 || t <= 0) return 0;
  const x = t < peak ? t / peak : 1 - (t - peak) / (1 - peak);
  return x * x * (3 - 2 * x);
}

/** How long the tool's dull jab lasts, seconds (the feedback table's "the tool gives a dull response"). */
export const DULL_SECS = 0.22;

export class Hand {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(52, 1, 0.01, 4);
  /** Counter for the feedback tests: use animations started. */
  jabs = 0;
  /** For tests: dull responses given (dull()). */
  dulls = 0;
  /** How far through its dull jab the tool is (1: not in one). */
  private dullT = 1;
  private readonly tool = new Group();
  private readonly brush = new Group();
  private readonly blade: Mesh;
  private readonly pole: Mesh;
  private readonly dgrip: Mesh;
  private readonly vac = new Group();
  private readonly fork: Mesh;
  /** The fork's dip on a tick, 1 at the tick and easing back to 0. */
  private twitch = 0;
  private lean = 0;
  private readonly lampOn: Mesh;
  private readonly lampOff: Mesh;
  private readonly remote = new Group();
  private readonly irOn: Mesh;
  private readonly irOff: Mesh;
  /** 0..1 through the click of a gust called (1 when still). */
  private clickT = 1;
  /** The vac's mouth in the hand camera's space (x right, y up, -z ahead), for pulled pieces to fly into. */
  readonly mouth = new Vector3(0.03, -0.16, -0.64);
  /** 0..1: how hard the vac is pulling, eased; and the kick back as it starts (1 at the start, easing to 0). */
  private hum = 0;
  private kick = 0;
  private wasPulling = false;
  /** 0..1: the scraper's shove while it is pushed, eased; and its lean while loaded. */
  private shove = 0;
  private load = 0;
  private readonly bladeA: Mesh;
  private readonly bladeB: Mesh;
  private readonly local = new Matrix4();
  private readonly tmp = new Matrix4();
  private jab = 1;
  private jabDur = 0.16;
  /** Brush strokes: 0..1 through the current dab. */
  private dab = 1;
  private dabDur = 0.2;
  /** 0..1: lowering out of view and back up when the tool changes. */
  private swap = 1;
  private shown = 0;
  /** 0..1: how far the tool is lowered to rest. */
  private rest = 0;
  /** Seconds of display time: the slow breath at rest, the hum and the fork's tremble. */
  private clock = 0;
  private readonly grip = new Vector3();
  private readonly bladeAt = new Vector3();
  private walk = 0;
  private swayX = 0;
  private swayY = 0;
  private bobAmp = 0;
  private readonly hinge = new Vector3();
  private readonly tips = new Vector3();
  private readonly ax = new Vector3();
  private readonly ay = new Vector3();
  private readonly az = new Vector3();

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    const mat = makeSolidMaterial(shared, hdr, { doubleSide: true, noFog: true, brushed: { grain: 'x' } });
    // the scraper's blade is brushed along its width
    const bladeMat = makeSolidMaterial(shared, hdr, { doubleSide: true, noFog: true, brushed: { grain: 'y' } });
    this.bladeA = new Mesh(blade(1).geometry(), mat);
    this.bladeB = new Mesh(blade(-1).geometry(), mat);
    // The joined end: both strips welded into one rounded butt.
    const joint = new MeshBuilder();
    joint.color(STEEL, SATIN).box(-BUTT / 2 + 0.002, 0, 0, BUTT, T * 2, W0);
    joint.cyl(-BUTT + 0.002, 0, -W0 / 2, W0 / 2, T, 14);
    const jointMesh = new Mesh(joint.geometry(), mat);
    for (const m of [this.bladeA, this.bladeB, jointMesh]) {
      m.frustumCulled = false;
      this.tool.add(m);
    }
    this.tool.matrixAutoUpdate = false;
    this.scene.add(this.tool);
    const brushMesh = new Mesh(brushModel().geometry(), mat);
    brushMesh.frustumCulled = false;
    this.brush.add(brushMesh);
    this.brush.matrixAutoUpdate = false;
    this.brush.visible = false;
    this.scene.add(this.brush);
    this.lampOn = new Mesh(vacLamp(true).geometry(), mat);
    this.lampOff = new Mesh(vacLamp(false).geometry(), mat);
    for (const m of [new Mesh(vacModel().geometry(), mat), this.lampOn, this.lampOff]) {
      m.frustumCulled = false;
      this.vac.add(m);
    }
    this.vac.matrixAutoUpdate = false;
    this.vac.visible = false;
    this.scene.add(this.vac);
    this.irOn = new Mesh(remoteLights(true).geometry(), mat);
    this.irOff = new Mesh(remoteLights(false).geometry(), mat);
    for (const m of [new Mesh(remoteModel().geometry(), mat), this.irOn, this.irOff]) {
      m.frustumCulled = false;
      this.remote.add(m);
    }
    this.remote.matrixAutoUpdate = false;
    this.remote.visible = false;
    this.scene.add(this.remote);
    this.fork = new Mesh(forkModel().geometry(), mat);
    this.fork.frustumCulled = false;
    this.fork.matrixAutoUpdate = false;
    this.fork.visible = false;
    this.scene.add(this.fork);
    this.blade = new Mesh(bladeModel().geometry(), bladeMat);
    this.pole = new Mesh(poleModel().geometry(), mat);
    this.dgrip = new Mesh(dGripModel().geometry(), mat);
    for (const m of [this.blade, this.pole, this.dgrip]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.visible = false;
      this.scene.add(m);
    }
    this.camera.matrixAutoUpdate = false;
  }

  /** A brush stroke: a quick dab and sweep, shorter as strokes come faster. */
  stroke(ratePerSec: number): void {
    this.dab = 0;
    this.dabDur = Math.min(0.22, Math.max(0.09, 0.6 / Math.max(0.1, ratePerSec)));
    this.jabs++;
    saw('sweep');
  }

  /** A gust was called: the remote clicks forward and its window and antenna light for a moment. */
  click(): void {
    this.clickT = 0;
    this.jabs++;
    saw('remoteClick');
  }

  /**
   * The tool met a full pouch (or a full hopper, or anything else that blocks it): the feedback table's "the
   * tool gives a dull response". A short jab that stops dead and judders, as against something solid; a press
   * held against it restarts the one jab (merged). With reduced motion it does not move (the dull sound says it).
   */
  dull(): void {
    if (this.dullT < 0.5) return;
    this.dullT = 0;
    this.dulls++;
    saw('dullJab');
  }

  /** The service bell rung by hand: the tool held jabs down once, as a press on the bell (the bell row of the feedback table). */
  press(): void {
    this.jab = 0;
    this.jabDur = 0.16;
    this.jabs++;
    saw('bellPress');
  }

  /** A pluck happened: jab, pinch and flick back. The animation shortens as the pluck rate rises. */
  pluck(ratePerSec: number): void {
    this.jab = 0;
    this.jabDur = Math.min(0.18, Math.max(0.07, 0.55 / ratePerSec));
    this.jabs++;
  }

  /** Another game on screen: its tool is in the hand already, held still. What the hand was doing in the last one is over. */
  reset(tool: number): void {
    this.shown = tool;
    this.swap = this.jab = this.dab = this.clickT = this.dullT = 1;
    this.twitch = this.lean = this.hum = this.kick = this.shove = this.load = 0;
    this.rest = this.bobAmp = this.swayX = this.swayY = 0;
    this.wasPulling = false;
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    // Keep the tool the same size on narrow screens: the vertical angle widens below 4:3.
    this.camera.fov = aspect < 1.2 ? 52 + (1.2 - aspect) * 30 : 52;
    this.camera.updateProjectionMatrix();
  }

  /** Follow the main camera. worldFromCamera is the main camera's matrixWorld. */
  update(dt: number, worldFromCamera: Matrix4, motion: HandMotion): void {
    const live = 1 - motion.calm;
    this.clock += dt;
    const want = motion.fork > 0 ? SHOWN_FORK : motion.tool;
    if (want !== this.shown) {
      // lower the old tool, then raise the new one
      if (this.swap >= 1) this.swap = 0;
      if (this.swap >= 0.5 || motion.calm > 0) {
        this.shown = want;
        saw('toolSwap');
      }
    }
    if (this.swap < 1) this.swap = Math.min(1, this.swap + dt / (motion.calm > 0 ? 0.001 : 0.26));
    const restTo = motion.resting ? 1 : 0;
    this.rest = motion.calm > 0 ? restTo : this.rest + (restTo - this.rest) * Math.min(1, dt * 10);
    const away = motion.away ?? 0;
    const drop = (this.swap < 1 ? Math.sin(this.swap * Math.PI) * 0.09 : 0) + this.rest * 0.16 + away * 0.3;
    if (this.dab < 1) this.dab = Math.min(1, this.dab + dt / this.dabDur);
    if (this.jab < 1) this.jab = Math.min(1, this.jab + dt / this.jabDur);
    if (this.clickT < 1) this.clickT = Math.min(1, this.clickT + dt / 0.28);
    if (this.dullT < 1) this.dullT = Math.min(1, this.dullT + dt / DULL_SECS);

    const moving = Math.min(1, motion.speed / 5);
    this.bobAmp += (moving - this.bobAmp) * Math.min(1, dt * 8);
    if (moving > 0.02) this.walk += dt * (5.5 + motion.speed * 1.1);
    const k = Math.min(1, dt * 10);
    this.swayX += (Math.max(-1, Math.min(1, motion.yawRate * 0.12)) - this.swayX) * k;
    this.swayY += (Math.max(-1, Math.min(1, motion.pitchRate * 0.12)) - this.swayY) * k;
    // the walk's bob, and at rest a slow breath of a millimetre or two
    const still = 1 - this.bobAmp;
    const bobX = (Math.cos(this.walk * 0.5) * 0.004 * this.bobAmp + Math.cos(this.clock * 0.8) * 0.0008 * still) * live;
    const bobY = (-Math.abs(Math.sin(this.walk * 0.5)) * 0.005 * this.bobAmp + Math.sin(this.clock * 1.6) * 0.0012 * still) * live;
    // what every hand-held tool shares: the bob, a little lag behind the look, and the drop on a swap or rest
    // a dull jab: in, stopped dead, two small judders back (dull())
    const d = this.dullT;
    const thud = d >= 1 ? 0 : (d < 0.2 ? d / 0.2 : Math.exp(-(d - 0.2) * 5) * Math.cos((d - 0.2) * 38)) * (1 - d) * live;
    const hx = bobX + this.swayX * 0.012 * live + thud * 0.002;
    const hy = bobY - this.swayY * 0.01 * live - drop - thud * 0.007;

    this.tool.visible = this.shown === 0;
    this.brush.visible = this.shown === 1;
    this.blade.visible = this.shown === 2;
    this.pole.visible = this.shown === 2;
    this.dgrip.visible = this.shown === 2;
    this.vac.visible = this.shown === 3;
    this.remote.visible = this.shown === 5;
    this.fork.visible = this.shown === SHOWN_FORK;
    if (this.shown === SHOWN_FORK) {
      this.twitch = motion.forkTick && live > 0 ? 1 : Math.max(0, this.twitch - dt / 0.09);
      this.lean += (motion.forkLean - this.lean) * Math.min(1, dt * 6);
      this.poseFork(worldFromCamera, motion.forkHeat, hx, hy, live);
    } else if (this.shown === 2) {
      const push = motion.pushing > 0 ? 1 : 0;
      this.shove += (push - this.shove) * Math.min(1, dt * (push > this.shove ? 14 : 6));
      this.load += (motion.loaded - this.load) * Math.min(1, dt * 12);
      if (motion.calm > 0) this.load = motion.loaded;
      this.poseScraper(worldFromCamera, motion, bobX + thud * 0.002, bobY - drop - thud * 0.007, live);
    } else if (this.shown === 5) {
      this.poseRemote(worldFromCamera, hx, hy, live);
    } else if (this.shown === 3) {
      const pulling = motion.pulling > 0;
      if (pulling && !this.wasPulling) this.kick = 1;
      this.wasPulling = pulling;
      this.kick = Math.max(0, this.kick - dt / 0.16);
      this.hum += ((pulling ? 1 : 0) - this.hum) * Math.min(1, dt * 14);
      this.poseVac(worldFromCamera, hx, hy, live);
    } else if (this.shown === 1) {
      this.poseBrush(worldFromCamera, hx, hy, live);
    } else {
      this.poseTweezers(worldFromCamera, hx, hy, live);
    }
    this.followCamera(worldFromCamera);
  }

  private followCamera(worldFromCamera: Matrix4): void {
    this.camera.matrix.copy(worldFromCamera);
    this.camera.matrixWorld.copy(worldFromCamera);
    this.camera.matrixWorldInverse.copy(this.tmp.copy(worldFromCamera).invert());
  }

  /**
   * The frame from the hinge (or grip end) toward the tips: x along the tool, y its "up" (`upX`, `upY`, `upZ`,
   * made square to x), z across. A model `modelLen` long along x is stretched to reach the tips (the
   * tweezers); without it the model keeps its own length. The tool's matrix is set from it.
   */
  private frame(target: Group | Mesh, worldFromCamera: Matrix4, upX: number, upY: number, upZ: number, modelLen = 0): void {
    const ax = this.ax.subVectors(this.tips, this.hinge);
    const len = ax.length();
    ax.multiplyScalar(1 / len);
    const sx = modelLen > 0 ? len / modelLen : 1;
    const ay = this.ay.set(upX, upY, upZ);
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const g = this.hinge;
    this.local.set(ax.x * sx, ay.x, az.x, g.x, ax.y * sx, ay.y, az.y, g.y, ax.z * sx, ay.z, az.z, g.z, 0, 0, 0, 1);
    target.matrix.multiplyMatrices(worldFromCamera, this.local);
    target.matrixWorldNeedsUpdate = true;
  }

  /**
   * The tweezers held out from the lower right, the tips just below and right of the reticle, the V open
   * toward the eye. A pluck: out to the sprinkle, pinch, and a little flick up and back as it comes away.
   * With reduced motion only the pinch.
   */
  private poseTweezers(worldFromCamera: Matrix4, hx: number, hy: number, live: number): void {
    const j = this.jab;
    const punch = outBack(j, 0.3) * live;
    const flick = (j < 0.45 ? 0 : outBack((j - 0.45) / 0.55, 0.4)) * live;
    const pinch = j >= 1 ? 0 : j < 0.16 ? j / 0.16 : j < 0.6 ? 1 : 1 - (j - 0.6) / 0.4;
    // Camera space: x right, y up, -z ahead. The joined end at the lower right; the tips under the reticle.
    // the jab carries the whole tool toward the sprinkle; the flick tips it up as it comes away
    this.hinge.set(0.112 + hx - punch * 0.004, -0.088 + hy - punch * 0.003, -0.315 - punch * 0.018);
    this.tips.set(0.036 + hx * 0.4 - punch * 0.004, -0.052 + hy - punch * 0.006 + flick * 0.008, -0.44 - punch * 0.024 + flick * 0.006);
    // The blades open along a direction between "up" and "toward the eye", so both the V and a face show.
    this.frame(this.tool, worldFromCamera, 0, Math.cos(0.7), Math.sin(0.7), L);
    const half = OPEN + (SHUT - OPEN) * pinch;
    const angle = Math.atan(half / L);
    this.bladeA.rotation.z = angle;
    this.bladeB.rotation.z = -angle;
  }

  /**
   * The pastry brush held lower and steeper than the tweezers, its broad yellow head toward the eye. A
   * stroke: down onto the glaze, a short sweep across, the head turning with it. With reduced motion only
   * the dab down.
   */
  private poseBrush(worldFromCamera: Matrix4, hx: number, hy: number, live: number): void {
    const d = this.dab;
    const dab = outBack(d, 0.35);
    const sweep = d >= 1 ? 0 : Math.sin(d * Math.PI) * live;
    this.hinge.set(0.15 + hx, -0.17 + hy, -0.3);
    this.tips.set(0.055 + hx * 0.4 + sweep * 0.016, -0.075 + hy - dab * 0.02, -0.42 - dab * 0.012);
    // the head's face toward the eye, turning a little with the sweep
    const turn = 0.7 + sweep * 0.3;
    this.frame(this.brush, worldFromCamera, Math.sin(sweep * 0.35), Math.cos(turn), Math.sin(turn));
  }

  /**
   * The vac held low and to the right, its nozzle pointing ahead and down at the
   * cone, the mouth low in the middle of the view. As it starts to pull it kicks
   * back a little; while it pulls it leans in and hums (a fine shake). With
   * reduced motion only its lamp.
   */
  private poseVac(worldFromCamera: Matrix4, hx: number, hy: number, live: number): void {
    const h = this.hum;
    const t = this.clock;
    const buzz = h * live * 0.0012;
    const kick = this.kick * this.kick * live;
    const lean = h * live;
    this.hinge.set(0.17 + hx + Math.sin(t * 91) * buzz, -0.17 + hy + Math.sin(t * 77 + 1) * buzz + kick * 0.006, -0.3 + kick * 0.018);
    this.tips.set(0.03 + hx * 0.5, -0.16 + hy - lean * 0.008 + kick * 0.01, -0.62 - lean * 0.012 + kick * 0.018);
    this.frame(this.vac, worldFromCamera, 0, 1, 0);
    this.mouth.copy(this.hinge).addScaledVector(this.ax, VAC_LEN);
    this.lampOn.visible = h > 0.5;
    this.lampOff.visible = h <= 0.5;
  }

  /**
   * The remote held out low and to the right, pointing ahead and up, its antenna
   * standing up toward the middle of the view. A click pushes it forward and tips
   * it up, quickly, and eases it back (with reduced motion only the window and the
   * antenna's ball light).
   */
  private poseRemote(worldFromCamera: Matrix4, hx: number, hy: number, live: number): void {
    const push = outBack(this.clickT, 0.25) * live;
    // the click: the whole remote thrust forward, its nose tipped up
    this.hinge.set(0.15 + hx, -0.19 + hy + push * 0.008, -0.3 - push * 0.03);
    this.tips.set(0.115 + hx * 0.5, -0.1 + hy + push * 0.03, -0.43 - push * 0.04);
    // the buttons turned up toward the eye, so the face and the antenna show
    this.frame(this.remote, worldFromCamera, 0, Math.cos(0.55), Math.sin(0.55));
    const lit = this.clickT < 0.6;
    this.irOn.visible = lit;
    this.irOff.visible = !lit;
  }

  /**
   * The fork held out from the bottom right corner, its tines up and in toward the
   * reticle and its face turned to the eye, so all four tines show above the gauge.
   * It trembles, faster and harder the warmer it is, and dips on each tick; with the
   * needle its tips swing toward what it feels.
   */
  private poseFork(worldFromCamera: Matrix4, heat: number, hx: number, hy: number, live: number): void {
    const h = Math.min(1, Math.max(0, heat));
    const t = this.clock;
    const amp = live * (0.0005 + 0.003 * h * h);
    const f = 9 + 22 * h;
    const shake = Math.sin(t * f * 2 * Math.PI) * amp;
    const shake2 = Math.sin(t * f * 1.7 * 2 * Math.PI + 1.3) * amp;
    const dip = this.twitch * this.twitch * 0.007;
    const lean = Math.max(-0.7, Math.min(0.7, this.lean));
    // On the 52 degree hand camera the tines land right of and below the reticle, clear of the
    // gauge's box under it even at the full lean, and the handle runs out past the bottom right corner.
    this.hinge.set(0.17 + hx, -0.135 + hy, -0.27);
    this.tips.set(0.07 + hx * 0.5 + Math.sin(lean) * 0.05 + shake, -0.03 + hy - dip + shake2, -0.44 + (1 - Math.cos(lean)) * 0.03);
    // the tines spread across the handle as it shows on screen: right and up
    this.frame(this.fork, worldFromCamera, Math.SQRT1_2, Math.SQRT1_2, 0);
  }

  /**
   * The blade on the glaze in the feet's frame; the pole from its bracket up to the D-grip low in the view.
   * While it is pushed the grip shoves forward; while the blade is loaded it stays leaned in and judders.
   * With reduced motion only the lean, which says the blade is loaded.
   */
  private poseScraper(worldFromCamera: Matrix4, motion: HandMotion, bobX: number, bobY: number, live: number): void {
    const shake = this.load * live * Math.sin(this.clock * 190) * 0.004;
    const f = motion.feet.elements;
    // blade: x along the heading, scaled to its width across
    const ahead = motion.bladeAhead + shake;
    const w = motion.bladeWidth;
    this.blade.matrix.set(f[0], f[4] * w, f[8], f[12] + f[0] * ahead, f[1], f[5] * w, f[9], f[13] + f[1] * ahead, f[2], f[6] * w, f[10], f[14] + f[2] * ahead, 0, 0, 0, 1);
    this.blade.matrixWorld.copy(this.blade.matrix);
    // bracket on top of the blade, a little behind its face
    this.bladeAt.set(f[12] + f[0] * (ahead - 0.01) + f[8] * 0.13, f[13] + f[1] * (ahead - 0.01) + f[9] * 0.13, f[14] + f[2] * (ahead - 0.01) + f[10] * 0.13);
    // held at chest height: low in the view when looking ahead, so the pole runs down out of the picture;
    // pushed, the grip goes forward and down; loaded, it stays leaned in
    const shove = this.shove * live;
    const lean = Math.max(this.load, shove);
    this.grip.set(0.15 + bobX, -0.125 + bobY - lean * 0.012, -0.4 - lean * 0.035).applyMatrix4(worldFromCamera);
    const ax = this.ax.subVectors(this.grip, this.bladeAt);
    const len = ax.length();
    ax.multiplyScalar(1 / Math.max(1e-6, len));
    const ay = this.ay.set(f[4], f[5], f[6]);
    ay.addScaledVector(ax, -ay.dot(ax)).normalize();
    const az = this.az.crossVectors(ax, ay);
    const b = this.bladeAt;
    this.pole.matrix.set(ax.x * len, ay.x, az.x, b.x, ax.y * len, ay.y, az.y, b.y, ax.z * len, ay.z, az.z, b.z, 0, 0, 0, 1);
    this.pole.matrixWorld.copy(this.pole.matrix);
    const g = this.grip;
    this.dgrip.matrix.set(ax.x, ay.x, az.x, g.x, ax.y, ay.y, az.y, g.y, ax.z, ay.z, az.z, g.z, 0, 0, 0, 1);
    this.dgrip.matrixWorld.copy(this.dgrip.matrix);
  }
}
