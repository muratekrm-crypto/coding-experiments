import { DOT_ANGLE, DOT_PITCH, GLSL_PRINT } from '../ink.ts';
import { INK } from '../palette.ts';
import { KERB, ROW_Y, WALK_TOP, wrap } from '../street/backdrop.ts';
import type { Rect } from '../street/types.ts';
import { f1, GLSL_CLOTH, Plane, v3 } from './plane.ts';

/** Our side of the road begins here. */
export const FAR_KERB = 1178;
export const MAX_SHADOWS = 14;
/** Every pattern of a floor must come round after this many units. */
export const FLOOR_PERIOD = 960;

/**
 * A street of cloth: a strip where the houses stand, a walk, an edge, a road, and in tall windows our own side of it. Heights are those
 * of the street outside. `paint` fills in `col`, `tone` (halftone), `ln` (ink), from x (place in the world), y, and the distances
 * `top`, `kerb`, `far` below the three lines; `fast` 0..1 = everything runs together.
 */
const fragment = (paint: string, helpers: string): string => /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uNoise;
uniform vec4 uMove;    // place in the world (wrapped), speed 0..1, offset of the dots (2)
uniform vec4 uGrain;   // offset of the grain in noise texels (2), wobble offset, lungs 0..1
uniform vec4 uShade[${MAX_SHADOWS}]; // x, y, rx, ry
out vec4 finalColor;
${GLSL_PRINT}
${GLSL_CLOTH}
${helpers}
void main() {
  float x = vP.x + uMove.x;
  float y = vP.y;
  vec4 n = texture(uNoise, grainAt(vP) + uGrain.xy);
  float wob = texture(uNoise, vec2(vP.x / 700.0 + uGrain.z, y / 900.0)).g - 0.5;
  float aa = max(fwidth(vP.y), 0.4) * 0.75;
  float fast = smoothstep(0.25, 0.8, uMove.y);
  float top = y - ${f1(WALK_TOP)} + wob * 3.0;
  float kerb = y - ${f1(KERB)} + wob * 3.0;
  float far = y - ${f1(FAR_KERB)} + wob * 3.0;
  vec3 ink = ${v3(INK)};
  vec3 col = ink;
  float tone = 0.0;
  float ln = 0.0;
${paint}
  ln = max(ln, line(top, 7.0 + (n.r - 0.5) * 2.5, aa));
  ln = max(ln, line(far, 8.0 + (n.r - 0.5) * 2.5, aa));
  float streak = texture(uNoise, vec2(vP.x / 2600.0 + uGrain.z * 0.27, y / 46.0)).b;
  tone += fast * 0.55 * smoothstep(0.62, 0.8, streak) * step(0.0, top);
  float dots = mix(halftone(vP + uMove.zw, tone), tone, fast * 0.85);
  col = mix(grain(col, n), overprint(col, 0.95), dots);
  float shade = 0.0;
  for (int i = 0; i < ${MAX_SHADOWS}; i++) {
    vec4 s = uShade[i];
    if (s.z <= 0.0) continue;
    shade = max(shade, 0.46 * smoothstep(1.0, 0.82, length((vP - s.xy) / s.zw)));
  }
  col = mix(col, ink, halftone(vP, shade));
  finalColor = vec4(mix(col, ink, ln), 1.0);
}
`;

export class ClothFloor extends Plane<'uMove' | 'uGrain' | 'uShade'> {
  constructor(name: string, paint: string, helpers = '') {
    super(name, fragment(paint, helpers), { uMove: 1, uGrain: 1, uShade: MAX_SHADOWS });
  }
  update(box: Rect, run: number, speed: number, lungs: number, shadows: readonly { x: number; y: number; rx: number; ry: number }[]): void {
    const [dx, dy] = wrapDots(run);
    this.values.uMove.set([wrap(run, FLOOR_PERIOD), speed, dx, dy]);
    this.values.uGrain.set([wrap(0.829 * run * 0.0052, 1), wrap(-0.559 * run * 0.0052, 1), wrap(run / 700, 100), lungs]);
    const s = this.values.uShade;
    s.fill(0);
    shadows.slice(0, MAX_SHADOWS).forEach((q, i) => s.set([q.x, q.y, q.rx, q.ry], i * 4));
    this.cover({ x: box.x, y: Math.max(box.y, ROW_Y), width: box.width, height: box.y + box.height - Math.max(box.y, ROW_Y) });
  }
}

/** The same place on the grid of dots as (run, 0), but near the origin, so that floats stay exact on long journeys. */
function wrapDots(run: number): [number, number] {
  const c = Math.cos(DOT_ANGLE);
  const s = Math.sin(DOT_ANGLE);
  const u = wrap((c * run) / DOT_PITCH, 1) * DOT_PITCH;
  const v = wrap((-s * run) / DOT_PITCH, 1) * DOT_PITCH;
  return [c * u - s * v, s * u + c * v];
}
