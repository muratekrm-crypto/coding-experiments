// The material for everything built from the mesh builder: the furniture of the Pass, signs, the tool in the hand,
// finds, crew and machines. Colour and gloss come per corner, and so does the kind of surface (surface.ts): one
// material draws them all, so a prop of brass, enamel, wood and rubber is still one draw call. An optional texture
// carries text for signs.
//
//   gloss 0..1     matte to shiny; a `plain` part above 0.8 reads as metal (chrome)
//   gloss 2..3     unlit and glowing (neon, lamps): brightness is gloss - 1; a glowing `glass` part is a lit tube,
//                  brightest along its middle, with the room in its glass
//   gloss -1..0    skin (the giant's hands), with a gloss of -gloss: lit as skin (glsl.ts skinLight) and
//                  hazed at most rig.ts SKIN.fog of the glaze's haze, so it reads as skin across the room
//
// The kinds take their detail (streaks, grain, weave, dimples) from surface.ts's texture, laid on in the model's own
// measure; its mipmaps fade it before it is finer than a pixel. On every preset: it is one more texture read.
//
// A drawing processor without a graphics card runs both sides of every branch (Chromium's own does), so what costs
// much stands here once: one look at the room, one lamp's glint, one sum of the light. The kinds only choose what goes
// in and how it is put together, by the numbers of WAYS, looked up at the corners (from a uniform: a table written into a shader is made again for
// every corner).
// - Metals show the room: chrome sharply, brass softly, brushed steel only in long streaks across its grain, with
//   the lamp drawn out into a line as a brushed face does. Where they look down they show the glaze they stand on.
// - Painted, varnished and moulded things have their own colour under a clear coat that shows the lamp and, toward
//   the edge of what the eye sees of them, the room. Enamel wears lighter on its edges.
// - Paper lets some of the light behind it through, and what is printed on it shows faintly from the back.
// - How open a corner is (build.ts `occlude`) takes light away in seams, under lids and inside funnels.
//
// With `seeThrough` (the staff figure on the Glazier), the model is drawn see-through in a small disc
// on screen round a point it is given (where the Fan Remote's gust would land): it gives way there, so
// the point the player aims at is never hidden behind it. The disc is measured in shares of the view's
// height, so it is the same size on screen whatever the resolution. The same material bends the figure: its shoulders
// over the hips, the steering wheel with the hands on it, its head (staffmodel.ts, `uPose`), by where each corner
// lies, so that the whole figure is one mesh. And in it unlit glass is clear: a little of its own colour, and what
// shines in it (the hopper of the Glazier, the domes of the posts, the inlets' tubes).

import { DoubleSide, FrontSide, GLSL3, RawShaderMaterial, Vector2, Vector3, Vector4, type IUniform, type Texture } from 'three';
import { R_MAJOR } from '../sim/geom.ts';
import { HEADER, LIGHTING } from './glsl.ts';
import { KIND, KINDS, TILT, grainTexture, type Kind } from './surface.ts';

/**
 * How each kind takes the light. `tilt`: how much its detail tilts the surface. `metal`: 1 shows the room for its
 * colour, 0 has its colour under a clear coat (a `plain` part goes by its gloss). `rough`: how blurred the room is in it
 * (-1: by its gloss). `gain`, `edge`, `tint`, `body`: a metal's colour over the room's, how much of that it loses toward
 * the edge, how white the lamp stays in it, how much light it gives back as paint would. `dim`: how much of the room is
 * left in its closed corners. `room`: 0 only the room's outline, 1 the whole room where it is glossy, 2 always.
 * `line`: brushed, the lamp drawn out into a line across the grain, this sharp. `worn`: how much its edges wear.
 * `wet`: 1 shows the glaze it stands on. `low`, `span`: how sharp the lamp's glint is, dull and polished. `soft`: so many
 * steps blurrier is its detail read (a grid so fine that the lamp would catch every second point of it).
 */
interface Way { metal: number; rough: number; gain: number; edge: number; tint: number; body: number; dim: number; room: number; line: number; worn: number; wet: number; low: number; span: number; soft: number }
const PAINT: Way = { metal: 0, rough: -1, gain: 0, edge: 0, tint: 0, body: 0, dim: 0, room: 0, line: 0, worn: 0, wet: 1, low: 12, span: 508, soft: 0 };
const METAL: Way = { ...PAINT, metal: 1, rough: 0.44, gain: 0.92, edge: 0.6, tint: 0.4, body: 0.12, dim: 0.25, line: 90 };
const WORN: Way = { ...PAINT, worn: 0.6 };
const WAYS: Readonly<Record<Kind, Way>> = {
  plain: { ...PAINT, gain: 1.15, body: 0.25, room: 1, wet: 0, low: 14, span: 186 },
  chrome: { ...METAL, rough: 0.05, gain: 1.35, room: 2, line: 0, low: 420, span: 0 },
  steel: METAL,
  brass: { ...METAL, rough: 0.3, gain: 1.15 },
  enamel: WORN,
  plastic: PAINT,
  rubber: PAINT,
  wood: WORN,
  endgrain: PAINT,
  paper: PAINT,
  cloth: PAINT,
  glass: { ...PAINT, room: 1 },
  bristle: { ...PAINT, line: 40 },
  hammered: WORN,
  slate: PAINT,
  knurl: { ...METAL, soft: 1 },
};
const WAY_LIST = (Object.keys(KIND) as Kind[]).sort((a, b) => KIND[a] - KIND[b]).map((k) => ({ ...WAYS[k], tilt: TILT[k] }));
/** All of it for the shader, four vec4 a kind. */
const WAY_TABLE = new Float32Array(WAY_LIST.flatMap((w) => [w.tilt, w.rough, w.gain, w.body, w.metal, w.edge, w.tint, w.dim, w.room, w.line, w.worn, w.wet, w.low, w.span, w.soft, 0]));

const VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec3 normal;
in vec4 color;
in vec4 surf;   // where on the detail (along the grain, across), the kind of surface, how open (1 when a model has none)
in vec4 tan;    // the way of the grain, and the wear
#ifdef USE_MAP
in vec2 uv;
out vec2 vUv;
#endif
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform mat4 modelMatrix;
out vec3 vN;
out vec3 vWorld;
out vec4 vColor;
out vec4 vTan;
out vec3 vSurf;
out vec3 vUp;
out float vKind;
out vec4 vA;
out vec4 vB;
out vec4 vC;
out vec3 vD;
#ifdef SEE_THROUGH
out vec4 vClip;
uniform vec4 uPose;     // how far the shoulders are turned, the steering wheel, the head, and its nod, radians
uniform vec4 uJoints;   // the hips (x, z), the neck (z), how far the wheel's axis leans back
uniform vec2 uWheelAt;  // the steering wheel's middle (x, z)
vec3 turned(vec3 p, vec3 axis, float a) {
  float c = cos(a), s = sin(a);
  return p * c + cross(axis, p) * s + axis * (dot(axis, p) * (1.0 - c));
}
#endif
// what each kind does with the light (WAYS), four a kind
uniform vec4 uWays[${KINDS * 4}];
void main() {
  vec3 at = position;
  vec3 out3 = normal;
#ifdef SEE_THROUGH
  // the hands are on the wheel, the shoulders over the hips, and the arms go from the one to the other
  float held = smoothstep(-0.03, 0.15, at.x) * smoothstep(uJoints.y + 0.12, uJoints.y + 0.155, at.z);
  float up = smoothstep(uJoints.z - 0.03, uJoints.z + 0.03, at.z);
  float spin = mix(uPose.x * smoothstep(uJoints.y + 0.04, uJoints.y + 0.44, at.z) * (1.0 - held), uPose.z, up);
  vec3 hips = vec3(uJoints.x, 0.0, uJoints.z);
  vec3 across = vec3(0.0, 1.0, 0.0);
  at = turned(turned(at - hips, across, uPose.w * up), vec3(0.0, 0.0, 1.0), spin) + hips;
  out3 = turned(turned(out3, across, uPose.w * up), vec3(0.0, 0.0, 1.0), spin);
  vec3 hub = vec3(uWheelAt.x, 0.0, uWheelAt.y);
  vec3 axle = vec3(-sin(uJoints.w), 0.0, cos(uJoints.w));
  at = turned(at - hub, axle, uPose.y * held) + hub;
  out3 = turned(out3, axle, uPose.y * held);
#endif
  vec4 w = modelMatrix * vec4(at, 1.0);
  vWorld = w.xyz;
  vN = mat3(modelMatrix) * out3;
  vColor = color;
  vTan = vec4(normalize(mat3(modelMatrix) * tan.xyz + vec3(1e-6, 0.0, 0.0)), tan.w);
  vSurf = surf.xyw;
  vKind = surf.z;
  int way = int(surf.z + 0.5) * 4;
  vA = uWays[way];
  vB = uWays[way + 1];
  vC = uWays[way + 2];
  vD = uWays[way + 3].xyz;
  // up from the glaze here
  vec2 ring = normalize(w.xz + vec2(1e-5, 0.0)) * ${R_MAJOR.toFixed(1)};
  vUp = normalize(w.xyz - vec3(ring.x, 0.0, ring.y));
#ifdef USE_MAP
  vUv = uv;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
#ifdef SEE_THROUGH
  vClip = gl_Position;
#endif
}
`;

const FRAG = /* glsl */ `
${HEADER}
precision highp sampler2DArray;
${LIGHTING}
in vec3 vN;
in vec3 vWorld;
in vec4 vColor;
in vec4 vTan;
in vec3 vSurf;
in vec3 vUp;
// The same at all three corners of a triangle, to within a rounding (tests/rules/models.test.ts), but not declared
// flat: WebGL and the systems under it do not agree which corner a flat value is taken from, and a browser makes up for
// that at every draw, on Windows with a stage of its own and on a Mac by writing the corners' order anew.
in float vKind;
in vec4 vA;   // tilt, rough, gain, body (WAYS)
in vec4 vB;   // metal, edge, tint, dim
in vec4 vC;   // room, line, worn, wet
in vec3 vD;   // low, span, soft
uniform sampler2DArray uGrain;
uniform vec3 uUnder;   // the glaze under all this, as lit
#ifdef USE_MAP
in vec2 vUv;
uniform sampler2D uMap;
#endif
uniform float uFogScale;
#ifdef USE_BOUNCE
// Light the glaze throws back up at something hanging over it (the giant's mug): the way down to the
// glaze, and the colour.
uniform vec3 uBounceDir;
uniform vec3 uBounceCol;
#endif
#ifdef SEE_THROUGH
in vec4 vClip;
// the point it gives way round (x, y in normalised device coordinates), the view's aspect, and 1 when on
uniform vec4 uSee;
// the disc: see-through to this radius, whole again from this one (shares of the view's height), and how
// much of the model is left at its middle
uniform vec3 uSeeR;
#endif
out vec4 fragColor;


void main() {
  int kind = int(vKind + 0.5);
  // the detail of this kind of surface: how it tilts here, how light it is, how soon it wears (read before anything
  // branches: how fine the texture is taken goes by the pixels beside this one)
  vec4 g = texture(uGrain, vec3(vSurf.xy, float(kind)), vD.z);
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 V = uCamPos - vWorld;
  float dist = length(V);
  V /= dist;
  // how much of the room one pixel's reflection takes in (glsl.ts)
  reflW = fwidth(reflect(-V, n));
  float wide = dot(reflW, reflW);
  // (at the rim of a sliver a pixel's middle lies outside it, and what comes between its corners runs on past them)
  vec3 albedo = max(vColor.rgb, 0.0);
  float open = clamp(vSurf.z, 0.0, 1.0);
  float gloss = vColor.a;
  bool skin = gloss < 0.0;
  if (skin) gloss = -gloss;
  bool glow = gloss > 1.5;
  bool plain = kind == ${KIND.plain};
#ifdef USE_MAP
  vec4 tx = texture(uMap, vUv);
  // Paper cut out of the atlas (the torn teeth, an empty place on the rail)
  // shows what is behind it. Transparent texels are black, so the colour at a
  // cut edge is divided back out of the filtered alpha.
  if (tx.a < 0.5) discard;
  tx.rgb /= tx.a;
  // what is printed on paper shows only faintly from behind
  if (kind == ${KIND.paper} && !gl_FrontFacing) tx.rgb = mix(vec3(0.72, 0.8, 0.66), tx.rgb, 0.16);
  albedo *= tx.rgb;
#endif
  albedo *= g.b * 1.9922;
  vec3 T = vTan.xyz;
  vec2 tilt = (g.rg * 2.0 - 1.0039) * vA.x;
  vec3 b = normalize(n + T * tilt.x + cross(n, T) * tilt.y);
  // paint and varnish worn through on the edges, to something lighter. (The detail repeats every hand's breadth, and the same chip
  // over and over would look stamped: how far the wear has gone comes and goes along the edge, never in step with that.)
  float gone = sin(vSurf.x * 1.93 + 1.7 * sin(vSurf.x * 0.61 + vSurf.y * 1.13));
  float worn = smoothstep(0.5, 0.78, min(vTan.w, 1.0) * 0.74 + (g.a - 0.5) * 0.9 + 0.13 * gone - 0.05) * vC.z;
  albedo += (albedo * 0.25 + 0.07) * worn;
  gloss -= gloss * 0.667 * worn;
  float metal = plain ? smoothstep(0.8, 0.95, gloss) : vB.x;
  float seen = open * open;
  float ndv = max(dot(b, V), 0.0);
  float edge = pow5(1.0 - ndv);

  // The room in it. Where it looks down it shows the glaze, which is itself wet: its colour, and the room again in it,
  // upside down. The whole room only in what is near a mirror (chrome, glass): anything rougher shows the room's
  // outline, which is all a blurred reflection keeps, and under a clear coat no more of it can be told.
  vec3 rd = reflect(-V, b);
  float down = -dot(rd, vUp);
  rd += vUp * (2.0 * max(down, 0.0) * vC.w);
  float rough = glow ? 0.1 : vA.y < 0.0 ? 1.0 - min(gloss, 1.0) : vA.y;
  vec3 env = !glow && vC.x + gloss > 1.705 ? envColorFrom(vWorld, rd, rough) : envLite(rd, rough);
  vec3 glaze = uUnder * (0.62 - 0.3 * down);
  env = mix(env, glaze + env * (glaze * 0.5 + 0.16), smoothstep(-0.1, 0.35, down) * 0.85 * vC.w) * mix(vB.w, 1.0, seen);

  // The lamp in it: a glint, or drawn out into a line as a brushed face does. A pixel that takes in a whole rounded
  // edge shows its glint spread out, not as a speck.
  vec3 H = normalize(uKeyDir + V);
  float along = dot(T, H);
  float sharp = vD.x + vD.y * (plain ? gloss : gloss * gloss * gloss);
  sharp /= 1.0 + sharp * wide;
  float amp = (sharp + 8.0) * 0.04 * gloss * (plain ? 0.5 : 0.4 * gloss);
  float at = dot(b, H);
  if (kind == ${KIND.chrome}) amp = 0.6;
  if (vC.y > 0.0) {
    sharp = vC.y;
    at = 1.0 - along * along;
    amp = vB.x > 0.5 ? 0.55 * clamp(dot(n, uKeyDir) * 1.4 + 0.1, 0.0, 1.0) * (0.6 + 0.8 * g.b) : 0.1 * (0.3 + g.b);
  }
  // (x to the power p, for x near 1)
  vec3 lamp = uKeyCol * (amp * seen * exp(sharp * (at - 1.0)));

  // The light on it, and what the glaze below throws up at whatever looks down.
  vec3 light = diffuseLight(b) * open + uUnder * (max(0.15 - dot(b, vUp), 0.0) * 0.5 * open * vC.w);
  if (kind == ${KIND.paper}) {
    // some of the light behind it comes through
    float back = 0.5 - 0.5 * dot(n, uKeyDir);
    light = light * 0.86 + (uKeyCol * (back * back) + uSkyCol * AMBIENT_W) * 0.3;
  }
  if (kind == ${KIND.cloth}) light *= 1.0 + 0.7 * edge;
  vec3 diff = albedo * light;
  if (skin) {
    // redder and darker in its folds, and at its edges the light comes through it
    float thin = (1.0 - ndv) * (1.0 - ndv);
    diff = skinLight(albedo, n) * mix(vec3(0.6, 0.4, 0.36), vec3(1.0), open) + albedo * albedo * uKeyCol * vec3(1.0, 0.62, 0.5) * (0.9 * thin * thin * open);
  }
#ifdef USE_BOUNCE
  float bw = max(dot(n, uBounceDir) * 0.7 + 0.3, 0.0);
  diff += albedo * uBounceCol * bw * bw;
#endif
  float coat = ((kind == ${KIND.glass} ? 0.07 : 0.04) + 0.96 * edge * (plain ? 1.0 : gloss)) * gloss * (plain ? 0.6 : 1.0);
  vec3 coated = diff + env * coat + lamp;
  vec3 metallic = mix(albedo * vA.z, vec3(1.0), edge * vB.y) * env + mix(albedo, vec3(1.0), vB.z) * lamp + diff * vA.w;
  vec3 col = mix(coated, metallic, metal) * shadeAt(vWorld);
  if (glow) {
    col = albedo * (gloss - 1.0);
    // a tube of light: brightest along its middle
    if (kind == ${KIND.glass}) col = col * (0.42 + 0.78 * ndv * ndv) + env * (0.03 + 0.5 * edge);
  }
#ifdef SEE_THROUGH
  float clear = 1.0;
  if (kind == ${KIND.glass} && !glow) {
    vec3 shine = env * coat + lamp;
    clear = clamp(0.08 + 0.6 * edge + 0.3 * (1.0 - open) + dot(shine, vec3(0.3, 0.5, 0.2)), 0.0, 0.95);
    // (where it is closed in, a gleam: the light of the room on it, milky)
    col = (diff * 0.09 + shine + (uKeyCol * 0.2 + uSkyCol * AMBIENT_W) * (0.3 * (1.0 - open))) / clear;
  }
#endif
  col = applyFog(col, dist * (skin ? min(uFogScale, SKIN_FOG) : uFogScale));
  fragColor = finalize(col);
#ifdef SEE_THROUGH
  fragColor.a = clear;
  if (uSee.w > 0.5) {
    vec2 d = vClip.xy / vClip.w - uSee.xy;
    float r = 0.5 * length(vec2(d.x * uSee.z, d.y));
    fragColor.a = mix(uSeeR.z, 1.0, smoothstep(uSeeR.x, uSeeR.y, r));
  }
#endif
}
`;

/** The kinds' ways for a picture that has to be the same at any time of day (photos.ts): what is a mirror shows the room's outline, not its picture. */
export function calmWays(): IUniform<Float32Array> {
  return { value: WAY_TABLE.map((x, i) => (i % 16 === 8 ? 0 : x)) };
}

export function makeSolidMaterial(
  shared: Record<string, IUniform>,
  hdr: boolean,
  opts: {
    map?: Texture;
    doubleSide?: boolean;
    noFog?: boolean;
    bounce?: boolean;
    /** Gives way round a point (`uSee`), bends as a figure (`uPose`, with these joints), and has clear glass. */
    seeThrough?: { inner: number; outer: number; left: number };
    joints?: { hipX: number; hipZ: number; neckZ: number; wheelX: number; wheelZ: number; lean: number };
    /** The glaze it stands on, as lit, when that is not the glaze under the player (`uUnder`). */
    under?: IUniform;
  } = {},
): RawShaderMaterial {
  const defines: Record<string, number> = {};
  if (opts.seeThrough) defines.SEE_THROUGH = 1;
  if (hdr) defines.HDR_TARGET = 1;
  if (opts.map) defines.USE_MAP = 1;
  if (opts.bounce) defines.USE_BOUNCE = 1;
  const uniforms: Record<string, IUniform> = { ...shared, uFogScale: { value: opts.noFog ? 0 : 1 }, uGrain: { value: grainTexture() }, uWays: { value: WAY_TABLE } };
  uniforms.uUnder = opts.under ?? shared.uUnder ?? { value: new Vector3() };
  if (opts.map) uniforms.uMap = { value: opts.map };
  if (opts.seeThrough) {
    uniforms.uSee = { value: new Vector4(0, 0, 1, 0) };
    uniforms.uSeeR = { value: new Vector3(opts.seeThrough.inner, opts.seeThrough.outer, opts.seeThrough.left) };
    uniforms.uPose = { value: new Vector4(0, 0, 0, 0) };
    const j = opts.joints;
    uniforms.uJoints = { value: new Vector4(j?.hipX ?? 0, j?.hipZ ?? 0, j?.neckZ ?? 1, j?.lean ?? 0) };
    uniforms.uWheelAt = { value: new Vector2(j?.wheelX ?? 0, j?.wheelZ ?? 0) };
  }
  if (opts.bounce) {
    uniforms.uBounceDir = { value: new Vector3(0, -1, 0) };
    uniforms.uBounceCol = { value: new Vector3(0, 0, 0) };
  }
  return new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    defines,
    side: opts.doubleSide ? DoubleSide : FrontSide,
    // drawn after everything opaque, so that what it gives way to is already there to show through
    transparent: !!opts.seeThrough,
  });
}

/** Clear glass: the material of what gives way (so no shader of its own), which nothing is hidden behind. */
export function makeGlassMaterial(shared: Record<string, IUniform>, hdr: boolean): RawShaderMaterial {
  const m = makeSolidMaterial(shared, hdr, { seeThrough: { inner: 0, outer: 1, left: 1 } });
  m.depthWrite = false;
  return m;
}
