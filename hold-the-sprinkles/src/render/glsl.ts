// Shared GLSL (ES 3.00) chunks. Every material in the game is a RawShaderMaterial
// assembled from these, so lighting, fog and the output transform agree
// everywhere, and the slot hash matches src/sim/geom.ts bit for bit.

import { DU, DV, GU, GV, R_MAJOR, R_TUBE, SLOT_JITTER, SLOT_SALT, V_MAX } from '../sim/geom.ts';
import { linearRgb } from './build.ts';
import { AMBIENT_W, COVE, FILL_BASE, FILL_W, KEY_WRAP, LAMP_GAIN, LAMP_ROWS, NEON_W, STRIPS, WASH, WINDOW_GAIN } from './rig.ts';

const f = (x: number): string => {
  const s = String(x);
  return /[.e]/.test(s) ? s : s + '.0';
};

export const HEADER = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
`;

export const TORUS = /* glsl */ `
const float R_MAJOR = ${f(R_MAJOR)};
const float R_TUBE = ${f(R_TUBE)};
const float V_MAX = ${f(V_MAX)};
const float GU = ${f(GU)};
const float GV = ${f(GV)};
const float DU = ${f(DU)};
const float DV = ${f(DV)};
const float CELL_H = ${f(R_TUBE * DV)};
const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;

vec3 torusPos(float u, float v, float h) {
  float sv = sin(v);
  float ring = R_MAJOR + (R_TUBE + h) * sv;
  return vec3(ring * cos(u), (R_TUBE + h) * cos(v), ring * sin(u));
}
vec3 torusNormal(float u, float v) {
  float sv = sin(v);
  return vec3(sv * cos(u), cos(v), sv * sin(u));
}
// Tangent along +u, tangent along +v.
vec3 torusTu(float u) { return vec3(-sin(u), 0.0, cos(u)); }
vec3 torusTv(float u, float v) { float cv = cos(v); return vec3(cv * cos(u), -sin(v), cv * sin(u)); }
`;

export const HASH = /* glsl */ `
uint hash32(uint x) {
  x = (x ^ (x >> 16u)) * 0x7feb352du;
  x = (x ^ (x >> 15u)) * 0x846ca68bu;
  return x ^ (x >> 16u);
}
uint slotHash(uint cell, uint slot) {
  return hash32(((cell << 4u) | slot) ^ ${SLOT_SALT >>> 0}u);
}
// Position of a slot inside its cell, in cell units [0,1).
vec2 slotPos(uint slot, uint h) {
  float jx = (float(h & 255u) / 255.0 - 0.5) * ${f(2 * SLOT_JITTER)};
  float jy = (float((h >> 8u) & 255u) / 255.0 - 0.5) * ${f(2 * SLOT_JITTER)};
  return vec2(float(slot & 3u) + 0.5 + jx, float(slot >> 2u) + 0.5 + jy) * 0.25;
}
float slotRot(uint h) { return float((h >> 16u) & 255u) * (6.283185307179586 / 256.0); }
uint slotRoll(uint h) { return h >> 24u; }
uint popcount16(uint x) {
  x = x - ((x >> 1u) & 0x5555u);
  x = (x & 0x3333u) + ((x >> 2u) & 0x3333u);
  x = (x + (x >> 4u)) & 0x0f0fu;
  return (x + (x >> 8u)) & 0x1fu;
}
float hash1(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));
  return float(hash32(q.x * 0x9e3779b1u ^ (q.y + 0x7f4a7c15u)) >> 8u) / 16777216.0;
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash1(i);
  float b = hash1(i + vec2(1.0, 0.0));
  float c = hash1(i + vec2(0.0, 1.0));
  float d = hash1(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// Value noise with quintic easing and its exact gradient: (value, d/dx, d/dy).
// Slopes taken from the gradient are continuous, so a glossy surface bent by
// them shows no lattice.
vec3 vnoiseD(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 dw = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = hash1(i);
  float b = hash1(i + vec2(1.0, 0.0));
  float c = hash1(i + vec2(0.0, 1.0));
  float d = hash1(i + vec2(1.0, 1.0));
  float k1 = b - a;
  float k2 = c - a;
  float k4 = a - b - c + d;
  return vec3(a + k1 * w.x + k2 * w.y + k4 * w.x * w.y, dw * vec2(k1 + k4 * w.y, k2 + k4 * w.x));
}
`;

/**
 * The Fan Remote's swath (renderer.ts, gustFootprint), drawn on the glaze
 * (donut.ts) and on the pieces lying in it (field.ts). Needs TORUS.
 */
export const GUST = /* glsl */ `
uniform vec4 uGust;      // where it touches down (cell x, cell y), half width, length (metres)
uniform vec4 uGustDir;   // its heading (cos, sin in metres along u, v), strength (0: not drawn), share of its length washed in
uniform vec4 uGustK;     // the front of a gust on its way, metres from where it touched down (-1: none on its way)

// Metres along the swath from where it touches down, and across it, for a point in cell coordinates.
vec2 gustFrame(vec2 cc) {
  float du = cc.x - uGust.x;
  du -= GU * round(du / GU);
  float vm = -V_MAX + 0.5 * (cc.y + uGust.y) * DV;
  vec2 d = vec2(du * (R_MAJOR + R_TUBE * sin(vm)) * DU, (cc.y - uGust.y) * CELL_H);
  vec2 f = uGustDir.xy;
  return vec2(dot(d, f), f.x * d.y - f.y * d.x);
}
`;

/**
 * The output transform: exposure, the tone curve, the brightness setting and
 * sRGB. Low draws straight to the screen and does this in every material's
 * finalize(); the other presets draw linear light into a target and do it once,
 * in the post pass's composite (post.ts), with the same curve.
 */
export const OUTPUT = /* glsl */ `
// The tone curve: filmic, with a toe and a shoulder, and the hue kept.
//   - Toe: below TOE each channel bends down smoothly (slope 1 where it meets the straight part), so the
//     shade under a sprinkle and the gaps between pieces have depth instead of a grey lift.
//   - Straight part: colours up to the shoulder come out as they went in, so a glaze lit by plain light
//     shows the palette's own colour.
//   - Shoulder (Khronos PBR Neutral): the brightest channel rolls off toward white and the colour with it
//     desaturates a little, as film does; candy stays candy until it is a highlight.
const float TOE = 0.1;
vec3 toneMap(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 t = min(c / TOE, vec3(1.0));
  c = mix(TOE * (0.5 * t + 0.5 * t * t * (2.0 - t)), c, step(vec3(TOE), c));
  const float start = 0.8;
  const float desaturation = 0.15;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < start) return c;
  float d = 1.0 - start;
  float newPeak = 1.0 - d * d / (peak + d - start);
  c *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(c, vec3(newPeak), g);
}

vec3 linearToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}

// Linear light in, what goes on the screen out.
vec3 displayColour(vec3 hdr, float exposure, float brightness) {
  return linearToSrgb(toneMap(hdr * exposure) * brightness);
}
`;

const v3 = (a: readonly number[]): string => `vec3(${f(a[0])}, ${f(a[1])}, ${f(a[2])})`;

/**
 * Lighting, environment, fog and the output transform. The light rig is the
 * diner (rig.ts): a warm key from the pendant lamps, a cool fill from the
 * window, the room's soft light from every side and a little bounce from the
 * counter, so that no side of the donut is ever dark. The environment the glaze
 * and the candy reflect is the same room, made of gradients and emissive
 * shapes: the row of pendant lamps, the window with its neon sign, the booths
 * along the wall and the counter below. The backdrop (backdrop.ts) draws the
 * room from the same functions, so what is reflected is what is there.
 */
export const LIGHTING = /* glsl */ `
${OUTPUT}
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uKeyDir;
uniform vec3 uKeyCol;
uniform vec3 uFillDir;
uniform vec3 uFillCol;
uniform vec3 uSkyCol;      // the room's light from above; its walls give a little less from the sides
uniform vec3 uGroundCol;   // the counter's light from below
uniform vec3 uWindowCol;   // the street through the window (time of day)
uniform vec3 uRoomTint;    // the light on the room's walls and booths (time of day)
uniform vec3 uFogCol;
uniform float uFogDensity;
uniform float uExposure;
uniform float uBrightness;
uniform float uPost;       // 1 while drawing linear light into the post pass's target (post.ts)
uniform float uHalo;       // the glow round the lamps and the neon: the bloom setting (0..1.5)
uniform float uFullRoom;   // 1: the whole room in reflections; 0 (Low): its cheap outline (envColor)
uniform vec3 uNeon;
uniform vec4 uShade;    // a soft round shadow from something falling onto the glaze: world centre, radius in metres
uniform float uShadeK;  // how dark at its middle (0: none)
uniform vec4 uSpot;     // the light narrowed to a spotlight on the last sprinkle: world centre, radius in metres
uniform float uSpotK;   // how far it has narrowed (0: not at all)
uniform vec3 uSpotLevels; // at full narrowing: light outside the circle, on the room beyond the donut, inside the circle

const float KEY_WRAP = ${f(KEY_WRAP)};
const float FILL_BASE = ${f(FILL_BASE)};
const float FILL_W = ${f(FILL_W)};
const float AMBIENT_W = ${f(AMBIENT_W)};
const float NEON_W = ${f(NEON_W)};
const vec3 ROW_ALONG = ${v3(LAMP_ROWS.along)};
const vec3 ROW_OUT = ${v3(LAMP_ROWS.out)};
const int ROW_N = ${LAMP_ROWS.rows.length};
const vec3 ROW[${LAMP_ROWS.rows.length}] = vec3[${LAMP_ROWS.rows.length}](${LAMP_ROWS.rows.map((r) => `vec3(${f(r.off)}, ${f(r.radius)}, ${f(r.k)})`).join(', ')});
const float LAMP_SPACING = ${f(LAMP_ROWS.spacing)};
// the first row's middle lamp, straight along the key: its angular radius
const float KEY_LAMP_R = ${f(LAMP_ROWS.rows[0].radius / Math.hypot(LAMP_ROWS.rows[0].off, 1))};
const float LAMP_REACH = ${f(LAMP_ROWS.reach)};
const float LAMP_GAIN = ${f(LAMP_GAIN)};
const float STRIP_H = ${f(STRIPS.height)};
const float STRIP_GAP = ${f(STRIPS.gap)};
const float STRIP_W = ${f(STRIPS.width)};
const float STRIP_GAIN = ${f(STRIPS.gain)};
const float STRIP_SEEN = ${f(STRIPS.seen)};
const float STRIP_LOW = ${f(STRIPS.low)};
const float COVE_AT = ${f(COVE.at)};
const float COVE_W = ${f(COVE.width)};
const float COVE_GAIN = ${f(COVE.gain)};
const float COVE_SEEN = ${f(COVE.seen)};
const float WASH_N = ${f(WASH.pools)};
const float WASH_GAIN = ${f(WASH.gain)};
const float WINDOW_GAIN = ${f(WINDOW_GAIN)};
const vec3 C_LAMP = ${v3(linearRgb('#FFE3AE'))};
const vec3 C_NEON_AQUA = ${v3(linearRgb('#3FE0D0'))};
const vec3 C_NEON_PINK = ${v3(linearRgb('#FF4FA3'))};
const vec3 C_BOOTH = ${v3(linearRgb('#1F7A78'))};

// The spotlight on the last sprinkle (render/spotlight.ts): a little more light inside its circle, less outside.
float spotAt(vec3 p) {
  if (uSpotK <= 0.0) return 1.0;
  float inside = 1.0 - smoothstep(uSpot.w * 0.78, uSpot.w, length(p - uSpot.xyz));
  return mix(1.0, mix(uSpotLevels.x, uSpotLevels.z, inside), uSpotK);
}

// ... and the room beyond the donut, under it.
float spotRoom() {
  return mix(1.0, uSpotLevels.y, uSpotK);
}

// The falling drip's shadow (render/moments.ts): 1 away from it, darker toward its middle; and the spotlight.
float shadeAt(vec3 p) {
  float k = spotAt(p);
  if (uShadeK <= 0.0) return k;
  return k * (1.0 - uShadeK * (1.0 - smoothstep(uShade.w * 0.3, uShade.w, length(p - uShade.xyz))));
}

vec3 srgbToLinear(vec3 c) { return pow(c, vec3(2.2)); }

float wrapAngle(float a) { return a - 6.283185307 * floor(a / 6.283185307 + 0.5); }

// The pendant lamps (rig.ts): rows of them across the room at one height over the counter. For a
// direction d, the lamp of each row nearest where d meets the lamps' height, and its neighbours.
// Each: its centre as seen from the donut, its angular radius, and its row's strength.
vec4 lampNear(vec3 d, int row, int j, out float strength) {
  vec3 q = d / max(d.y, 0.02);
  float k = round(dot(q, ROW_ALONG) / LAMP_SPACING) + float(j);
  vec3 r = ROW[row];
  strength = abs(k) <= LAMP_REACH ? r.z : 0.0;
  vec3 p = ROW_OUT * r.x + ROW_ALONG * (k * LAMP_SPACING) + vec3(0.0, 1.0, 0.0);
  float dist = length(p);
  return vec4(p / dist, r.y / dist);
}

// The pendant lamps in direction d: their lit bowls as discs, spread by soft (radians) on a rough surface
// and dimmed as they spread (the same light over more of the sky). In units of the key's colour.
float lampsAt(vec3 d, float soft) {
  if (d.y < 0.03) return 0.0;
  float s = 0.0;
  for (int row = 0; row < ROW_N; row++) {
    for (int j = -1; j <= 1; j++) {
      float k;
      vec4 l = lampNear(d, row, j, k);
      float rr = l.w + soft;
      float c = length(d - l.xyz);
      s += k * (1.0 - smoothstep(rr * 0.82, rr * 1.08, c)) * (l.w * l.w) / (rr * rr);
    }
  }
  return s * smoothstep(0.03, 0.1, d.y);
}

// The ceiling's light strips (rig.ts) in direction d: 0..1 of a strip's light. soft spreads them, as for
// the lamps; px is how wide a pixel is there (radians), so a strip far off fades instead of flickering.
float stripsAt(vec3 d, float soft, float px) {
  if (d.y < STRIP_LOW) return 0.0;
  float t = STRIP_H / d.y;                       // how far along d the ceiling is
  float across = dot(d.xz, ROW_OUT.xz) * t;
  float dc = abs(fract(across / STRIP_GAP + 0.5) - 0.5) * STRIP_GAP;
  // an angle at distance t on a ceiling seen at elevation d.y covers about angle * t / d.y of it
  float spread = (soft + px) * t / d.y;
  float hw = 0.5 * STRIP_W;
  float w = hw + spread;
  float s = (1.0 - smoothstep(w - spread - 0.004, w + 0.004, dc)) * hw / w;
  // the wall (and the window in it) hides the ceiling below the wall's top
  return s * smoothstep(STRIP_LOW, STRIP_LOW + 0.08, d.y);
}

// The cove light round the top of the wall (rig.ts), 0..1; soft and px as for the strips, in elevation.
float coveAt(vec3 d, float soft, float px) {
  float hw = 0.5 * COVE_W;
  float spread = soft + px;
  float w = hw + spread;
  return (1.0 - smoothstep(w - spread - 0.003, w + 0.003, abs(d.y - COVE_AT))) * hw / w;
}

// The light the pendants throw on the wall: a pool under each, all round the room (0..1), brightest just
// under the wall's top and spreading as it falls toward the booths. Cleaned glaze far off catches these
// as wavy bright streaks; a rough surface only sees their average (soft as for the lamps).
float wallWash(vec3 d, float soft) {
  float h = (d.y - 0.03) / (STRIP_LOW - 0.03);   // 0 at the booths' tops, 1 at the wall's top
  if (h <= 0.0 || h >= 1.0) return 0.0;
  float c = 0.5 + 0.5 * cos(atan(d.z, d.x) * WASH_N);
  float pool = pow(c, mix(1.5, 9.0, h)) * smoothstep(0.0, 0.3, h) * (1.0 - smoothstep(0.8, 1.0, h));
  return mix(pool, 0.2 * smoothstep(0.0, 0.3, h) * (1.0 - smoothstep(0.8, 1.0, h)), smoothstep(0.0, 0.12, soft));
}

// The window, on the side the fill comes from: three tall panes (0..1); soft widens their edges.
float windowAt(vec3 d, float soft) {
  float az = atan(d.z, d.x);
  float wAz = atan(uFillDir.z, uFillDir.x);
  float da = wrapAngle(az - wAz);
  float pane = da / 0.34;
  float e = 0.06 + soft * 4.0;
  float inPane = (1.0 - smoothstep(0.44 - e, 0.5, abs(fract(pane + 0.5) - 0.5))) * (1.0 - smoothstep(1.5 - e, 1.5, abs(pane)));
  float tall = smoothstep(0.035 - soft, 0.06 + soft, d.y) * (1.0 - smoothstep(0.3 - soft, 0.34 + soft, d.y));
  return inPane * tall;
}

// The neon sign hanging in the window: a pink ring over an aqua bar. Its tubes, and a glow round them.
vec3 neonAt(vec3 d, float soft, float glow) {
  float az = atan(d.z, d.x);
  float wAz = atan(uFillDir.z, uFillDir.x);
  vec2 np = vec2(wrapAngle(az - wAz), d.y - 0.19);
  float ring = abs(length(np) - 0.062);
  float bar = max(abs(np.x) - 0.12, abs(np.y + 0.095) - 0.0015);
  float tw = 0.007 + soft;
  float k = 0.011 / tw;
  vec3 col = C_NEON_PINK * (1.0 - smoothstep(tw - 0.004, tw + 0.004, ring)) * 2.2 * k
           + C_NEON_AQUA * (1.0 - smoothstep(tw - 0.004, tw + 0.004, bar)) * 2.0 * k;
  col += (C_NEON_PINK * exp(-ring * ring * 900.0) * 0.35 + C_NEON_AQUA * exp(-bar * bar * 900.0) * 0.3) * glow;
  return col;
}

// The room as a surface reflects it, in direction d. rough is the surface's roughness (0 a mirror, 1 a
// broad sheen): the lamps and the window spread and dim with it, the gradients do not change.
// The room's outline: its gradients, the chrome trim and the cove light (every reflection has these).
vec3 envBase(vec3 d, float soft) {
  float up = d.y;
  vec3 wall = uSkyCol * uRoomTint * 0.9;
  // the counter below, the booths along the wall at the counter's height, the wall, the ceiling above
  vec3 col = mix(uGroundCol * 1.1, C_BOOTH * uSkyCol * 1.4, smoothstep(-0.3 - soft, -0.02, up));
  col = mix(col, wall, smoothstep(0.02 - soft, 0.08 + soft, up));
  col = mix(col, uSkyCol * 0.7, smoothstep(0.35, 0.9, up));
  // a chrome trim where the booths meet the wall catches the lamps
  col += uKeyCol * 0.25 * (1.0 - smoothstep(0.0, 0.012 + soft, abs(up - 0.02)));
  col += uKeyCol * C_LAMP * COVE_GAIN * coveAt(d, soft, 0.0);
  return col;
}

// The room as something small or rough reflects it (a sprinkle, and every reflection on Low): the outline,
// the window as one soft patch on its side and the lamp straight overhead; nothing that loops.
vec3 envLite(vec3 d, float rough) {
  float soft = rough * rough * 0.5;
  vec3 col = envBase(d, soft);
  float win = smoothstep(0.9 - soft, 0.97, dot(d, normalize(vec3(uFillDir.x, 0.18, uFillDir.z)))) * smoothstep(0.03, 0.08, d.y);
  col = mix(col, uWindowCol * WINDOW_GAIN, win);
  float lr = KEY_LAMP_R + soft;
  col += uKeyCol * C_LAMP * LAMP_GAIN * (1.0 - smoothstep(lr * 0.82, lr * 1.08, length(d - uKeyDir))) * (KEY_LAMP_R * KEY_LAMP_R) / (lr * lr);
  return col;
}

vec3 envColor(vec3 d, float rough) {
  if (uFullRoom < 0.5) return envLite(d, rough);
  float up = d.y;
  float soft = rough * rough * 0.5;
  vec3 col = envBase(d, soft);
  col += uKeyCol * C_LAMP * WASH_GAIN * wallWash(d, soft);
  float win = windowAt(d, soft);
  col = mix(col, uWindowCol * WINDOW_GAIN * (1.0 + 0.4 * smoothstep(0.05, 0.3, up)), win);
  col += neonAt(d, soft, 0.0) * length(uNeon) * 0.9;
  col += uSkyCol * STRIP_GAIN * stripsAt(d, soft, 0.0);
  // the lamps far down the rows, low in the sky, are left out of reflections: through the glaze's swell
  // they broke into blotches across the far ground
  col += uKeyCol * C_LAMP * LAMP_GAIN * lampsAt(d, soft) * smoothstep(0.12, 0.26, up);
  return col;
}
vec3 envColor(vec3 d) { return envColor(d, 0.0); }

// The light falling on a surface facing n (world normal), without its shadows. Weights in rig.ts.
vec3 diffuseLight(vec3 n) {
  float kl = dot(n, uKeyDir);
  float kw = clamp(kl * 0.5 + 0.5, 0.0, 1.0);
  float key = mix(max(kl, 0.0), kw * kw, KEY_WRAP);
  float fd = dot(n, uFillDir);
  float fl = max(fd * (1.0 - FILL_BASE) + FILL_BASE, 0.0);
  vec3 wall = uSkyCol * 0.85;
  vec3 amb = n.y >= 0.0 ? mix(wall, uSkyCol, n.y) : mix(wall, uGroundCol, -n.y);
  return uKeyCol * key + uFillCol * (fl * FILL_W) + amb * AMBIENT_W + uNeon * (max(fd, 0.0) * NEON_W);
}

// A normalised Blinn-Phong lobe: shininess from about 8 (a broad sheen) to a few hundred (a glint).
float specTerm(vec3 n, vec3 v, vec3 l, float shininess) {
  vec3 h = normalize(l + v);
  return pow(max(dot(n, h), 0.0), shininess) * (shininess + 8.0) / 25.0;
}

// Schlick's Fresnel for a surface whose reflectance head-on is f0.
float fresnel(float f0, float ndv) {
  return f0 + (1.0 - f0) * pow(1.0 - ndv, 5.0);
}

// Candy: a sugar shell over a coloured body. Saturated colour that keeps itself on the shaded side,
// a broad soft sheen from the lamps and a small glint, and the room in its shell at a grazing look.
// The pieces in the near field (field.ts) and the pieces painted on the glaze (donut.ts) are both lit
// here, so nothing changes where one hands over to the other.
vec3 candyLight(vec3 albedo, vec3 n, vec3 V, float gloss, float contact) {
  vec3 dl = diffuseLight(n);
  vec3 col = albedo * dl * contact;
  // light that went into the candy and came out coloured: the shaded side keeps its colour
  float back = 1.0 - max(dot(n, uKeyDir), 0.0);
  col += albedo * albedo * uKeyCol * (0.12 * back) * contact;
  float ndv = max(dot(n, V), 0.0);
  float fr = fresnel(0.04, ndv);
  col += uKeyCol * specTerm(n, V, uKeyDir, mix(10.0, 48.0, gloss)) * (0.1 + 0.25 * gloss) * contact;
  col += uKeyCol * specTerm(n, V, uKeyDir, 220.0) * gloss * 0.22 * contact;
  col += uFillCol * specTerm(n, V, uFillDir, mix(12.0, 60.0, gloss)) * gloss * 0.12;
  // a piece is a few pixels across: the room's outline, the window and the lamp overhead are all it shows
  col += envLite(reflect(-V, n), 1.0 - gloss * 0.7) * fr * (0.25 + 0.4 * gloss) * contact;
  return col;
}

vec3 applyFog(vec3 col, float dist) {
  float fog = 1.0 - exp(-dist * uFogDensity);
  return mix(col, uFogCol, fog);
}

// Every fragment shader ends by calling this: straight to the screen (Low), or linear light into the
// post pass's target (the other presets; post.ts tone-maps it).
#ifdef HDR_TARGET
vec4 finalize(vec3 hdr) { return vec4(hdr, 1.0); }
#else
vec4 finalize(vec3 hdr) {
  if (uPost > 0.5) return vec4(hdr, 1.0);
  return vec4(displayColour(hdr, uExposure, uBrightness), 1.0);
}
#endif
// For light added on top of what is drawn (sparks, streaks): the same, in the units it is added in.
vec3 finalizeAdd(vec3 col) {
#ifdef HDR_TARGET
  return col;
#endif
  if (uPost > 0.5) return col;
  return linearToSrgb(col * uExposure * uBrightness);
}
`;
