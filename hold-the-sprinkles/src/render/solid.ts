// The material for everything built from the mesh builder: the furniture of the
// Pass, signs, the tool in the hand, crew decorations. Colour and gloss come
// per vertex; an optional texture carries text for signs.
//
//   gloss 0..1     matte to shiny; above 0.8 the surface reads as metal (chrome)
//   gloss 2..3     unlit and glowing (neon, lamps): brightness is gloss - 1
//   gloss -1..0    skin (the giant's hands), with a gloss of -gloss: lit as skin (glsl.ts skinLight) and
//                  hazed at most rig.ts SKIN.fog of the glaze's haze, so it reads as skin across the room
//
// With `brushed` (the tools in the hand), metal is brushed steel: it shows the
// room only blurred to its outline, its highlights roll off before a facet can
// turn white, and a fine grain runs along the model's `grain` axis. Gloss 0.85
// is satin, 1.0 nearly polished.
//
// With `seeThrough` (the staff figure on the Glazier), the model is drawn see-through in a small disc
// on screen round a point it is given (where the Fan Remote's gust would land): it gives way there, so
// the point the player aims at is never hidden behind it. The disc is measured in shares of the view's
// height, so it is the same size on screen whatever the resolution.

import { DoubleSide, FrontSide, GLSL3, RawShaderMaterial, Vector3, Vector4, type IUniform, type Texture } from 'three';
import { HEADER, LIGHTING } from './glsl.ts';

const VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec3 normal;
in vec4 color;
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
#ifdef BRUSHED
out vec3 vLocal;
#endif
#ifdef SEE_THROUGH
out vec4 vClip;
#endif
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
#ifdef BRUSHED
  vLocal = position;
#endif
  vWorld = w.xyz;
  vN = mat3(modelMatrix) * normal;
  vColor = color;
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
${LIGHTING}
in vec3 vN;
in vec3 vWorld;
in vec4 vColor;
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
#ifdef BRUSHED
in vec3 vLocal;
// the grain: lines run along the model's grain axis; these two, across it, in lines a metre
uniform vec3 uGrainA;
uniform vec3 uGrainB;
float grainHash(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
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
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 V = normalize(uCamPos - vWorld);
  vec3 rd = reflect(-V, n);
  // how much of the room one pixel's reflection takes in (glsl.ts), and of the brushed steel's grain; here, where all
  // four pixels of the quad run
  reflW = fwidth(rd);
#ifdef BRUSHED
  float gc = dot(vLocal, uGrainA) + 0.61 * dot(vLocal, uGrainB);
  float gcW = fwidth(gc);
#endif
  vec3 albedo = vColor.rgb;
  float gloss = vColor.a;
  bool skin = gloss < 0.0;
  if (skin) gloss = -gloss;
#ifdef USE_MAP
  vec4 tx = texture(uMap, vUv);
  // Paper cut out of the atlas (the torn teeth, an empty place on the rail)
  // shows what is behind it. Transparent texels are black, so the colour at a
  // cut edge is divided back out of the filtered alpha.
  if (tx.a < 0.5) discard;
  albedo *= tx.rgb / tx.a;
#endif
  vec3 col;
  if (gloss > 1.5) {
    col = albedo * (gloss - 1.0);
  } else {
    float metal = smoothstep(0.8, 0.95, gloss);
    float ndv = max(dot(n, V), 0.0);
    float fres = 0.04 + 0.96 * pow5(1.0 - ndv);
    // the whole room only in what is near a mirror (chrome, the tools' steel); anything rougher shows the
    // room's outline, which is all a blurred reflection keeps (and a large prop costs far less per pixel)
    vec3 spec = uKeyCol * specTerm(n, V, uKeyDir, mix(14.0, 200.0, gloss)) * gloss * 0.5
              + uFillCol * specTerm(n, V, uFillDir, mix(10.0, 80.0, gloss)) * gloss * 0.15;
#ifdef BRUSHED
    // Brushed steel: the room's outline, softened (a flat facet never mirrors a lamp or a strip whole), its
    // brightest light rolled off, a broad sheen for the glint, and the grain: a faint stripe of lighter and
    // darker lines across the metal, faded out where they get finer than a pixel so it never shimmers.
    // Whatever is not metal (wood, bristles, plastic) is lit as it is everywhere else.
    vec3 env = metal >= 1.0 ? vec3(0.0) : gloss > 0.7 ? envColorFrom(vWorld, rd, 1.0 - min(gloss, 1.0)) : envLite(rd, 1.0 - gloss);
    vec3 satin = envLite(rd, mix(0.62, 0.3, smoothstep(0.85, 1.0, gloss)));
    satin /= 1.0 + 0.5 * max(satin.r, max(satin.g, satin.b));
    satin *= 1.0 + (grainHash(floor(gc)) - 0.5) * 0.2 * (1.0 - smoothstep(0.35, 0.9, gcW));
    env = mix(env, satin, metal);
    spec = mix(spec, uKeyCol * specTerm(n, V, uKeyDir, 40.0) * gloss * 0.3 + uFillCol * specTerm(n, V, uFillDir, 24.0) * gloss * 0.1, metal);
#else
    vec3 env = gloss > 0.7 ? envColorFrom(vWorld, rd, 1.0 - min(gloss, 1.0)) : envLite(rd, 1.0 - gloss);
#endif
    vec3 diff = skin ? skinLight(albedo, n) : albedo * diffuseLight(n);
#ifdef USE_BOUNCE
    float bw = max(dot(n, uBounceDir) * 0.7 + 0.3, 0.0);
    diff += albedo * uBounceCol * bw * bw;
#endif
    vec3 dielectric = diff + spec + env * fres * gloss * 0.6;
    vec3 metallic = albedo * (env * 1.15 + diff * 0.25) + spec * albedo;
    col = mix(dielectric, metallic, metal) * shadeAt(vWorld);
  }
  col = applyFog(col, length(uCamPos - vWorld) * (skin ? min(uFogScale, SKIN_FOG) : uFogScale));
  fragColor = finalize(col);
#ifdef SEE_THROUGH
  if (uSee.w > 0.5) {
    vec2 d = vClip.xy / vClip.w - uSee.xy;
    float r = 0.5 * length(vec2(d.x * uSee.z, d.y));
    fragColor.a = mix(uSeeR.z, 1.0, smoothstep(uSeeR.x, uSeeR.y, r));
  }
#endif
}
`;

export function makeSolidMaterial(
  shared: Record<string, IUniform>,
  hdr: boolean,
  opts: {
    map?: Texture;
    doubleSide?: boolean;
    noFog?: boolean;
    bounce?: boolean;
    brushed?: { grain: 'x' | 'y' };
    seeThrough?: { inner: number; outer: number; left: number };
  } = {},
): RawShaderMaterial {
  const defines: Record<string, number> = {};
  if (opts.brushed) defines.BRUSHED = 1;
  if (opts.seeThrough) defines.SEE_THROUGH = 1;
  if (hdr) defines.HDR_TARGET = 1;
  if (opts.map) defines.USE_MAP = 1;
  if (opts.bounce) defines.USE_BOUNCE = 1;
  const uniforms: Record<string, IUniform> = { ...shared, uFogScale: { value: opts.noFog ? 0 : 1 } };
  if (opts.map) uniforms.uMap = { value: opts.map };
  if (opts.brushed) {
    // lines about 1.1 mm apart: a few pixels on a tool in the hand, so the fade above keeps them only up close
    const along = opts.brushed.grain;
    uniforms.uGrainA = { value: along === 'x' ? new Vector3(0, 900, 0) : new Vector3(0, 0, 900) };
    uniforms.uGrainB = { value: along === 'x' ? new Vector3(0, 0, 900) : new Vector3(900, 0, 0) };
  }
  if (opts.seeThrough) {
    uniforms.uSee = { value: new Vector4(0, 0, 1, 0) };
    uniforms.uSeeR = { value: new Vector3(opts.seeThrough.inner, opts.seeThrough.outer, opts.seeThrough.left) };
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
