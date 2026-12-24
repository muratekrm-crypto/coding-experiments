/**
 * The small window of the back room, onto the yard: two casements with bars as thin as a finger, a deep sill where things
 * stand, and a check curtain that somebody hemmed by hand and drew aside for good.
 */
import type { Shell } from './front';
import type { Span } from '../../shared/grid';
import { blockAt, fromOutside, isOutside, outwards, type Gap } from './house';
import type { MeshBuilder, Paint, Vec3 } from './mesh';
import { profile, pull } from './moulding';
import { buildFrame, buildReveal } from './rooms';
import { buildSill } from './window';
import { TRIM } from './measures';

/** Depths from the outer face of the wall. */
const FRAME: Span = [0.1, 0.17];
const LEAF: Span = [0.115, 0.158];
const PANE = 0.137;
const POST = 0.055;
const STILE = 0.045;
const BAR = 0.018;
/** Its edges are round, so what lies around it goes on behind them. */
const ROUND = 0.008;
/** The rod the curtain hangs on, and how much of the window each half covers when it is drawn aside. */
const ROD = { depth: 0.262, below: 0.085, radius: 0.0065 } as const;
const ASIDE = 0.21;

const BRASS: Paint = { material: 'brass' };

export function buildCasement(shell: Shell, gap: Gap): void {
  const { solid, glass, casters } = shell;
  const { span: [from, to], opening: { sill, top }, wall } = gap;
  const deep = wall[1] - wall[0];
  buildReveal(solid, gap, fromOutside(gap, 0, FRAME[0] + ROUND), { material: 'plaster', ink: 'paper' }, { material: 'stone', ink: 'sand' });
  buildReveal(solid, gap, fromOutside(gap, FRAME[1] - ROUND, deep), TRIM, null);
  const beam = (along: Span, y: Span, through: Span, bevel: number) => {
    const bar = { ...blockAt(gap, along, y, fromOutside(gap, ...through)), paint: TRIM, bevel };
    solid.bar(bar);
    casters.bar(bar);
  };
  const middle = (from + to) / 2;
  for (const at of [from + POST / 2, middle, to - POST / 2]) beam([at - POST / 2, at + POST / 2], [sill, top], FRAME, ROUND);
  beam([from, to], [sill, sill + POST], FRAME, ROUND);
  beam([from, to], [top - POST, top], FRAME, ROUND);
  const { axis, sign } = outwards(gap);
  const low = sill + POST - 0.004;
  const high = top - POST + 0.004;
  for (const [a, b] of [[from + POST - 0.004, middle - POST / 2 + 0.004], [middle + POST / 2 - 0.004, to - POST + 0.004]] as const) {
    beam([a, a + STILE], [low, high], LEAF, 0.006);
    beam([b - STILE, b], [low, high], LEAF, 0.006);
    beam([a + STILE - 0.004, b - STILE + 0.004], [low, low + STILE + 0.012], LEAF, 0.006);
    beam([a + STILE - 0.004, b - STILE + 0.004], [high - STILE, high], LEAF, 0.006);
    // Two panes wide, three high.
    const inner: Span = [a + STILE, b - STILE];
    const up: Span = [low + STILE + 0.012, high - STILE];
    const thin: Span = [LEAF[0] + 0.008, LEAF[1] - 0.004];
    beam([(a + b - BAR) / 2, (a + b + BAR) / 2], up, thin, 0.005);
    for (const share of [1 / 3, 2 / 3]) {
      const y = up[0] + (up[1] - up[0]) * share;
      beam(inner, [y - BAR / 2, y + BAR / 2], thin, 0.005);
    }
    glass.face({ axis, sign, at: fromOutside(gap, PANE, PANE)[0], ...blockAt(gap, inner, up, [0, 0]), paint: { material: 'glass_clear' } });
  }
  // The handle of the right one is polished: that is the one that opens.
  const handle = (along: Span, y: Span, through: Span) => solid.bar({ ...blockAt(gap, along, y, fromOutside(gap, ...through)), paint: BRASS, bevel: 0.0025 });
  const grip = low + 0.42;
  handle([middle + 0.012, middle + 0.036], [grip, grip + 0.07], [FRAME[1] - 0.002, FRAME[1] + 0.004]);
  handle([middle + 0.018, middle + 0.03], [grip + 0.028, grip + 0.042], [FRAME[1], FRAME[1] + 0.03]);
  handle([middle + 0.017, middle + 0.031], [grip - 0.05, grip + 0.044], [FRAME[1] + 0.022, FRAME[1] + 0.034]);
  for (const face of [0, 1] as const) if (!isOutside(gap.sides[face])) buildFrame(solid, gap, face);
  buildSill(shell, gap);
  buildCurtain(solid, gap);
}

/** Red and white, gathered on a brass rod, each half pushed to its side and held there by a tape. */
function buildCurtain(solid: MeshBuilder, gap: Gap): void {
  const { span: [from, to], opening: { sill, top }, along } = gap;
  const y = top - ROD.below;
  const at = (a: number, high: number, depth: number): Vec3 => {
    const place = fromOutside(gap, depth, depth)[0];
    return along === 0 ? [a, high, place] : [place, high, a];
  };
  const { axis, sign } = outwards(gap);
  const inwards: Vec3 = axis === 2 ? [0, 0, -sign] : [-sign, 0, 0];
  const line: Vec3 = along === 0 ? [1, 0, 0] : [0, 0, 1];
  const round = profile(Array.from({ length: 9 }, (_, i): [number, number] => [ROD.radius * Math.cos((i / 8) * 2 * Math.PI - Math.PI), ROD.radius * Math.sin((i / 8) * 2 * Math.PI - Math.PI)]));
  pull(solid, round, { course: { at: at(from, y, ROD.depth), along: line, out: inwards, up: [0, 1, 0] }, cuts: [0, to - from], paint: BRASS });
  const cloth: Paint = { material: 'cloth_check', ink: 'paper', second: 'tomato' };
  const hem = sill + 0.13;
  const tie = sill + 0.47;
  const folds = 34;
  const rows = [y + 0.03, y - 0.012, y - 0.1, y - 0.3, tie + 0.1, tie, tie - 0.05, (tie + hem) / 2, hem];
  for (const [edge, way] of [[from, 1], [to, -1]] as const) {
    // How wide it is at this height: wide at the rod, a waist where the tape holds it, loose below.
    const wideAt = (high: number) => {
      const waist = Math.exp(-(((high - tie) / 0.16) ** 2));
      const spread = high > tie ? ASIDE + 0.13 * Math.min(1, (high - tie) / 0.45) : ASIDE - 0.02;
      return spread * (1 - waist) + 0.085 * waist;
    };
    const wave = (i: number, high: number) => Math.sin((i / folds) * Math.PI * 9 + 0.7 * Math.sin(high * 5));
    const point = (i: number, high: number): Vec3 => {
      const share = i / folds;
      const fold = 0.017 * wave(i, high) * (high > y - 0.02 ? 0.55 : 1) * (0.75 + 0.25 * Math.sin(i * 1.7));
      return at(edge + way * (0.012 + share * wideAt(high)), high + (high === hem ? 0.006 * Math.sin(share * 7 + 1) : 0), ROD.depth + 0.004 + fold);
    };
    for (const face of [1, -1] as const) {
      const grid = rows.map((high, r) => Array.from({ length: folds + 1 }, (_, i) => {
        const [a, b] = [point(Math.max(0, i - 1), high), point(Math.min(folds, i + 1), high)];
        const [c, d] = [point(i, rows[Math.min(rows.length - 1, r + 1)] as number), point(i, rows[Math.max(0, r - 1)] as number)];
        const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]] as [Vec3, Vec3];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
        const length = Math.hypot(...n) || 1;
        const side = n[0] * inwards[0] + n[1] * inwards[1] + n[2] * inwards[2] >= 0 ? face : -face;
        const normal = n.map((share) => (share / length) * side) as unknown as Vec3;
        const where = point(i, high);
        const lifted = where.map((share, k) => share + (normal[k as 0 | 1 | 2] ?? 0) * 0.0012) as unknown as Vec3;
        return solid.vertex(lifted, normal, 0.78 + 0.2 * wave(i, high) * face, [(i / folds) * 0.72, high], cloth);
      }));
      // Seen from the room the columns run to the right, if the wall runs along x.
      const isFacing = way * (along === 0 ? -sign : sign) * face > 0;
      for (let r = 1; r < grid.length; r++) {
        for (let i = 1; i <= folds; i++) {
          const [p, q, s, t] = [grid[r]?.[i - 1], grid[r]?.[i], grid[r - 1]?.[i], grid[r - 1]?.[i - 1]] as [number, number, number, number];
          if (isFacing) solid.quad(p, q, s, t);
          else solid.quad(q, p, t, s);
        }
      }
    }
    const wide = wideAt(tie) + 0.012;
    const [a, b] = way === 1 ? [edge, edge + wide] : [edge - wide, edge];
    solid.bar({ ...blockAt(gap, [a, b], [tie - 0.011, tie + 0.011], fromOutside(gap, ROD.depth + 0.022, ROD.depth + 0.026)), paint: { material: 'cotton', ink: 'tomato' }, bevel: 0.0015 });
  }
}
