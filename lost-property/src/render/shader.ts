/**
 * The lamp cuts the block.
 *
 * Every spot of a surface has a tone from lamp, fill and shadow. White lines are cut out of the black as wide as the tone
 * asks for; under them lies the flat colour plate. The lines are fixed to the surface: their phase comes with the plate.
 * Their distance on the stage stays near PITCH because lines are left out or added by octaves: every second line thins
 * and goes as things shrink or turn away, and comes back at the same place.
 */
import { CUTS, type Cut } from './kit.ts';
import { LOOK, PITCH, WRAP } from './cuts.ts';
import { TILE } from './noise.ts';

const f = (n: number) => (Number.isInteger(n) ? n + '.' : String(n)), cutId = (name: Cut) => CUTS.indexOf(name);

/** The table of cuts.ts as the shader wants it: two vec4 per material. */
export function cutTable(): Float32Array {
  const t = new Float32Array(CUTS.length * 8);
  CUTS.forEach((c, i) => { const l = LOOK[c]; t.set([1 / (PITCH * l.pitch), 16 / (l.stroke * TILE), l.rough, l.jag, l.follow, l.gain, l.cavity, l.mirror], i * 8); });
  return t;
}

/** Where a thing throws its shadow: seen from the lamp on to the desk (z = 0). Pass and receiver share this. */
const SHADE = `
uniform vec4 uLamp;    // stage x, y, height, power
uniform vec4 uShade;   // shadow map: middle, 1/size. z = 0: there is none
`;

export const VERT = `
in vec3 position; in vec2 uv; in vec3 normal; in vec3 tanu; in vec3 tanv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec2 uFit;
out vec3 vP; out vec2 vU; out vec3 vN; out vec3 vT; out vec3 vB;
// The world of three.js has y up, the stage has y down.
vec3 stage(vec3 v) { return vec3(v.x, -v.y, v.z); }
void main() {
  vec4 w = modelMatrix * vec4(position, 1.); mat3 m = mat3(modelMatrix); float s = length(m[0]);
  vP = stage(w.xyz); vU = uv * uFit; vN = stage(m * normal) / s; vT = stage(m * tanu) / s * uFit.x; vB = stage(m * tanv) / s * uFit.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const FRAG = `
precision highp float; precision highp int; precision highp sampler2D;
in vec3 vP; in vec2 vU; in vec3 vN; in vec3 vT; in vec3 vB;
layout(location = 0) out vec4 outColor;
uniform sampler2D tInk, tKey, tCut, tNoise, tShade;
uniform vec4 uSize;    // plate: size in px, size in texels
uniform vec4 uSelf;    // 1 = cut out along the silhouette of the plate; light on this one alone; how far it has faded away; 1 = no shadow falls on it
uniform vec2 uWhose;   // 1, 0: shadows of everything; 0, 1: only of what is in the hands
uniform vec4 uFill;    // direction, power
uniform vec4 uAir;     // 1/reach² of the lamp; ambient; share of the lamp and of the fill in this layer
uniform vec2 uView;    // device px per stage px; the same for the distance of the lines, which has a lower limit
uniform vec3 uTint;
uniform vec4 uMat[${CUTS.length * 2}];
${SHADE}
const vec3 INK = vec3(.085, .08, .115), PAPER = vec3(.93, .885, .79);
const float WRAP = ${f(WRAP)}, TILE = ${f(TILE)};
// Light that cuts everything clean. More of it: darker, and more lines.
const float RANGE = .94;

// Share of a pixel covered by a strip of width w around a line at distance d; all in lines, p = lines per pixel.
float strip(float d, float w, float p) { float a = clamp((d + w * .5) / p + .5, 0., 1.), b = clamp((d - w * .5) / p + .5, 0., 1.); return a - b; }

// A graver cannot cut a hair: below a certain width a line is there or not. So thin tones break into dashes, light and dark alike.
float dashes(float x, float s) { const float W = .17; float h = clamp(s * 1.3 + .38, .01, .75); return W * smoothstep(h, h + .24, x / W); }
float bite(float t, float s) { return t < .17 ? dashes(t, s) : t > .83 ? 1. - dashes(1. - t, s) : t; }

// How much of the lamp is kept away. The map holds the height of the highest thing on every ray from the lamp.
const vec2 TAPS[8] = vec2[8](vec2(.35, 0.), vec2(-.32, .4), vec2(.06, -.68), vec2(.52, .62), vec2(-.86, -.24), vec2(.9, -.33), vec2(-.42, .84), vec2(-.38, -.89));
float high(vec2 m) { return dot(texture(tShade, m).rg, uWhose); }
float blocked(vec3 P) {
  float w = 1. - P.z / uLamp.z; if (uShade.z == 0. || uSelf.w > .5 || w < .04) return 0.;
  vec2 m = (uLamp.xy + (P.xy - uLamp.xy) / w - uShade.xy) * uShade.zw + .5; if (min(m.x, m.y) < .005 || max(m.x, m.y) > .995) return 0.;
  float b = P.z + 3.5, h0 = high(m), top = h0, n = step(b, h0);
  for (int i = 4; i < 8; i++) { float h = high(m + TAPS[i] * 10. * uShade.zw); n += step(b, h); top = max(top, h); }
  if (n < .5) return 0.;
  float dh = top - P.z;
  if (n < 4.5) { float r = clamp(dh * .07, 1.6, 11.), k = 0.; for (int i = 0; i < 8; i++) k += step(b, high(m + TAPS[i] * r * uShade.zw)); n = k / 8.; } else n = 1.;
  return n * mix(.95, .72, clamp(dh / 260., 0., 1.));
}

// Lines between this texel and the next one, from the phases stored in both; far off if they belong to different pieces.
float lines(vec4 c, ivec2 i, ivec2 d) {
  ivec2 j = i + d; float s = 1.; if (j.x >= int(uSize.z) || j.y >= int(uSize.w)) { j = i - d; s = -1.; }
  vec4 o = texelFetch(tCut, j, 0) * 255.; if (abs(floor(o.g / 16. + .01) - floor(c.g / 16. + .01)) > .5) return 99.;
  float q = (o.b * 256. + o.a) * (abs(o.r - c.r) > 127. ? -1. : 1.) - c.b * 256. - c.a; return s * (q / 65536. - floor(q / 65536. + .5)) * WRAP;
}

vec2 slope(vec2 c) { vec2 e = (c * 255. - 128.) / 127.; return e / (1.004 - abs(e)); }

void main() {
  float D = uView.x; vec2 dx = dFdx(vU), dy = dFdy(vU), cell = floor(vU / uSize.xy * uSize.zw);
  ivec2 spot = clamp(ivec2(cell), ivec2(0), ivec2(uSize.zw) - 1); vec4 c = texelFetch(tCut, spot, 0) * 255.;
  int mg = int(c.g + .5), mat = mg >> 4; float gloss = float(mg & 15) / 15.;
  vec4 A = uMat[mat * 2], B = uMat[mat * 2 + 1]; bool paper = mat == ${cutId('paper')}, glass = mat == ${cutId('glass')};
  vec4 grain = texture(tNoise, vU / TILE);

  // Colour plate a good pixel off register; type and black stay where they are. Edges look cut by a knife.
  vec2 uv = (vU + (paper ? vec2(0) : (grain.rg - .5) * 1.8)) / uSize.xy;
  float alpha = (uSelf.x > .5 ? texture(tInk, vU / uSize.xy, -.5).a : 1.) * (1. - uSelf.z); if (alpha < .02) discard;
  vec4 key = texture(tKey, uv, -.5), ink = texture(tInk, uv + (dx * 1.25 + dy * .85) * D / uSize.xy, -.5);

  float deep = max(0., key.a * 2. - 1.01), letter = max(0., .99 - key.a * 2.);          // hollows; the ground around lettering
  // Light: once with the bare form (slopes blurred over a few px), once with every tool mark
  float texels = max(length(dx), length(dy)) * D * uSize.z / uSize.x;                  // per stage px
  vec2 g = slope(key.gb), gForm = slope(textureLod(tKey, uv, log2(texels * 6.)).gb);
  vec3 L = uLamp.xyz - vP; float d2 = dot(L, L); L *= inversesqrt(d2); vec3 Hv = normalize(L + vec3(0, 0, 1));
  vec3 N0 = normalize(vN), N = normalize(vN - gForm.x * vT - gForm.y * vB), N1 = normalize(vN - g.x * vT - g.y * vB);
  float shadow = blocked(vP + N0 * 3.), beam = uLamp.w / (1. + d2 * uAir.x) * uAir.z * uSelf.y, att = beam * (1. - shadow), fill = uFill.w * uAir.w * uSelf.y, soft = glass ? .1 : 1., sharp = mix(6., 110., gloss * gloss);
  float shine = gloss * 1.5 * pow(max(0., dot(N, Hv)), sharp) * att, dim = (1. - B.z * deep) * B.y;
  // Metal and enamel mirror the room: light above, the dark desk below, with a hard edge between them.
  float sky = B.w * (smoothstep(.16, .24, -N.y) - smoothstep(.1, .3, N.y)) * (.25 * fill + .22 * att);
  float lum = (soft * (max(0., dot(N, L)) * att + max(0., dot(N, uFill.xyz)) * fill) + sky + shine + uAir.y - .08) * dim, t = clamp(lum / RANGE, 0., 1.);
  float fine = (soft * (max(0., dot(N1, L)) * att + max(0., dot(N1, uFill.xyz)) * fill) + sky + gloss * 1.5 * pow(max(0., dot(N1, Hv)), sharp) * att + uAir.y - .08) * dim;
  // What the tool marks add or take away. They are for the low lamp: high up it shows colour and print, and .2 is too little to be drawn.
  float near = 1. - smoothstep(110., 460., uLamp.z - vP.z), mark = (clamp(fine / .56, 0., 1.) - clamp(lum / .56, 0., 1.)) * mix(.2, 1.1, near);

  t = mix(t, mix(t * 1.6, 1., smoothstep(.1, .28, t)), letter); mark *= 1. - .7 * letter;       // cut clean around type, as soon as there is any light

  // Paper is printed on, not cut: the lamp lies on it as an even pool, no line crosses the type. Lines come only where the
  // shadow of something else falls and in the deep dark, coarse, and they stop short of whatever is written.
  vec3 wash = vec3(1); float rise = 0.;
  if (paper) {
    float f0 = dot(N0, L), lit = beam * (1. - .8 * shadow) * (.5 + .5 * max(0., f0)) * smoothstep(-.2, .12, f0) + fill + uAir.y;
    wash = mix(vec3(.17, .19, .27), vec3(1.01, .99, .95), 1. - exp(-2.6 * lit * lit));
    // Relief, for the low lamp only. The light is taken to come in at one flat angle everywhere: so pressed writing reads the same close to the lamp and far from it.
    vec3 side = L - N0 * f0; side /= max(.05, length(side)); float rel = dot(N1, side) * 2.7 + dot(N1, N0) - 1.;
    rise = near * (smoothstep(.25, .6, rel) - max(smoothstep(.25, .6, -rel), .6 * smoothstep(.02, .06, deep)));
    vec3 third = vec3(.333); float around = dot(textureLod(tInk, uv, log2(texels * 90.)).rgb, third), here = dot(textureLod(tInk, uv, log2(texels * 11.)).rgb, third), type = .5 - textureLod(tKey, uv, log2(texels * 11.)).r;
    t = 1. - .5 * max(shadow * .9, 1. - smoothstep(.22, .5, lit)) * (1. - clamp(smoothstep(0., .05, around - here) + smoothstep(.01, .04, type), 0., 1.)); mark = 0.;
  }

  // Where the lines run
  float an = (c.r / 255. - .5) * 3.14159265; vec2 n = vec2(-sin(an), cos(an)), at = clamp((cell + .5) * uSize.xy / uSize.zw, .5 * uSize.xy / uSize.zw, uSize.xy * (1. - .5 / uSize.zw));
  // Lines per px of the plate, in x and y: as the relief says at the border of a piece, elsewhere as the neighbours say. That is right even where the lines are drawn out or crowded.
  vec2 unit = uSize.xy / uSize.zw, across = (n + B.x * gForm) * A.x;
  if (uSize.z > 1.5) {
    // Near what the relief says (b: where a flow is counted backwards), or near straight lines, because they do not follow every slope.
    vec2 got = vec2(lines(c, spot, ivec2(1, 0)), lines(c, spot, ivec2(0, 1))) / unit, a = abs(got - across), b = abs(got - (n - B.x * gForm) * A.x), s = abs(got - n * A.x);
    if (min(min(max(a.x, a.y), max(b.x, b.y)), max(s.x, s.y)) * max(unit.x, unit.y) < .4) across = got;
  }
  float phase = (c.b * 256. + c.a) / 65536. * WRAP + dot(across, vU - at);
  float flatRate = length(vec2(dot(dx, n), dot(dy, n))) * A.x, rate = clamp(length(vec2(dot(dx, across), dot(dy, across))), flatRate * .5, flatRate * 6.);   // lines per device px
  float oct = log2(rate * uView.y / A.x), low = floor(oct), part = 1. - smoothstep(.2, .8, oct - low);   // 0 = the wanted distance
  float size = exp2(-low), q = phase * size, p = rate * size;  // q in lines of the finer octave
  float je = 2. * floor(q * .5 + .5), jo = 2. * floor(q * .5) + 1., de = q - je, dO = q - jo;

  // Each line swells and breaks on its own: its middle looks up the slow grain at a place that belongs to this line alone.
  vec2 back = across / dot(across, across) / size, ie = fract(mod(je / size, WRAP) * vec2(.3819, .7237)), io = fract(mod(jo / size, WRAP) * vec2(.3819, .7237));
  float se = textureLod(tNoise, (vU - back * de) * A.y + ie, 0.).g - .5, so = textureLod(tNoise, (vU - back * dO) * A.y + io, 0.).g - .5;
  float jag = ((grain.r - .5) * .22 + (grain.g - .5) * .16) * A.w * step(.02, t) * (paper ? 1. - smoothstep(.86, .97, t) : 1.), amp = A.z * 6.4 * t * (1. - t) + .2 * smoothstep(.5, .75, t) * (1. - smoothstep(.84, .95, t));
  float te = bite(clamp(t + se * amp, 0., 1.), se) + jag, to = bite(clamp(t + so * amp, 0., 1.), so) + jag;
  float cut = strip(de, te * (2. - part), p) + strip(dO, to * part, p);
  // A scratch, a dent, a letter: too fine for the lines, so the graver sets it down by itself, white or black.
  if (paper) cut = max(cut, smoothstep(.97, .99, t));         // where there is no shadow there is no line at all
  float edge = (grain.r - .5) * .16 * A.w; cut = max(cut, smoothstep(.24, .34, mark + edge)); cut *= 1. - smoothstep(.24, .34, -mark + edge);

  float black = clamp((.5 - key.r) * 2., 0., 1.), white = clamp((key.r - .502) * 2., 0., 1.);
  float K = max(1. - clamp(cut, 0., 1.), black) * (1. - white) * (1. - .5 * grain.b * (1. - black * .7));
  // Where the lamp itself is mirrored, the colour plate is cut away as well, along the same lines: bare paper.
  float wb = paper ? 0. : clamp((shine - .5) / .34, 0., 1.), bare = wb > 0. ? clamp(strip(de, bite(wb, se) * (2. - part), p) + strip(dO, bite(wb, so) * part, p), 0., 1.) : 0.; K *= 1. - bare;
  vec3 plate = mix(PAPER, ink.rgb + PAPER * (1. - ink.a), .94 * (1. - bare)) * (.955 + .09 * grain.a) * uTint * wash;
  if (paper) plate = rise < 0. ? mix(plate, plate * vec3(.47, .47, .53), -rise) : mix(plate, plate * .35 + PAPER * .65, rise);
  if (glass) { float see = max(1. - K, black); outColor = vec4(mix(mix(plate, INK, black), PAPER, white + bare), 1.) * mix(.1, 1., see) * alpha; }
  else outColor = vec4(mix(plate, INK, clamp(K, 0., 1.)), 1.) * alpha;
}`;

/** From the lamp on to the desk: keeps the height of whatever is highest, once of everything and once of what is in the hands. Glass throws no shadow. */
export const SHADE_VERT = `
in vec3 position; in vec2 uv; uniform mat4 modelMatrix; ${SHADE} out float vZ; out vec2 vU;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.); vec2 P = vec2(p.x, -p.y); float w = 1. - p.z / uLamp.z; vZ = p.z; vU = uv;
  float w1 = 1. + 60. / uLamp.z, b = -(w1 + .04) / (60. + .96 * uLamp.z);
  gl_Position = vec4((uLamp.xy * w + P - uLamp.xy - uShade.xy * w) * uShade.zw * 2., w1 + b * (p.z + 60.), w);
}`;
export const SHADE_FRAG = `
precision highp float; in float vZ; in vec2 vU; uniform sampler2D tInk, tCut; uniform vec3 uCut; uniform float uTop; layout(location = 0) out vec4 outColor;
void main() { if (uCut.z > .5 && texture(tInk, vU * uCut.xy).a < .5) discard; if (int(texture(tCut, vU * uCut.xy).g * 255. + .5) >> 4 == ${cutId('glass')}) discard; outColor = vec4(vZ, vZ * uTop, 0., 1.); }`;
