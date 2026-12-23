import { GLSL_PRINT } from '../../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import type { Rect } from '../../street/types.ts';
import { GLSL_CLOTH, Plane, v3 } from '../plane.ts';

/** Half the size of the far wall, as a part of the window. */
export const WALL = 0.47;

/**
 * A room of nothing but pattern. Four walls run towards us, in the back one there is an eye, and everything that has gone past us comes
 * again. Fits every window: it is as wide and as high as that is.
 */
const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uNoise;
uniform vec4 uRoom;  // middle x, y, half width, half height of the window
uniform vec4 uMove;  // half size of the far wall, way that has gone by, strain 0..1, turn of the eye
uniform vec4 uBeat;  // breath 0..1, flash 0..1, time, unused
out vec4 finalColor;
${GLSL_PRINT}
${GLSL_CLOTH}
float saw(float x) { return abs(fract(x) - 0.5) * 2.0; }
void main() {
  vec4 n = texture(uNoise, grainAt(vP));
  vec2 q = (vP - uRoom.xy) / uRoom.zw;
  q += (texture(uNoise, vP / 900.0).gb - 0.5) * (0.012 + 0.05 * uMove.z);
  float r = max(abs(q.x), abs(q.y));
  float px = 1.0 / min(uRoom.z, uRoom.w);
  vec3 col;
  float tone = 0.0, ln = 0.0;
  float B = uMove.x;
  if (r > B) {
    // Along the wall: 0 at the far end, growing towards us as things do.
    float z = B / r;
    float deep = (1.0 - z) * 7.0;
    float d = deep - uMove.y;
    bool flat_ = abs(q.y) > abs(q.x);
    float a = flat_ ? q.x / r : q.y / r;
    float aa = fwidth(z * 7.0) * 0.9 + 0.002;
    float ab = fwidth(a * 6.0) * 0.9 + 0.002;
    if (abs(fwidth(a)) > 0.4) ab = 0.02;
    if (flat_ && q.y > 0.0) {
      // Floor: harlequin.
      float u = a * 3.0 + d * 0.5, v = a * 3.0 - d * 0.5;
      float s = (saw(u) - 0.5) * (saw(v) - 0.5);
      float k = smoothstep(-0.02 - ab * 0.3, 0.02 + ab * 0.3, s);
      col = mix(${v3(TOMATO)}, ${v3(SUNFLOWER)}, k);
      ln = smoothstep(0.045 + ab * 0.3, 0.045, min(abs(saw(u) - 0.5), abs(saw(v) - 0.5)));
      tone = 0.18 + 0.4 * smoothstep(0.75, 1.0, z);
    } else if (flat_) {
      // Ceiling: stripes with a moon in every field.
      float s = smoothstep(0.5 - ab, 0.5 + ab, saw(a * 4.0 + 0.25));
      col = mix(${v3(TURQUOISE)}, ${v3(mix(TURQUOISE, INK, 0.5))}, s);
      vec2 c = vec2((fract(a * 4.0 + 0.5) - 0.5) / 1.0, (fract(d * 0.8) - 0.5) * 0.9);
      float m = length(c);
      col = mix(col, cPaper, smoothstep(0.26 + ab, 0.26 - ab, m));
      col = mix(col, ${v3(TURQUOISE)}, smoothstep(0.18 + ab, 0.18 - ab, m));
      col = mix(col, ${v3(INK)}, smoothstep(0.09 + ab, 0.09 - ab, m));
      ln = smoothstep(0.03 + ab, 0.03, abs(m - 0.275));
      tone = 0.2 + 0.35 * smoothstep(0.7, 1.0, z);
    } else {
      // Sides: arrows that all point at the one in the middle.
      float w = d * 1.6 + abs(fract(a * 2.0 + 0.5) - 0.5) * 1.7 * 1.0;
      float s = fract(w);
      float k1 = smoothstep(0.0, aa, s) * smoothstep(0.34 + aa, 0.34, s);
      float k2 = smoothstep(0.5, 0.5 + aa, s) * smoothstep(0.66 + aa, 0.66, s);
      col = mix(${v3(PINK)}, cPaper, k1);
      col = mix(col, ${v3(mix(PINK, TOMATO, 0.55))}, k2);
      ln = max(smoothstep(0.03 + aa, 0.03, abs(s - 0.34)), smoothstep(0.03 + aa, 0.03, min(s, 1.0 - s)));
      tone = (q.x > 0.0 ? 0.34 : 0.1) + 0.35 * smoothstep(0.7, 1.0, z);
    }
    // The four edges.
    ln = max(ln, smoothstep(0.012 + 3.0 * px, 0.012, abs(abs(q.x) - abs(q.y)) / r));
    ln = max(ln, smoothstep(0.012, 0.012 - 2.0 * px, r - B));
  } else {
    // The far wall looks back.
    vec2 e = q / B;
    float asp = uRoom.z / uRoom.w;
    e.x *= asp;
    float m = length(e - vec2(0.0, 0.10)) * (1.0 + 0.03 * uBeat.x);
    float ang = atan(e.y - 0.10, e.x) / 6.28318;
    float aa = fwidth(e.y) * 1.2;
    float ray = saw(ang * 18.0 + uMove.w);
    col = mix(${v3(SUNFLOWER)}, ${v3(mix(SUNFLOWER, PAPER, 0.5))}, smoothstep(0.48, 0.52, ray));
    float petal = 0.93 + 0.07 * (1.0 - abs(sin(ang * 6.28318 * 12.0)));
    ln = line(m - petal, 0.030, aa);
    col = mix(col, ${v3(TURQUOISE)}, smoothstep(petal + aa, petal - aa, m));
    col = mix(col, cPaper, smoothstep(0.80 + aa, 0.80 - aa, m));
    ln = max(ln, line(m - 0.80, 0.018, aa));
    float bead = saw(ang * 30.0 - uMove.w * 2.0);
    col = mix(col, ${v3(TOMATO)}, smoothstep(0.034 + aa, 0.034 - aa, length(vec2((1.0 - bead) * 0.075, m - 0.72))));
    col = mix(col, ${v3(mix(TURQUOISE, PAPER, 0.36))}, smoothstep(0.64 + aa, 0.64 - aa, m));
    ln = max(ln, line(m - 0.64, 0.018, aa));
    tone = m > 0.96 ? 0.30 * smoothstep(0.96, 2.0, m) : 0.32 * smoothstep(0.3, 0.64, m) * step(m, 0.64) + 0.3 * smoothstep(0.80, 0.96, m) * step(0.80, m);
  }
  tone += 0.3 * uMove.z;
  col = mix(grain(col, n), overprint(col, 0.95), halftone(vP, clamp(tone, 0.0, 0.85)));
  col = mix(col, ${v3(INK)}, clamp(ln, 0.0, 1.0));
  // The corners of the room are dark: everything points to the middle.
  float dark = smoothstep(0.9, 1.7, length(q));
  col = mix(col, ${v3(INK)}, halftone(vP + 3.1, dark * 0.8));
  col = mix(col, cPaper, 0.6 * uBeat.y);
  finalColor = vec4(col, 1.0);
}
`;

export class PatternRoom extends Plane<'uRoom' | 'uMove' | 'uBeat'> {
  constructor() {
    super('room of pattern', FRAGMENT, { uRoom: 1, uMove: 1, uBeat: 1 });
  }
  /** (x, y) = the point to which everything runs. */
  update(box: Rect, o: { x: number; y: number; wall: number; way: number; strain: number; turn: number; breath: number; flash: number; time: number }): void {
    this.values.uRoom.set([o.x, o.y, box.width / 2, box.height / 2]);
    // Everything comes round after 20: a multiple of all patterns.
    this.values.uMove.set([o.wall, ((o.way % 20) + 20) % 20, o.strain, ((o.turn % 1) + 1) % 1]);
    this.values.uBeat.set([o.breath, o.flash, o.time % 600, 0]);
    this.cover(box);
  }
}
