import { GLSL_PRINT } from '../../ink.ts';
import type { Rect } from '../../street/types.ts';
import { f1, GLSL_CLOTH, Plane, v3 } from '../plane.ts';
import { BRASS, BUTTER, DEEP, DUSK, FAR_INK, FOLD, GOLD, INK, mix, PINK, SATIN, SEA, SHEEN, SUNFLOWER, TOMATO } from './colors.ts';

/** From buttonhole to buttonhole. */
export const SPACING = 1008;
/** The buttonhole: its middle, half its length and half its height when it is wide open. */
export const HOLE = { x: 326, y: 300, w: 306, h: 164 } as const;
/** Height of the zip that closes the sky. */
export const ZIP = 44;

/**
 * The lining of a pocket, for a sky: satin in long folds, ticking stripes, a zip along the top that is never quite closed, and buttonholes,
 * sewn round with thick thread, through which one is looked at.
 */
const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uNoise;
uniform vec4 uCloth;  // pan, height of the zip, breath 0..1, pressed 0..1
uniform vec4 uLight;  // light in the zip 0..1, flash 0..1, heat 0..1, time
uniform vec4 uBox;    // the window: x, y, width, height
uniform vec4 uHole;   // half its height, swing of the folds
out vec4 finalColor;
${GLSL_PRINT}
${GLSL_CLOTH}
const float TAU = 6.28318;
void main() {
  vec4 n = texture(uNoise, grainAt(vP));
  float aa = max(fwidth(vP.x), 0.4) * 0.8;
  float full = uCloth.z, press = uCloth.w;
  float zip = uCloth.y;
  float x = vP.x + uCloth.x;
  float s = vP.y - zip;
  vec2 wob = texture(uNoise, vec2(x, vP.y) / 1008.0).gb - 0.5;

  // -- the buttonhole nearest to us: two arcs that meet in a corner
  float wx = mod(x - ${f1(HOLE.x)} + ${f1(SPACING / 2)}, ${f1(SPACING)}) - ${f1(SPACING / 2)};
  float wy = vP.y - ${f1(HOLE.y)};
  float hh = uHole.x;
  float R = (${f1(HOLE.w * HOLE.w)} + hh * hh) / (2.0 * hh);
  float hole = length(vec2(wx, abs(wy) + R - hh)) - R + wob.x * 5.0;

  // -- satin: long folds that hang from the zip and breathe
  float t = uLight.w;
  float bend = uHole.y * 60.0 * smoothstep(0.0, 700.0, s) + 9.0 * sin(s * 0.012 + x * 0.0124666);
  float u = (x + bend) * TAU / ${f1(SPACING)};
  float f = sin(u * 5.0 + 0.9 * sin(u * 2.0 + s * 0.0021) + 0.25 * sin(t * 0.7)) * 0.72 + 0.28 * sin(u * 11.0 + 1.7 * sin(u * 3.0) + s * 0.0016);
  f += 0.5 * press * sin(u * 23.0 + s * 0.004);
  // Pulled towards the ends of the holes.
  float pull = exp(-max(0.0, abs(wx) - ${f1(HOLE.w)}) / 120.0) * exp(-abs(wy) / 60.0) * step(${f1(HOLE.w)}, abs(wx));
  vec3 col = mix(${v3(SATIN)}, ${v3(FOLD)}, smoothstep(-0.2, 0.9, f));
  // Ticking: stripes that show how the cloth lies.
  float st = mod(x + bend + 10.0 * f, 42.0) - 21.0;
  col = mix(col, ${v3(mix(DEEP, INK, 0.25))}, 0.8 * smoothstep(7.0 + aa, 7.0 - aa, abs(st)));
  col = mix(col, ${v3(mix(SEA, INK, 0.1))}, 0.9 * smoothstep(1.8 + aa, 1.8 - aa, abs(st - 0.5)));
  float far = smoothstep(260.0, 700.0, vP.y);
  float sheen = smoothstep(0.35, 1.25, f + 0.10 * full) * (0.75 + 0.2 * full) + 0.5 * pull;
  col = mix(col, ${v3(SHEEN)}, 0.9 * halftone(vP, clamp(sheen * (1.0 - 0.4 * far), 0.0, 0.85)));
  float dark = smoothstep(0.1, 1.1, -f) * 0.75 + 0.4 * smoothstep(120.0, 0.0, s) + 0.35 * press * smoothstep(0.2, 0.9, -f);
  col = mix(col, ${v3(INK)}, halftone(vP + 3.7, clamp(dark, 0.0, 0.85)) * 0.8);
  // Creases, when somebody presses from outside.
  float cr = abs(fract(u * 9.0 / TAU * 2.0 + s * 0.0035 + wob.y) - 0.5);
  col = mix(col, ${v3(FAR_INK)}, smoothstep(0.07, 0.02, cr) * smoothstep(0.25, 0.9, press) * 0.7);
  col = mix(col, ${v3(DUSK)}, 0.62 * far);

  // -- light that falls out of the holes on the cloth
  float spill = exp(-max(0.0, hole - 60.0) / 110.0) * smoothstep(-0.6, 0.6, wy / 200.0 + 0.35);
  col = mix(col, ${v3(mix(SEA, PINK, 0.35))}, halftone(vP + 1.9, clamp(spill * 0.7 + 0.25 * uLight.y, 0.0, 0.8)) * 0.8);

  // -- the thread round the hole: thick, side by side, like lashes
  float ang = atan(wy * 1.5, wx) / TAU;
  float lash = abs(fract(ang * 54.0) - 0.5);
  float len = 50.0 + 13.0 * wob.y + 5.0 * sin(floor(ang * 54.0) * 2.4);
  float band = max(-hole, hole - len);
  float mv = fwidth(ang * 54.0);
  mv = mv > 0.4 ? 0.02 : mv;
  float thread = smoothstep(0.42 + mv, 0.42 - mv, lash);
  col = mix(col, ${v3(FAR_INK)}, smoothstep(7.0 + aa, 7.0 - aa, band));
  vec3 yarn = mix(${v3(SUNFLOWER)}, ${v3(GOLD)}, 0.0);
  yarn = mix(yarn, ${v3(mix(GOLD, INK, 0.35))}, halftone(vP, 0.75 * smoothstep(18.0, 50.0, hole) + 0.2));
  yarn = mix(yarn, cPaper, smoothstep(0.1, 0.05, abs(fract(ang * 54.0) - 0.36)) * step(hole, 34.0) * 0.8);
  col = mix(col, yarn, thread * smoothstep(aa, -aa, band));
  float rim = hole - 5.0;
  col = mix(col, ${v3(FAR_INK)}, line(rim, 9.0, aa));

  // -- the zip: two rows of teeth, and what comes between them
  float zy = vP.y - zip + 6.0 * sin(u * 2.0) + wob.y * 8.0;
  float gap = 3.0 + 15.0 * uLight.x * (0.7 + 0.5 * sin(u * 3.0 + 1.0));
  float tape = abs(zy) - 58.0;
  col = mix(col, ${v3(FAR_INK)}, smoothstep(5.0 + aa, 5.0 - aa, tape));
  vec3 cloth = mix(${v3(mix(TOMATO, INK, 0.36))}, ${v3(mix(TOMATO, INK, 0.62))}, halftone(vP, 0.6 * smoothstep(-20.0, 58.0, zy)));
  cloth = mix(cloth, ${v3(mix(PINK, INK, 0.2))}, stitch(x, abs(zy) - 46.0, 24.0, 14.0, 4.6, aa));
  col = mix(col, cloth, smoothstep(aa, -aa, tape));
  col = mix(col, mix(${v3(BUTTER)}, cPaper, 0.6), smoothstep(aa, -aa, abs(zy) - gap - 7.0));
  for (float k = -1.0; k < 2.0; k += 2.0) {
    float tx = mod(x + (k > 0.0 ? 18.0 : 0.0), 36.0) - 18.0;
    vec2 p = vec2(tx, zy - k * (gap + 13.0 - 4.0 * (1.0 - uLight.x)));
    float d = box(p, vec2(12.5, 15.0), 5.0);
    float root = box(p - vec2(0.0, k * 13.0), vec2(7.0, 9.0), 3.0);
    d = min(d, root);
    col = mix(col, ${v3(FAR_INK)}, smoothstep(4.4 + aa, 4.4 - aa, d));
    vec3 metal = mix(${v3(BRASS)}, ${v3(mix(BRASS, INK, 0.45))}, halftone(vP, 0.8 * smoothstep(-6.0, 12.0, p.x * 0.5 + p.y * 0.86)));
    metal = mix(metal, cPaper, smoothstep(aa, -aa, box(p + vec2(5.0, 6.0), vec2(4.0, 2.2), 2.0)));
    col = mix(col, metal, smoothstep(aa, -aa, d));
  }
  // Above it the other half of the pocket, in the dark.
  float above = -zy - 60.0;
  if (above > 0.0) {
    // Quilted there, in diamonds, with one long thread.
    vec2 q = vec2(x + wob.x * 14.0, above * 1.15);
    vec2 g = vec2(q.x + q.y, q.x - q.y) / 126.0;
    vec2 c = abs(fract(g) - 0.5);
    float e = (0.5 - max(c.x, c.y)) * 89.0;
    float along = c.x > c.y ? g.y : g.x;
    vec2 cc = fract(g) - 0.5;
    float lit = cc.x * 0.4 - cc.y;
    col = mix(mix(${v3(SATIN)}, ${v3(FOLD)}, 0.5), ${v3(INK)}, halftone(vP, clamp(0.2 + 0.9 * lit + 0.0008 * above, 0.0, 0.8)) * 0.7);
    col = mix(col, ${v3(SHEEN)}, halftone(vP + 3.7, clamp(-1.3 * lit - 0.12, 0.0, 0.6)) * 0.8);
    col = mix(col, ${v3(FAR_INK)}, smoothstep(5.0 + aa, 5.0 - aa, e));
    col = mix(col, ${v3(mix(GOLD, INK, 0.2))}, stitch(along * 126.0, e, 21.0, 12.0, 4.2, aa));
    col = mix(col, ${v3(INK)}, 0.5 * smoothstep(30.0, 0.0, above));
  }

  // -- heat
  vec2 m = min(vP - uBox.xy, uBox.xy + uBox.zw - vP) / vec2(620.0, 460.0);
  float hot = 1.0 - clamp(min(m.x, m.y), 0.0, 1.0);
  col = mix(col, ${v3(mix(TOMATO, INK, 0.2))}, halftone(vP, uLight.z * hot * hot * 0.75));
  col = mix(col, cPaper, 0.25 * uLight.y);
  n.a *= 0.5;
  float cover = smoothstep(-aa, aa, hole);
  finalColor = vec4(grain(col, n), 1.0) * cover;
}
`;

export class PocketLining extends Plane<'uCloth' | 'uLight' | 'uBox' | 'uHole'> {
  constructor() {
    super('pocket lining', FRAGMENT, { uCloth: 1, uLight: 1, uBox: 1, uHole: 1 });
  }
  update(seen: Rect, c: { pan: number; zip: number; full: number; press: number; glow: number; flash: number; heat: number; time: number; open: number; swing: number }): void {
    this.values.uCloth.set([c.pan - Math.floor(c.pan / SPACING) * SPACING, c.zip, c.full, c.press]);
    this.values.uLight.set([c.glow, c.flash, c.heat, c.time % 628.318]);
    this.values.uBox.set([seen.x, seen.y, seen.width, seen.height]);
    this.values.uHole.set([Math.max(6, HOLE.h * c.open), c.swing, 0, 0]);
    this.cover(seen);
  }
}
