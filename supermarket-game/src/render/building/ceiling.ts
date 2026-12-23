/** What is above a room: calm plaster with beams, open beams, a barrel of boards, or glass between iron bars. */
import { CEILING } from '../../data/index';
import type { RoomSpec } from '../../data/types';
import type { Span } from '../../shared/grid';
import type { Character } from './character';
import type { Shell } from './front';
import type { Paint, Shade, Vec3 } from './mesh';
import { profile, pull, type Course } from './moulding';

const RINGS = [0.05, 0.14, 0.32, 0.65, 1.2];
const PLASTER: Paint = { material: 'plaster_smooth' };
const OAK: Paint = { material: 'wood_beam' };
/** How far a vault comes down at its sides. */
const VAULT = 0.5;
/** Half the width of a beam, and how far it hangs down. Lamps hang in the cells beside it: nothing of theirs meets it. */
export const BEAM = { half: 0.1, deep: 0.19 } as const;

/** Where the beams run: along z, on lines between two cells. */
export function beamsOf({ x }: RoomSpec, { beams }: Character): number[] {
  return Array.from({ length: beams }, (_, i) => Math.round((x[0] + ((x[1] - x[0]) * (i + 1)) / (beams + 1)) * 2) / 2);
}

const beam = profile([
  [-BEAM.half, 0.01], [-BEAM.half, -BEAM.deep + 0.026], [-BEAM.half + 0.004, -BEAM.deep + 0.018], [-BEAM.half + 0.018, -BEAM.deep + 0.004], [-BEAM.half + 0.026, -BEAM.deep],
  [BEAM.half - 0.026, -BEAM.deep], [BEAM.half - 0.018, -BEAM.deep + 0.004], [BEAM.half - 0.004, -BEAM.deep + 0.018], [BEAM.half, -BEAM.deep + 0.026], [BEAM.half, 0.01],
]);
/** What a beam lies on at both ends. */
const corbel = profile([[-0.03, -0.17], [0.03, -0.166], [0.072, -0.156], [0.118, -0.128], [0.158, -0.09], [0.196, -0.064], [0.224, -0.052], [0.235, -0.046], [0.235, 0.004], [-0.03, 0.004]]);

export function buildCeiling(shell: Shell, spec: RoomSpec, character: Character, shade: Shade): void {
  const { solid, glass, casters } = shell;
  const { roof, x, z } = spec;
  const wide = ([from, to]: Span): Span => [from - 0.034, to + 0.034];
  if (roof === 'glass') {
    const bars = Math.round((x[1] - x[0]) / 1);
    for (let i = 0; i <= bars; i++) {
      const middle = x[0] + ((x[1] - x[0]) * i) / bars;
      const bar = { x: [middle - 0.03, middle + 0.03] as Span, y: [CEILING - 0.1, CEILING] as Span, z, paint: { material: 'wood_paint_milk' } as Paint };
      solid.bar(bar);
      casters.bar(bar);
    }
    glass.face({ axis: 1, sign: 1, at: CEILING - 0.02, x, z, paint: { material: 'glass_clear' } });
    return;
  }
  const boards: Paint = { material: 'wood_pine' };
  if (roof === 'vault') {
    // Boards on arches: a flat curve from wall to wall, which hides the upper corners of the room and stays above whatever hangs.
    const parts = 12;
    const arch = (i: number): [number, number] => {
      const turn = (i / parts - 0.5) * 2;
      return [x[0] + ((x[1] - x[0]) * i) / parts, CEILING - VAULT * turn * turn];
    };
    for (let i = 0; i < parts; i++) {
      const [a, b] = [arch(i), arch(i + 1)];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      solid.panel({ at: [a[0], a[1], z[1]], u: [0, 0, -1], v: [(b[0] - a[0]) / length, (b[1] - a[1]) / length, 0], size: [z[1] - z[0], length], paint: boards, rings: RINGS, shade: (_x, y) => 0.6 + 0.4 * ((y - CEILING + VAULT) / VAULT) });
    }
    return;
  }
  const beams = beamsOf(spec, character);
  const besideBeams: Shade = (px, _y, _pz) => beams.reduce((open, at) => {
    const away = Math.max(0, Math.abs(px - at) - BEAM.half);
    return open * (0.62 + 0.38 * (away / Math.hypot(away, 0.16)));
  }, 1);
  const cuts = beams.flatMap((at) => [-1, 1].flatMap((side) => [0, 0.05, 0.14, 0.34].map((way) => at + side * (BEAM.half + way))));
  solid.face({
    axis: 1, sign: -1, at: CEILING, x: wide(x), z: wide(z), grain: 0, paint: roof === 'beams' ? boards : PLASTER, rings: RINGS, cuts: { x: cuts },
    shade: (px, y, pz) => shade(px, y, pz) * besideBeams(px, y, pz),
  });
  for (const at of beams) buildBeam(shell, at, z, shade);
  if (roof !== 'beams') return;
  const count = Math.round((z[1] - z[0]) / 1.3);
  for (let i = 0; i < count; i++) {
    const middle = z[0] + ((z[1] - z[0]) * (i + 0.5)) / count;
    solid.bar({ x, y: [CEILING - 0.24, CEILING], z: [middle - 0.09, middle + 0.09], paint: OAK, bevel: 0.02, shade: (_x, y) => 0.6 + 0.4 * Math.min(1, (CEILING - y) / 0.2) });
  }
}

function buildBeam({ solid }: Shell, at: number, z: Span, shade: Shade): void {
  const along: Course = { at: [at, CEILING, 0], along: [0, 0, 1], out: [1, 0, 0], up: [0, 1, 0] };
  const cuts = [z[0] - 0.03, z[0] + 0.3, z[0] + 0.8, z[0] + 1.6, (z[0] + z[1]) / 2, z[1] - 1.6, z[1] - 0.8, z[1] - 0.3, z[1] + 0.03];
  const soft: Shade = (px, y, pz) => (0.55 + 0.45 * Math.min(1, (CEILING - y) / 0.15)) * Math.min(1, shade(px, CEILING - 1.2, pz) * 1.15);
  pull(solid, beam, { course: along, cuts, paint: OAK, shade: soft });
  for (const [wall, way] of [[z[0], 1], [z[1], -1]] as const) {
    const out: Vec3 = [0, 0, way];
    pull(solid, corbel, { course: { at: [at, CEILING - BEAM.deep, wall], along: [1, 0, 0], out, up: [0, 1, 0] }, cuts: [-0.07, 0.07], paint: OAK, shade: (_x, y) => 0.55 + 0.35 * Math.min(1, (CEILING - BEAM.deep - y) / 0.16), capped: true });
  }
}
