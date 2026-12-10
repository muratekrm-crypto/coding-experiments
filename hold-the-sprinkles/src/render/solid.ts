// The material for everything built from the mesh builder: the furniture of the
// Pass, signs, the tool in the hand, crew decorations. Colour and gloss come
// per vertex; an optional texture carries text for signs.
//
//   gloss 0..1     matte to shiny; above 0.8 the surface reads as metal (chrome)
//   gloss 2..3     unlit and glowing (neon, lamps): brightness is gloss - 1

import { DoubleSide, FrontSide, GLSL3, RawShaderMaterial, type IUniform, type Texture } from 'three';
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
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vN = mat3(modelMatrix) * normal;
  vColor = color;
#ifdef USE_MAP
  vUv = uv;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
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
out vec4 fragColor;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 V = normalize(uCamPos - vWorld);
  vec3 albedo = vColor.rgb;
  float gloss = vColor.a;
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
    float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
    vec3 env = envColor(reflect(-V, n));
    vec3 diff = albedo * diffuseLight(n);
    vec3 spec = uKeyCol * specTerm(n, V, uKeyDir, mix(14.0, 200.0, gloss)) * gloss * 0.5
              + uFillCol * specTerm(n, V, uFillDir, mix(10.0, 80.0, gloss)) * gloss * 0.15;
    vec3 dielectric = diff + spec + env * fres * gloss * 0.6;
    vec3 metallic = albedo * (env * 1.15 + diff * 0.25) + spec * albedo;
    col = mix(dielectric, metallic, metal);
  }
  col = applyFog(col, length(uCamPos - vWorld) * uFogScale);
  fragColor = finalize(col);
}
`;

export function makeSolidMaterial(shared: Record<string, IUniform>, hdr: boolean, opts: { map?: Texture; doubleSide?: boolean; noFog?: boolean } = {}): RawShaderMaterial {
  const defines: Record<string, number> = {};
  if (hdr) defines.HDR_TARGET = 1;
  if (opts.map) defines.USE_MAP = 1;
  const uniforms: Record<string, IUniform> = { ...shared, uFogScale: { value: opts.noFog ? 0 : 1 } };
  if (opts.map) uniforms.uMap = { value: opts.map };
  return new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    defines,
    side: opts.doubleSide ? DoubleSide : FrontSide,
  });
}
