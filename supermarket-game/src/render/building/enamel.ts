/** Two enamel signs on the broad post beside the door: what Dot has always sold, and when. */
import { ShapeUtils, Vector2 } from 'three';
import { write, type Surface } from '../writing/onsurface';
import type { Alphabet, FaceName } from '../writing/alphabet';
import { cross, type MeshBuilder, type Paint, type Shade } from './mesh';
import { buildPlate, buildRing, on } from './plates';

const PAPER: Paint = { material: 'enamel_paper' };
const GOLD: Paint = { material: 'enamel_mustard' };
const DEEP: Paint = { material: 'enamel_bottle' };
const RED: Paint = { material: 'enamel_tomato' };
const RUST: Paint = { material: 'iron_old', ink: 'clay' };
const SCREWS: Paint = { material: 'iron_old' };
const THICK = 0.006;

type Dots = readonly (readonly [x: number, y: number])[];

/** A flat shape on a surface, its points counter-clockwise. */
function lay(mesh: MeshBuilder, surface: Surface, points: Dots, high: number, paint: Paint, shade: Shade): void {
  const front = cross(surface.along, surface.up);
  const numbers = points.map(([x, y]) => {
    const at = on(surface, x, y, high);
    return mesh.vertex(at, front, shade(...at), [x, y], paint);
  });
  for (const [a, b, c] of ShapeUtils.triangulateShape(points.map(([x, y]) => new Vector2(x, y)), []) as [number, number, number][]) {
    mesh.triangle(numbers[a] as number, numbers[b] as number, numbers[c] as number);
  }
}

const arc = (x: number, y: number, a: number, b: number, from: number, to: number, count: number): [number, number][] =>
  Array.from({ length: count + 1 }, (_, i) => {
    const turn = (from + ((to - from) * i) / count) * Math.PI;
    return [x + a * Math.cos(turn), y + b * Math.sin(turn)];
  });

/** A band that follows a line, thin at both ends. */
function ribbon(line: Dots, wide: number): Dots {
  const sides = line.map(([x, y], i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]] as [readonly [number, number], readonly [number, number]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const half = (wide * (0.25 + 0.75 * Math.sin((Math.PI * i) / (line.length - 1)))) / Math.hypot(dx, dy) / 2;
    return [[x + dy * half, y - dx * half], [x - dy * half, y + dx * half]] as const;
  });
  return [...sides.map(([right]) => right), ...sides.map(([, left]) => left).toReversed()];
}

function cup(mesh: MeshBuilder, surface: Surface, shade: Shade): void {
  const [z, over] = [THICK + 0.0008, THICK + 0.0014];
  lay(mesh, surface, arc(0, -0.092, 0.118, 0.016, 0, 2, 22), z, PAPER, shade);
  lay(mesh, surface, [...arc(0.074, -0.018, 0.047, 0.042, -0.62, 0.62, 12), ...arc(0.074, -0.018, 0.028, 0.024, -0.55, 0.55, 12).toReversed()], z, PAPER, shade);
  lay(mesh, surface, arc(0, 0.026, 0.088, 0.112, -1, 0, 18), over, PAPER, shade);
  // Tea in it, a line around it, and what rises from it.
  lay(mesh, surface, arc(0, 0.026, 0.088, 0.013, 0, 2, 20), over + 0.0005, DEEP, shade);
  lay(mesh, surface, arc(0, 0.0245, 0.079, 0.0085, 0, 2, 18), over + 0.001, { material: 'enamel_coral', ink: 'clay' }, shade);
  for (const [x, tall] of [[-0.036, 0.075], [0.002, 0.1], [0.04, 0.07]] as const) {
    lay(mesh, surface, ribbon(Array.from({ length: 11 }, (_, i) => [x + 0.011 * Math.sin((i / 10) * 2 * Math.PI), 0.052 + (tall * i) / 10]), 0.0085), z, PAPER, shade);
  }
}

export function buildEnamelSigns(mesh: MeshBuilder, alphabet: Alphabet | null | undefined, middle: number, [low, high]: readonly [number, number], z: number, shade: Shade): void {
  const surface = (y: number): Surface => ({ at: [middle, y, z], along: [1, 0, 0], up: [0, 1, 0] });
  const words = (centre: Surface, y: number, text: string, face: FaceName, height: number, paint: Paint, most: number) => {
    if (alphabet) write(mesh, alphabet, { ...centre, at: on(centre, 0, y, THICK) }, { text, face, height, most, paint, shade });
  };
  const tea = surface(high - 0.4);
  buildPlate(mesh, tea, { size: [0.44, 0.62], round: 0.024, thick: THICK, paint: GOLD, line: { paint: DEEP, inset: 0.014, wide: 0.012 }, screws: SCREWS, shade });
  words(tea, 0.19, 'Fennimore', 'caprasimo', 0.062, DEEP, 0.36);
  cup(mesh, { ...tea, at: on(tea, 0, -0.005, 0) }, shade);
  words(tea, -0.175, 'DO NOT SPEAK', 'grotesk', 0.03, DEEP, 0.34);
  words(tea, -0.222, 'before the second cup', 'grotesk', 0.023, DEEP, 0.34);
  // Where a ladder once hit it, the enamel has come off to the iron.
  lay(mesh, { ...tea, at: on(tea, -0.196, 0.262, 0) }, [[-0.024, -0.014], [-0.012, -0.03], [0.004, -0.018], [0.02, 0.004], [0.014, 0.02], [-0.004, 0.03], [-0.022, 0.024]], THICK + 0.0012, DEEP, shade);
  lay(mesh, { ...tea, at: on(tea, -0.198, 0.264, 0) }, [[-0.018, -0.01], [-0.009, -0.021], [0.004, -0.011], [0.013, 0.004], [0.008, 0.016], [-0.005, 0.024], [-0.018, 0.018]], THICK + 0.0017, RUST, shade);

  const hours = surface(low + 0.27);
  buildPlate(mesh, hours, { size: [0.36, 0.3], round: 0.018, thick: THICK, paint: PAPER, line: { paint: RED, inset: 0.011, wide: 0.006 }, screws: SCREWS, shade });
  words(hours, 0.064, 'Open', 'caprasimo', 0.044, RED, 0.3);
  words(hours, 0.014, 'Weekdays 8–19', 'grotesk', 0.023, { material: 'enamel_navy' }, 0.29);
  words(hours, -0.03, 'Sundays 9–13', 'grotesk', 0.023, { material: 'enamel_navy' }, 0.29);
  buildRing(mesh, { ...hours, at: on(hours, 0, -0.056, 0) }, [0.16, 0.003], 0, 0.0014, THICK + 0.0008, RED, shade);
  words(hours, -0.098, 'in a storm, knock twice', 'grotesk', 0.0165, RED, 0.28);
}
