import { GLSL_PRINT } from '../../ink.ts';
import type { Rect } from '../../street/types.ts';
import { f1, GLSL_CLOTH, Plane, v3 } from '../plane.ts';
import { BUTTER, CEILING, CREASE, HAZE, mix, PAPER, PLUM, SUNFLOWER, TOMATO, TURQUOISE, WALL } from './colors.ts';

/** From window to window, in units of the lining. Six tufts. */
export const SPACING = 1008;
/** The window: middle of the first one, half its size, its round corners. */
export const PANE = { x: 326, y: 312, w: 322, h: 194, r: 92 } as const;
/** Here the wall bends over and becomes the roof. */
export const COVE = 70;
/** How fast the roof comes towards us: it is one more time as large after so many units. */
const REACH = 430;
const TUFT = { w: SPACING / 6, h: 128 } as const;

/** How much nearer the lining is at this height: 1 on the wall, more on the roof. */
export const nearer = (y: number, cove = COVE): number => 1 + Math.max(0, cove - y) / REACH;

/**
 * The inside of the belly, for a sky: padded cloth with buttons, a roof that bends over us, rubber seams with the light of day
 * behind them, and holes where the windows are. What is behind the windows is drawn before it.
 */
const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uNoise;
uniform vec4 uCloth;  // pan, cove, how full the padding is 0..1, how hard it is pressed 0..1
uniform vec4 uLight;  // light in the seams 0..1, flash 0..1, heat 0..1, time
uniform vec4 uBox;    // the window: x, y, width, height
out vec4 finalColor;
${GLSL_PRINT}
${GLSL_CLOTH}
void main() {
  float up = max(0.0, uCloth.y - vP.y);
  float w = 1.0 + up / ${f1(REACH)};
  // Place on the cloth: x along the bus, s down the wall, or back over the roof.
  float x = (vP.x - 960.0) / w + 960.0 + uCloth.x;
  float s = vP.y > uCloth.y ? vP.y - uCloth.y : -${f1(REACH)} * (1.0 - 1.0 / w);
  vec4 n = texture(uNoise, grainAt(vP));
  vec2 wob = (texture(uNoise, vec2(x, s) / 620.0).gb - 0.5);
  float aa = max(fwidth(vP.x), 0.4) * 0.8;
  float full = uCloth.z, press = uCloth.w;

  // -- the window nearest to us
  float wx = mod(x - ${f1(PANE.x)} + ${f1(SPACING / 2)}, ${f1(SPACING)}) - ${f1(SPACING / 2)};
  float wy = vP.y - ${f1(PANE.y)};
  float pane = box(vec2(wx, wy) + wob * 7.0, vec2(${f1(PANE.w)}, ${f1(PANE.h)}) - 9.0 * press, ${f1(PANE.r)});

  // -- padding: diamonds with a button at every corner
  vec2 q = vec2(x, s) + wob * (10.0 + 16.0 * press);
  // Everything is drawn a little towards the windows and the seams, as if it were nailed there.
  vec2 g = vec2(q.x / ${f1(TUFT.w)} + q.y / ${f1(TUFT.h)}, q.x / ${f1(TUFT.w)} - q.y / ${f1(TUFT.h)});
  vec2 c = fract(g) - 0.5;
  vec2 off = vec2((c.x + c.y) * ${f1(TUFT.w / 2)}, (c.x - c.y) * ${f1(TUFT.h / 2)});
  vec2 k = g - floor(g + 0.5);
  vec2 knob = vec2((k.x + k.y) * ${f1(TUFT.w / 2)}, (k.x - k.y) * ${f1(TUFT.h / 2)});
  float rb = length(knob);
  float edge = min(0.5 - abs(c.x), 0.5 - abs(c.y)) * ${f1(1 / Math.hypot(1 / TUFT.w, 1 / TUFT.h))};
  float roof = smoothstep(0.0, 420.0, up);
  vec3 col = mix(${v3(WALL)}, ${v3(CEILING)}, 0.92 * roof);
  // Light from the upper left: each cushion has a dark lower right and a paper shine.
  float lit = dot(off, vec2(0.5, 0.866)) / 62.0;
  float tone = (0.30 + 0.26 * full + 0.22 * press) * smoothstep(0.05, 1.0, lit) + 0.42 * smoothstep(15.0 + 6.0 * full, 0.0, edge);
  vec2 sh = off + vec2(26.0, 26.0) * (0.92 + 0.10 * full);
  sh = mat2(0.86, 0.5, -0.5, 0.86) * sh;
  float shine = length(sh / vec2(12.0 + 13.0 * full, 5.0 + 7.0 * full)) - 1.0 + (n.r - 0.5) * 0.5;

  // -- seams: a strip of rubber between two windows, thread on both sides, day behind it
  float sx = mod(x - ${f1(PANE.x)}, ${f1(SPACING)}) - ${f1(SPACING / 2)} + wob.x * 12.0;
  float seam = abs(sx);
  float glow = uLight.x;
  tone += 0.35 * smoothstep(64.0, 22.0, seam) + 0.34 * smoothstep(74.0, 34.0, pane);
  // Wrinkles run away from the corners of the windows when the lining is pressed in.
  float ang = atan(wy, wx);
  float wr = abs(fract(ang * 5.2 + wob.y * 1.6) - 0.5);
  float crack = smoothstep(0.10, 0.02, wr) * smoothstep(40.0, 60.0, pane) * smoothstep(60.0 + 190.0 * press, 50.0, pane) * smoothstep(0.15, 0.6, press);
  // Haze: far down the wall is far away.
  float far = smoothstep(260.0, 620.0, vP.y);
  tone *= 1.0 - 0.5 * far;
  col = mix(col, ${v3(HAZE)}, 0.55 * far);
  col = mix(col, cPaper, smoothstep(0.12, -0.12, shine) * (0.80 - 0.35 * far));
  // Lamps in the roof throw rings of light over it; the day comes round the edges of the windows.
  float lx = mod(x - ${f1(PANE.x)}, ${f1(SPACING)}) - ${f1(SPACING / 2)};
  float lamp = length(vec2(lx, (s + 34.0) * 1.25)) / 300.0;
  float light = 0.55 * pow(max(0.0, 1.0 - lamp), 1.6) + 0.26 * smoothstep(110.0, 40.0, pane) * uLight.y;
  light += (0.12 + 0.5 * glow) * smoothstep(86.0 + 60.0 * glow, 10.0, seam);
  col = mix(overprint(col, 0.95 * halftone(vP, clamp(tone, 0.0, 0.9))), ${v3(BUTTER)}, halftone(vP + 3.7, clamp(light, 0.0, 0.8)) * 0.85);
  // Creases are thin on a cushion and deep at a button.
  float deep = 2.0 + 1.6 * full + 6.5 * exp(-max(0.0, rb - 12.0) / (11.0 + 7.0 * press)) + 1.6 * press;
  vec3 ink = mix(${v3(CREASE)}, ${v3(HAZE)}, 0.42 * far);
  col = mix(col, ink, line(edge, deep + (n.r - 0.5) * 1.4, aa / w * 1.2) * 0.92);
  col = mix(col, ink, crack * 0.85);

  // The buttons themselves.
  float ka = aa / w * 1.2;
  col = mix(col, ink, smoothstep(17.5 + ka, 17.5 - ka, rb));
  vec3 knobCol = mix(mix(${v3(TOMATO)}, ${v3(mix(TOMATO, SUNFLOWER, 0.35))}, 0.0), ${v3(HAZE)}, 0.45 * far);
  knobCol = mix(knobCol, overprint(knobCol, 0.9), halftone(vP, 0.7 * smoothstep(-6.0, 14.0, dot(knob, vec2(0.5, 0.866)))));
  col = mix(col, knobCol, smoothstep(13.4 + ka, 13.4 - ka, rb));
  col = mix(col, cPaper, smoothstep(3.8 + ka, 3.8 - ka, length((knob + vec2(4.5, 5.5)) * vec2(0.8, 1.2))));

  // Rubber over the seam.
  float rub = seam - 19.0;
  float ra = aa / w * 1.2;
  col = mix(col, ink, smoothstep(5.0 + ra, 5.0 - ra, rub));
  vec3 rubber = mix(${v3(TOMATO)}, ${v3(HAZE)}, 0.40 * far);
  rubber = mix(rubber, overprint(rubber, 0.95), halftone(vP, 0.75 * smoothstep(-4.0, 18.0, sx)));
  rubber = mix(rubber, cPaper, line(sx + 10.0, 3.6, ra) * 0.8);
  col = mix(col, rubber, smoothstep(ra, -ra, rub));
  // It is worn thin: one line of daylight, wider when the bus is full to the brim.
  float slit = abs(sx - 2.0) - (1.2 + 7.5 * glow) * (0.72 + 0.5 * wob.y + 0.3 * sin(s * 0.021 + uLight.w * 0.6));
  col = mix(col, mix(${v3(SUNFLOWER)}, cPaper, 0.35 + 0.5 * glow), smoothstep(ra, -ra, slit));
  for (float side = -1.0; side < 2.0; side += 2.0) {
    float d = sx - side * 36.0;
    col = mix(col, ink, stitch(s + side * 5.0 + 2.0, d + 1.0, 26.0, 18.0, 8.0, ra));
    col = mix(col, mix(${v3(PAPER)}, ${v3(HAZE)}, 0.4 * far), stitch(s + side * 5.0, d, 26.0, 15.0, 4.6, ra));
  }

  // -- the frame of the window: thread, tomato rubber, dark rubber, then nothing
  float run = abs(wx) > ${f1(PANE.w - 60)} ? wy : wx;
  col = mix(col, ink, stitch(run + 1.5, pane - 45.0, 26.0, 18.0, 8.0, aa));
  col = mix(col, cPaper, stitch(run, pane - 46.0, 26.0, 15.0, 4.6, aa));
  col = mix(col, ${v3(PLUM)}, smoothstep(33.0 + aa, 33.0 - aa, pane));
  vec3 band = ${v3(TOMATO)};
  band = mix(band, overprint(band, 0.95), halftone(vP, 0.6 * smoothstep(-0.3, 1.0, dot(vec2(wx, wy), vec2(0.5, 0.866)) / 260.0)));
  band = mix(band, cPaper, line(pane - 20.0, 4.0, aa) * step(dot(vec2(wx, wy), vec2(0.5, 0.866)), 40.0) * 0.85);
  col = mix(col, band, smoothstep(aa, -aa, abs(pane - 18.5) - 9.5));

  // -- over the windows: a frieze of turquoise teeth, the same that one sees from outside
  float top = s - (6.0 + wob.y * 4.0);
  float tooth = abs(fract(x / 42.0) - 0.5) * 2.0;
  float lip = 34.0 + 17.0 * tooth;
  float fr = max(-top, top - lip);
  col = mix(overprint(col, halftone(vP, 0.45) * step(0.0, top)), col, smoothstep(0.0, 14.0, fr));
  col = mix(col, ${v3(PLUM)}, smoothstep(5.0 + aa, 5.0 - aa, fr));
  vec3 teeth = mix(${v3(TURQUOISE)}, overprint(${v3(TURQUOISE)}, 0.95), halftone(vP, 0.5 * smoothstep(20.0, 46.0, top)));
  teeth = mix(teeth, cPaper, line(top - 13.0, 5.0, aa));
  col = mix(col, teeth, smoothstep(aa, -aa, fr));

  // -- heat comes in from the edges as dots, as it does under every sky of this game
  vec2 m = min(vP - uBox.xy, uBox.xy + uBox.zw - vP) / vec2(620.0, 460.0);
  float rim = 1.0 - clamp(min(m.x, m.y), 0.0, 1.0);
  col = mix(col, ${v3(mix(TOMATO, PLUM, 0.25))}, halftone(vP, uLight.z * rim * rim * 0.7));
  col = mix(col, cPaper, 0.35 * uLight.y);
  n.a *= 0.55;
  float cover = smoothstep(-aa, aa, pane);
  finalColor = vec4(grain(col, n), 1.0) * cover;
}
`;

export interface Cloth {
  /** Units of the lining that have gone by. */
  pan: number;
  cove: number;
  full: number;
  press: number;
  glow: number;
  flash: number;
  heat: number;
  time: number;
}

export class PlushLining extends Plane<'uCloth' | 'uLight' | 'uBox'> {
  constructor() {
    super('plush lining', FRAGMENT, { uCloth: 1, uLight: 1, uBox: 1 });
  }
  update(seen: Rect, c: Cloth): void {
    // One window on, everything looks the same.
    this.values.uCloth.set([c.pan - Math.floor(c.pan / SPACING) * SPACING, c.cove, c.full, c.press]);
    this.values.uLight.set([c.glow, c.flash, c.heat, c.time % 600]);
    this.values.uBox.set([seen.x, seen.y, seen.width, seen.height]);
    this.cover(seen);
  }
}
