import { v3 } from '../plane.ts';
import { ClothFloor } from '../floor.ts';
import { BLUSH, BRASS, BUTTER, CORAL, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from './colors.ts';

const WALK = mix(PAPER, SUNFLOWER, 0.1);
const SEAT = mix(TURQUOISE, INK, 0.3);

/** Diamonds and hooks of a runner. Low in contrast: people stand on it. */
const HELPERS = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// (x, v): along the runner, and 0 at its upper edge .. 1 at the lower.
vec3 kilim(vec3 col, float x, float v, float k, float aa) {
  float d = abs(fract(x / 120.0) - 0.5) * 120.0;
  float m = abs(v - 0.5) * 84.0;
  float dia = d * 0.8 + m;
  col = mix(col, ${v3(mix(CORAL, PAPER, 0.35))}, k * smoothstep(aa, -aa, abs(dia - 24.0) - 3.4));
  col = mix(col, ${v3(mix(TURQUOISE, PAPER, 0.4))}, k * smoothstep(aa, -aa, dia - 11.0));
  float e = (60.0 - d) * 0.8 + m;
  col = mix(col, ${v3(mix(SUNFLOWER, PAPER, 0.2))}, k * smoothstep(aa, -aa, e - 13.0));
  // A border of teeth above and below.
  float t = abs(fract(x / 24.0) - 0.5) * 2.0;
  float b = 42.0 - m;
  col = mix(col, ${v3(mix(TOMATO, PAPER, 0.18))}, smoothstep(aa, -aa, b - 3.6 - 5.5 * t * k));
  return col;
}
`;

/** Bench tops and carpet: the walk is a runner with a fringe, the road is the cloth of bus seats, sewn with a white thread. */
const PAINT = /* glsl */ `
  if (top < 0.0) {
    // The rope along the edge of a bench.
    float r = (top + 14.0) / 14.0;
    float turn = abs(fract((x + top * 0.9) / 30.0) - 0.5);
    col = mix(${v3(TOMATO)}, ${v3(mix(TOMATO, SUNFLOWER, 0.5))}, smoothstep(0.24, 0.20, turn) * (1.0 - fast));
    tone = 0.75 * smoothstep(-0.2, 1.0, r);
  } else if (kerb < 0.0) {
    float skew = x + top * 0.46;
    col = kilim(${v3(WALK)}, skew, top / 78.0, 1.0 - fast, aa * 1.6);
    tone = 0.30 * smoothstep(24.0, 78.0, top);
  } else if (far < 0.0) {
    // The cloth of every bus seat in the world. Nobody has ever chosen it.
    col = ${v3(SEAT)};
    vec2 cell = vec2((x - kerb * 0.2) / 80.0, kerb / 56.0);
    vec2 id = vec2(mod(floor(cell.x), 12.0), floor(cell.y));
    vec2 p = (fract(cell) - 0.5) * vec2(80.0, 56.0);
    float h = hash(id), a = h * 6.283;
    p -= vec2(cos(a * 3.0), sin(a * 5.0)) * vec2(14.0, 8.0);
    p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
    float kind = fract(h * 7.31);
    float shape = kind < 0.4 ? abs(p.y - 7.0 * sin(p.x * 0.24)) - 3.6 + 9.0 * step(21.0, abs(p.x)) : kind < 0.7 ? max(abs(p.x) * 0.87 + p.y * 0.5, -p.y) - 7.0 : length(p) - 6.0;
    vec3 tint = fract(h * 13.7) < 0.36 ? ${v3(TOMATO)} : fract(h * 13.7) < 0.7 ? ${v3(SUNFLOWER)} : ${v3(PINK)};
    col = mix(col, mix(col, tint, 0.62), smoothstep(aa, -aa, shape) * (1.0 - fast));
    tone = 0.62 * smoothstep(60.0, 6.0, kerb) + 0.40 * smoothstep(-64.0, 0.0, far);
    // Lane marks: long stitches of white wool.
    float dash = mod(x + (y - 1080.0) * 0.5, 240.0) - 70.0;
    float band = y - 1081.0 + wob * 3.0;
    float wool = length(vec2(max(abs(dash) - 52.0, 0.0), band)) - 9.5 - (n.r - 0.5) * 2.0;
    float all_ = mix(smoothstep(aa, -aa, wool), 0.6 * smoothstep(aa, -aa, abs(band) - 9.5), fast);
    ln = max(ln, smoothstep(5.0 + aa, 5.0 - aa, wool) * (1.0 - fast));
    float pull = smoothstep(34.0, 6.0, length(vec2(max(abs(abs(dash) - 66.0) - 2.0, 0.0), band)));
    tone += 0.5 * pull * (1.0 - fast);
    vec3 yarn = mix(${v3(PAPER)}, ${v3(BLUSH)}, 0.8 * smoothstep(0.12, 0.05, abs(fract((dash + band * 1.6) / 17.0) - 0.5)));
    col = mix(col, yarn, all_);
    ln *= 1.0 - all_;
    tone *= 1.0 - all_ * 0.8;
    // The fringe of the runner hangs over the edge and never lies still.
    float sway = 3.0 * sin(x * 0.019635 + uGrain.w * 6.283) + 10.0 * uMove.y;
    float fx = x + kerb * 0.06 * sway;
    float id2 = floor(fx / 20.0);
    float len = 25.0 + 6.0 * sin(mod(id2, 12.0) * 2.4) - kerb;
    float str = max(abs(fract(fx / 20.0) - 0.5) * 20.0 - 6.2, -len);
    float str2 = length(vec2(abs(fract(fx / 20.0) - 0.5) * 20.0, max(0.0, 6.0 - len))) - 6.2;
    float hang = mix(max(str, str2), -len - 4.0, fast);
    ln = max(ln, smoothstep(3.6 + aa, 3.6 - aa, hang));
    float on = smoothstep(aa, -aa, hang);
    ln *= 1.0 - on;
    col = mix(col, mod(id2, 4.0) < 2.0 ? ${v3(BUTTER)} : ${v3(mix(CORAL, PAPER, 0.3))}, on);
    tone = mix(tone, 0.5 * smoothstep(0.0, 26.0, kerb), on);
  } else {
    // Our side: the next carpet, seen in tall windows only.
    float deep_ = far - 22.0;
    if (deep_ < 0.0) {
      col = ${v3(BRASS)};
      tone = 0.6 * smoothstep(-20.0, 0.0, deep_);
    } else {
      float row = floor(deep_ / 170.0);
      col = kilim(mod(row, 2.0) < 1.0 ? ${v3(WALK)} : ${v3(mix(PINK, PAPER, 0.45))}, (x + deep_ * 0.46) * 0.5 + row * 60.0, fract(deep_ / 170.0), 1.0 - fast, aa);
      tone = 0.08 + 0.7 * smoothstep(60.0, 900.0, deep_);
      ln = max(ln, line(mod(deep_ + 85.0, 170.0) - 85.0, 5.0, aa));
    }
  }
  ln = max(ln, line(kerb, 7.0 + (n.r - 0.5) * 2.5, aa));
`;

export const carpet = (): ClothFloor => new ClothFloor('carpet', PAINT, HELPERS);
