// The Pass: the home station on top of the donut, built from boxes and lathes.
// Ordinary diner equipment at human size: the sell chute, the Supply Locker,
// the ticket rail, the service bell, the Time Clock, the Lost & Found shelf,
// the jukebox, the plaque board and the house rules chalkboard; plus the flag
// by the last sprinkle and the signs along the edge of the frosting.
//
// Each prop is modelled flat in its own frame (x = the way it faces, z = up) and
// then bent onto the torus with the same mapping the rules use for positions.

import { Mesh, Vector4, type BufferGeometry, type IUniform } from 'three';
import { ACHIEVEMENTS } from '../content/achievements.ts';
import { PASS_PROPS, type PassProp } from '../content/pass.ts';
import { RAIL_MAX } from '../sim/tickets.ts';
import { DU, DV, GU, R_MAJOR, R_TUBE, V_MAX, ringAt, slotHash, slotU, slotV, surfaceFrame, surfacePoint } from '../sim/geom.ts';
import { TAU } from '../sim/dmath.ts';
import type { World } from '../sim/worldgen.ts';
import type { RailTicket } from '../sim/state.ts';
import { t, type StrKey } from '../i18n/index.ts';
import { MeshBuilder } from './build.ts';
import { chalkBoard, enamelPlate, guestCheck, paperNote, quoteCheck, railCheck, type AtlasRect, type BoardLive, type SignAtlas } from './signs.ts';
import { makeSolidMaterial } from './solid.ts';

const CHROME = '#C9CED6';
const CHOC = '#3B2218';
const TEAL = '#1F7A78';
const CHERRY = '#D7263D';
const BUTTER = '#FFD25A';
const MINT = '#BFE3D0';
const WHITE = '#FAFAF7';
const NEON_AQUA = '#3FE0D0';
const NEON_PINK = '#FF4FA3';
const WOOD = '#7A4B2A';

const _p = new Float64Array(3);
const _f = new Float64Array(9);

/** Bend a builder's flat model onto the donut around the anchor (u0, v0), turned to face `facing`. */
export function wrapOnto(b: MeshBuilder, u0: number, v0: number, facing: number): void {
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const ring = ringAt(v0);
  b.mapVertices((p, n) => {
    const X = c * p[0] - s * p[1];
    const Y = s * p[0] + c * p[1];
    const u = u0 + X / ring;
    const v = v0 + Y / R_TUBE;
    surfacePoint(u, v, p[2], _p);
    surfaceFrame(u, v, _f);
    const nX = c * n[0] - s * n[1];
    const nY = s * n[0] + c * n[1];
    p[0] = _p[0];
    p[1] = _p[1];
    p[2] = _p[2];
    const x = _f[0] * nX + _f[3] * nY + _f[6] * n[2];
    const y = _f[1] * nX + _f[4] * nY + _f[7] * n[2];
    const z = _f[2] * nX + _f[5] * nY + _f[8] * n[2];
    n[0] = x;
    n[1] = y;
    n[2] = z;
  });
}

/** A sign plate facing +x at height z, centred on y = 0: returns the corners for a textured quad. */
type Quad = [number[], number[], number[], number[]];

function plateCorners(x: number, zc: number, w: number, h: number): Quad {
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
function addPlate(atlas: SignAtlas, name: keyof typeof PLATES, bg: string, fg: string): AtlasRect {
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

type PropFn = (solid: MeshBuilder, sign: MeshBuilder, atlas: SignAtlas, live: PassLive) => void;

const PROPS: Record<PassProp['id'], PropFn> = {
  chute(b, sg, atlas) {
    // A chrome pipe out of the glaze, a cherry funnel on top, and a little tally box.
    b.color(CHROME, 0.92).cyl(0, 0, -0.06, 0.74, 0.13, 14);
    b.color(CHERRY, 0.7).lathe(
      [
        [0.13, 0.72],
        [0.17, 0.78],
        [0.44, 1.02],
        [0.47, 1.02],
        [0.47, 1.07],
      ],
      18,
      false,
    );
    b.color(CHROME, 0.92).lathe(
      [
        [0.47, 1.07],
        [0.49, 1.09],
        [0.44, 1.09],
      ],
      18,
      false,
    );
    // inside of the funnel, seen from above
    b.color('#5A1420', 0.35).lathe(
      [
        [0.44, 1.09],
        [0.15, 0.82],
        [0.0, 0.8],
      ],
      18,
      false,
    );
    b.color(CHROME, 0.9).lathe(
      [
        [0.2, -0.06],
        [0.2, 0.03],
        [0.14, 0.06],
      ],
      14,
      false,
    );
    b.color(CHOC, 0.3).box(0.2, 0, 0.5, 0.1, 0.3, 0.16);
    b.color(BUTTER, 2.6).box(0.255, 0, 0.5, 0.01, 0.24, 0.1);
    // sign on a post behind the funnel (the post stands behind the board, not through its face)
    b.color(CHROME, 0.9).cyl(-0.46, 0.3, -0.05, 1.72, 0.022, 8);
    b.color(CHOC, 0.3).box(-0.42, 0.3, 1.6, 0.03, 0.66, 0.24);
    const r = addPlate(atlas, 'chute', BUTTER, CHOC);
    sg.color('#FFFFFF', 0.35).push().translate(-0.42, 0.3, 0).texQuad(...plateCorners(0.017, 1.6, 0.62, 0.2), r).pop();
  },

  locker(b, sg, atlas) {
    b.color(TEAL, 0.55).box(0, 0, 0.9, 0.5, 0.96, 1.7);
    b.color('#17605F', 0.5).box(0, 0, 0.02, 0.56, 1.02, 0.1);
    b.color('#2A8E8B', 0.6).box(0.255, -0.24, 0.9, 0.02, 0.44, 1.5).box(0.255, 0.24, 0.9, 0.02, 0.44, 1.5);
    b.color(CHROME, 0.92).box(0.28, -0.05, 0.95, 0.03, 0.03, 0.26).box(0.28, 0.05, 0.95, 0.03, 0.03, 0.26);
    // vents
    b.color('#17605F', 0.3);
    for (let i = 0; i < 4; i++) b.box(0.268, -0.24, 1.42 + i * 0.05, 0.006, 0.26, 0.018).box(0.268, 0.24, 1.42 + i * 0.05, 0.006, 0.26, 0.018);
    b.color(CHOC, 0.3).box(0.05, 0, 1.92, 0.05, 0.8, 0.3);
    const r = addPlate(atlas, 'locker', BUTTER, CHOC);
    sg.color('#FFFFFF', 0.35).texQuad(...plateCorners(0.078, 1.92, 0.74, 0.25), r);
    // the lamp that blinks until the locker has been opened once: its holder here, the bulb in lockerLamp()
    b.color(CHROME, 0.9).cyl(-0.05, 0.36, 1.75, 1.8, 0.05, 10);
  },

  rail(b, sg, atlas, live) {
    b.color(CHROME, 0.92).cyl(0, -0.82, -0.05, 1.62, 0.028, 10).cyl(0, 0.82, -0.05, 1.62, 0.028, 10);
    b.color(CHROME, 0.92).box(0, 0, 1.6, 0.035, 1.72, 0.05);
    b.color(CHROME, 0.9).lathe(
      [
        [0.09, -0.05],
        [0.09, 0.02],
        [0.03, 0.04],
      ],
      10,
      false,
    );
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
      sg.color('#FFFFFF', 0.12).push().translate(0, y, 0).rotate(2, tilt).texQuad(...plateCorners(RAIL_CHECK.x, RAIL_CHECK.z, RAIL_CHECK.w, RAIL_CHECK.h), r).pop();
      b.color(CHERRY, 0.6).box(0.02, y, 1.585, 0.02, 0.06, 0.03);
    }
  },

  bell(b) {
    b.color(MINT, 0.45).cyl(0, 0, -0.05, 0.92, 0.17, 14);
    b.color(CHROME, 0.9).cyl(0, 0, 0.92, 0.96, 0.2, 14);
    const dome: [number, number][] = [];
    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * (Math.PI / 2);
      dome.push([Math.cos(a) * 0.12, 0.985 + Math.sin(a) * 0.085]);
    }
    b.color(CHROME, 0.95).cyl(0, 0, 0.96, 0.985, 0.13, 14).lathe(dome, 14, false);
    b.color(CHOC, 0.4).cyl(0, 0, 1.065, 1.1, 0.018, 8);
  },

  clock(b, sg, atlas) {
    b.color(CHOC, 0.3).box(0, 0, 0.55, 0.08, 0.08, 1.2);
    b.color(CHOC, 0.3).box(0, 0, 0.0, 0.3, 0.3, 0.06);
    b.color(MINT, 0.5).box(0.02, 0, 1.4, 0.22, 0.44, 0.58);
    // the face: a white disc with two hands
    b.push().translate(0.132, 0, 1.5).rotate(1, Math.PI / 2);
    b.color(WHITE, 0.4).lathe(
      [
        [0.15, 0],
        [0.15, 0.012],
      ],
      20,
    );
    b.color(CHOC, 0.5).lathe(
      [
        [0.165, -0.004],
        [0.165, 0.008],
        [0.15, 0.008],
      ],
      20,
      false,
    );
    b.pop();
    b.color(CHOC, 0.3).box(0.147, 0.0, 1.545, 0.006, 0.014, 0.1).box(0.147, 0.035, 1.5, 0.006, 0.08, 0.014);
    b.color(CHERRY, 0.5).box(0.148, 0, 1.5, 0.008, 0.02, 0.02);
    b.color(CHOC, 0.2).box(0.132, 0, 1.2, 0.01, 0.2, 0.03);
    const r = addPlate(atlas, 'clock', CHOC, BUTTER);
    sg.color('#FFFFFF', 0.3).texQuad(...plateCorners(0.134, 1.76, 0.4, 0.1), r);
    b.color(CHOC, 0.3).box(0.11, 0, 1.76, 0.04, 0.44, 0.13);
  },

  shelf(b, sg, atlas) {
    b.color(WOOD, 0.22).box(0, -0.46, 0.6, 0.32, 0.04, 1.3).box(0, 0.46, 0.6, 0.32, 0.04, 1.3);
    b.box(0, 0, 0.26, 0.32, 0.9, 0.035).box(0, 0, 0.68, 0.32, 0.9, 0.035).box(0, 0, 1.1, 0.32, 0.9, 0.035);
    b.color('#5E381D', 0.18).box(-0.15, 0, 0.6, 0.02, 0.9, 1.3);
    b.color(CHOC, 0.3).box(0.02, 0, 1.33, 0.05, 0.96, 0.2);
    const r = addPlate(atlas, 'lostfound', WHITE, CHOC);
    sg.color('#FFFFFF', 0.3).texQuad(...plateCorners(0.048, 1.33, 0.9, 0.16), r);
  },

  jukebox(b, sg, atlas) {
    b.color(CHERRY, 0.7).box(0, 0, 0.5, 0.46, 0.8, 1.06);
    // arched top: half a cylinder lying along x
    const seg = 10;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI;
      const a1 = ((i + 1) / seg) * Math.PI;
      const y0 = Math.cos(a0) * 0.4;
      const z0 = 1.03 + Math.sin(a0) * 0.4;
      const y1 = Math.cos(a1) * 0.4;
      const z1 = 1.03 + Math.sin(a1) * 0.4;
      b.color(CHERRY, 0.7).quad([0.23, y0, z0], [-0.23, y0, z0], [-0.23, y1, z1], [0.23, y1, z1]);
      b.color(BUTTER, 0.5).tri(0.23, 0, 1.03, 0.23, y0, z0, 0.23, y1, z1);
      b.color('#A81B2E', 0.5).tri(-0.23, 0, 1.03, -0.23, y1, z1, -0.23, y0, z0);
      // neon tubes along the arch
      const yy0 = Math.cos(a0) * 0.33;
      const zz0 = 1.03 + Math.sin(a0) * 0.33;
      const yy1 = Math.cos(a1) * 0.33;
      const zz1 = 1.03 + Math.sin(a1) * 0.33;
      b.color(i % 2 === 0 ? NEON_AQUA : NEON_PINK, 2.7).quad([0.245, yy0 * 0.94, 1.03 + (zz0 - 1.03) * 0.94], [0.245, yy0, zz0], [0.245, yy1, zz1], [0.245, yy1 * 0.94, 1.03 + (zz1 - 1.03) * 0.94]);
    }
    b.color(BUTTER, 0.5).box(0.235, 0, 0.62, 0.012, 0.64, 0.66);
    b.color(CHOC, 0.3);
    for (let i = 0; i < 6; i++) b.box(0.245, 0, 0.36 + i * 0.07, 0.01, 0.5, 0.03);
    b.color(CHROME, 0.92).box(0.25, 0, 0.84, 0.02, 0.56, 0.04);
    b.color('#A81B2E', 0.5).box(0, 0, 0.0, 0.52, 0.86, 0.08);
    const r = addPlate(atlas, 'jukebox', CHOC, NEON_AQUA);
    sg.color('#FFFFFF', 0.3).texQuad(...plateCorners(0.243, 0.95, 0.42, 0.11), r);
  },

  plaques(b, sg, atlas) {
    b.color(CHOC, 0.3).box(0, -0.52, 0.5, 0.06, 0.06, 1.1).box(0, 0.52, 0.5, 0.06, 0.06, 1.1);
    b.color(TEAL, 0.45).box(0, 0, 1.3, 0.05, 1.24, 0.86);
    b.color(CHOC, 0.3).box(0.01, 0, 1.78, 0.06, 1.3, 0.12);
    const r = addPlate(atlas, 'plaques', BUTTER, CHOC);
    sg.color('#FFFFFF', 0.3).texQuad(...plateCorners(0.042, 1.78, 1.1, 0.1), r);
    // a dull place for every plaque and badge, waiting
    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      const { y, z } = plaqueCell(i);
      if (ACHIEVEMENTS[i].badge) {
        b.color('#6B5634', 0.35).push().translate(PLAQUE_FACE, y, z).rotate(1, Math.PI / 2).cyl(0, 0, 0, 0.006, PLAQUE_BADGE_R, 16).pop();
      } else b.color('#6B5634', 0.35).box(PLAQUE_FACE + 0.003, y, z, 0.006, PLAQUE_W, PLAQUE_H);
    }
  },

  board(b, sg, atlas, live) {
    // An A-frame chalkboard, the kind that stands on the pavement outside a
    // diner: two framed slates leaning together, the same chalk on both, so it
    // reads from either side. Each panel is modelled upright facing +x, then
    // leaned back onto its foot; the back panel is the front turned round.
    const r = atlas.add(BOARD_PX.w, BOARD_PX.h, chalkBoard(() => live.perks));
    const foot = BOARD_H * Math.sin(BOARD_TILT);
    const hw = BOARD_W / 2;
    for (const side of [1, -1]) {
      for (const m of [b, sg]) {
        m.push().translate(side * foot, 0, 0).rotate(1, -side * BOARD_TILT);
        if (side < 0) m.rotate(2, Math.PI);
      }
      b.color(WOOD, 0.22).box(0, -hw, BOARD_H / 2, 0.04, 0.05, BOARD_H).box(0, hw, BOARD_H / 2, 0.04, 0.05, BOARD_H);
      b.box(0, 0, BOARD_H - 0.025, 0.04, BOARD_W + 0.05, 0.05).box(0, 0, 0.15, 0.04, BOARD_W + 0.05, 0.05);
      b.color(SLATE, 0.08).box(0, 0, 0.5625, 0.024, BOARD_W - 0.04, 0.775);
      sg.color('#FFFFFF', 0.06).texQuad(...plateCorners(0.0135, 0.5625, BOARD_W - 0.07, 0.755), r);
      if (side > 0) {
        // a ledge on the front with a stick of chalk on it
        b.color(WOOD, 0.22).box(0.035, 0, 0.17, 0.05, BOARD_W * 0.6, 0.015);
        b.color(WHITE, 0.1).box(0.045, 0.12, 0.185, 0.014, 0.08, 0.014);
      }
      b.pop();
      sg.pop();
    }
    // the hinge along the top and a chain each side holding the feet apart
    b.color(WOOD, 0.22).box(0, 0, BOARD_H * Math.cos(BOARD_TILT) + 0.005, 0.07, BOARD_W + 0.05, 0.03);
    b.color(CHROME, 0.9).box(0, -hw + 0.01, 0.3, 2 * (foot - 0.3 * Math.tan(BOARD_TILT)), 0.012, 0.012).box(0, hw - 0.01, 0.3, 2 * (foot - 0.3 * Math.tan(BOARD_TILT)), 0.012, 0.012);
  },
};

export interface PassModel {
  solid: BufferGeometry;
  signs: BufferGeometry;
  /** The Supply Locker's bulb, lit and unlit: the renderer shows one or the other. */
  lampOn: BufferGeometry;
  lampOff: BufferGeometry;
  /** Soft shadows under the props, for the frosting shader: cell x, cell y, radius, strength. */
  blobs: Vector4[];
}

const BLOB_RADIUS: Record<PassProp['id'], number> = { chute: 0.4, locker: 0.62, rail: 0.5, bell: 0.3, clock: 0.3, shelf: 0.6, jukebox: 0.62, plaques: 0.55, board: 0.45 };

export function cellCoords(u: number, v: number): [number, number] {
  let cx = u / DU;
  cx -= Math.floor(cx / GU) * GU;
  return [cx, (v + V_MAX) / DV];
}

/** The Supply Locker's bulb in the locker's own frame: a glowing lamp, or red glass when it is off. */
function lockerLamp(lit: boolean): MeshBuilder {
  return new MeshBuilder().color(CHERRY, lit ? 2.4 : 0.5).sphere(-0.05, 0.36, 1.84, 0.05, 10, 6);
}

export function buildPass(world: World, atlas: SignAtlas, live: PassLive = newPassLive()): PassModel {
  const solid = new MeshBuilder();
  const signs = new MeshBuilder();
  const lampOn = lockerLamp(true);
  const lampOff = lockerLamp(false);
  const blobs: Vector4[] = [];
  for (const prop of PASS_PROPS) {
    const b = new MeshBuilder();
    const sg = new MeshBuilder();
    PROPS[prop.id](b, sg, atlas, live);
    const u0 = prop.x / R_MAJOR;
    const v0 = prop.y / R_TUBE;
    wrapOnto(b, u0, v0, prop.facing);
    wrapOnto(sg, u0, v0, prop.facing);
    solid.append(b);
    signs.append(sg);
    if (prop.id === 'locker') {
      wrapOnto(lampOn, u0, v0, prop.facing);
      wrapOnto(lampOff, u0, v0, prop.facing);
    }
    const [cx, cy] = cellCoords(u0, v0);
    blobs.push(new Vector4(cx, cy, BLOB_RADIUS[prop.id], 0.4));
  }

  // The flag by the last sprinkle: a toothpick and a paper note.
  {
    const cell = world.lastCell;
    const h = slotHash(cell, world.lastSlot);
    const u = slotU(cell, world.lastSlot, h);
    const v = slotV(cell, world.lastSlot, h);
    const b = new MeshBuilder();
    const sg = new MeshBuilder();
    b.color('#E8C89A', 0.25).cyl(0, 0, -0.03, 0.42, 0.007, 6);
    const r = atlas.add(LAST_FLAG_PX.w, LAST_FLAG_PX.h, paperNote(() => t('sign.last'), CHERRY));
    sg.color('#FFFFFF', 0.1).texQuad([0.008, 0.0, 0.25], [0.008, 0.3, 0.25], [0.008, 0.3, 0.4], [0.008, 0.0, 0.4], r);
    sg.color('#E9E9E2', 0.1).quad([0.006, 0.3, 0.25], [0.006, 0.0, 0.25], [0.006, 0.0, 0.4], [0.006, 0.3, 0.4]);
    // Stand it just behind the sprinkle, facing the Pass.
    const du = -u > Math.PI ? -u + TAU : -u;
    const facing = Math.atan2(-v * R_TUBE, wrapSmall(du) * R_MAJOR);
    const back = 0.1;
    const au = u - (Math.cos(facing) * back) / ringAt(v);
    const av = v - (Math.sin(facing) * back) / R_TUBE;
    wrapOnto(b, au, av, facing);
    wrapOnto(sg, au, av, facing);
    solid.append(b);
    signs.append(sg);
  }

  // Signs where the frosting ends, one about every 45 metres along both edges.
  {
    const r = addPlate(atlas, 'edge', WHITE, CHERRY);
    for (const side of [1, -1]) {
      const v0 = side * (V_MAX - 0.55 / R_TUBE);
      const count = Math.round((TAU * ringAt(v0)) / 45);
      for (let i = 0; i < count; i++) {
        const u0 = ((i + 0.5) / count) * TAU;
        const b = new MeshBuilder();
        const sg = new MeshBuilder();
        // posts behind the board, so they do not cross the lettering
        b.color(CHOC, 0.3).cyl(-0.05, -0.42, -0.05, 1.5, 0.03, 6).cyl(-0.05, 0.42, -0.05, 1.5, 0.03, 6);
        b.color(CHOC, 0.3).box(0, 0, 1.2, 0.04, 1.14, 0.66);
        sg.color('#FFFFFF', 0.3).texQuad(...plateCorners(0.022, 1.2, 1.08, 0.6), r);
        // Facing back toward the crest: -v on the +v edge, +v on the -v edge.
        const facing = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        wrapOnto(b, u0, v0, facing);
        wrapOnto(sg, u0, v0, facing);
        solid.append(b);
        signs.append(sg);
      }
    }
  }
  return { solid: solid.geometry(), signs: signs.geometry(), lampOn: lampOn.geometry(), lampOff: lampOff.geometry(), blobs };
}

function wrapSmall(a: number): number {
  return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a;
}

export interface PassMeshes {
  all: Mesh[];
  /** The Supply Locker's bulb, lit and unlit (exactly one is visible). */
  lampOn: Mesh;
  lampOff: Mesh;
}

export function makePassMeshes(model: PassModel, shared: Record<string, IUniform>, atlas: SignAtlas, hdr: boolean): PassMeshes {
  const material = makeSolidMaterial(shared, hdr);
  const solid = new Mesh(model.solid, material);
  const signs = new Mesh(model.signs, makeSolidMaterial(shared, hdr, { map: atlas.texture, doubleSide: true }));
  const lampOn = new Mesh(model.lampOn, material);
  const lampOff = new Mesh(model.lampOff, material);
  lampOn.visible = false;
  const all = [solid, signs, lampOn, lampOff];
  for (const m of all) {
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.renderOrder = 3;
  }
  return { all, lampOn, lampOff };
}
