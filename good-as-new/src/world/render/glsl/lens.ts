/** Full-screen steps: unpacking pictures, blurring reflections, and everything the lens does. */

export const SCREEN_VERTEX = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const OUT = 'layout(location = 0) out vec4 oColour;\nvarying vec2 vAt;\n';

/** Four grey tiles of a picture become the four channels of a texture. See pictures.ts. */
export const UNPACK = /* glsl */ `
${OUT}
uniform highp sampler2D uPicture;
uniform ivec2 uTile;     // distance from one tile to the next
uniform ivec2 uFrom;     // first pixel inside a tile
uniform int uShrink;     // pixels of the picture per pixel written, along each side
void main() {
  ivec2 at = uFrom + ivec2(gl_FragCoord.xy) * uShrink;
  vec4 sum = vec4(0.0);
  for (int y = 0; y < uShrink; y++) {
    for (int x = 0; x < uShrink; x++) {
      ivec2 p = at + ivec2(x, y);
      sum += vec4(texelFetch(uPicture, p, 0).r, texelFetch(uPicture, p + ivec2(uTile.x, 0), 0).r,
                  texelFetch(uPicture, p + ivec2(0, uTile.y), 0).r, texelFetch(uPicture, p + uTile, 0).r);
    }
  }
  oColour = sum / float(uShrink * uShrink);
}
`;

/** One face and one roughness of a reflection cube. */
export const FILTER = /* glsl */ `
${OUT}
uniform samplerCube uRaw;
uniform int uFace;
uniform float uRough;
uniform float uSide;     // of the raw cube's face, in texels
#define PI 3.14159265

vec3 way(vec2 st, int face) {
  if (face == 0) return vec3(1.0, -st.y, -st.x);
  if (face == 1) return vec3(-1.0, -st.y, st.x);
  if (face == 2) return vec3(st.x, 1.0, st.y);
  if (face == 3) return vec3(st.x, -1.0, -st.y);
  if (face == 4) return vec3(st.x, -st.y, 1.0);
  return vec3(-st.x, -st.y, -1.0);
}
float reversed(uint bits) {
  bits = (bits << 16u) | (bits >> 16u);
  bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
  bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
  bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
  bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
  return float(bits) * 2.3283064365386963e-10;
}
void main() {
  vec3 n = normalize(way(vAt * 2.0 - 1.0, uFace));
  if (uRough < 0.01) { oColour = vec4(textureLod(uRaw, n, 0.0).rgb, 1.0); return; }
  vec3 up = abs(n.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t = normalize(cross(up, n)), b = cross(n, t);
  float a = uRough * uRough;
  const uint COUNT = 48u;
  vec3 sum = vec3(0.0);
  float weight = 0.0;
  for (uint i = 0u; i < COUNT; i++) {
    float u = (float(i) + 0.5) / float(COUNT), v = reversed(i) * 2.0 * PI;
    float c = sqrt((1.0 - u) / (1.0 + (a * a - 1.0) * u)), s = sqrt(1.0 - c * c);
    vec3 h = (t * cos(v) + b * sin(v)) * s + n * c;
    vec3 l = 2.0 * dot(n, h) * h - n;
    float nl = dot(n, l);
    if (nl <= 0.0) continue;
    // Each sample stands for a patch of the sphere; reading a blurrier level covers it.
    float q = c * c * (a * a - 1.0) + 1.0;
    float density = a * a / (PI * q * q) * 0.25;
    float patchSize = 1.0 / (float(COUNT) * density + 1e-4);
    float texel = 4.0 * PI / (6.0 * uSide * uSide);
    vec3 light = textureLod(uRaw, l, max(0.0, 0.5 * log2(patchSize / texel) + 0.6)).rgb;
    // A single sun-bright texel must not become a constellation of dots.
    sum += light / (1.0 + 0.02 * max(light.r, max(light.g, light.b))) * nl;
    weight += nl;
  }
  oColour = vec4(sum / max(weight, 1e-4), 1.0);
}
`;

const SQUEEZE = /* glsl */ `
uniform float uSqueeze;
vec3 released(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)) * uSqueeze, 0.004); }
`;

/** Half size, and only what is brighter than white if this is the first step. */
export const BLOOM_DOWN = /* glsl */ `
${OUT}
${SQUEEZE}
uniform mediump sampler2D uFrom;
uniform vec2 uTexel;
uniform float uThreshold;   // below 0: just make it smaller
vec3 tap(vec2 o) {
  vec3 c = textureLod(uFrom, vAt + o * uTexel, 0.0).rgb;
  if (uThreshold < 0.0) return c;
  c = min(released(c), vec3(40.0));
  float m = max(c.r, max(c.g, c.b));
  float soft = clamp(m - uThreshold * 0.7, 0.0, uThreshold * 0.6);
  return c * max(m - uThreshold, soft * soft / (uThreshold * 1.2 + 1e-4)) / max(m, 1e-4);
}
void main() {
  // Thirteen samples in five overlapping boxes, so a small bright spot doesn't flicker as it moves.
  vec3 a = tap(vec2(-2.0, 2.0)), b = tap(vec2(0.0, 2.0)), c = tap(vec2(2.0, 2.0));
  vec3 d = tap(vec2(-2.0, 0.0)), e = tap(vec2(0.0, 0.0)), f = tap(vec2(2.0, 0.0));
  vec3 g = tap(vec2(-2.0, -2.0)), h = tap(vec2(0.0, -2.0)), i = tap(vec2(2.0, -2.0));
  vec3 j = tap(vec2(-1.0, 1.0)), k = tap(vec2(1.0, 1.0)), l = tap(vec2(-1.0, -1.0)), m = tap(vec2(1.0, -1.0));
  oColour = vec4(e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125, 1.0);
}
`;

export const BLOOM_UP = /* glsl */ `
${OUT}
uniform mediump sampler2D uFrom;    // the smaller, blurrier step
uniform vec2 uTexel;
uniform float uShare;
void main() {
  vec3 sum = vec3(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      float w = float((2 - abs(x)) * (2 - abs(y))) / 16.0;
      sum += textureLod(uFrom, vAt + vec2(float(x), float(y)) * uTexel, 0.0).rgb * w;
    }
  }
  oColour = vec4(sum * uShare, 1.0);
}
`;

/** Share of its own distance by which a thing may be farther than the focus and still be sharp. */
const BAND = 0.36;

const DEPTH = /* glsl */ `
#define BAND ${BAND}
uniform highp sampler2D uDepth;
uniform vec4 uLens;       // near, far, distance in focus, size of the blur (share of the height)
float metres(float d) {
  return uLens.x * uLens.y / (uLens.y - d * (uLens.y - uLens.x));
}
/**
 * Radius of an out-of-focus point as a share of the height; behind is positive, in front negative.
 * Focus has a rule instead of a mood: whatever lies within a third of the distance in focus is as
 * sharp as the picture can be. Leaning in, that is the whole engine bay, so nothing that is searched
 * for ever hides in blur, and what is in front blurs last, because it is the player's own hands.
 */
float circle(float m) {
  float c = (m - uLens.z) / max(m, 0.02);
  return (smoothstep(BAND, BAND + 0.45, c) - smoothstep(0.42, 0.20, m)) * uLens.w;
}
`;

/** Half size with the blur radius in alpha. */
export const BLUR_READY = /* glsl */ `
${OUT}
${SQUEEZE}
${DEPTH}
uniform mediump sampler2D uFrom;
uniform vec2 uTexel;
void main() {
  vec4 sum = vec4(0.0);
  float strongest = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 at = vAt + (vec2(float(i & 1), float(i >> 1)) - 0.5) * uTexel;
    float c = circle(metres(textureLod(uDepth, at, 0.0).r));
    // Still squeezed, so one sample of the sun doesn't turn the whole circle white.
    sum += vec4(textureLod(uFrom, at, 0.0).rgb, 1.0);
    if (abs(c) > abs(strongest)) strongest = c;
  }
  oColour = vec4(sum.rgb / sum.a, strongest);
}
`;

/** Gathers what is out of focus on a spiral. */
export const BLUR = /* glsl */ `
${OUT}
uniform highp sampler2D uFrom;
uniform float uAspect;
uniform float uLargest;
void main() {
  vec4 here = textureLod(uFrom, vAt, 0.0);
  vec3 sum = here.rgb;
  float weight = 1.0, blur = 0.0;
  const int COUNT = 40;
  for (int i = 0; i < COUNT; i++) {
    float r = sqrt((float(i) + 0.5) / float(COUNT));
    float a = float(i) * 2.39996323;
    vec2 o = vec2(cos(a) / uAspect, sin(a)) * r * uLargest;
    vec4 c = textureLod(uFrom, vAt + o, 0.0);
    // Something counts here if its own circle is wide enough to reach this pixel. Things behind
    // can't spread over sharper things in front of them.
    float size = c.a > here.a ? min(abs(c.a), abs(here.a) * 2.0) : abs(c.a);
    float w = smoothstep(r * uLargest * 0.75, r * uLargest * 1.05 + 1e-5, size);
    sum += c.rgb * w;
    weight += w;
    blur += w * step(c.a, 0.0) * abs(c.a);
  }
  oColour = vec4(sum / weight, max(abs(here.a), blur / float(COUNT) * 1.5));
}
`;

export const DEFAULT_FINISH = 'vec3 lookFinish(vec3 colour, vec2 uv) { return colour; }';

/** The last step: lens, film, grade, paper. */
export const finishFragment = (finish: string): string => /* glsl */ `
${OUT}
${SQUEEZE}
${DEPTH}
uniform mediump sampler2D uFrom;
uniform mediump sampler2D uBloomFrom;
uniform highp sampler3D uFilm;
uniform vec3 uFilm3;         // detail and scale of its axis, size
uniform vec4 uLens4;         // bloom, vignette, grain, fringe
uniform vec2 uSize;          // of the picture in pixels
uniform vec3 uWhite;         // what makes white white again for an eye that got used to the light
uniform float uClock;
#ifdef BLURRED
  uniform highp sampler2D uBlurred;
#endif
#ifdef OUTLINES
  uniform mediump sampler2D uShape;
#endif

float noise(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 seen(vec2 uv) {
  vec3 c = textureLod(uFrom, uv, 0.0).rgb;
  #ifdef BLURRED
    vec4 soft = textureLod(uBlurred, uv, 0.0);
    // Sharp pixels stay from the full picture, blurred ones come from the half-size one.
    c = mix(c, soft.rgb, smoothstep(0.6, 2.2, soft.a * uSize.y));
  #endif
  return released(c);
}

${finish}

void main() {
  vec2 mid = vAt - 0.5;
  vec3 c;
  if (uLens4.w > 0.0) {
    vec2 o = mid * dot(mid, mid) * uLens4.w * 0.03;
    c = vec3(seen(vAt - o).r, seen(vAt).g, seen(vAt + o).b);
  } else c = seen(vAt);
  // Light that goes through the film comes back from its rear side, reddish.
  c += textureLod(uBloomFrom, vAt, 0.0).rgb * vec3(1.0, 0.82, 0.66) * uLens4.x;
  vec2 far = mid * vec2(uSize.x / uSize.y, 1.0) / length(vec2(uSize.x / uSize.y, 1.0)) * 2.0;
  float dark = 1.0 - uLens4.y * smoothstep(0.25, 1.15, length(far));
  c *= dark * uWhite;
  vec3 place = clamp(log2(c * uFilm3.x + 1.0) * uFilm3.y, 0.0, 1.0);
  vec3 shown = textureLod(uFilm, (place * (uFilm3.z - 1.0) + 0.5) / uFilm3.z, 0.0).rgb;
  shown = lookFinish(shown, vAt);
  float n = noise(gl_FragCoord.xy) + noise(gl_FragCoord.xy + 71.7) - 1.0;
  shown += n * uLens4.z * 0.06 * noise(gl_FragCoord.xy + floor(uClock * 12.0) * 17.3);
  // Half a step of noise hides the steps of an eight-bit screen in dark walls.
  oColour = vec4(shown + n / 255.0, 1.0);
}
`;
