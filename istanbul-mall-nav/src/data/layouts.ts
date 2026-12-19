import type { ConnectorKind, Point } from '../engine/types';

/**
 * Path-based floor-plate geometry.
 *
 * A layout is a set of corridor centerline `runs` (polylines) with store
 * `slots` hanging off either side, plus structural nodes (corners,
 * escalators, elevators, stairs, entrances). Four archetypes cover the
 * characteristic interior forms of Istanbul malls:
 *
 *  - `racetrack`: classic corridor loop with an island block + atriums
 *  - `linear`:    single shopping street (Vadistanbul, Venezia canal...)
 *  - `arc`:       curved canyon corridor (Kanyon, Akasya, Tepe Nautilus)
 *  - `triangle`:  triangular atrium plan (Akmerkez)
 *
 * All shapes remain schematic approximations of the real buildings —
 * good enough to orient by, honest about not being survey data.
 */

export const STORE_W = 12;
export const STORE_D = 10;
export const CORR = 6;
export const MARGIN = 3;

export type ArchetypeKind = 'racetrack' | 'linear' | 'arc' | 'triangle' | 'ring' | 'cross';

export interface ArchetypeSpec {
  kind: ArchetypeKind;
  /** Store columns (per side / per run / per arm as appropriate). */
  cols: number;
  /** racetrack only: island columns left open as atriums. */
  voidCols?: number[];
  /** racetrack only: central cross corridor. */
  crossCorridor?: boolean;
  /** arc only: sweep in degrees (default 140; ~220 reads as a coil). */
  sweepDeg?: number;
  /** ring only: store columns on the short (west/east) sides. */
  sideCols?: number;
}

export interface Run {
  id: string;
  points: Point[];
}

export interface Slot {
  key: string;
  runId: string;
  side: 'left' | 'right';
  index: number;
  /** Distance along the run to the slot center. */
  t: number;
  /** Along-corridor width of the slot. */
  width: number;
  door: Point;
  center: Point;
  angle: number;
  facing: Point;
}

export interface StructuralNode {
  id: string;
  runId: string;
  t: number;
  at: Point;
  kind: 'junction' | ConnectorKind | 'entrance';
  label?: string;
}

export interface Layout {
  width: number;
  height: number;
  corridorWidth: number;
  runs: Run[];
  slots: Slot[];
  structural: StructuralNode[];
  voids: Point[][];
  /** Rendered on the ground floor only. */
  entranceSpur?: Point[];
}

// ── polyline helpers ──────────────────────────────────────────────

export interface Polyline {
  points: Point[];
  cum: number[];
  length: number;
}

export function polyline(points: Point[]): Polyline {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  return { points, cum, length: cum[cum.length - 1] };
}

export function pointAt(pl: Polyline, t: number): Point {
  const tt = Math.max(0, Math.min(pl.length, t));
  let i = 1;
  while (i < pl.cum.length - 1 && pl.cum[i] < tt) i++;
  const t0 = pl.cum[i - 1];
  const seg = pl.cum[i] - t0 || 1;
  const f = (tt - t0) / seg;
  const a = pl.points[i - 1];
  const b = pl.points[i];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

export function dirAt(pl: Polyline, t: number): Point {
  const tt = Math.max(0, Math.min(pl.length, t));
  let i = 1;
  while (i < pl.cum.length - 1 && pl.cum[i] < tt) i++;
  const a = pl.points[i - 1];
  const b = pl.points[i];
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
}

/** y-down: walking along d, the LEFT side normal. */
const leftOf = (d: Point): Point => ({ x: d.y, y: -d.x });
const rightOf = (d: Point): Point => ({ x: -d.y, y: d.x });

export function makeSlot(runId: string, pl: Polyline, side: 'left' | 'right', index: number, t: number, width = STORE_W): Slot {
  const center = pointAt(pl, t);
  const d = dirAt(pl, t);
  const n = side === 'left' ? leftOf(d) : rightOf(d);
  const door = { x: center.x + (n.x * CORR) / 2, y: center.y + (n.y * CORR) / 2 };
  return {
    key: `${runId}:${side}:${index}`,
    runId,
    side,
    index,
    t,
    width,
    door,
    center,
    angle: (Math.atan2(d.y, d.x) * 180) / Math.PI,
    facing: { x: -n.x, y: -n.y },
  };
}

/** n slot centers spread evenly over [t0, t1]. */
function spreadT(n: number, t0: number, t1: number): number[] {
  if (n <= 0) return [];
  const step = (t1 - t0) / n;
  return Array.from({ length: n }, (_, i) => t0 + step * (i + 0.5));
}

// ── archetypes ────────────────────────────────────────────────────

function racetrack(spec: ArchetypeSpec): Layout {
  const cols = spec.cols;
  const ENDPAD = 5;
  const xL = MARGIN + STORE_D + CORR / 2;
  const xR = xL + cols * STORE_W + 2 * ENDPAD;
  const yT = MARGIN + STORE_D + CORR / 2;
  const yB = yT + CORR + 2 * STORE_D;

  const runs: Run[] = [
    { id: 'top', points: [{ x: xL, y: yT }, { x: xR, y: yT }] },
    { id: 'bottom', points: [{ x: xL, y: yB }, { x: xR, y: yB }] },
    { id: 'west', points: [{ x: xL, y: yT }, { x: xL, y: yB }] },
    { id: 'east', points: [{ x: xR, y: yT }, { x: xR, y: yB }] },
  ];
  const top = polyline(runs[0].points);
  const bottom = polyline(runs[1].points);
  const west = polyline(runs[2].points);
  const east = polyline(runs[3].points);

  const t0 = ENDPAD + STORE_W / 2;
  const slotT = (i: number) => t0 + i * STORE_W;
  const voidSet = new Set(spec.voidCols ?? []);
  const crossCol = spec.crossCorridor ? Math.floor(cols / 2) : -1;

  const slots: Slot[] = [];
  for (let i = 0; i < cols; i++) slots.push(makeSlot('top', top, 'left', i, slotT(i)));
  for (let i = 0; i < cols; i++) {
    if (voidSet.has(i) || i === crossCol) continue;
    slots.push(makeSlot('top', top, 'right', i, slotT(i)));
  }
  for (let i = 0; i < cols; i++) {
    if (voidSet.has(i) || i === crossCol) continue;
    slots.push(makeSlot('bottom', bottom, 'left', i, slotT(i)));
  }
  for (let i = 0; i < cols; i++) slots.push(makeSlot('bottom', bottom, 'right', i, slotT(i)));

  const structural: StructuralNode[] = [
    { id: 'esc-w', runId: 'west', t: west.length / 2 - 5, at: pointAt(west, west.length / 2 - 5), kind: 'escalator', label: 'West Escalators' },
    { id: 'stairs-w', runId: 'west', t: west.length / 2 + 5, at: pointAt(west, west.length / 2 + 5), kind: 'stairs', label: 'West Stairs' },
    { id: 'esc-e', runId: 'east', t: east.length / 2 - 5, at: pointAt(east, east.length / 2 - 5), kind: 'escalator', label: 'East Escalators' },
    { id: 'elev-e', runId: 'east', t: east.length / 2 + 5, at: pointAt(east, east.length / 2 + 5), kind: 'elevator', label: 'East Elevator' },
  ];

  const voids: Point[][] = mergeRuns([...voidSet].sort((a, b) => a - b)).map(([a, b]) => {
    const x0 = xL + ENDPAD + a * STORE_W;
    const x1 = xL + ENDPAD + (b + 1) * STORE_W;
    return [
      { x: x0, y: yT + CORR / 2 },
      { x: x1, y: yT + CORR / 2 },
      { x: x1, y: yB - CORR / 2 },
      { x: x0, y: yB - CORR / 2 },
    ];
  });

  let entranceSpur: Point[] | undefined;
  const midT = top.length / 2;
  if (spec.crossCorridor) {
    const cx = pointAt(top, midT).x;
    runs.push({ id: 'cross', points: [{ x: cx, y: yT }, { x: cx, y: yB }] });
    const cross = polyline(runs[runs.length - 1].points);
    structural.push({
      id: 'elev-c', runId: 'cross', t: cross.length / 2, at: pointAt(cross, cross.length / 2),
      kind: 'elevator', label: 'Atrium Elevator',
    });
  }
  const H = yB + CORR / 2 + STORE_D + MARGIN;
  const ex = pointAt(bottom, midT).x;
  entranceSpur = [{ x: ex, y: yB }, { x: ex, y: H - 1 }];
  const entrance: StructuralNode = {
    id: 'entrance', runId: 'bottom', t: midT, at: { x: ex, y: H - 2 }, kind: 'entrance',
    label: 'Ana Giriş (Main Entrance)',
  };

  return finalize({
    runs,
    slots,
    structural: [...structural, entrance],
    voids,
    entranceSpur,
  });
}

function linear(spec: ArchetypeSpec): Layout {
  const cols = spec.cols;
  const ENDPAD = 14;
  const y = MARGIN + STORE_D + CORR / 2;
  const x0 = MARGIN + 2;
  const x1 = x0 + cols * STORE_W + 2 * ENDPAD;
  const runs: Run[] = [{ id: 'main', points: [{ x: x0, y }, { x: x1, y }] }];
  const main = polyline(runs[0].points);

  const tStart = ENDPAD;
  const slots: Slot[] = [];
  for (let i = 0; i < cols; i++) {
    const t = tStart + i * STORE_W + STORE_W / 2;
    slots.push(makeSlot('main', main, 'left', i, t));
    slots.push(makeSlot('main', main, 'right', i, t));
  }

  const structural: StructuralNode[] = [
    { id: 'esc-w', runId: 'main', t: 5, at: pointAt(main, 5), kind: 'escalator', label: 'West Escalators' },
    { id: 'stairs-w', runId: 'main', t: 9, at: pointAt(main, 9), kind: 'stairs', label: 'West Stairs' },
    { id: 'esc-e', runId: 'main', t: main.length - 5, at: pointAt(main, main.length - 5), kind: 'escalator', label: 'East Escalators' },
    { id: 'elev-c', runId: 'main', t: main.length / 2, at: pointAt(main, main.length / 2), kind: 'elevator', label: 'Central Elevator' },
    { id: 'entrance', runId: 'main', t: 1, at: pointAt(main, 0), kind: 'entrance', label: 'Ana Giriş (Main Entrance)' },
  ];

  return finalize({ runs, slots, structural, voids: [] });
}

function arc(spec: ArchetypeSpec): Layout {
  const cols = spec.cols;
  const sweep = ((spec.sweepDeg ?? 140) * Math.PI) / 180;
  const ENDPAD = 8;
  const arcLen = cols * STORE_W + 2 * ENDPAD;
  const R = arcLen / sweep;

  // Valley (∪) opening upward: sample from west end over the bottom.
  const C = { x: 0, y: 0 };
  const phi0 = Math.PI / 2 + sweep / 2;
  const samples = Math.max(24, cols * 3);
  const pts: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const phi = phi0 - (sweep * i) / samples;
    pts.push({ x: C.x + R * Math.cos(phi), y: C.y + R * Math.sin(phi) });
  }
  const runs: Run[] = [{ id: 'arc', points: pts }];
  const main = polyline(pts);

  const slots: Slot[] = [];
  // Outer (convex) side — walking west→east along a ∪, outer is the right.
  for (let i = 0; i < cols; i++) {
    slots.push(makeSlot('arc', main, 'right', i, ENDPAD + i * STORE_W + STORE_W / 2));
  }
  // Inner (concave) side: fewer units fit as radius shrinks.
  const innerFactor = Math.max(0.35, (R - CORR / 2 - STORE_D) / R);
  const innerCols = Math.max(2, Math.floor(cols * innerFactor * 0.85));
  spreadT(innerCols, ENDPAD, main.length - ENDPAD).forEach((t, i) => {
    slots.push(makeSlot('arc', main, 'left', i, t));
  });

  const structural: StructuralNode[] = [
    { id: 'esc-w', runId: 'arc', t: 4, at: pointAt(main, 4), kind: 'escalator', label: 'West Escalators' },
    { id: 'stairs-w', runId: 'arc', t: 8, at: pointAt(main, 8), kind: 'stairs', label: 'West Stairs' },
    { id: 'esc-e', runId: 'arc', t: main.length - 4, at: pointAt(main, main.length - 4), kind: 'escalator', label: 'East Escalators' },
    { id: 'elev-c', runId: 'arc', t: main.length / 2, at: pointAt(main, main.length / 2), kind: 'elevator', label: 'Terrace Elevator' },
  ];

  // Entrance at the valley floor, spurring outward (south).
  const midPt = pointAt(main, main.length / 2);
  const entranceSpur: Point[] = [midPt, { x: midPt.x, y: midPt.y + CORR / 2 + 8 }];
  structural.push({
    id: 'entrance', runId: 'arc', t: main.length / 2 + 0.01,
    at: { x: midPt.x, y: midPt.y + CORR / 2 + 7 }, kind: 'entrance', label: 'Ana Giriş (Main Entrance)',
  });

  return finalize({ runs, slots, structural, voids: [], entranceSpur });
}

function triangle(spec: ArchetypeSpec): Layout {
  const cols = spec.cols;
  const CORNER_PAD = STORE_D + 6;
  const L = cols * STORE_W + 2 * CORNER_PAD;
  const h = (L * Math.sqrt(3)) / 2;
  // Clockwise (y-down): apex → bottom-right → bottom-left.
  const A = { x: L / 2, y: 0 };
  const BR = { x: L, y: h };
  const BL = { x: 0, y: h };
  const runs: Run[] = [
    { id: 's1', points: [A, BR] },
    { id: 's2', points: [BR, BL] },
    { id: 's3', points: [BL, A] },
  ];
  const pls = runs.map((r) => polyline(r.points));

  // Clockwise winding ⇒ interior is on the right; stores hang outside (left).
  const slots: Slot[] = [];
  runs.forEach((r, ri) => {
    spreadT(cols, CORNER_PAD, pls[ri].length - CORNER_PAD).forEach((t, i) => {
      slots.push(makeSlot(r.id, pls[ri], 'left', i, t));
    });
  });

  const structural: StructuralNode[] = [
    { id: 'esc-a', runId: 's1', t: 6, at: pointAt(pls[0], 6), kind: 'escalator', label: 'Apex Escalators' },
    { id: 'esc-e', runId: 's2', t: 6, at: pointAt(pls[1], 6), kind: 'escalator', label: 'East Escalators' },
    { id: 'elev-w', runId: 's3', t: 6, at: pointAt(pls[2], 6), kind: 'elevator', label: 'West Elevator' },
    { id: 'stairs-w', runId: 's3', t: 12, at: pointAt(pls[2], 12), kind: 'stairs', label: 'West Stairs' },
  ];

  // Atrium: the interior triangle, inset by the corridor half-width.
  const cx = (A.x + BR.x + BL.x) / 3;
  const cy = (A.y + BR.y + BL.y) / 3;
  const inradius = h / 3;
  const k = Math.max(0.4, 1 - CORR / 2 / inradius);
  const voids: Point[][] = [
    [A, BR, BL].map((p) => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k })),
  ];

  // Entrance at the middle of the base, spurring south.
  const baseMid = pointAt(pls[1], pls[1].length / 2);
  const entranceSpur: Point[] = [baseMid, { x: baseMid.x, y: baseMid.y + CORR / 2 + 8 }];
  const entrance: StructuralNode = {
    id: 'entrance', runId: 's2', t: pls[1].length / 2 + 0.01,
    at: { x: baseMid.x, y: baseMid.y + CORR / 2 + 7 }, kind: 'entrance', label: 'Ana Giriş (Main Entrance)',
  };

  return finalize({ runs, slots, structural: [...structural, entrance], voids, entranceSpur });
}

/**
 * Ring-plaza: a full corridor circuit around ONE large central plaza —
 * stores on the outer rim only (Zorlu's meydan, Watergarden's fountain
 * hall, Meydan İstanbul's open square).
 */
function ring(spec: ArchetypeSpec): Layout {
  const cols = spec.cols;
  const sideCols = spec.sideCols ?? Math.max(3, Math.round(cols * 0.55));
  const PAD = 5;
  const xL = MARGIN + STORE_D + CORR / 2;
  const xR = xL + cols * STORE_W + 2 * PAD;
  const yT = MARGIN + STORE_D + CORR / 2;
  const yB = yT + sideCols * STORE_W + 2 * PAD;

  const runs: Run[] = [
    { id: 'top', points: [{ x: xL, y: yT }, { x: xR, y: yT }] },
    { id: 'bottom', points: [{ x: xL, y: yB }, { x: xR, y: yB }] },
    { id: 'west', points: [{ x: xL, y: yT }, { x: xL, y: yB }] },
    { id: 'east', points: [{ x: xR, y: yT }, { x: xR, y: yB }] },
  ];
  const pls = runs.map((r) => polyline(r.points));

  const slots: Slot[] = [];
  const hSlot = (ri: number, side: 'left' | 'right') => {
    const t0 = (pls[ri].length - cols * STORE_W) / 2;
    for (let i = 0; i < cols; i++) {
      slots.push(makeSlot(runs[ri].id, pls[ri], side, i, t0 + i * STORE_W + STORE_W / 2));
    }
  };
  const vSlot = (ri: number, side: 'left' | 'right') => {
    const t0 = (pls[ri].length - sideCols * STORE_W) / 2;
    for (let i = 0; i < sideCols; i++) {
      slots.push(makeSlot(runs[ri].id, pls[ri], side, i, t0 + i * STORE_W + STORE_W / 2));
    }
  };
  hSlot(0, 'left'); // north rim
  hSlot(1, 'right'); // south rim
  vSlot(2, 'right'); // west rim (southward travel: right = outside)
  vSlot(3, 'left'); // east rim

  const structural: StructuralNode[] = [
    { id: 'esc-w', runId: 'west', t: pls[2].length / 2 - 5, at: pointAt(pls[2], pls[2].length / 2 - 5), kind: 'escalator', label: 'West Escalators' },
    { id: 'stairs-w', runId: 'west', t: pls[2].length / 2 + 5, at: pointAt(pls[2], pls[2].length / 2 + 5), kind: 'stairs', label: 'West Stairs' },
    { id: 'esc-e', runId: 'east', t: pls[3].length / 2 - 5, at: pointAt(pls[3], pls[3].length / 2 - 5), kind: 'escalator', label: 'East Escalators' },
    { id: 'elev-e', runId: 'east', t: pls[3].length / 2 + 5, at: pointAt(pls[3], pls[3].length / 2 + 5), kind: 'elevator', label: 'East Elevator' },
  ];

  // The whole interior is one plaza.
  const voids: Point[][] = [[
    { x: xL + CORR / 2, y: yT + CORR / 2 },
    { x: xR - CORR / 2, y: yT + CORR / 2 },
    { x: xR - CORR / 2, y: yB - CORR / 2 },
    { x: xL + CORR / 2, y: yB - CORR / 2 },
  ]];

  const H = yB + CORR / 2 + STORE_D + MARGIN;
  const midT = pls[1].length / 2;
  const ex = pointAt(pls[1], midT).x;
  const entranceSpur: Point[] = [{ x: ex, y: yB }, { x: ex, y: H - 1 }];
  structural.push({
    id: 'entrance', runId: 'bottom', t: midT, at: { x: ex, y: H - 2 }, kind: 'entrance',
    label: 'Ana Giriş (Main Entrance)',
  });

  return finalize({ runs, slots, structural, voids, entranceSpur });
}

/**
 * Cross-grid: two shopping streets crossing at a central plaza — the
 * open-air outlet-village form (Forum İstanbul, Venezia, Viaport).
 */
function crossGrid(spec: ArchetypeSpec): Layout {
  const cols = spec.cols; // slots per side per street
  const PAD = 10;
  const CC = CORR + STORE_W * 0.75; // clearance around the crossing
  const armLen = (cols / 2) * STORE_W + CC + PAD;
  const len = armLen * 2;
  const c = { x: len / 2, y: len / 2 };

  const runs: Run[] = [
    { id: 'h', points: [{ x: 0, y: c.y }, { x: len, y: c.y }] },
    { id: 'v', points: [{ x: c.x, y: 0 }, { x: c.x, y: len }] },
  ];
  const pls = runs.map((r) => polyline(r.points));

  const slots: Slot[] = [];
  const fill = (ri: number, side: 'left' | 'right') => {
    let idx = 0;
    for (const [a, b] of [
      [PAD, armLen - CC],
      [armLen + CC, len - PAD],
    ] as const) {
      const n = Math.floor((b - a) / STORE_W);
      const t0 = a + (b - a - n * STORE_W) / 2;
      for (let i = 0; i < n; i++) {
        slots.push(makeSlot(runs[ri].id, pls[ri], side, idx++, t0 + i * STORE_W + STORE_W / 2));
      }
    }
  };
  fill(0, 'left');
  fill(0, 'right');
  fill(1, 'left');
  fill(1, 'right');

  const structural: StructuralNode[] = [
    // The crossing itself must be a junction on both streets.
    { id: 'x-center', runId: 'h', t: c.x, at: { x: c.x, y: c.y }, kind: 'junction' },
    { id: 'esc-w', runId: 'h', t: 4, at: pointAt(pls[0], 4), kind: 'escalator', label: 'West Escalators' },
    { id: 'esc-e', runId: 'h', t: len - 4, at: pointAt(pls[0], len - 4), kind: 'escalator', label: 'East Escalators' },
    { id: 'elev-c', runId: 'v', t: c.y - CC - 2, at: pointAt(pls[1], c.y - CC - 2), kind: 'elevator', label: 'Plaza Elevator' },
    { id: 'stairs-n', runId: 'v', t: 4, at: pointAt(pls[1], 4), kind: 'stairs', label: 'North Stairs' },
    { id: 'entrance', runId: 'v', t: len - 1, at: pointAt(pls[1], len), kind: 'entrance', label: 'Ana Giriş (Main Entrance)' },
  ];

  // Small plaza marker at the crossing.
  const r = CORR * 0.9;
  const voids: Point[][] = [[
    { x: c.x - r, y: c.y - r / 2 }, { x: c.x - r / 2, y: c.y - r }, { x: c.x + r / 2, y: c.y - r },
    { x: c.x + r, y: c.y - r / 2 }, { x: c.x + r, y: c.y + r / 2 }, { x: c.x + r / 2, y: c.y + r },
    { x: c.x - r / 2, y: c.y + r }, { x: c.x - r, y: c.y + r / 2 },
  ]];

  return finalize({ runs, slots, structural, voids });
}

// ── shared finalization ───────────────────────────────────────────

interface Draft {
  runs: Run[];
  slots: Slot[];
  structural: StructuralNode[];
  voids: Point[][];
  entranceSpur?: Point[];
}

/** Translate everything into positive space and compute the floor plate. */
function finalize(draft: Draft): Layout {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const eat = (p: Point, pad = 0) => {
    minX = Math.min(minX, p.x - pad);
    minY = Math.min(minY, p.y - pad);
    maxX = Math.max(maxX, p.x + pad);
    maxY = Math.max(maxY, p.y + pad);
  };
  for (const r of draft.runs) for (const p of r.points) eat(p, CORR / 2);
  for (const s of draft.slots) {
    for (const c of slotPoly(s)) eat(c);
  }
  for (const v of draft.voids) for (const p of v) eat(p);
  if (draft.entranceSpur) for (const p of draft.entranceSpur) eat(p, CORR / 2);

  const dx = MARGIN - minX;
  const dy = MARGIN - minY;
  const mv = (p: Point): Point => ({ x: p.x + dx, y: p.y + dy });

  return {
    width: maxX - minX + 2 * MARGIN,
    height: maxY - minY + 2 * MARGIN,
    corridorWidth: CORR,
    runs: draft.runs.map((r) => ({ ...r, points: r.points.map(mv) })),
    slots: draft.slots.map((s) => ({ ...s, door: mv(s.door), center: mv(s.center) })),
    structural: draft.structural.map((n) => ({ ...n, at: mv(n.at) })),
    voids: draft.voids.map((v) => v.map(mv)),
    entranceSpur: draft.entranceSpur?.map(mv),
  };
}

/** Footprint corners of a slot (door-anchored rotated rect), door side first. */
export function slotPoly(slot: Slot, width = slot.width, depth = STORE_D): Point[] {
  const rad = (slot.angle * Math.PI) / 180;
  const dx = { x: Math.cos(rad), y: Math.sin(rad) };
  // Depth grows away from the corridor: opposite of facing.
  const dd = { x: -slot.facing.x, y: -slot.facing.y };
  const { door } = slot;
  const hw = width / 2;
  return [
    { x: door.x - dx.x * hw, y: door.y - dx.y * hw },
    { x: door.x + dx.x * hw, y: door.y + dx.y * hw },
    { x: door.x + dx.x * hw + dd.x * depth, y: door.y + dx.y * hw + dd.y * depth },
    { x: door.x - dx.x * hw + dd.x * depth, y: door.y - dx.y * hw + dd.y * depth },
  ];
}

function mergeRuns(sorted: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const c of sorted) {
    const last = out[out.length - 1];
    if (last && c === last[1] + 1) last[1] = c;
    else out.push([c, c]);
  }
  return out;
}

export function buildLayout(spec: ArchetypeSpec): Layout {
  switch (spec.kind) {
    case 'racetrack':
      return racetrack(spec);
    case 'linear':
      return linear(spec);
    case 'arc':
      return arc(spec);
    case 'triangle':
      return triangle(spec);
    case 'ring':
      return ring(spec);
    case 'cross':
      return crossGrid(spec);
  }
}
