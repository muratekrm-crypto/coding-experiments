// The diner's picture: the room of diner.ts and dinermodel.ts drawn by the game into textures of its own, out of
// focus, and looked up from there by everything that shows it. Nothing here is loaded: the texture is made from the
// geometry, on the player's own machine, when the game starts and again when the light changes.
//
//   1. capture: the room is drawn from over the donut's middle, in linear light, one side of a cube at a time and a
//      little wider than the side;
//   2. blur: each side is taken through a disc-shaped blur (BLUR), as a macro lens leaves what is far behind the
//      thing it looks at: a lamp is many times brighter than white, so it stays a soft-edged bright disc instead of
//      greying out;
//   3. levels: smaller and smaller copies, each blurred wider than the one before, for surfaces that are not quite
//      mirrors (glsl.ts, envColorFrom) and for what is reflected far away. The lamps are held back in the picture the
//      eye sees and get their light back here, where wet glaze shows them.
//
// A picture is made for one light (daylight.ts Light). While the light eases from one stage into the next two pictures
// are held, one for either end, and mixed as far as the ease has come: the room's light is a sum of lights, so the mix
// is the room in the light between. The second picture is made a step a frame at the very start of the ease (LATE),
// before any of it is mixed in, so no frame is long and no side is ever ahead of another. At rest one picture is all it
// holds: the other goes, and what they are made with. Whenever a picture is wanted
// that is not there (the first frame, a shift loaded, the light set by a test, a lost picture come back) it is made
// whole, at once. What is mixed is worked out from the light alone, so the same light gives the same picture however
// the frames fell.
//
// Light goes from black to a lamp many times brighter than white; the pictures hold it in 8 bits a channel, packed
// (PACKING): as fine as the screen itself where the room is, coarser in the lamps. Every browser with WebGL 2 can draw
// into that and filter it (a floating-point target it may refuse), it takes half the memory, and the edge of a lamp
// comes out smooth between two texels, because the packed steps are close to the eye's.

import {
  BufferAttribute,
  BufferGeometry,
  CubeTexture,
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  UnsignedByteType,
  Vector3,
  WebGLRenderTarget,
  type IUniform,
  type WebGLRenderer,
} from 'three';
import { hexLinear, type Light } from './daylight.ts';
import { AROUND, BLUR, COVE, EYE, HAZE, LAMPS, LEVELS, LAMP_GAIN, LAMP_UP, LAMP_WHITE, PAINT, PANES, SHELL, SKYLIGHT, SUNSET, WINDOW, WINDOW_GAIN, neonGain, nightOf, poolGain, warmGain } from './diner.ts';
import { buildDiner } from './dinermodel.ts';
import { HASH, HEADER, PACKING } from './glsl.ts';
import { PART } from './person.ts';
import { STUFF, type RoomBuilder } from './roombuilder.ts';

/** How big the room's picture is: a side of the cube, a side as captured, and the blur's taps. */
export interface RoomQuality {
  size: number;
  capture: number;
  taps: number;
}

/** Each side is captured this much wider than it is (as a tangent), so that the blur finds what lies past its edges. */
const MARGIN = Math.tan(Math.PI / 4 + BLUR * 1.6);
/** How much of an ease (its share, 0..1) goes by before the room follows it: while the picture it eases into is made. */
export const LATE = 0.03;

const f = (x: number): string => {
  const s = String(Math.round(x * 1e5) / 1e5);
  return /[.e]/.test(s) ? s : s + '.0';
};
const v3 = (a: readonly number[]): string => `vec3(${a.map(f).join(', ')})`;

/** A cube's sides as WebGL lays them out: across (s), down (t) and out, in the room's axes. */
const SIDES: readonly { s: Vector3; t: Vector3; out: Vector3 }[] = [
  { s: new Vector3(0, 0, -1), t: new Vector3(0, -1, 0), out: new Vector3(1, 0, 0) },
  { s: new Vector3(0, 0, 1), t: new Vector3(0, -1, 0), out: new Vector3(-1, 0, 0) },
  { s: new Vector3(1, 0, 0), t: new Vector3(0, 0, 1), out: new Vector3(0, 1, 0) },
  { s: new Vector3(1, 0, 0), t: new Vector3(0, 0, -1), out: new Vector3(0, -1, 0) },
  { s: new Vector3(1, 0, 0), t: new Vector3(0, -1, 0), out: new Vector3(0, 0, 1) },
  { s: new Vector3(-1, 0, 0), t: new Vector3(0, -1, 0), out: new Vector3(0, 0, -1) },
];

const ROOM_VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec4 normal;    // and how open the place lies to the room
in vec4 color;     // sRGB, and what it is made of (roombuilder.ts STUFF)
in float number;
uniform vec3 uSideS;
uniform vec3 uSideT;
uniform vec3 uSideOut;
out vec3 vAt;
out vec3 vNormal;
out vec3 vColour;
out float vOpen;
out float vNumber;
out float vStuff;  // (the same at a triangle's three corners, and no "flat" one: Windows and Macs pay dearly for those)
const vec3 EYE = ${v3(EYE)};
void main() {
  vAt = position;
  vNormal = normal.xyz;
  vOpen = max(normal.w, 0.0);
  vColour = power(color.rgb, vec3(2.2));
  vStuff = color.a * 255.0;
  vNumber = number;
  vec3 q = position - EYE;
  float z = dot(q, uSideOut);
  const float n = 50.0;
  const float fa = 60000.0;
  gl_Position = vec4(dot(q, uSideS) / ${f(MARGIN)}, dot(q, uSideT) / ${f(MARGIN)}, (z * (fa + n) - 2.0 * fa * n) / (fa - n), z);
}
`;

/**
 * The room's own light: soft pools under the pendants, the window's wide light, a low sun through it, and the light
 * from all round. The customer at Table 7 is lit by the same (seven.ts, FIGURE defined), so they sit in the room.
 */
export const ROOM_FRAG = /* glsl */ `
${HEADER}
${HASH}
${PACKING}
#ifdef FIGURE
uniform vec3 uHere;       // how much of the figure, of the mug and of the mug's shadow is there (0..1)
in float vPart;
#endif
in vec3 vAt;
in vec3 vNormal;
in vec3 vColour;
in float vOpen;
in float vNumber;
in float vStuff;
out vec4 fragColor;
uniform vec3 uKey;
uniform vec3 uFill;
uniform vec3 uSky;
uniform vec3 uWindow;
uniform vec3 uTint;
uniform float uNeonGain;  // how bright the neon's tubes are
uniform float uWarmGain;  // ... and the lights that burn all day
uniform float uPoolGain;  // ... and how much the pendants throw on the room
uniform float uNight;     // 0 by day .. 1 at closing time
uniform vec3 uSun;        // the sun through the window: its light (none: black)

const vec3 EYE = ${v3(EYE)};
const int LAMPS = ${LAMPS.length};
const vec3 LAMP_AT[LAMPS] = vec3[LAMPS](${LAMPS.map((l) => v3([l[0] / 1000, l[1] / 1000, l[2] / 1000])).join(', ')});
const vec3 C_LAMP = ${v3(LAMP_WHITE)};
const vec3 C_PINK = ${v3(hexLinear(PAINT.pinkTube))};
const vec3 C_AQUA = ${v3(hexLinear(PAINT.aquaTube))};
const vec3 MOON = ${v3(SKYLIGHT.moon)};
const float UP = ${f(LAMP_UP)};
const vec3 AIR = ${v3(HAZE.colour)};
const vec3 SUN_WAY = ${v3([-0.262, 0.114, 0.958])};
const float W1 = ${f(SHELL.w1)};

// How much of the sun gets to p through the panes, soft-edged more the farther it has come.
float sunAt(vec3 p) {
  float s = (W1 - p.z) / SUN_WAY.z;
  if (s <= 0.0) return 0.0;
  vec2 q = p.xy + SUN_WAY.xy * s;
  float e = 24.0 + s * 0.02;
  float tall = smoothstep(${f(WINDOW.sill)} - e, ${f(WINDOW.sill)} + e, q.y) * (1.0 - smoothstep(${f(WINDOW.head)} - e, ${f(WINDOW.head)} + e, q.y));
  float across = 0.0;
  ${WINDOW.panes.map((a) => `across += smoothstep(${f(-WINDOW.half)} - e, ${f(-WINDOW.half)} + e, q.x - ${f(a)}) * (1.0 - smoothstep(${f(WINDOW.half)} - e, ${f(WINDOW.half)} + e, q.x - ${f(a)}));`).join('\n  ')}
  return tall * across;
}

// After dark: neon tubes laid on the cornice, out of sight, wash the edge of the ceiling and the top of the walls, pink
// along the back bar and aqua at either end of the room. Broad and soft: what the glaze shows once the skylights have
// gone dark. p in thousands of metres.
vec3 coves(vec3 p, vec3 n) {
  if (uNight <= 0.0 || p.y < ${f((COVE.y - 50) / 1000)}) return vec3(0.0);
  vec3 d = vec3(p.x > 0.0 ? ${f((SHELL.a1 - COVE.off) / 1000)} : ${f((SHELL.a0 + COVE.off) / 1000)}, ${f(COVE.y / 1000)}, ${f((SHELL.w0 + COVE.off) / 1000)}) - p;
  // (a long tube's light falls off as one over how far it is; far across the ceiling the beams are in its way)
  float b2 = dot(d.yz, d.yz);
  float e2 = dot(d.xy, d.xy);
  float back = max(dot(n.yz, d.yz), 0.0) / ((b2 + ${f((COVE.soft / 1000) ** 2)}) * (1.0 + 0.6 * b2 * b2));
  float end = max(dot(n.xy, d.xy), 0.0) / ((e2 + ${f((COVE.soft / 1000) ** 2)}) * (1.0 + 0.6 * e2 * e2));
  return (C_PINK * back + C_AQUA * end) * (smoothstep(${f((COVE.y - 50) / 1000)}, ${f((COVE.y + 20) / 1000)}, p.y) * uNight * uNeonGain * ${f(COVE.gain)});
}

// The room as something shiny in it shows it: bright above, dark below, the window on its side.
vec3 mirrored(vec3 r) {
  vec3 street = mix(vec3(dot(uWindow, vec3(0.3, 0.6, 0.1))), uWindow, 0.35);
  vec3 col = mix(vec3(0.5, 0.47, 0.44) * uSky, vec3(0.72, 0.66, 0.56) * (uSky + uKey * 0.4), smoothstep(-0.25, 0.75, r.y));
  col = mix(col, vec3(0.42, 0.33, 0.24) * uSky, (1.0 - smoothstep(0.0, 0.22, abs(r.y - 0.02))) * 0.6);
  float win = smoothstep(0.55, 0.8, r.z) * smoothstep(-0.02, 0.06, r.y) * (1.0 - smoothstep(0.32, 0.44, r.y));
  return mix(col, street * 1.7 + 0.1 * uNight, win * 0.9);
}

vec3 cloudy(vec3 d) {
  // the sky over the shops: brighter toward the roofs, a few soft clouds
  float h = clamp(d.y * 2.4, 0.0, 1.0);
  vec3 day = mix(vec3(1.0), uWindow, 0.45 + 0.5 * h) * dot(uWindow, vec3(0.3, 0.5, 0.2)) * ${f(WINDOW_GAIN * 1.15)};
  vec2 q = vec2(atan(d.x, d.z) * 7.0, d.y * 22.0);
  float c = vnoise(q) * 0.6 + vnoise(q * 2.3 + 7.0) * 0.4;
  day *= 0.92 + 0.3 * smoothstep(0.45, 0.8, c);
  // a low sun is gold over the roofs, and the sky above it keeps its own colour
  day += uSun * (${f(SUNSET)} * power(1.0 - h, 1.5));
  // by night: deep blue, the last of the day over the roofs
  vec3 night = uWindow * (1.05 + 0.7 * (1.0 - h)) + vec3(0.30, 0.105, 0.10) * power(1.0 - smoothstep(0.0, 0.62, h), 1.6);
  return mix(day, night, uNight);
}

// The room's air between the donut and what is d metres off (diner.ts HAZE), k of it.
vec3 hazed(vec3 col, float d, float k) {
  vec3 air = AIR * (uSky * uTint * ${f(HAZE.sky)} + uKey * ${f(HAZE.key)} + uFill * ${f(HAZE.fill)});
  return mix(col, air, k * (1.0 - exp(-max(d - ${f(HAZE.from)}, 0.0) / ${f(HAZE.over)})));
}

// Lamps are many times brighter than white: held back here, so that their edges stay as soft as everything else's (what
// reflects the room has their light back, LEVEL_FRAG).
vec3 held(vec3 c) {
  float most = max(c.r, max(c.g, c.b));
  return most > 1.3 ? c * ((1.3 + (most - 1.3) * 0.45) / most) : c;
}

// A thing's colour, calmer than its paint: what is brightly coloured here is on the donut.
vec3 muted(vec3 c) { return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, ${f(HAZE.mute)}); }

void main() {
  int stuff = int(vStuff + 0.5);
  vec3 V = EYE - vAt;
  float far = length(V);
  V /= far;
  vec3 n = normalize(vNormal);
  if (dot(n, V) < 0.0) n = -n;
  vec3 col;
#ifdef FIGURE
  // (what is under the table's top is behind it)
  if (vAt.y < ${f(SHELL.top)}) discard;
  int part = int(vPart + 0.5);
  float here = part == ${PART.table} ? 1.0 : part == ${PART.mug} ? uHere.y : part == ${PART.mugShade} ? uHere.z : uHere.x;
  if (stuff == ${STUFF.shade}) {
    fragColor = vec4(0.0, 0.0, 0.0, vOpen * vNumber * here);
    return;
  }
#endif
  if (stuff >= 10) {
    if (stuff == 10) col = uKey * C_LAMP * vColour * (${f(LAMP_GAIN)} * vNumber);
    else if (stuff == 11) {
      col = cloudy(-V);
      // the skylights' frosted panes: pale with the moon by night
      if (vNumber > 1.0) col += MOON * (uNight * (vNumber - 1.0));
    }
    else if (stuff == 12 || stuff == 13) {
      // things in the street: the day's light on them, hazed by it; a little lamplight at night
      vec3 grey = vec3(dot(uWindow, vec3(0.3, 0.6, 0.1)));
      vec3 day = mix(grey, uWindow, 0.55) * (0.95 + 0.35 * n.y);
      // (what is lit by night is a dark pane by day, with the sky in it)
      vec3 own = stuff == 12 ? vColour * vNumber : vec3(0.42, 0.5, 0.54);
      vec3 lit = own * mix(day, uWindow * 1.4 + vec3(0.16, 0.10, 0.06), uNight);
      if (stuff == 13) lit += vColour * vNumber * uNight;
      col = mix(lit, cloudy(normalize(vec3(-V.x, 0.05, -V.z))), mix(0.35, 0.1, uNight) * smoothstep(3000.0, 15000.0, vAt.z));
      col = hazed(col, ${f(SHELL.w1)}, ${f(HAZE.lights)});
    } else if (stuff == 14) col = hazed(muted(vColour) * vNumber * uWarmGain, far, vNumber > 3.0 ? ${f(HAZE.lights)} : 0.8);
    else col = vColour * vNumber * uNeonGain;
    fragColor = vec4(packed(held(col)), 1.0);
    return;
  }
  // from all round: the room's own light, as much as the place is open to it
  vec3 e = uSky * uTint * (mix(${f(AROUND[1])}, ${f(AROUND[0])}, 0.5 + 0.5 * n.y) * vOpen);
  // the pendants: a pool of light under each, thrown down by its shade; r the way the light would have to come
  // from to glint
  vec3 r = reflect(-V, n);
  vec3 p = vAt * 0.001;
  float lamps = 0.0;
  float glint = 0.0;
  for (int i = 0; i < LAMPS; i++) {
    vec3 l = LAMP_AT[i] - p;
    float d2 = dot(l, l) + 0.05;
    vec3 ln = l / sqrt(d2);
    float down = 0.12 + 0.88 * smoothstep(-0.1, 0.45, ln.y) + UP * smoothstep(0.55, 1.0, -ln.y);
    lamps += max(dot(n, ln) * 0.82 + 0.18, 0.0) * down / d2;
    glint += power(max(dot(r, ln), 0.0), 220.0) * down / d2;
  }
  e += uKey * (lamps * uPoolGain * mix(vOpen, 1.0, 0.25));
  // the window: each pane a wide soft light
  float win = 0.0;
  ${WINDOW.panes.map((a) => `{ vec3 l = vec3(${f(a / 1000)}, ${f((WINDOW.sill + WINDOW.head) / 2000)}, ${f(SHELL.w1 / 1000)}) - p; float d2 = dot(l, l); vec3 ln = l / sqrt(d2); win += max(dot(n, ln) * 0.9 + 0.1, 0.0) * max(ln.z, 0.0) / (d2 + 0.7); }`).join('\n  ')}
  e += uFill * (win * ${f(PANES)} * vOpen);
  e += coves(p, n);
  vec3 paint = muted(vColour);
  col = paint * e;
  // the sun bleaches what it falls on
  col += mix(paint, vec3(dot(paint, vec3(0.2126, 0.7152, 0.0722))), 0.5) * uSun * (sunAt(vAt) * max(dot(n, SUN_WAY), 0.0) * vOpen);
  float ndv = max(dot(n, V), 0.0);
  float fr = 0.04 + 0.96 * pow5(1.0 - ndv);
  if (stuff == 1) {
    col += mirrored(r) * (fr * vNumber) * vOpen;
    col += uKey * C_LAMP * (glint * vNumber * vNumber * 1.6);
  } else if (stuff == 2) {
    col = paint * mirrored(r) * mix(1.25, 0.9, fr) * (0.35 + 0.65 * vOpen) + uKey * C_LAMP * glint * 4.0;
  }
#ifdef FIGURE
  if (stuff == ${STUFF.skin}) {
    // light goes into skin and comes back out warm, red farthest (glsl.ts skinLight), on the shaded side too
    float through = dot(uKey * lamps * 0.6 + uSky * 0.6 + uFill * 0.3, vec3(0.2126, 0.7152, 0.0722));
    col += paint * paint * through * vec3(0.4, 0.32, 0.28);
  }
  // a soft edge of light: the window's on its side, the lamps' from above
  float edge = power(1.0 - ndv, 2.5);
  col += paint * edge * (uFill * (1.5 * max(n.z * 0.8 + 0.2, 0.0)) + uKey * (0.9 * max(n.y * 0.8 + 0.2, 0.0)));
  // (as much of it as is here: what fades is laid over what is behind it, seven.ts)
  fragColor = vec4(packed(hazed(col, far + 900.0, 1.0)), 1.0) * here;
#else
  fragColor = vec4(packed(held(hazed(col, far, 1.0))), 1.0);
#endif
}
`;

export const QUAD_VERT = /* glsl */ `
${HEADER}
in vec3 position;
out vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** GLSL: the way out through this texel of the side being drawn, and two ways across it that are the same on every side. */
const TEXEL = /* glsl */ `
uniform vec3 uSideS;
uniform vec3 uSideT;
uniform vec3 uSideOut;
vec3 way(vec2 at, out vec3 t1, out vec3 t2) {
  vec3 d = normalize(uSideOut + at.x * uSideS + at.y * uSideT);
  vec3 a = abs(d.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  t1 = normalize(cross(a, d));
  t2 = cross(d, t1);
  return d;
}
`;

/** The disc: taps spread evenly over it (a sunflower's), a shade heavier at the rim, as a lens leaves a point of light. */
const BLUR_FRAG = /* glsl */ `
${HEADER}
${HASH}
${PACKING}
${TEXEL}
in vec2 vAt;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform int uTaps;
uniform float uRadius;
void main() {
  vec3 t1, t2;
  vec3 d = way(vAt, t1, t2);
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  // how far apart the taps lie, in texels of the capture (more toward a side's corners): each is read from a copy as
  // coarse as that, so that nothing falls between them
  float c = dot(d, uSideOut);
  float apart = uRadius * sqrt(3.14159 / float(uTaps)) / (c * sqrt(c)) * float(textureSize(uSrc, 0).x) * ${f(0.5 / MARGIN)};
  float lod = clamp(log2(apart), 0.0, 3.0);
  for (int i = 0; i < uTaps; i++) {
    float k = (float(i) + 0.5) / float(uTaps);
    float rr = sqrt(k);
    float a = float(i) * 2.39996323;
    vec3 q = d + (t1 * cos(a) + t2 * sin(a)) * (rr * uRadius);
    vec2 uv = vec2(dot(q, uSideS), dot(q, uSideT)) / dot(q, uSideOut) * ${f(0.5 / MARGIN)} + 0.5;
    float w = 0.86 + 0.28 * k;
    sum += unpacked(textureLod(uSrc, uv, lod).rgb) * w;
    wsum += w;
  }
  // (a grain finer than one step of the 8 bits, so that slow gradients show no bands)
  vec3 grain = vec3(hash1(gl_FragCoord.xy), hash1(gl_FragCoord.xy + 1000.0), hash1(gl_FragCoord.xy + 2000.0)) - 0.5;
  fragColor = vec4(packed(sum / wsum) + grain / 255.0, 1.0);
}
`;

/** A level from the one above it: taps round a cone, through the cube itself (its sides meet without a seam). */
const LEVEL_FRAG = /* glsl */ `
${HEADER}
${PACKING}
${TEXEL}
in vec2 vAt;
out vec4 fragColor;
uniform samplerCube uCube;
uniform float uLevel;    // the level read
uniform float uRadius;
uniform float uNight;
// The picture one looks at is made for the eye: its air lifts what is dark, and lamps, tubes and the street, many times
// brighter than white, are held back so that their edges stay smooth. The levels under it, which only reflections read,
// have both back: what shines on wet sugar is the light itself, against the darker room.
vec3 light(vec3 d) {
  vec3 c = unpacked(textureLod(uCube, d, uLevel).rgb);
  if (uLevel > 0.5) return c;
  float most = max(c.r, max(c.g, c.b));
  return c * (mix(0.62, 1.06, smoothstep(0.25, 0.95, most)) * min(1.0 + 7.0 * max(most - mix(1.0, 0.7, uNight), 0.0), 12.0));
}
void main() {
  vec3 t1, t2;
  vec3 d = way(vAt, t1, t2);
  vec3 sum = light(d) * 1.5;
  float wsum = 1.5;
  for (int i = 0; i < 18; i++) {
    float k = (float(i) + 1.0) / 18.0;
    float a = float(i) * 2.39996323;
    float w = exp(-1.6 * k);
    vec3 q = d + (t1 * cos(a) + t2 * sin(a)) * (sqrt(k) * uRadius);
    sum += light(q) * w;
    wsum += w;
  }
  fragColor = vec4(packed(sum / wsum), 1.0);
}
`;

/** What a picture of the room is drawn for: the numbers of a Light that the room's shader reads. */
function lightKey(l: Light): string {
  return [l.key, l.fill, l.sky, l.window, l.room, l.sun, l.neon].flat().join();
}

/** The uniforms ROOM_FRAG is lit by. */
export function lightUniforms(): Record<string, IUniform> {
  const c3 = (): IUniform<Vector3> => ({ value: new Vector3() });
  return { uKey: c3(), uFill: c3(), uSky: c3(), uWindow: c3(), uTint: c3(), uSun: c3(), uNeonGain: { value: 0 }, uWarmGain: { value: 0 }, uPoolGain: { value: 0 }, uNight: { value: 0 } };
}

const put = (u: IUniform, c: readonly number[]): void => void (u.value as Vector3).set(c[0], c[1], c[2]);

/** Light `l` into them. */
export function setRoomLight(u: Record<string, IUniform>, l: Light): void {
  put(u.uKey, l.key);
  put(u.uFill, l.fill);
  put(u.uSky, l.sky);
  put(u.uWindow, l.window);
  put(u.uTint, l.room);
  put(u.uSun, l.sun);
  const night = nightOf(l);
  u.uNeonGain.value = neonGain(l.neon);
  u.uWarmGain.value = warmGain(night);
  u.uPoolGain.value = poolGain(night);
  u.uNight.value = night;
}

/** Triangles to a chunk: what a side of the cube does not see of the room is left out a chunk at a time. */
const CHUNK = 96;

/**
 * The model as buffers for the room's shader, its triangles sorted by the sides of the cube that see them (a chunk on
 * the edge of two is in both): `from[i]` to `from[i + 1]` of the index is what side i draws.
 */
function geometryOf(b: RoomBuilder): { geometry: BufferGeometry; from: number[] } {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(b.pos.slice(0, b.verts * 3), 3));
  g.setAttribute('normal', new BufferAttribute(b.nor.slice(0, b.verts * 4), 4, true));
  g.setAttribute('color', new BufferAttribute(b.col.slice(0, b.verts * 4), 4, true));
  g.setAttribute('number', new BufferAttribute(b.num.slice(0, b.verts), 1));
  const chunks = Math.ceil(b.indices / (CHUNK * 3));
  // the box round each chunk, seen from the eye
  const lo = new Float32Array(chunks * 3).fill(Infinity);
  const hi = new Float32Array(chunks * 3).fill(-Infinity);
  for (let i = 0; i < b.indices; i++) {
    const c = Math.floor(i / (CHUNK * 3)) * 3;
    const v = b.idx[i] * 3;
    for (let k = 0; k < 3; k++) {
      const x = b.pos[v + k] - EYE[k];
      if (x < lo[c + k]) lo[c + k] = x;
      if (x > hi[c + k]) hi[c + k] = x;
    }
  }
  const from = [0];
  const seen: number[] = [];
  let total = 0;
  for (const side of SIDES) {
    for (let c = 0; c < chunks; c++) {
      // the farthest any corner of the box lies inside each of the side's four planes, and in front of the eye
      let inside = true;
      for (let k = 0; k < 5 && inside; k++) {
        const across = k < 2 ? side.s : side.t;
        const sign = k & 1 ? -1 : 1;
        let most = 0;
        for (let j = 0; j < 3; j++) {
          const o = side.out.getComponent(j);
          const q = k === 4 ? o : o * MARGIN + across.getComponent(j) * sign;
          most += Math.max(q * lo[c * 3 + j], q * hi[c * 3 + j]);
        }
        inside = most > 0;
      }
      if (!inside) continue;
      seen.push(c);
      total += Math.min(CHUNK * 3, b.indices - c * CHUNK * 3);
    }
    from.push(total);
  }
  const index = new Uint32Array(total);
  let at = 0;
  for (const c of seen) {
    const part = b.idx.subarray(c * CHUNK * 3, Math.min(b.indices, (c + 1) * CHUNK * 3));
    index.set(part, at);
    at += part.length;
  }
  g.setIndex(new BufferAttribute(index, 1));
  return { geometry: g, from };
}

/** One picture: a cube texture with its levels, and the light it was drawn for. */
class Picture {
  readonly texture = new CubeTexture();
  /** The light it holds ('': none yet). */
  key = '';
  /** Steps of it done for `making`. */
  done = 0;
  making = '';
  glTexture: WebGLTexture | null = null;
}

/** Steps a picture takes: each side drawn and blurred, then each lower level. */
export const STEPS = 6 + (LEVELS - 1);

export class Room {
  /** What the shaders read (glsl.ts, roomTexel): the picture, the one it is easing into, and how far. */
  readonly uniforms: Record<'uRoomA' | 'uRoomB' | 'uRoomMix', IUniform>;
  /** For the tests and the report: steps made, pictures finished, the bytes the pictures and their targets take, the model's triangles. */
  readonly stats = { steps: 0, pictures: 0, bytes: 0, triangles: 0 };
  private readonly gl: WebGLRenderer;
  private near = new Picture();
  private far = new Picture();
  private capture: WebGLRenderTarget | null = null;
  private scratch: WebGLRenderTarget | null = null;
  private quality: RoomQuality = { size: 256, capture: 448, taps: 16 };
  private from: Light | null = null;
  private to: Light | null = null;
  private fromKey = '';
  private toKey = '';
  private turn = -1;
  private k = 1;
  private readonly scene = new Scene();
  private readonly quadScene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly side = { uSideS: { value: SIDES[0].s }, uSideT: { value: SIDES[0].t }, uSideOut: { value: SIDES[0].out } };
  private readonly roomMat: RawShaderMaterial;
  private readonly blurMat: RawShaderMaterial;
  private readonly levelMat: RawShaderMaterial;
  private readonly quad: Mesh;
  private readonly mesh: Mesh;
  private readonly sideFrom: readonly number[];

  constructor(gl: WebGLRenderer) {
    this.gl = gl;
    this.uniforms = { uRoomA: { value: this.near.texture }, uRoomB: { value: this.near.texture }, uRoomMix: { value: 0 } };
    const model = buildDiner();
    this.stats.triangles = model.triangles;
    this.roomMat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: ROOM_VERT,
      fragmentShader: ROOM_FRAG,
      side: 2,
      uniforms: { ...this.side, ...lightUniforms() },
    });
    const { geometry, from } = geometryOf(model);
    this.sideFrom = from;
    this.mesh = new Mesh(geometry, this.roomMat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.scene.add(this.mesh);
    const quad = new BufferGeometry();
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const flat = (frag: string, uniforms: Record<string, IUniform>): RawShaderMaterial =>
      new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: QUAD_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    this.blurMat = flat(BLUR_FRAG, { ...this.side, uSrc: { value: null }, uTaps: { value: 16 }, uRadius: { value: BLUR } });
    this.levelMat = flat(LEVEL_FRAG, { ...this.side, uCube: { value: null }, uLevel: { value: 0 }, uRadius: { value: BLUR }, uNight: { value: 0 } });
    this.quad = new Mesh(quad, this.blurMat);
    this.quad.frustumCulled = false;
    this.quad.matrixAutoUpdate = false;
    this.quadScene.add(this.quad);
    for (const s of [this.scene, this.quadScene]) {
      s.matrixAutoUpdate = false;
      s.matrixWorldAutoUpdate = false;
    }
  }

  /** A mesh in each of the materials it draws with, for the renderer to compile with everything else (renderer.ts, compileAhead). */
  drawsWith(): Mesh[] {
    return [this.mesh, new Mesh(this.quad.geometry, this.blurMat), new Mesh(this.quad.geometry, this.levelMat)];
  }

  /** The preset's size. A new one lets the pictures go; they are drawn again when next looked at. */
  configure(q: RoomQuality): void {
    if (q.size === this.quality.size && q.capture === this.quality.capture && q.taps === this.quality.taps) return;
    this.letTexturesGo();
    this.quality = q;
  }

  /** The light the room is seen in: `from` easing into `to`, k of the way (daylight.ts); `turn` changes when either end does. Draws nothing by itself. */
  setLight(from: Light, to: Light, k: number, turn: number): void {
    this.k = k;
    if (turn === this.turn) return;
    this.turn = turn;
    this.from = from;
    this.to = to;
    this.fromKey = lightKey(from);
    this.toKey = lightKey(to);
  }

  /**
   * Everything the frame about to be drawn needs of the room, there: called right before it is drawn. `steps`: how
   * many steps of a picture not wanted yet may be made in this frame.
   */
  ready(steps: number): void {
    if (!this.from || !this.to) return;
    const mix = this.k >= 1 ? 1 : Math.max(0, (this.k - LATE) / (1 - LATE));
    // at rest one picture is enough
    const first = mix >= 1 ? this.toKey : this.fromKey;
    if (this.near.key !== first && this.far.key === first) {
      const n = this.near;
      this.near = this.far;
      this.far = n;
    }
    if (this.near.key !== first) while (this.step(this.near, mix >= 1 ? this.to : this.from, first));
    if (mix < 1 && this.toKey !== this.fromKey) {
      const most = mix > 0 ? STEPS : steps;
      for (let i = 0; i < most && this.far.key !== this.toKey; i++) this.step(this.far, this.to, this.toKey);
    }
    const both = mix > 0 && mix < 1 && this.toKey !== this.fromKey;
    const u = this.uniforms;
    u.uRoomMix.value = both ? mix : 0;
    u.uRoomA.value = this.near.texture;
    u.uRoomB.value = both ? this.far.texture : this.near.texture;
    // what no frame needs any more goes: at rest the other picture, and once nothing is being made what they are made with
    const rest = mix >= 1 || this.toKey === this.fromKey;
    if (rest && this.far.glTexture) this.drop(this.far);
    if (this.capture && (rest || this.far.key === this.toKey)) this.targetsGo();
  }

  /** What was drawn cannot be relied on (nothing was painted when it was made): everything is drawn again when next wanted. */
  stale(): void {
    for (const p of [this.near, this.far]) {
      p.key = '';
      p.making = '';
      p.done = 0;
    }
  }

  /** One step of picture `p` for light `l`; false once it is finished. */
  private step(p: Picture, l: Light, key: string): boolean {
    this.targets();
    if (p.making !== key) {
      p.making = key;
      p.done = 0;
      p.key = '';
    }
    if (!p.glTexture) this.make(p);
    const gl = this.gl;
    const was = gl.getRenderTarget();
    if (p.done < 6) this.drawSide(p, l, p.done);
    else this.drawLevel(p, l, p.done - 5);
    gl.setRenderTarget(was);
    this.stats.steps++;
    if (++p.done < STEPS) return true;
    p.key = key;
    this.stats.pictures++;
    return false;
  }

  private take(side: number): void {
    const s = SIDES[side];
    this.side.uSideS.value = s.s;
    this.side.uSideT.value = s.t;
    this.side.uSideOut.value = s.out;
  }

  private drawSide(p: Picture, l: Light, side: number): void {
    const gl = this.gl;
    setRoomLight(this.roomMat.uniforms, l);
    this.take(side);
    this.mesh.geometry.setDrawRange(this.sideFrom[side], this.sideFrom[side + 1] - this.sideFrom[side]);
    gl.setRenderTarget(this.capture);
    gl.clear(true, true, false);
    gl.render(this.scene, this.camera);
    this.blurMat.uniforms.uSrc.value = this.capture!.texture;
    this.blurMat.uniforms.uTaps.value = this.quality.taps;
    this.quad.material = this.blurMat;
    this.draw(this.quality.size);
    this.copy(p, side, 0, this.quality.size);
  }

  private drawLevel(p: Picture, l: Light, level: number): void {
    const size = Math.max(1, this.quality.size >> level);
    this.levelMat.uniforms.uNight.value = nightOf(l);
    this.levelMat.uniforms.uCube.value = p.texture;
    this.levelMat.uniforms.uLevel.value = level - 1;
    // each level is twice as blurred as the one it is made from
    this.levelMat.uniforms.uRadius.value = Math.min(1.1, BLUR * 2 ** level * 1.25);
    this.quad.material = this.levelMat;
    for (let side = 0; side < 6; side++) {
      this.take(side);
      this.draw(size);
      this.copy(p, side, level, size);
    }
  }

  /** The quad into the corner of the scratch target, `size` a side. */
  private draw(size: number): void {
    const t = this.scratch!;
    t.viewport.set(0, 0, size, size);
    this.gl.setRenderTarget(t);
    this.gl.render(this.quadScene, this.camera);
  }

  /** ... and from there into the picture's side and level (a level may not be drawn into while another is read). */
  private copy(p: Picture, side: number, level: number, size: number): void {
    const ctx = this.gl.getContext() as WebGL2RenderingContext;
    this.gl.state.bindTexture(ctx.TEXTURE_CUBE_MAP, p.glTexture as never);
    ctx.copyTexSubImage2D(ctx.TEXTURE_CUBE_MAP_POSITIVE_X + side, level, 0, 0, 0, 0, size, size);
  }

  /** The targets the pictures are made in (made again after a lost picture or a change of preset). */
  private targets(): void {
    if (this.capture) return;
    const make = (size: number, capture: boolean): WebGLRenderTarget =>
      new WebGLRenderTarget(size, size, { type: UnsignedByteType, format: RGBAFormat, minFilter: capture ? LinearMipmapLinearFilter : LinearFilter, magFilter: LinearFilter, depthBuffer: capture, stencilBuffer: false, generateMipmaps: capture });
    this.capture = make(this.quality.capture, true);
    this.scratch = make(this.quality.size, false);
    this.count();
  }

  private make(p: Picture): void {
    const ctx = this.gl.getContext() as WebGL2RenderingContext;
    p.glTexture = ctx.createTexture();
    this.gl.state.bindTexture(ctx.TEXTURE_CUBE_MAP, p.glTexture as never);
    ctx.texStorage2D(ctx.TEXTURE_CUBE_MAP, LEVELS, ctx.RGBA8, this.quality.size, this.quality.size);
    ctx.texParameteri(ctx.TEXTURE_CUBE_MAP, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR_MIPMAP_LINEAR);
    ctx.texParameteri(ctx.TEXTURE_CUBE_MAP, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_CUBE_MAP, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
    ctx.texParameteri(ctx.TEXTURE_CUBE_MAP, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
    // three.js binds what it finds here, and sends nothing of its own (the texture's version is 0)
    (this.gl.properties.get(p.texture) as { __webglTexture?: WebGLTexture }).__webglTexture = p.glTexture;
    this.count();
  }

  private count(): void {
    const q = this.quality;
    let cube = 0;
    for (let i = 0; i < LEVELS; i++) cube += 6 * Math.max(1, q.size >> i) ** 2 * 4;
    this.stats.bytes = (this.near.glTexture ? cube : 0) + (this.far.glTexture ? cube : 0) + (this.capture ? q.capture ** 2 * 9.4 + q.size ** 2 * 4 : 0);
  }

  /** Let a picture go, its texture with it. */
  private drop(p: Picture): void {
    const ctx = this.gl.getContext() as WebGL2RenderingContext;
    if (p.glTexture) {
      if (!ctx.isContextLost()) ctx.deleteTexture(p.glTexture);
      this.gl.properties.remove(p.texture);
      p.glTexture = null;
    }
    p.key = '';
    p.making = '';
    p.done = 0;
    this.count();
  }

  private targetsGo(): void {
    this.capture?.dispose();
    this.capture = null;
    this.scratch?.dispose();
    this.scratch = null;
    this.count();
  }

  /** Let every texture and target go (another preset). */
  private letTexturesGo(): void {
    this.drop(this.near);
    this.drop(this.far);
    this.targetsGo();
  }

  /** Let everything go that the graphics context holds: the picture is lost (it is all made again when next wanted), or the page is done with it. */
  letGo(): void {
    this.letTexturesGo();
    this.mesh.geometry.dispose();
    this.quad.geometry.dispose();
    for (const m of [this.roomMat, this.blurMat, this.levelMat]) m.dispose();
  }
}
