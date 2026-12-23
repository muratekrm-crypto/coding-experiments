// The models of the Pass's furniture (pass.ts stands them on the donut): diner equipment of the fifties, a little
// worn, made with love. Each prop is modelled upright in its own frame, x the way it faces, y to its right as one
// looks at it, z up, in metres; the player walks round them, so their backs and sides are made as well as their
// fronts. The lettered plates and papers go into a second builder, whose material carries the sign atlas (signs.ts).

import { ACHIEVEMENTS } from '../content/achievements.ts';
import type { PassProp } from '../content/pass.ts';
import { RAIL_MAX } from '../sim/tickets.ts';
import type { RailTicket } from '../sim/state.ts';
import { t, type StrKey } from '../i18n/index.ts';
import { MeshBuilder, circle, curve, loop, profile, rect, type Outline, type Pt } from './build.ts';
import { chalkBoard, enamelPlate, guestCheck, quoteCheck, railCheck, type AtlasRect, type BoardLive, type SignAtlas } from './signs.ts';
import type { Kind } from './surface.ts';

export const CHROME = '#D2D7DE';
export const CHOC = '#3B2218';
export const TEAL = '#1F7A78';
export const CHERRY = '#D7263D';
export const BUTTER = '#FFD25A';
export const MINT = '#BFE3D0';
export const WHITE = '#FAFAF7';
const NEON_AQUA = '#3FE0D0';
const NEON_PINK = '#FF4FA3';
export const WOOD = '#7A4B2A';
const BRASS = '#DDD08A';

/** A sign plate facing +x at height z, centred on y = 0: returns the corners for a textured quad. */
type Quad = [number[], number[], number[], number[]];

export function plateCorners(x: number, zc: number, w: number, h: number): Quad {
  return [
    [x, -w / 2, zc - h / 2],
    [x, w / 2, zc - h / 2],
    [x, w / 2, zc + h / 2],
    [x, -w / 2, zc + h / 2],
  ];
}

/**
 * The lettered plates at the Pass and along the frosting's edges: their string, their size in the sign
 * atlas and the one size their lettering is set at, px. The lettering is never made smaller to fit
 * (LOC-011): tests/content/signfit.test.ts checks that every plate's string fits at its size in both
 * languages, and a string that does not is shortened.
 */
export const PLATES = {
  chute: { key: 'sign.chute', w: 240, h: 80, size: 42 },
  locker: { key: 'sign.locker', w: 300, h: 100, size: 62 },
  clock: { key: 'sign.clock', w: 240, h: 60, size: 35 },
  lostfound: { key: 'sign.lostfound', w: 300, h: 64, size: 38 },
  jukebox: { key: 'sign.jukebox', w: 200, h: 56, size: 31 },
  plaques: { key: 'sign.plaques', w: 340, h: 56, size: 31 },
  edge: { key: 'sign.edge', w: 360, h: 200, size: 30 },
} as const satisfies Record<string, { key: StrKey; w: number; h: number; size: number }>;

/** The other lettered things in the sign atlas, px: a check on the rail, the house rules chalkboard, the flag by the last sprinkle. */
export const CHECK_PX = { w: 180, h: 260 } as const;
export const BOARD_PX = { w: 240, h: 318 } as const;
export const LAST_FLAG_PX = { w: 256, h: 128 } as const;

/** Reserve a plate in the atlas, lettered in `fg` on `bg`. */
export function addPlate(atlas: SignAtlas, name: keyof typeof PLATES, bg: string, fg: string): AtlasRect {
  const p = PLATES[name];
  return atlas.add(p.w, p.h, enamelPlate(() => t(p.key), bg, fg, p.size));
}

/** A check on the ticket rail, in the rail's own frame: its face this far in front, its centre this high, its width and height, metres. */
export const RAIL_CHECK = { x: 0.022, z: 1.37, w: 0.27, h: 0.39 } as const;

/**
 * Where check `i` of `places` hangs along the rail (across, metres) and how far it is turned about the
 * vertical (radians). The ends stay clear of the rail's two uprights (0.82 m out, 0.028 m thick): at
 * 0.7 m the outer checks ran 4 cm into them, which hid the first word of every line on the order.
 */
export function railPlace(i: number, places: number): { y: number; tilt: number } {
  return { y: -RAIL_SPAN + (2 * RAIL_SPAN * i) / (places - 1), tilt: (((i * 3) % 5) - 2) * 0.025 };
}

/** How far the outermost checks hang from the middle of the rail, metres. */
const RAIL_SPAN = 0.64;

/** The order that started it all: TABLE 7 · 1 DONUT, GLAZED · HOLD THE SPRINKLES, stamped SPRINKLES NOT HELD (or not yet). */
export function orderCheck(stamped: boolean): ReturnType<typeof guestCheck> {
  return guestCheck(
    () => [t('ticket.order.table'), t('ticket.order.item'), t('ticket.order.note')],
    stamped ? () => t('ticket.order.stamp') : undefined,
  );
}

/** Height of the point poured sprinkles aim for: just inside the chute's funnel (rim at 1.09 m). */
export const CHUTE_MOUTH = 0.98;
/** The same for inlets the player places (built in a later milestone). */
export const PLACED_INLET_MOUTH = 0.8;

/**
 * What the props show that changes in play: the tickets on the rail, one per
 * place (null: an empty place), and the chalkboard's stars and rules in force.
 * The renderer fills it in from the rules' state and redraws the sign atlas
 * when it changes; the text is written when drawn, so a change of language
 * reaches it too.
 */
/** A ticket as the Pass's rail shows it: which, printed when, its tip and what it asks for (as on the rail ticket). */
export type PassCheck = Pick<RailTicket, 'k' | 'at' | 'tip' | 'count' | 'zone' | 'variant'>;

export interface PassLive {
  rail: (PassCheck | null)[];
  perks: BoardLive;
  /** After the bell: the last ticket hangs where the order that started it all did. */
  last: boolean;
  /** A new shift's cold open is printing the order (render/coldopen.ts): its place on the rail is empty meanwhile. */
  orderHidden: boolean;
}

export function newPassLive(): PassLive {
  return { rail: Array.from({ length: RAIL_MAX }, () => null), perks: { free: 0, held: [] }, last: false, orderHidden: false };
}

/**
 * The plaque board: a place for every plaque and badge (content/achievements.ts),
 * PLAQUE_COLS across and as many rows as it takes, in the board's own frame
 * (it faces +x; its face is at x = PLAQUE_FACE). An empty place is a dull
 * plate here; render/party.ts puts the polished one over it once earned.
 */
export const PLAQUE_COLS = 7;
export const PLAQUE_ROWS = Math.ceil(ACHIEVEMENTS.length / PLAQUE_COLS);
export const PLAQUE_FACE = 0.025;
export const PLAQUE_W = 0.13;
export const PLAQUE_H = 0.12;
export const PLAQUE_BADGE_R = 0.062;
const PLAQUE_STEP_Y = 0.177;
const PLAQUE_STEP_Z = 0.172;

/** Where place `i` on the plaque board is: across (y) and up (z), its centre. */
export function plaqueCell(i: number): { y: number; z: number } {
  const col = i % PLAQUE_COLS;
  const row = Math.floor(i / PLAQUE_COLS);
  return { y: (col - (PLAQUE_COLS - 1) / 2) * PLAQUE_STEP_Y, z: 1.3 + ((PLAQUE_ROWS - 1) / 2 - row) * PLAQUE_STEP_Z };
}

/** The chalkboard's panels: slant height, width, and how far each leans back from upright (radians). */
const BOARD_H = 1.0;
const BOARD_W = 0.64;
const BOARD_TILT = 0.2;
const SLATE = '#2E3B32';

export type PropFn = (solid: MeshBuilder, sign: MeshBuilder, atlas: SignAtlas, live: PassLive) => void;

/** A round foot, r its radius: a low bell of cast metal with a chrome collar and three bolts. */
function foot(b: MeshBuilder, r: number, h: number, kind: Kind, colour: string): void {
  b.mat(kind, colour).turn([[r, -0.03], [r, h * 0.3, 0.012], [r * 0.72, h * 0.62], [r * 0.42, h, 0.02], [r * 0.2, h]], 20);
  b.mat('chrome', CHROME).turn([[r * 0.34, h * 0.86], [r * 0.34, h + 0.018, 0.008], [r * 0.18, h + 0.018]], 16, { steps: 1 });
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i / 3) * Math.PI * 2;
    b.push().translate(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, h * 0.47).rivet(0.014).pop();
  }
}

/** The clock's face, its middle at height z in front of x: a chrome bezel, a white dial with its hours, and two hands. */
function dial(b: MeshBuilder, x: number, z: number): void {
  b.push().translate(x, 0, z).face();
  b.mat('chrome', CHROME).turn([[0.168, -0.004], [0.168, 0.01, 0.008], [0.158, 0.02, 0.008], [0.148, 0.012, 0.004], [0.144, 0.002]], 40, { steps: 1 });
  b.bare().mat('enamel', WHITE, 0.6).turn([[0.145, 0.0025, 0, 0.4], [0.13, 0.003, 0, 0.9], [0, 0.0035]], 40).bare(false);
  // the hours, long at the quarters, and the minutes between
  for (let i = 0; i < 60; i++) {
    const hour = i % 5 === 0;
    const quarter = i % 15 === 0;
    const l = quarter ? 0.026 : hour ? 0.018 : 0.006;
    const w = quarter ? 0.0045 : hour ? 0.003 : 0.0011;
    b.push().rotate(2, (-i / 60) * Math.PI * 2).color(CHOC, 0.3);
    b.quad([-w, 0.129 - l, 0.0042], [w, 0.129 - l, 0.0042], [w, 0.129, 0.0042], [-w, 0.129, 0.0042]);
    b.pop();
  }
  // ten past ten, near enough
  const hand = (turn: number, len: number, w: number, at: number): void => {
    const line = loop(profile([[-w * 0.6, -0.022], [w * 0.6, -0.022], [w, len * 0.45], [0, len], [-w, len * 0.45]], { closed: true }));
    b.push().rotate(2, -turn).slab(line, at, at + 0.0028, 0.001, { steps: 1, open: 'back' }).pop();
  };
  b.mat('enamel', CHOC);
  hand((10.16 / 12) * Math.PI * 2, 0.078, 0.0085, 0.0075);
  hand((9.6 / 60) * Math.PI * 2, 0.118, 0.006, 0.0115);
  b.mat('enamel', CHERRY).turn([[0.012, 0.004], [0.012, 0.017, 0.004], [0, 0.0185]], 14);
  b.pop();
}

/** A time card standing up from the origin, w across and h tall, tilted no way: ruled lines and a coloured head. `rows`: how far up it is hidden. */
function timeCard(b: MeshBuilder, w: number, h: number, hidden: number, head = CHERRY): void {
  b.mat('paper', '#F3E7C8');
  b.sheet(1, 3, (a, c) => [(a - 0.5) * w, h * c, 0.004 * Math.sin(c * 1.6)], { size: [w, h], both: true });
  b.color(head, 0.15).quad([-w / 2, h * 0.86, 0.0048], [w / 2, h * 0.86, 0.0048], [w / 2, h, 0.0052], [-w / 2, h, 0.0052]);
  b.color('#A9977A', 0.1);
  for (let y = h * 0.74; y > hidden; y -= 0.016) b.quad([-w * 0.42, y, 0.0048], [w * 0.42, y, 0.0048], [w * 0.42, y + 0.0022, 0.0048], [-w * 0.42, y + 0.0022, 0.0048]);
}

/** A small brass plate with a few worn lines on it, riveted on at the corners, its middle at (x, y) and its back at z. */
function makersPlate(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number): void {
  b.push().translate(x, y, z);
  b.mat('brass', BRASS).slab(rect(w, h, 0.008), 0, 0.004, 0.002);
  b.color('#5A4322', 0.4);
  for (const [i, l] of [0.62, 0.4, 0.5].entries()) b.quad([-w * l * 0.5, h * (0.2 - i * 0.22), 0.0044], [w * l * 0.5, h * (0.2 - i * 0.22), 0.0044], [w * l * 0.5, h * (0.2 - i * 0.22) + 0.006, 0.0044], [-w * l * 0.5, h * (0.2 - i * 0.22) + 0.006, 0.0044]);
  b.mat('brass', '#8A6A32');
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.push().translate(sx * (w / 2 - 0.009), sy * (h / 2 - 0.009), 0.003).rivet(0.004, 6).pop();
  b.pop();
}

/** The Time Clock's rack: two rows of pockets in a steel frame on the post, a card or none in each. */
function cardRack(b: MeshBuilder): void {
  const [x, w, z0, z1] = [0.05, 0.4, 0.7, 1.05];
  b.push().translate(x, 0, 0).face();
  b.mat('enamel', TEAL);
  b.push().translate(0, (z0 + z1) / 2, 0).plate(rect(w, z1 - z0, 0.02), [[-0.006, -0.012], [0, -0.012, 0.005], [0, 0.004, 0.005], [-0.012, 0.004]]).pop();
  for (let r = 0; r < 2; r++) {
    const y = z0 + 0.03 + r * 0.165;
    for (let i = 0; i < 4; i++) {
      const cx = (i - 1.5) * 0.092;
      // the pocket: a lipped tray of sheet steel
      b.mat('enamel', TEAL).push().translate(cx, y + 0.04, 0.004).plate(rect(0.084, 0.08, 0.008, 1), [[0, 0], [0, 0.022, 0.006], [-0.012, 0.022]], { open: 'back', steps: 1 }).pop();
      if ((r * 4 + i) % 5 === 3) continue;
      b.push().translate(cx + (((i * 7 + r * 3) % 5) - 2) * 0.001, y + 0.03, 0.0135).rotate(2, (((i * 5 + r) % 5) - 2) * 0.012);
      timeCard(b, 0.074, 0.105 + ((i * 3 + r) % 3) * 0.006, 0.06, [CHERRY, BUTTER, TEAL][(i + r) % 3]);
      b.pop();
    }
  }
  b.pop();
  // held to the post by a strap behind
  b.mat('chrome', CHROME);
  for (const z of [z0 + 0.06, z1 - 0.06]) b.push().translate(0, 0, z).turn([[0.036, -0.014], [0.044, -0.014, 0.004], [0.044, 0.014, 0.004], [0.036, 0.014]], 14, { steps: 1 }).pop();
}

/**
 * A lettered board: a sheet of enamelled steel with a rolled rim, its lettering let in where the sign atlas's quad
 * stands (at x, w by h about (y, z)). Behind: a stiffening rib, and with `clamp` two brackets that hold it to a post
 * so far behind its face.
 */
function signBoard(b: MeshBuilder, sg: MeshBuilder, r: AtlasRect, at: { x: number; y: number; z: number; w: number; h: number }, colour: string, o: { rim?: string; clamp?: number } = {}): void {
  const { x, y, z, w, h } = at;
  b.push().translate(x, y, z).face();
  const line = rect(w, h, 0.012, 3);
  b.mat('enamel', colour).plate(line, [[0.002, -0.022], [0.016, -0.022, 0.008], [0.016, -0.006]], { open: 'front', steps: 1 });
  b.mat(o.rim ? 'brass' : 'chrome', o.rim ?? CHROME).plate(line, [[0.014, -0.008], [0.019, -0.008, 0.004], [0.019, 0.005, 0.005], [0.006, 0.005, 0.004], [-0.002, -0.002]], { open: 'both', steps: 1 });
  if (o.clamp) {
    b.mat('steel', CHROME);
    for (const q of [-h * 0.27, h * 0.27]) {
      b.block(0, q, -0.026, Math.min(w * 0.5, 0.2), 0.022, 0.01, 0.003);
      b.push().translate(0, q, -o.clamp).rotate(0, -Math.PI / 2).turn([[0.02, -0.012], [0.027, -0.012, 0.003], [0.027, 0.012, 0.003], [0.02, 0.012]], 14, { steps: 1 }).pop();
      for (const e of [-1, 1]) b.push().translate(e * Math.min(w * 0.21, 0.08), q, -0.031).rotate(1, Math.PI).rivet(0.006, 6).pop();
    }
  }
  b.pop();
  sg.mat('enamel', '#FFFFFF', 0.72).texQuad(...(plateCorners(x, z, w, h).map((p) => [p[0], p[1] + y, p[2]]) as Quad), r);
}

/** A pasted paper label about the origin (x across, y up): a coloured head and a few lines, nothing to read. */
function label(b: MeshBuilder, w: number, h: number): void {
  b.mat('paper', '#F3E7C8').cap(rect(w, h, 0.004, 1), 0, 0.0008, 1);
  b.color(CHERRY, 0.15).quad([-w * 0.44, h * 0.2, 0.0012], [w * 0.44, h * 0.2, 0.0012], [w * 0.44, h * 0.4, 0.0012], [-w * 0.44, h * 0.4, 0.0012]);
  b.color('#8C7A5E', 0.1);
  for (const [i, l] of [0.8, 0.66, 0.74].entries()) b.quad([-w * 0.44, h * (0.04 - i * 0.16), 0.0012], [w * (l - 0.44), h * (0.04 - i * 0.16), 0.0012], [w * (l - 0.44), h * (0.08 - i * 0.16), 0.0012], [-w * 0.44, h * (0.08 - i * 0.16), 0.0012]);
}

/** `n` rivets on a circle of radius `ring` at height z. */
function rivets(b: MeshBuilder, n: number, ring: number, z: number, r: number, seg = 6): void {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    b.push().translate(Math.cos(a) * ring, Math.sin(a) * ring, z).rivet(r, seg).pop();
  }
}

/** A round clamp or collar about the z axis: from z0 to z1, r its outside, standing on a pipe of radius `on`. */
function collar(b: MeshBuilder, on: number, r: number, z0: number, z1: number, seg = 20): void {
  const e = Math.min(0.004, (r - on) * 0.45);
  b.turn([[on - 0.002, z0], [r, z0, e], [r, z1, e], [on - 0.002, z1]], seg, { steps: 1 });
}

/** A line pressed out of a sheet round an outline at height z. */
function bead(b: MeshBuilder, o: Outline, z: number, w = 0.007, h = 0.004): void {
  b.plate(o, profile([[w, z - 0.0005], [w * 0.55, z + h * 0.75], [0, z + h], [-w * 0.55, z + h * 0.75], [-w, z - 0.0005]], { crease: 1.2 }), { open: 'both' });
}

/** A ring of round wire: R its middle, r its thickness, at height z. */
function hoop(b: MeshBuilder, R: number, r: number, z: number, seg: number, round = 6): void {
  const p: Pt[] = [];
  for (let i = 0; i <= round; i++) {
    const a = -Math.PI / 2 + (i / round) * Math.PI * 2;
    p.push({ x: R + Math.cos(a) * r, y: z + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a), s: a * r, e: 0, o: 1 });
  }
  b.turn(p, seg);
}

/** A bar handle standing off a face (local: y up, z out): `len` long, its two feet and a smooth bow between. */
function barHandle(b: MeshBuilder, len: number, r: number, off: number): void {
  const h = len / 2;
  b.tube(curve([[0, -h, 0], [0, -h, off * 0.55], [0, -h * 0.84, off], [0, 0, off * 1.08], [0, h * 0.84, off], [0, h, off * 0.55], [0, h, 0]], 2), r, 7, { ends: 'open' });
  for (const y of [-h, h]) b.push().translate(0, y, 0).turn([[r * 1.9, 0], [r * 1.9, r * 0.5, r * 0.4], [r * 0.9, r * 0.9]], 10, { steps: 1 }).pop();
}

/** How far a check on the rail curls out of the plane it hangs in, `up` its height share (1 at the clip): paper that has hung a while. */
export function checkCurl(up: number): number {
  const d = 1 - up;
  return 0.02 * d * d - 0.007 * d;
}

/** A check on the rail (or a part of one), in the rail's frame turned to its place: from share `lo` to `hi` of its height, showing `r` of the atlas. */
export function checkSheet(sg: MeshBuilder, r: AtlasRect, x: number, zc: number, w: number, h: number): void {
  sg.mat('paper', '#FFFFFF').sheet(1, 6, (a, c) => [x + checkCurl(c), (a - 0.5) * w, zc + (c - 0.5) * h], { size: [w, h], uv: (a, c) => [r.u0 + (r.u1 - r.u0) * a, r.v0 + (r.v1 - r.v0) * c] });
}

/** The outline of the jukebox: a box w across with an arch on it, the arch's middle at height `mid`; its foot's corners rounded by r. */
function arch(w: number, mid: number, r: number): Outline {
  const h = w / 2;
  const pts: number[][] = [[-h, 0, r], [h, 0, r]];
  for (let i = 0; i <= 26; i++) pts.push([h * Math.cos((i / 26) * Math.PI), mid + h * Math.sin((i / 26) * Math.PI)]);
  return loop(profile(pts, { closed: true, seg: 2 }));
}

export const PROPS: Record<PassProp['id'], PropFn> = {
  chute(b, sg, atlas) {
    // a chrome pipe bolted to a flange on the glaze, with a collar halfway
    b.mat('steel', CHROME).turn([[0.215, -0.03], [0.215, 0.014, 0.006], [0.18, 0.024, 0.01], [0.14, 0.03, 0.01], [0.126, 0.05]], 28, { steps: 1 });
    b.mat('chrome', CHROME);
    rivets(b, 6, 0.185, 0.018, 0.012);
    b.turn([[0.125, 0.03], [0.125, 0.7]], 28);
    b.mat('steel', CHROME);
    for (const z of [0.285, 0.325]) collar(b, 0.125, 0.158, z, z + 0.018, 18);
    b.push().rotate(0, Math.PI).translate(0, 0, -0.285);
    rivets(b, 6, 0.142, 0, 0.008, 4);
    b.pop();
    rivets(b, 6, 0.142, 0.343, 0.008, 4);
    // the funnel: cherry enamel over pressed steel, two swages round it, a rolled chrome rim, a clamp at its neck
    const flare = curve([[0.13, 0.69], [0.14, 0.735], [0.185, 0.795], [0.27, 0.87], [0.36, 0.95], [0.43, 1.02], [0.462, 1.072]], 1);
    b.mat('enamel', CHERRY).turn(flare, 44);
    b.mat('chrome', CHROME);
    hoop(b, 0.466, 0.0135, 1.078, 48, 6);
    hoop(b, 0.3, 0.006, 0.891, 28, 4);
    collar(b, 0.13, 0.147, 0.675, 0.712, 20);
    b.push().translate(0.142, 0, 0.694).rotate(2, 0.6).block(0, 0, 0, 0.03, 0.022, 0.026, 0.004).rotate(0, Math.PI / 2).translate(0.002, 0, 0.011).screw(0.008, 0.5).pop();
    // inside it: enamel down to a dark throat with a grate across
    b.mat('enamel', '#A31D30').turn([[0.462, 1.084], [0.43, 1.03], [0.35, 0.955, 0, 0.85], [0.25, 0.87, 0, 0.6], [0.17, 0.81, 0, 0.36], [0.118, 0.75, 0, 0.14], [0.112, 0.62, 0, 0.04]], 44);
    b.color('#120608', 0.1).turn([[0.113, 0.64], [0, 0.64]], 18);
    b.mat('chrome', CHROME).shade(0.7);
    hoop(b, 0.128, 0.006, 0.772, 20, 5);
    for (const a of [0.4, 0.4 + Math.PI / 3, 0.4 + (2 * Math.PI) / 3]) b.tube([[Math.cos(a) * 0.128, Math.sin(a) * 0.128, 0.772], [-Math.cos(a) * 0.128, -Math.sin(a) * 0.128, 0.772]], 0.005, 6, { ends: 'open' });
    b.shade();
    // the tally box on two straps: a dark enamel case, its window in a chrome frame, a wheel to set it back
    b.mat('chrome', CHROME);
    for (const z of [0.445, 0.555]) collar(b, 0.125, 0.133, z - 0.012, z + 0.012, 18);
    b.push().translate(0.13, 0, 0.5).face();
    b.mat('enamel', CHOC).plate(rect(0.3, 0.17, 0.022, 3), [[-0.004, 0], [0, 0.004], [0, 0.116, 0.012], [-0.03, 0.116]], { steps: 2 });
    b.mat('chrome', CHROME).plate(rect(0.258, 0.118, 0.012), [[0, 0.114], [0, 0.128, 0.005], [-0.009, 0.128, 0.003], [-0.011, 0.119]], { open: 'both' });
    for (const [i, x] of [-0.139, 0.139].entries()) b.push().translate(x, 0, 0.116).screw(0.006, 0.9 + i).pop();
    b.pop();
    b.color(BUTTER, 2.6).quad([0.255, -0.122, 0.448], [0.255, 0.122, 0.448], [0.255, 0.122, 0.552], [0.255, -0.122, 0.552]);
    b.push().translate(0.19, 0.148, 0.5).rotate(0, -Math.PI / 2).mat('chrome', CHROME).turn([[0.009, 0], [0.009, 0.014], [0.021, 0.016, 0.003], [0.021, 0.03, 0.003], [0, 0.031]], 14, { steps: 1 }).pop();
    // behind: the hand wheel that shuts it, and the maker's plate on the collar
    b.push().translate(-0.12, 0, 0.5).rotate(2, Math.PI).face();
    b.mat('steel', CHROME).turn([[0.05, 0], [0.05, 0.02, 0.006], [0.024, 0.03], [0.018, 0.07]], 16);
    b.mat('enamel', CHERRY);
    hoop(b, 0.075, 0.0095, 0.07, 22, 6);
    for (let i = 0; i < 4; i++) b.push().rotate(2, 0.3 + (i * Math.PI) / 2).tube([[0.014, 0, 0.073], [0.075, 0, 0.07]], 0.006, 6, { ends: 'open' }).pop();
    b.turn([[0.021, 0.06], [0.021, 0.078, 0.004], [0, 0.082]], 14);
    b.pop();
    // the sign on a post behind the funnel (the post stands behind the board, not through its face)
    b.push().translate(-0.46, 0.3, 0);
    b.mat('steel', CHROME).turn([[0.085, -0.03], [0.085, 0.01, 0.005], [0.03, 0.022]], 20);
    b.mat('chrome', CHROME).turn([[0.02, 0.0], [0.02, 1.715]], 14).ball(0, 0, 1.728, 0.026, 10, 6);
    b.pop();
    signBoard(b, sg, addPlate(atlas, 'chute', BUTTER, CHOC), { x: -0.403, y: 0.3, z: 1.6, w: 0.62, h: 0.2 }, CHOC, { clamp: 0.057 });
  },

  locker(b, sg, atlas) {
    const DARK = '#17605F';
    // a pressed steel case on a recessed foot, with a lid that stands over it a little
    b.color(CHOC, 0.2).block(0, 0, 0.0, 0.42, 0.88, 0.16, 0.01, { no: '-z' });
    b.mat('enamel', TEAL).block(0, 0, 0.895, 0.47, 0.94, 1.65, 0.018, { seg: 2, cuts: [undefined, undefined, [-0.7, -0.3, 0.3, 0.7]], no: '-z' });
    b.push().translate(0, 0, 0).slab(rect(0.5, 0.97, 0.03, 3), 1.71, 1.752, 0.012).pop();
    // the doors: a rounded edge, a panel pressed in, louvres, a handle, three hinges
    for (const side of [-1, 1]) {
      b.push().translate(0.235, side * 0.233, 0.915).face();
      const [w, h] = [0.452, 1.545];
      b.mat('enamel', '#238684').plate(rect(w, h, 0.018, 2), [[-0.004, 0, 0, 0.2], [-0.002, 0.002, 0, 0.35], [0, 0.022, 0.008], [-0.036, 0.022, 0.006], [-0.046, 0.0145, 0.006], [-0.052, 0.0145]], { open: 'both' });
      const [iw, ih] = [w - 0.104, h - 0.104];
      b.bare(side < 0);
      if (side < 0) {
        // the left one has met a trolley
        const at = [0.03, -0.42];
        const us = [0, 0.18, 0.34, 0.44, 0.52, 0.6, 0.68, 0.78, 0.9, 1];
        const vs = [0, 0.08, 0.13, 0.17, 0.2, 0.23, 0.27, 0.32, 0.42, 0.6, 0.8, 1];
        b.sheet(us, vs, (p, q) => {
          const x = (p - 0.5) * iw;
          const y = (q - 0.5) * ih;
          const d = Math.hypot((x - at[0]) / 0.095, (y - at[1]) / 0.075);
          return [x, y, 0.0145 - 0.011 * Math.exp(-d * d * 1.1) + 0.0014 * Math.exp(-((d - 1.7) ** 2) * 5)];
        }, { size: [iw, ih] });
      } else b.push().translate(0, 0, 0.0145).cap(rect(iw, ih, 0.002, 1), 0, 0, 1).pop();
      b.bare(false);
      for (let i = 0; i < 4; i++) b.push().translate(0, 0.665 - i * 0.052, 0.0145).louvre(0.27, 0.036, 0.014).pop();
      for (let i = 0; i < 3; i++) b.push().translate(0, -0.56 - i * 0.045, 0.0145).louvre(0.27, 0.03, 0.01).pop();
      b.mat('chrome', CHROME).push().translate(-side * 0.188, 0.035, 0.022);
      barHandle(b, 0.25, 0.0095, 0.04);
      b.pop();
      if (side > 0) b.push().translate(-0.188, -0.17, 0.022).mat('brass', BRASS).turn([[0.017, 0], [0.017, 0.006, 0.003], [0, 0.0068]], 14, { steps: 1 }).shade(0.05).color('#14100E', 0.1).box(0, 0, 0.007, 0.004, 0.014, 0.0006).shade().pop();
      b.mat('steel', CHROME);
      for (const y of [-0.62, 0.0, 0.62]) b.push().translate(side * (w / 2 + 0.002), y, 0.014).hinge(0.1, 0.0085).pop();
      b.pop();
    }
    // a card in a holder on the left door
    b.push().translate(0.2495, -0.233, 1.3).face();
    b.mat('paper', '#F3E7C8').cap(rect(0.13, 0.06, 0.001, 1), 0, 0.003, 1);
    b.color('#A9977A', 0.1);
    for (const [y, l] of [[0.012, 0.09], [-0.006, 0.07]]) b.quad([-0.05, y, 0.0036], [-0.05 + l, y, 0.0036], [-0.05 + l, y + 0.004, 0.0036], [-0.05, y + 0.004, 0.0036]);
    b.mat('steel', CHROME).plate(rect(0.142, 0.072, 0.004, 1), [[0, 0], [0, 0.006, 0.002], [-0.008, 0.006]], { open: 'both', steps: 1 });
    b.pop();
    // both sides: a long panel pressed out
    b.mat('enamel', TEAL);
    for (const side of [1, -1]) {
      b.push().translate(0, side * 0.47, 0.9).rotate(2, (side * Math.PI) / 2).face();
      bead(b, rect(0.34, 1.42, 0.05, 3), 0, 0.012, 0.006);
      bead(b, rect(0.24, 0.36, 0.03, 2), 0, 0.009, 0.004);
      b.pop();
    }
    // the back: a sheet riveted on, two ribs, a row of vents, the maker's plate
    b.push().translate(-0.235, 0, 0.9).rotate(2, Math.PI).face();
    b.mat('enamel', DARK).slab(rect(0.86, 1.5, 0.02, 2), -0.004, 0.007, 0.003, { steps: 1, open: 'back' });
    for (const y of [-0.24, 0.24]) b.sheet([0, 0.02, 0.98, 1], [0, 0.25, 0.5, 0.75, 1], (p, q) => [(p - 0.5) * 0.8, y + (q - 0.5) * 0.07, 0.007 + 0.016 * Math.sin(q * Math.PI) * Math.min(1, Math.min(p, 1 - p) * 50)], { size: [0.8, 0.07] });
    for (const x of [-0.2, 0, 0.2]) for (let i = 0; i < 2; i++) b.push().translate(x, 0.62 - i * 0.05, 0.007).louvre(0.15, 0.034, 0.012).pop();
    b.mat('steel', CHROME);
    for (const x of [-0.405, 0.405]) for (const y of [-0.7, -0.23, 0.23, 0.7]) b.push().translate(x, y, 0.007).rivet(0.009, 6).pop();
    makersPlate(b, 0, 0.0, 0.007, 0.2, 0.1);
    b.pop();
    // the name on two legs over the lid
    b.mat('chrome', CHROME);
    for (const y of [-0.27, 0.27]) b.push().translate(0.045, y, 1.75).turn([[0.022, 0], [0.022, 0.005], [0.011, 0.008], [0.011, 0.1]], 12).pop();
    signBoard(b, sg, addPlate(atlas, 'locker', BUTTER, CHOC), { x: 0.078, y: 0, z: 1.92, w: 0.74, h: 0.25 }, CHOC);
    // the lamp that blinks until the locker has been opened once: its holder here, the bulb in lockerLamp()
    b.push().translate(-0.05, 0.36, 1.75).mat('chrome', CHROME).turn([[0.062, 0], [0.062, 0.008, 0.004], [0.05, 0.016], [0.047, 0.05, 0.004], [0.036, 0.052]], 18, { steps: 1 }).pop();
  },

  rail(b, sg, atlas, live) {
    for (const y of [-0.82, 0.82]) {
      b.push().translate(0, y, 0);
      foot(b, 0.11, 0.045, 'enamel', CHOC);
      b.mat('chrome', CHROME).turn([[0.026, 0.04], [0.026, 1.6]], 14);
      collar(b, 0.026, 0.034, 0.33, 0.37, 12);
      b.turn([[0.034, 1.565], [0.037, 1.572], [0.037, 1.63, 0.004], [0.028, 1.638], [0.018, 1.646]], 14, { steps: 1 }).ball(0, 0, 1.664, 0.024, 12, 6);
      b.pop();
    }
    // the stretcher, and the rail: a brushed bar with a rubber lip the checks are pushed under
    b.mat('chrome', CHROME).tube([[0, -0.82, 0.35], [0, 0.82, 0.35]], 0.012, 10, { ends: 'open' });
    b.mat('steel', CHROME).block(0, 0, 1.603, 0.034, 1.6, 0.046, 0.011, { seg: 2 });
    b.mat('rubber', '#3A2E2A').block(0.006, 0, 1.579, 0.03, 1.58, 0.012, 0.004);
    // Checks hang along the rail: the order that started it all at one end (after the bell, the
    // last ticket in its place), then a place for each ticket the rail can hold (empty places draw nothing).
    // While a new shift's cold open prints the order (render/coldopen.ts) its place here is empty.
    const places = 1 + live.rail.length;
    const order = orderCheck(true);
    const last = quoteCheck(
      () => t('ticket.order.table'),
      () => t('ticket.last.line'),
    );
    for (let i = 0; i < places; i++) {
      const { y, tilt } = railPlace(i, places);
      const r =
        i === 0
          ? atlas.add(CHECK_PX.w, CHECK_PX.h, (g, w, h) => {
              if (live.last) last(g, w, h);
              else if (!live.orderHidden) order(g, w, h);
            })
          : atlas.add(CHECK_PX.w, CHECK_PX.h, railCheck(() => live.rail[i - 1]));
      sg.push().translate(0, y, 0).rotate(2, tilt);
      checkSheet(sg, r, RAIL_CHECK.x, RAIL_CHECK.z, RAIL_CHECK.w, RAIL_CHECK.h);
      sg.pop();
      // the clip: a cherry tongue on a chrome roller
      b.push().translate(0.017, y, 1.6).face();
      b.mat('enamel', CHERRY).sheet([0, 0.08, 0.5, 0.92, 1], [0, 0.2, 0.5, 0.8, 1], (p, q) => [(p - 0.5) * 0.07, 0.016 - 0.052 * (1 - q), 0.004 + 0.012 * Math.sin(q * Math.PI) ** 0.6 * Math.min(1, Math.min(p, 1 - p) * 9 + 0.25)], { size: [0.07, 0.05] });
      b.mat('chrome', CHROME).tube([[-0.04, -0.022, 0.008], [0.04, -0.022, 0.008]], 0.0062, 6, { ends: 'round' });
      b.pop();
    }
  },

  bell(b) {
    // a fluted column like the ones under a diner's counter, between two chrome bands
    b.mat('steel', CHROME).turn([[0.205, -0.03], [0.205, 0.02, 0.008], [0.172, 0.032]], 32);
    const flutes: number[][] = [];
    const N = 20;
    for (let i = 0; i < N * 4; i++) {
      const a = (i / (N * 4)) * Math.PI * 2;
      const r = 0.168 - 0.007 * Math.sqrt(Math.abs(Math.cos(a * N * 0.5)));
      flutes.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    b.mat('enamel', MINT, 0.75).grain(2).plate(loop(profile(flutes, { closed: true, crease: 1.2 })), [[0, 0.03, 0, 0.6], [0, 0.12], [0, 0.72], [0, 0.85, 0, 0.55]], { open: 'both' }).grain();
    b.mat('chrome', CHROME);
    collar(b, 0.16, 0.174, 0.03, 0.062, 26);
    collar(b, 0.16, 0.174, 0.815, 0.85, 26);
    b.turn([[0.16, 0.848], [0.13, 0.865], [0.13, 0.895], [0.16, 0.912]], 26);
    // the top: a ribbed chrome edge round a cherry laminate
    b.turn(profile([[0.15, 0.905], [0.196, 0.906], [0.2, 0.915], [0.194, 0.921], [0.2, 0.928], [0.194, 0.935], [0.2, 0.942], [0.2, 0.956, 0.005], [0.188, 0.9605]], { crease: 1.6, seg: 1 }), 40);
    b.mat('plastic', CHERRY, 0.75).turn([[0.189, 0.96], [0.12, 0.96], [0, 0.96]], 40);
    // the bell: a dark foot on felt, the dome a finger's breadth over it, the button on top
    b.mat('enamel', CHOC).turn([[0.126, 0.96, 0, 0.3], [0.13, 0.964, 0.003], [0.13, 0.976, 0.005], [0.1, 0.982], [0.05, 0.983]], 36, { steps: 1 });
    b.mat('chrome', CHROME).shade(0.2).turn([[0.03, 0.98], [0.03, 1.0], [0.11, 0.995], [0.119, 0.988]], 24).shade();
    const dome: number[][] = [[0.119, 0.9875], [0.1225, 0.9885], [0.1225, 0.994]];
    for (let i = 1; i <= 7; i++) {
      const a = (i / 7) * (Math.PI / 2) * 0.93;
      dome.push([Math.cos(a) * 0.1215, 0.994 + Math.sin(a) * 0.076]);
    }
    b.turn(dome, 38);
    b.turn([[0.017, 1.066], [0.017, 1.073, 0.003], [0.008, 1.076], [0.008, 1.084]], 12, { steps: 1 });
    b.mat('plastic', CHOC, 0.8).turn([[0.009, 1.083], [0.018, 1.085, 0.003], [0.019, 1.091], [0.013, 1.098], [0, 1.101]], 14, { steps: 1 });
  },

  clock(b, sg, atlas) {
    // a post of chrome tube on a cast foot
    foot(b, 0.19, 0.05, 'hammered', CHOC);
    b.mat('chrome', CHROME).turn([[0.036, 0.04], [0.036, 1.12]], 15);
    // the works, in hammered mint: a deep back with rounded corners, a chrome band, and the front
    b.push().translate(0, 0, 1.4).face();
    const [W, H] = [0.44, 0.58];
    b.mat('hammered', MINT).plate(rect(W, H, 0.07, 5), [[-0.024, -0.09], [0, -0.09, 0.024], [0, 0.082]], { steps: 3, open: 'front' });
    b.mat('chrome', CHROME).plate(rect(W, H, 0.07, 5), [[-0.004, 0.08], [0.006, 0.08, 0.004], [0.006, 0.096, 0.004], [-0.004, 0.096]], { open: 'both' });
    b.mat('enamel', MINT).plate(rect(W, H, 0.07, 5), [[-0.003, 0.09], [-0.003, 0.128, 0.03], [-0.05, 0.128]], { steps: 3, open: 'back' });
    b.pop();
    dial(b, 0.128, 1.5);
    // where the card goes in: a chrome mouth with a card standing in it
    b.push().translate(0.128, 0, 1.225).face();
    b.mat('chrome', CHROME).plate(rect(0.25, 0.082, 0.016), [[0, 0], [0, 0.012, 0.008], [-0.012, 0.012, 0.004], [-0.018, 0.004]], { open: 'both' });
    b.mat('steel', '#7C848E').shade(0.7).cap(rect(0.25, 0.082, 0.016), -0.018, 0.004, 1).shade();
    b.shade(0.05).color('#14100E', 0.1).push().translate(0, 0.012, 0.0045).cap(rect(0.17, 0.014, 0.006), 0, 0, 1).pop().shade();
    b.push().translate(0.004, 0.012, 0.004).rotate(0, 0.62);
    timeCard(b, 0.15, 0.115, 0.05);
    b.pop();
    // the lamp beside it, and the lock
    b.push().translate(-0.165, 0.004, 0).mat('chrome', CHROME).turn([[0.017, 0], [0.017, 0.007, 0.003], [0.011, 0.007]], 14).mat('glass', CHERRY, 0.95).turn([[0.0115, 0.005], [0.01, 0.013], [0.0055, 0.0175], [0, 0.0185]], 12).pop();
    b.push().translate(0.165, 0.004, 0).mat('brass', BRASS).turn([[0.016, 0], [0.016, 0.006, 0.003], [0, 0.007]], 14).shade(0.05).color('#14100E', 0.1).box(0, 0, 0.0072, 0.004, 0.015, 0.0006).shade().pop();
    b.pop();
    // the sides: louvres for the works to breathe
    for (const side of [1, -1]) {
      b.push().translate(-0.012, side * W / 2, 1.4).rotate(2, (side * Math.PI) / 2).face().mat('hammered', MINT);
      for (let i = 0; i < 4; i++) b.push().translate(0, 0.075 - i * 0.05, 0).louvre(0.1, 0.03, 0.012).pop();
      b.pop();
    }
    // the back: a door on two hinges with a lock, the maker's plate, and the lead down the post
    b.push().translate(-0.09, 0, 1.4).rotate(2, Math.PI).face();
    b.mat('hammered', MINT).plate(rect(0.34, 0.47, 0.03), [[0.004, -0.002, 0, 0.3], [0, 0.0, 0, 0.5], [0, 0.012, 0.006], [-0.02, 0.012]], { open: 'back' });
    for (let i = 0; i < 5; i++) b.push().translate(0, 0.165 - i * 0.038, 0.012).louvre(0.2, 0.026, 0.012).pop();
    b.mat('steel', CHROME);
    for (const y of [-0.15, 0.15]) b.push().translate(-0.172, y, 0.008).hinge(0.07, 0.007).pop();
    b.mat('brass', BRASS).push().translate(0.138, -0.03, 0.012).turn([[0.017, 0], [0.017, 0.006, 0.003], [0, 0.007]], 14).shade(0.05).color('#14100E', 0.1).box(0, 0, 0.0072, 0.004, 0.015, 0.0006).shade().pop();
    makersPlate(b, 0, -0.1, 0.012, 0.15, 0.075);
    b.mat('steel', CHROME);
    for (const [i, x, y] of [[0, -0.15, -0.215], [1, 0.15, -0.215], [2, 0.15, 0.215], [3, -0.15, 0.215]]) b.push().translate(x, y, 0.012).screw(0.008, 0.7 + i * 1.1).pop();
    b.pop();
    b.mat('rubber', '#2A2624').tube(curve([[-0.088, 0.09, 1.16], [-0.12, 0.09, 1.12], [-0.115, 0.06, 1.0], [-0.055, 0.0, 0.9], [-0.05, 0, 0.6], [-0.05, 0, 0.3], [-0.06, 0.01, 0.12], [-0.13, 0.05, 0.05], [-0.2, 0.09, 0.008]], 2), 0.0075, 6);
    b.mat('chrome', CHROME);
    for (const z of [0.78, 0.36]) collar(b, 0.036, 0.046, z, z + 0.03, 12);
    // the rack for the cards, under the works
    cardRack(b);
    // the name over it all, on two chrome legs
    for (const y of [-0.15, 0.15]) b.mat('chrome', CHROME).push().translate(0.085, y, 0).turn([[0.009, 1.68], [0.009, 1.75]], 10).pop();
    signBoard(b, sg, addPlate(atlas, 'clock', CHOC, BUTTER), { x: 0.134, y: 0, z: 1.76, w: 0.4, h: 0.1 }, CHOC);
  },

  shelf(b, sg, atlas) {
    // planks, screwed together: the sides, three boards with a rounded nose, a boarded back
    b.mat('wood', WOOD);
    for (const side of [-1, 1]) {
      b.block(0, side * 0.46, 0.6, 0.32, 0.04, 1.3, 0.007, { cuts: [undefined, undefined, [-0.38, -0.3, 0.04, 0.12, 0.46]], no: '-z' });
    }
    for (const z of [0.26, 0.68, 1.1]) b.block(0, 0, z, 0.31, 0.88, 0.035, 0.006, { cuts: [[-0.1], [-0.38, 0.38]], no: '+y -y' });
    for (let i = 0; i < 6; i++) b.mat('wood', i % 2 === 0 ? '#63391C' : '#6A3E20').grain(2).block(-0.15, (i - 2.5) * 0.1467, 0.6, 0.02, 0.1476, 1.26, 0.0022, { cuts: [undefined, undefined, [-0.36, -0.26, 0.06, 0.16, 0.46]], no: '-z +y -y' });
    b.grain();
    // the dark of the joints between them, inside and out
    b.color('#22120A', 0.05).shade(0.4);
    for (let i = 1; i < 6; i++) for (const x of [-0.1392, -0.1608]) b.quad([x, (i - 3) * 0.1467 + (x > -0.15 ? -0.0022 : 0.0022), 0], [x, (i - 3) * 0.1467 + (x > -0.15 ? 0.0022 : -0.0022), 0], [x, (i - 3) * 0.1467 + (x > -0.15 ? 0.0022 : -0.0022), 1.228], [x, (i - 3) * 0.1467 + (x > -0.15 ? -0.0022 : 0.0022), 1.228]);
    b.shade();
    // a brass gallery along each board, on short pins, and the feet's brass caps
    b.mat('brass', BRASS);
    for (const z of [0.26, 0.68, 1.1]) {
      b.tube([[0.163, -0.44, z + 0.036], [0.163, 0.44, z + 0.036]], 0.0045, 6, { ends: 'open' });
      for (const y of [-0.3, 0, 0.3]) b.push().translate(0.163, y, z - 0.012).turn([[0.0035, 0.02], [0.0035, 0.05]], 6).pop();
    }
    for (const side of [-1, 1]) for (const x of [-0.11, 0.11]) for (const z of [0.26, 0.68, 1.1]) b.push().translate(x, side * 0.48, z).rotate(0, (-side * Math.PI) / 2).screw(0.0085, 0.4 + x * 9 + z).pop();
    // behind: two battens across the boards, and a paper label
    b.mat('wood', WOOD);
    for (const z of [0.24, 0.98]) {
      b.block(-0.169, 0, z, 0.018, 0.84, 0.07, 0.004);
      b.mat('steel', CHROME);
      for (const y of [-0.36, -0.07, 0.07, 0.36]) b.push().translate(-0.178, y, z).rotate(1, -Math.PI / 2).screw(0.008, y * 7).pop();
      b.mat('wood', WOOD);
    }
    b.push().translate(-0.1605, 0.1, 0.62).rotate(2, Math.PI).face().rotate(2, 0.04);
    label(b, 0.2, 0.14);
    b.pop();
    signBoard(b, sg, addPlate(atlas, 'lostfound', WHITE, CHOC), { x: 0.048, y: 0, z: 1.33, w: 0.9, h: 0.16 }, CHOC);
    b.mat('steel', CHROME);
    for (const y of [-0.34, 0.34]) b.block(-0.005, y, 1.27, 0.05, 0.03, 0.05, 0.003).block(0.018, y, 1.31, 0.006, 0.03, 0.12, 0.002);
  },

  jukebox(b, sg, atlas) {
    const body = arch(0.8, 1.03, 0.1);
    // a chrome skirt, then the cherry body: one smooth shell round an arched opening
    b.color(CHOC, 0.2).block(0, 0, 0.0, 0.42, 0.74, 0.12, 0.01, { no: '-z' });
    b.push().translate(0, 0, 0.03).face();
    b.mat('enamel', CHERRY).plate(body, [[-0.03, -0.232], [0, -0.225, 0.02], [0, 0.19, 0.03], [-0.045, 0.232, 0.012], [-0.062, 0.232]], { open: 'front', steps: 2 });
    b.mat('chrome', CHROME).plate(body, profile([[-0.058, 0.23], [-0.062, 0.24], [-0.068, 0.243], [-0.074, 0.238], [-0.075, 0.2]], { crease: 1.4 }), { open: 'both' });
    b.mat('enamel', '#6E1522').shade(0.55).plate(body, [[-0.075, 0.205], [-0.075, 0.1, 0, 0.5]], { open: 'both' }).shade();
    // the window: records standing against the light
    b.color('#FFC978', 1.92).cap(body, -0.075, 0.1, 1, false);
    b.pop();
    for (const [i, y] of [-0.19, 0.0, 0.19].entries()) {
      b.push().translate(0.145 + (i === 1 ? 0.03 : 0), y, 1.135 + (i === 1 ? 0.045 : 0)).face();
      b.mat('plastic', '#1C1A1A', 0.8).turn([[0.112, -0.002], [0.112, 0.002], [0.106, 0.0035], [0.044, 0.003]], 30);
      b.mat('paper', [BUTTER, NEON_AQUA, CHERRY][i]).turn([[0.044, 0.0032], [0.006, 0.0034]], 24);
      b.mat('chrome', CHROME).turn([[0.0065, 0.002], [0.0065, 0.01], [0, 0.0125]], 8);
      b.pop();
    }
    b.mat('chrome', CHROME).tube([[0.17, -0.31, 1.035], [0.17, 0.31, 1.035]], 0.011, 10, { ends: 'open' });
    // coloured tubes round the front, between chrome collars
    const at = (k: number, r: number): number[] => {
      // along the left side, over the arch and down the right side, k from 0 to 1
      const side = 0.66;
      const over = Math.PI * r;
      const l = k * (2 * side + over);
      if (l < side) return [0.232, -r, 0.4 + l];
      if (l > side + over) return [0.232, r, 0.4 + side - (l - side - over)];
      const a = Math.PI - (l - side) / r;
      return [0.232, Math.cos(a) * r, 1.06 + Math.sin(a) * r];
    };
    const R = 0.372;
    const cuts = [0, 0.2, 0.36, 0.64, 0.8, 1];
    const lit = [NEON_AQUA, NEON_PINK, BUTTER, NEON_PINK, NEON_AQUA];
    for (let i = 0; i < 5; i++) {
      const n = i === 2 ? 15 : i === 0 || i === 4 ? 2 : 9;
      const path: number[][] = [];
      for (let k = 0; k <= n; k++) path.push(at(cuts[i] + ((cuts[i + 1] - cuts[i]) * k) / n, R));
      b.mat('glass', lit[i], 2.7).tube(path, 0.0195, 9, { ends: 'open' });
    }
    b.mat('chrome', CHROME);
    for (const c of cuts) {
      const [x, y, z] = at(c, R);
      const [, y1, z1] = at(Math.min(1, c + 0.01), R);
      const [, y0, z0] = at(Math.max(0, c - 0.01), R);
      const l = Math.hypot(y1 - y0, z1 - z0);
      const [ty, tz] = [((y1 - y0) / l) * 0.014, ((z1 - z0) / l) * 0.014];
      b.tube([[x, y - ty, z - tz], [x, y + ty, z + tz]], 0.0245, 9);
    }
    // the front under the window: a cream panel, the name, two rows of keys, the grille
    b.push().translate(0.1, 0, 0).face();
    b.mat('enamel', '#F6E3B0').push().translate(0, 0.555, 0).block(0, 0, 0.053, 0.648, 0.94, 0.106, 0.01, { seg: 2, cuts: [[-0.26, 0.26], [-0.4, 0.17, 0.22, 0.33, 0.44]], no: '-z' }).pop();
    b.pop();
    b.push().translate(0.206, 0, 0).face();
    // keys, on a chrome tray
    b.mat('chrome', CHROME).push().translate(-0.045, 0.822, 0).plate(rect(0.44, 0.086, 0.01), [[0, 0], [0, 0.012, 0.004], [-0.008, 0.012, 0.003], [-0.01, 0.004]], { steps: 1 }).pop();
    for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) b.mat('plastic', r === 0 ? CHERRY : WHITE, 0.8).push().translate(-0.045 + (i - 3.5) * 0.052, 0.803 + r * 0.037, 0.004).plate(rect(0.04, 0.027, 0.004, 1), profile([[0, 0], [0, 0.0085], [-0.0035, 0.012]], { crease: 1 }), { open: 'back' }).pop();
    // the coin slot
    b.mat('chrome', CHROME).push().translate(0.245, 0.822, 0).slab(rect(0.075, 0.086, 0.012), 0, 0.01, 0.004, { steps: 1, open: 'back' }).shade(0.05).color('#14100E', 0.1).box(0, 0.012, 0.0104, 0.005, 0.036, 0.0006).shade().mat('brass', BRASS).translate(0, -0.026, 0.01).turn([[0.01, 0], [0.01, 0.006, 0.002], [0, 0.007]], 12, { steps: 1 }).pop();
    // the grille: cloth behind chrome bars that fan from the foot, a cherry boss in the middle
    b.push().translate(0, 0.44, 0);
    // (well clear of the panel behind: the two bend with the ground each in its own way)
    b.mat('cloth', '#F2A544').bare().cap(rect(0.55, 0.6, 0.03, 3), 0, 0.006, 1).bare(false);
    b.mat('chrome', CHROME).plate(rect(0.55, 0.6, 0.03, 3), [[0.018, 0], [0.018, 0.02, 0.006], [0, 0.02, 0.006], [-0.004, 0]], { open: 'both', steps: 1 });
    for (let i = -4; i <= 4; i++) b.tube(curve([[i * 0.03, -0.3, 0.012], [i * 0.036, -0.12, 0.016], [i * 0.055, 0.12, 0.016], [i * 0.066, 0.3, 0.012]], 1), 0.0065, 6, { ends: 'open' });
    for (const y of [-0.1, 0.1]) b.tube([[-0.275, y, 0.018], [0.275, y, 0.018]], 0.008, 8, { ends: 'open' });
    b.turn([[0.085, 0.012], [0.085, 0.026, 0.006], [0.07, 0.03, 0.004], [0.066, 0.026]], 28, { steps: 1 });
    b.mat('enamel', CHERRY).turn([[0.067, 0.025], [0.045, 0.036], [0, 0.04]], 28);
    b.mat('chrome', CHROME).ball(0, 0, 0.04, 0.012, 10, 5);
    b.pop();
    b.pop();
    signBoard(b, sg, addPlate(atlas, 'jukebox', CHOC, NEON_AQUA), { x: 0.243, y: 0, z: 0.95, w: 0.42, h: 0.11 }, CHOC);
    // chrome speed lines round the sides
    b.mat('chrome', CHROME);
    for (const side of [-1, 1]) for (const [i, z] of [0.3, 0.37, 0.44].entries()) b.block(-0.02, side * 0.402, z, 0.34 - i * 0.05, 0.014, 0.026, 0.006, { no: side > 0 ? '-y' : '+y' });
    // the back: a pierced hardboard panel, its screws, a label, the lead
    b.push().translate(-0.2, 0, 0.72).rotate(2, Math.PI).face();
    b.mat('wood', '#A87445', 0.2).slab(rect(0.6, 1.05, 0.03, 2), 0.02, 0.042, 0.003, { steps: 1, open: 'back' });
    b.color('#150C08', 0.05);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) b.push().translate((i - 4) * 0.045, 0.4 - r * 0.045, 0.0424).turn([[0.012, 0.0002], [0, 0.0002]], 6).pop();
    b.mat('steel', CHROME);
    for (const x of [-0.27, 0.27]) for (const y of [-0.49, 0, 0.49]) b.push().translate(x, y, 0.042).screw(0.009, x * 5 + y * 3).pop();
    b.push().translate(-0.08, -0.05, 0.0425).rotate(2, -0.03);
    label(b, 0.24, 0.16);
    b.pop();
    b.pop();
    b.mat('rubber', '#2A2624').tube(curve([[-0.236, -0.18, 0.34], [-0.27, -0.18, 0.33], [-0.28, -0.2, 0.2], [-0.29, -0.24, 0.06], [-0.34, -0.3, 0.008], [-0.42, -0.3, 0.008]], 2), 0.008, 6);
  },

  plaques(b, sg, atlas) {
    // a baize board in a moulded frame on two turned posts
    for (const y of [-0.52, 0.52]) {
      b.push().translate(-0.012, y, 0);
      b.mat('wood', CHOC).turn([[0.036, 0.04], [0.036, 0.1, 0.01], [0.024, 0.13], [0.028, 0.32], [0.032, 0.52], [0.026, 0.74], [0.036, 0.77], [0.036, 0.87]], 10, { grain: 'along', steps: 1 });
      b.block(0, 0, 0.025, 0.4, 0.07, 0.05, 0.014);
      b.pop();
    }
    b.mat('wood', '#6A4022').tube([[-0.012, -0.52, 0.22], [-0.012, 0.52, 0.22]], 0.014, 10, { ends: 'open' });
    b.push().translate(0, 0, 1.3).face();
    b.mat('cloth', TEAL).sheet(9, 6, (p, q) => [(p - 0.5) * 1.22, (q - 0.5) * 0.84, PLAQUE_FACE], { size: [1.22, 0.84] });
    b.mat('wood', '#6A4022').plate(rect(1.22, 0.84, 0.004, 1), [[0.004, -0.026], [0.034, -0.026, 0.005], [0.036, 0.03, 0.01], [0.024, 0.043, 0.008], [0.01, 0.036], [0.004, 0.036, 0.003], [-0.004, 0.026], [-0.004, 0.022]], { open: 'both', steps: 1 });
    b.mat('brass', BRASS).plate(rect(1.22, 0.84, 0.004, 1), profile([[0, 0.0245], [-0.0035, 0.029], [-0.009, 0.0245]], { crease: 2 }), { open: 'both' });
    b.pop();
    signBoard(b, sg, addPlate(atlas, 'plaques', BUTTER, CHOC), { x: 0.042, y: 0, z: 1.78, w: 1.1, h: 0.1 }, CHOC, { rim: BRASS });
    b.mat('brass', BRASS);
    for (const y of [-0.4, 0.4]) b.block(0.006, y, 1.745, 0.012, 0.03, 0.09, 0.003);
    // a dull place for every plaque and badge, waiting: a darker card let into the baize in a thin old frame, a pin in it
    const ridge = profile([[0, 0], [-0.0025, 0.0048], [-0.0065, 0.0008]], { crease: 2 });
    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      const { y, z } = plaqueCell(i);
      b.push().translate(PLAQUE_FACE, y, z).face();
      const edge = ACHIEVEMENTS[i].badge ? circle(PLAQUE_BADGE_R, 20) : rect(PLAQUE_W, PLAQUE_H, 0.008, 1);
      b.mat('brass', '#A98F5E').plate(edge, ridge, { open: 'both' });
      b.mat('cloth', '#134E4D').cap(edge, -0.006, 0.0018, 1);
      b.mat('steel', CHROME).push().translate(0, 0.032, 0.0018).rivet(0.004, 4).pop();
      b.pop();
    }
    // the back: brown paper pasted on, two battens, the wire it once hung by, a label
    b.push().translate(-0.02, 0, 1.3).rotate(2, Math.PI).face();
    b.mat('paper', '#B98B5A').sheet(4, 3, (p, q) => [(p - 0.5) * 1.236, (q - 0.5) * 0.856, 0], { size: [1.236, 0.856] });
    b.mat('wood', '#6A4022');
    for (const x of [-0.52, 0.52]) b.block(x, -0.06, 0.012, 0.07, 0.9, 0.03, 0.004, { no: '-z' });
    b.block(0, 0.3, 0.008, 1.0, 0.06, 0.02, 0.004, { no: '-z' });
    b.mat('steel', CHROME);
    for (const x of [-0.52, 0.52]) for (const y of [-0.3, 0.3]) b.push().translate(x, y, 0.027).screw(0.009, x + y * 4).pop();
    b.push().translate(0.12, -0.08, 0.001).rotate(2, 0.03);
    label(b, 0.26, 0.17);
    b.pop();
    b.pop();
  },

  board(b, sg, atlas, live) {
    // An A-frame chalkboard, the kind that stands on the pavement outside a
    // diner: two framed slates leaning together, the same chalk on both, so it
    // reads from either side. Each panel is modelled upright facing +x, then
    // leaned back onto its foot; the back panel is the front turned round.
    const r = atlas.add(BOARD_PX.w, BOARD_PX.h, chalkBoard(() => live.perks));
    const out = BOARD_H * Math.sin(BOARD_TILT);
    const hw = BOARD_W / 2;
    for (const side of [1, -1]) {
      for (const m of [b, sg]) {
        m.push().translate(side * out, 0, 0).rotate(1, -side * BOARD_TILT);
        if (side < 0) m.rotate(2, Math.PI);
      }
      b.mat('wood', WOOD);
      for (const y of [-hw, hw]) b.block(0, y, BOARD_H / 2 - 0.004, 0.04, 0.052, BOARD_H + 0.008, 0.008);
      for (const z of [BOARD_H - 0.03, 0.15]) b.block(0, 0, z, 0.034, BOARD_W - 0.05, 0.054, 0.007);
      // pegs at the joints
      for (const y of [-hw, hw]) for (const z of [BOARD_H - 0.03, 0.15]) b.push().translate(0.02, y, z).face().mat('endgrain', WOOD).turn([[0.008, -0.001], [0.0072, 0.002], [0, 0.0025]], 8).pop();
      // the slate, and behind it a board
      b.mat('wood', '#5E381D').grain(2).block(-0.006, 0, 0.5625, 0.012, BOARD_W - 0.05, 0.775, 0.001, { no: '+x' }).grain();
      b.push().translate(0.0, 0, 0.5625).face().mat('slate', SLATE).plate(rect(BOARD_W - 0.05, 0.775, 0.002, 1), [[0, 0.0125], [-0.012, 0.0125]], { open: 'both' }).pop();
      sg.mat('slate', '#FFFFFF').texQuad(...plateCorners(0.0135, 0.5625, BOARD_W - 0.07, 0.755), r);
      if (side > 0) {
        // a ledge on the front with chalk on it, and the duster
        b.mat('wood', WOOD).block(0.042, 0, 0.182, 0.062, BOARD_W * 0.66, 0.014, 0.004).block(0.07, 0, 0.192, 0.007, BOARD_W * 0.66, 0.022, 0.003);
        for (const [y, len, colour] of [[0.13, 0.08, WHITE], [0.02, 0.055, '#F7B9CF']] as const) b.push().translate(0.045, y, 0.197).rotate(0, -Math.PI / 2 + 0.06).mat('paper', colour).turn([[0, -len / 2], [0.0078, -len / 2, 0.002], [0.0078, len / 2, 0.003], [0, len / 2]], 10, { steps: 1 }).pop();
        b.mat('wood', '#B9854F').block(0.044, -0.13, 0.215, 0.036, 0.1, 0.02, 0.006).mat('cloth', '#D8D2C4').block(0.044, -0.13, 0.197, 0.04, 0.104, 0.018, 0.003);
      }
      b.pop();
      sg.pop();
    }
    // two brass hinges along the top and a chain each side holding the feet apart
    const top = BOARD_H * Math.cos(BOARD_TILT) - 0.004;
    b.mat('brass', BRASS);
    for (const y of [-0.2, 0.2]) b.push().translate(0, y, top + 0.012).hinge(0.09, 0.008).pop();
    for (const y of [-hw, hw]) {
      const x = out - 0.3 * Math.tan(BOARD_TILT) - 0.01;
      const links: number[][] = [];
      for (let i = 0; i <= 24; i++) {
        const k = (i / 24) * 2 - 1;
        links.push([k * x, y, 0.3 - 0.045 * (1 - k * k)]);
      }
      b.mat('steel', CHROME).tube(links, 0.0075, 4, { ends: 'open', size: (k) => (Math.round(k * 24) % 2 === 0 ? 0.42 : 1) });
    }
  },
};

/** The Supply Locker's bulb in the locker's own frame: a glowing lamp, or red glass when it is off. */
export function lockerLamp(lit: boolean): MeshBuilder {
  return new MeshBuilder().mat('glass', CHERRY, lit ? 2.7 : 0.95).ball(-0.05, 0.36, 1.84, 0.05, 16, 9);
}
