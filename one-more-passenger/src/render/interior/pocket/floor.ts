import { ClothFloor } from '../floor.ts';
import { v3 } from '../plane.ts';
import { BRASS, BUTTER, DEEP, GOLD, ICE, INK, MINT, mix, PAPER, PLUM, SEA, SUNFLOWER, TOMATO } from './colors.ts';

const RIBBON = mix(MINT, PAPER, 0.32);
const TAPE = mix(SUNFLOWER, PAPER, 0.26);

/** The street of a pocket: a silk ribbon to walk on, a cord for a kerb, and a tape measure for a road. Its numbers are drawn by `life`. */
const PAINT = /* glsl */ `
  if (top < 0.0) {
    // The hem: a zigzag of thread on plum.
    col = ${v3(PLUM)};
    float z = abs(fract(x / 24.0) - 0.5) * 2.0;
    float zig = abs(top + 14.0 - (z - 0.5) * 17.0);
    col = mix(col, ${v3(mix(GOLD, PAPER, 0.2))}, smoothstep(3.4 + aa, 3.4 - aa, zig) * (1.0 - fast));
    tone = 0.6 * smoothstep(-26.0, 0.0, top);
  } else if (kerb < 0.0) {
    float skew = x + top * 0.46;
    col = ${v3(RIBBON)};
    // Ribs of the silk, and a line of little loops on both edges.
    float rib = abs(fract(skew / 12.0) - 0.5);
    col = mix(col, ${v3(mix(MINT, PAPER, 0.1))}, smoothstep(0.16, 0.10, rib) * (1.0 - fast) * 0.75);
    float m = min(top - 7.0, 66.0 - top);
    vec2 loop = vec2((fract(skew / 32.0) - 0.5) * 32.0, m);
    col = mix(col, ${v3(mix(SEA, PAPER, 0.1))}, smoothstep(aa * 1.6, -aa * 1.6, abs(length(loop) - 8.0) - 1.9) * (1.0 - fast) + fast * 0.3 * step(m, 9.0));
    tone = 0.28 * smoothstep(20.0, 78.0, top);
  } else if (far < 0.0) {
    if (kerb < 30.0) {
      // A cord of two colours.
      float r = kerb / 30.0;
      float turn = fract((x + kerb * 1.1) / 40.0);
      col = turn < 0.5 ? ${v3(TOMATO)} : ${v3(BUTTER)};
      col = mix(col, turn < 0.5 ? ${v3(TOMATO)} : ${v3(BUTTER)}, 1.0 - fast);
      col = mix(col, ${v3(mix(TOMATO, BUTTER, 0.4))}, fast);
      tone = 0.8 * smoothstep(0.35, 1.0, r);
      float gap = min(turn, abs(turn - 0.5)) * 40.0;
      gap = min(gap, (1.0 - turn) * 40.0);
      ln = max(ln, smoothstep(2.2 + aa, 2.2 - aa, gap) * (1.0 - fast));
      ln = max(ln, line(kerb - 30.0, 7.0, aa));
    } else {
      float d = kerb - 30.0;
      col = ${v3(TAPE)};
      tone = 0.55 * smoothstep(34.0, 0.0, d) + 0.35 * smoothstep(-60.0, 0.0, far);
      // Ten short lines to every number. They hang from both edges.
      float tx = abs(fract(x / 24.0 + 0.5) - 0.5) * 24.0;
      float k = mod(floor(x / 24.0 + 0.5), 10.0);
      float len = k < 0.5 ? 46.0 : abs(k - 5.0) < 0.5 ? 36.0 : 22.0;
      float tick = smoothstep(2.4 + aa, 2.4 - aa, tx) * (1.0 - fast);
      float fromEdge = min(d, -far);
      ln = max(ln, tick * smoothstep(len + aa, len - aa, fromEdge));
      col = mix(col, ${v3(mix(GOLD, INK, 0.2))}, fast * 0.5 * step(fromEdge, 24.0));
      // The metal end of the tape is far behind us, but its red line runs along.
      col = mix(col, ${v3(TOMATO)}, smoothstep(aa, -aa, abs(far + 62.0) - 2.6));
    }
  } else {
    float deep_ = far - 20.0;
    if (deep_ < 0.0) {
      col = ${v3(BRASS)};
      tone = 0.6 * smoothstep(-20.0, 0.0, deep_);
    } else {
      float r = mod(deep_, 130.0);
      col = mod(floor(deep_ / 130.0), 2.0) < 1.0 ? ${v3(mix(DEEP, SEA, 0.5))} : ${v3(PLUM)};
      float st = abs(fract((x * 0.5 + deep_ * 0.24) / 24.0) - 0.5) * 24.0;
      col = mix(col, ${v3(ICE)}, 0.6 * smoothstep(aa, -aa, length(vec2(max(st - 5.0, 0.0), r - 65.0)) - 2.6) * (1.0 - fast));
      tone = 0.1 + 0.7 * smoothstep(60.0, 900.0, deep_);
      ln = max(ln, line(r - 4.0, 5.0, aa));
    }
  }
  ln = max(ln, line(kerb, 7.0 + (n.r - 0.5) * 2.5, aa));
`;

export const tape = (): ClothFloor => new ClothFloor('tape', PAINT);
