/** The pipe that brings the warm water: along a wall above everything that hangs there, on brackets, and through the walls at both ends. */
import type { Side } from './house';
import type { MeshBuilder, Paint, Shade, Vec3 } from './mesh';
import { profile, pull } from './moulding';
import { PLASTER } from './measures';
import { courseOf } from './walls';

/** Height of its middle, and metres it stands away from the wall. */
export const PIPE = { y: 2.87, out: 0.062, radius: 0.0165 } as const;
const PAINT: Paint = { material: 'enamel_milk' };

const turned = (radius: number, sides: number, out = 0): [number, number][] =>
  Array.from({ length: sides + 1 }, (_, i) => [out + radius * Math.cos((i / sides) * 2 * Math.PI - Math.PI / 2), radius * Math.sin((i / sides) * 2 * Math.PI - Math.PI / 2)]);

export function buildPipe(mesh: MeshBuilder, side: Side, shade: Shade): void {
  const { span: [from, to] } = side;
  const course = courseOf(side);
  const at: Vec3 = [course.at[0], PIPE.y, course.at[2]];
  const line = { ...course, at };
  const soft: Shade = (...p) => shade(...p) * 1.05;
  const long = to - from;
  const cuts = Array.from({ length: Math.round(long) + 1 }, (_, i) => from + PLASTER - 0.004 + ((long - 2 * PLASTER + 0.008) * i) / Math.round(long));
  pull(mesh, profile(turned(PIPE.radius, 10, PIPE.out)), { course: line, cuts, paint: PAINT, shade: soft });
  // Collars where two lengths meet, and discs where it goes through the wall.
  for (const where of [from + 0.8, from + 0.8 + (long - 1.6) / 2, to - 0.8]) pull(mesh, profile(turned(PIPE.radius + 0.005, 10, PIPE.out)), { course: line, cuts: [where - 0.02, where + 0.02], paint: { material: 'enamel_milk' }, shade: soft, capped: true });
  for (const [where, way] of [[from + PLASTER, 1], [to - PLASTER, -1]] as const) {
    pull(mesh, profile(turned(0.04, 14, PIPE.out)), { course: line, cuts: [Math.min(where, where + way * 0.006), Math.max(where, where + way * 0.006)], paint: PAINT, shade: soft, capped: true });
  }
  const count = Math.max(2, Math.round(long / 1.5));
  for (let i = 0; i < count; i++) {
    const where = from + (long * (i + 0.5)) / count;
    pull(mesh, profile(turned(PIPE.radius + 0.0022, 10, PIPE.out)), { course: line, cuts: [where - 0.009, where + 0.009], paint: PAINT, shade: soft, capped: true });
    pull(mesh, profile([[PLASTER - 0.002, -0.006], [PIPE.out - PIPE.radius, -0.006], [PIPE.out - PIPE.radius, 0.006], [PLASTER - 0.002, 0.006]]), { course: line, cuts: [where - 0.006, where + 0.006], paint: PAINT, shade: soft, capped: true });
    pull(mesh, profile([[PLASTER - 0.002, -0.03], [PLASTER + 0.004, -0.03], [PLASTER + 0.004, 0.03], [PLASTER - 0.002, 0.03]]), { course: line, cuts: [where - 0.013, where + 0.013], paint: PAINT, shade: soft, capped: true });
  }
}
