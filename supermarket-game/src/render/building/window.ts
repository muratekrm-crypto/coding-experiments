/** A shop window: slim bars in the outer half of the wall, a deep sill inside, a blind, and what is painted on the glass. */
import type { Span } from '../../shared/grid';
import { write, type Surface } from '../writing/onsurface';
import type { Shell } from './front';
import { blockAt, fromOutside, isOutside, outwards, type Gap } from './house';
import type { Bar, MeshBuilder, Paint, Vec3 } from './mesh';
import { profile, pull } from './moulding';
import { buildFrame, buildReveal } from './rooms';
import { RECESS } from './shopfront';
import { FRONT, FRAME_WIDTH, TRIM } from './measures';

/** Depths from the outer face of the wall: the frame sits in the outer half, so that one can sit on the sill inside. */
const FRAME: Span = [0.12, 0.19];
/** Its edges are round, so what lies around it goes on behind them. */
const ROUND = 0.01;
const PANE = 0.155;
const POST = 0.056;
/** Height of the small lights above the large ones. */
const UPPER = 0.46;
const LIGHT = 1.4;

const GOLD: Paint = { material: 'paint_gold', ink: 'mustard' };
const UMBER: Paint = { material: 'paint_umber' };
/** What gold leaf looks like from behind: the size it was laid on. */
const BEHIND: Paint = { material: 'paint_umber', ink: 'clay' };

/** What stands on the three panes of a window: two lines in the middle, one on either side. */
interface Words {
  large: string;
  under: string;
  beside: readonly [left: string, right: string];
}

const WORDS: Record<string, Words> = {
  shop_window: { large: 'ALL', under: 'BUT THE SEA', beside: ['TEA & TWINE', 'ADVICE FREE'] },
  tailor_window: { large: 'MORE', under: 'OF THE SAME', beside: ['BREAD & BUTTONS', 'DOGS WELCOME'] },
  corner_window: { large: 'MIND', under: 'THE STEP', beside: ['LAMPS & LEMONS', 'GULLS ARE NOT'] },
};

/** Fixes a bar to the house where it both shows and throws a shadow. */
function beam({ solid, casters }: Shell, bar: Bar): void {
  solid.bar(bar);
  casters.bar(bar);
}

/** How a line stands on a surface that looks out of the house, or into it. */
export function facing(gap: Gap, depth: number, along: number, y: number, isInside = false): Surface {
  const { axis, sign } = outwards(gap);
  const [place] = fromOutside(gap, depth, depth);
  const way = isInside ? -sign : sign;
  // Whoever looks at a surface that faces +z reads towards +x; for +x they read towards −z.
  return axis === 2
    ? { at: [along, y, place], along: [way, 0, 0], up: [0, 1, 0] }
    : { at: [place, y, along], along: [0, 0, -way], up: [0, 1, 0] };
}

/** A window with its frame, bars and panes. A room that is not ours is dark behind it. */
export function buildWindow(shell: Shell, gap: Gap, paint: Paint, isOurs: boolean): void {
  const { solid, glass } = shell;
  const { span: [from, to], opening: { sill, top } } = gap;
  const depth = fromOutside(gap, ...FRAME);
  buildReveal(solid, gap, fromOutside(gap, RECESS, FRAME[0] + ROUND), paint, paint);
  const rail = (along: Span, y: Span, deep = depth) => beam(shell, { ...blockAt(gap, along, y, deep), paint, bevel: ROUND });

  const lights = Math.max(1, Math.round((to - from) / LIGHT));
  const wide = (to - from - POST) / lights;
  for (let i = 0; i <= lights; i++) rail([from + i * wide, from + i * wide + POST], [sill, top]);
  const transom = top - UPPER;
  rail([from, to], [sill, sill + 0.075]);
  rail([from, to], [top - POST, top]);
  rail([from, to], [transom, transom + 0.044]);
  // Three small lights above every large one.
  const thin = 0.026;
  const slim = fromOutside(gap, FRAME[0] + 0.012, FRAME[1] - 0.012);
  for (let i = 0; i < lights; i++) {
    for (const part of [1 / 3, 2 / 3]) {
      const middle = from + POST + i * wide + (wide - POST) * part;
      rail([middle - thin / 2, middle + thin / 2], [transom + 0.044, top - POST], slim);
    }
  }
  const { axis, sign } = outwards(gap);
  const pane = fromOutside(gap, PANE, PANE)[0];
  const pour = (along: Span, y: Span, how: Paint) => glass.face({ axis, sign, at: pane, ...blockAt(gap, along, y, [0, 0]), paint: how });
  pour([from, to], [sill, transom + 0.02], { material: 'glass_clear' });
  for (let i = 0; i < lights; i++) {
    for (let k = 0; k < 3; k++) {
      const start = from + POST + i * wide + ((wide - POST) * k) / 3;
      pour([start, start + (wide - POST) / 3], [transom + 0.02, top], k === 1 ? { material: 'glass_clear' } : { material: 'glass_pressed' });
    }
  }
  const inner = fromOutside(gap, FRAME[1] - ROUND, gap.wall[1] - gap.wall[0]);
  if (!isOurs) {
    const behind = fromOutside(gap, 0.3, 0.3)[0];
    solid.face({ axis, sign, at: behind, ...blockAt(gap, [from, to], [sill, top], [0, 0]), paint: { material: 'card', ink: 'soot' }, shade: () => 0.3 });
    buildReveal(solid, gap, fromOutside(gap, FRAME[1] - ROUND, 0.3), { material: 'plaster', ink: 'clay' }, paint);
    return;
  }
  buildReveal(solid, gap, inner, TRIM, null);
  buildFrame(solid, gap, isOutside(gap.sides[1]) ? 0 : 1);
  buildSill(shell, gap);
  buildShutters(solid, gap);
  buildBlinds(shell, gap, lights, wide);
  if (lights === 3) paintPanes(shell, gap, wide);
}

/** A thick board of oak, deep enough to sit on, and somebody has: it is pale in the middle. */
export function buildSill(shell: Shell, gap: Gap): void {
  const { span: [from, to], opening: { sill }, wall, along } = gap;
  const deep = wall[1] - wall[0];
  const middle = (from + to) / 2;
  const { axis } = outwards(gap);
  const top = sill + 0.02;
  const oak: Paint = { material: 'wood_sill', ink: 'oak', second: 'pine', isWorn: true };
  // From its round nose in the room back to the frame of the window.
  const board = profile([[-0.004, -0.04], [0.006, -0.04], [0.014, -0.034], [0.017, -0.022], [0.014, -0.008], [0.006, -0.001], [-0.004, 0], [FRAME[1] - deep - 0.01, 0]]);
  const { sign } = outwards(gap);
  const out: Vec3 = axis === 2 ? [0, 0, -sign] : [-sign, 0, 0];
  const plane = isOutside(gap.sides[1]) ? wall[0] : wall[1];
  const at: Vec3 = along === 0 ? [middle, top, plane] : [plane, top, middle];
  const half = (to - from) / 2 + FRAME_WIDTH + 0.02;
  const shift = 0.017 - FRONT;
  const cuts = [-half, -half + 0.2, ...Array.from({ length: 9 }, (_, i) => (i - 4) * (half / 5.5)), half - 0.2, half];
  pull(shell.solid, board, {
    course: { at: at.map((value, i) => value - (out[i] as number) * shift) as unknown as Vec3, along: along === 0 ? [1, 0, 0] : [0, 0, 1], out, up: [0, 1, 0] }, cuts, paint: oak, capped: true,
    shade: (x, y, z) => {
      const back = Math.abs((axis === 2 ? z : x) - plane);
      const aside = Math.min((along === 0 ? x : z) - from, to - (along === 0 ? x : z));
      return y < top - 0.02 ? 0.6 : (0.72 + 0.28 * Math.min(1, Math.max(0, deep - FRAME[1] - back) / 0.12)) * (0.7 + 0.3 * Math.min(1, Math.max(0, aside) / 0.15));
    },
    wear: (x, y, z) => (y < top - 0.02 ? 0.1 : 0.12 + 0.6 * Math.max(0, 1 - Math.abs((along === 0 ? x : z) - middle + 0.5) / 1.1) ** 0.7),
  });
}

/** The sides of a deep window: shutters folded into them, shut only in the winter of the long ice. */
function buildShutters(solid: MeshBuilder, gap: Gap): void {
  const { span: [from, to], opening: { sill, top }, along } = gap;
  const [near, far] = fromOutside(gap, FRAME[1] + 0.045, 0.5 - 0.045);
  const bead = profile([[-0.002, 0], [0.007, 0.004], [0.009, 0.011], [0.005, 0.018], [-0.002, 0.02]]);
  for (const [edge, way] of [[from, 1], [to, -1]] as const) {
    const out: Vec3 = along === 0 ? [way, 0, 0] : [0, 0, way];
    for (const [low, high] of [[sill + 0.09, sill + 0.86], [sill + 0.95, top - 0.4]] as const) ring(solid, { at: edge, out, along, deep: [near as number, far as number], high: [low, high] }, bead);
  }
}

/** A moulding all the way round a rectangle on the side of a hole, mitred at its corners. */
function ring(solid: MeshBuilder, { at, out, along, deep, high }: { at: number; out: Vec3; along: 0 | 2; deep: Span; high: Span }, shape: ReturnType<typeof profile>): void {
  const place = (d: number, y: number): Vec3 => (along === 0 ? [at, y, d] : [d, y, at]);
  const aside: Vec3 = along === 0 ? [0, 0, 1] : [1, 0, 0];
  const back = aside.map((share) => -share) as unknown as Vec3;
  const [wide, tall] = [deep[1] - deep[0], high[1] - high[0]];
  const mitred = (long: number) => [(_o: number, u: number) => u, (_o: number, u: number) => long - u];
  // Each moulding grows inwards from the edge of the rectangle.
  pull(solid, shape, { course: { at: place(deep[0], high[0]), along: aside, out, up: [0, 1, 0] }, cuts: mitred(wide), paint: TRIM });
  pull(solid, shape, { course: { at: place(deep[0], high[1]), along: aside, out, up: [0, -1, 0] }, cuts: mitred(wide), paint: TRIM });
  pull(solid, shape, { course: { at: place(deep[0], high[0]), along: [0, 1, 0], out, up: aside }, cuts: mitred(tall), paint: TRIM });
  pull(solid, shape, { course: { at: place(deep[1], high[0]), along: [0, 1, 0], out, up: back }, cuts: mitred(tall), paint: TRIM });
}

/** A roller with striped cloth for each light, wound up by day; its cord hangs down with a wooden acorn. */
function buildBlinds({ solid, casters }: Shell, gap: Gap, lights: number, wide: number): void {
  const { span: [from], opening: { top }, along } = gap;
  const depth = FRAME[1] + 0.075;
  const [d] = fromOutside(gap, depth, depth);
  const { axis, sign } = outwards(gap);
  const at = (a: number, y: number, deep = d as number): Vec3 => (along === 0 ? [a, y, deep] : [deep, y, a]);
  const cloth: Paint = { material: 'cloth_blind', ink: 'paper', second: 'teal' };
  const radius = 0.034;
  const y = top - 0.056;
  const round = Array.from({ length: 13 }, (_, i): [number, number] => [radius * Math.cos((i / 12) * 2 * Math.PI - Math.PI), radius * Math.sin((i / 12) * 2 * Math.PI - Math.PI)]);
  const inwards: Vec3 = axis === 2 ? [0, 0, -sign] : [-sign, 0, 0];
  const line: Vec3 = along === 0 ? [1, 0, 0] : [0, 0, 1];
  for (let i = 0; i < lights; i++) {
    const [start, end] = [from + POST + i * wide + 0.03, from + (i + 1) * wide - 0.03];
    pull(solid, profile(round), { course: { at: at(start, y), along: line, out: inwards, up: [0, 1, 0] }, cuts: [0, end - start], paint: cloth, capped: true, shade: () => 0.8 });
    // What hangs down ends in scallops around a stick.
    const hem = y - 0.15 - (i === 1 ? 0.035 : 0);
    const back = fromOutside(gap, depth - radius, depth - radius)[0] as number;
    const flat = (way: 1 | -1) => solid.face({ axis, sign: way, at: back + way * 0.0008, ...blockAt(gap, [start + 0.01, end - 0.01], [hem, y], [0, 0]), grain: 1, paint: cloth, shade: (_x, high) => 0.7 + 0.3 * Math.min(1, (y - high) / 0.1) });
    flat(1);
    flat(-1);
    const stick = fromOutside(gap, depth - radius - 0.007, depth - radius + 0.007);
    solid.bar({ ...blockAt(gap, [start + 0.005, end - 0.005], [hem - 0.004, hem + 0.012], stick), paint: { material: 'wood_oak' }, bevel: 0.004 });
    casters.bar({ ...blockAt(gap, [start, end], [hem, top], fromOutside(gap, depth - radius, depth + radius)), paint: cloth });
    const middle = (start + end) / 2;
    const cord = fromOutside(gap, depth - radius - 0.0015, depth - radius + 0.0015);
    solid.bar({ ...blockAt(gap, [middle - 0.0015, middle + 0.0015], [hem - 0.16, hem], cord), paint: { material: 'fabric_oat' }, bevel: 0.0006 });
    solid.bar({ ...blockAt(gap, [middle - 0.008, middle + 0.008], [hem - 0.19, hem - 0.158], fromOutside(gap, depth - radius - 0.008, depth - radius + 0.008)), paint: { material: 'wood_oak' }, bevel: 0.005 });
  }
}

/** Gold with a dark shadow towards the street. From inside one sees its back, the wrong way round. The sun carries it onto the floor. */
function paintPanes({ solid, casters, alphabet }: Shell, gap: Gap, wide: number): void {
  const words = WORDS[gap.opening.id];
  if (!alphabet || !words) return;
  const { span: [from], opening: { top } } = gap;
  const face = 'caprasimo';
  const high = top - UPPER;
  const middleOf = (i: number) => from + POST / 2 + (i + 0.5) * wide;
  const most = wide - POST - 0.16;
  const lines = [
    { x: middleOf(1), y: high - 0.27, line: { text: words.large, face, height: 0.15, track: 0.12, most } },
    { x: middleOf(1), y: high - 0.41, line: { text: words.under, face, height: 0.1, track: 0.06, most: most * 0.92 } },
    { x: middleOf(0), y: high - 0.32, line: { text: words.beside[0], face, height: 0.07, track: 0.08, rise: 0.06, most: most * 0.84 } },
    { x: middleOf(2), y: high - 0.32, line: { text: words.beside[1], face, height: 0.07, track: 0.08, rise: 0.06, most: most * 0.84 } },
  ] as const;
  for (const { x, y, line } of lines) {
    const outer = facing(gap, PANE - 0.002, x, y);
    write(solid, alphabet, outer, { ...line, paint: GOLD, drop: { paint: UMBER, by: [0.09, -0.09] }, lift: 0.0012 });
    // The back: the same shapes in the same place, seen from the other side.
    write(solid, alphabet, { ...facing(gap, PANE + 0.001, x, y) }, { ...line, paint: BEHIND, isBack: true, isPlain: line.height < 0.12, lift: 0 });
    write(casters, alphabet, outer, { ...line, paint: GOLD, isPlain: true });
  }
}
