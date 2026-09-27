// Shared GLSL for terrain-data consumers (terrain, water, sun-visibility maps).
// Requires the uniforms of engine.terrain.uniforms (tHsI, tHsO, tRectI, tRectO, tTexel, tHas,
// tSunVisI/O, tSunVisRectI/O, tSunVisOn) — share them by reference.

export const TERRAIN_COMMON_GLSL = /* glsl */`
uniform sampler2D tHsI;
uniform sampler2D tHsO;
uniform vec4 tRectI;     // minX, minZ, 1/W, 1/H
uniform vec4 tRectO;
uniform vec2 tTexel;     // texel size (m) inner, outer
uniform vec4 tHas;       // hasInner, hasOuter, innerBlend(m), outerBlend(m)
float tEdge(vec2 xz, vec4 r) { vec2 a = xz - r.xy; vec2 m = min(a, 1.0 / r.zw - a); return min(m.x, m.y); }
float tWInner(vec2 xz) { return tHas.x * smoothstep(0.0, tHas.z, tEdge(xz, tRectI) - tTexel.x); }
float tWOuter(vec2 xz) { return tHas.y * smoothstep(0.0, tHas.w, tEdge(xz, tRectO) - tTexel.y); }
`;

/** GLSL for consumers: terrain sun visibility at world xz (1 when the maps are not ready). */
export const SUNVIS_GLSL = /* glsl */`
uniform sampler2D tSunVisI;
uniform sampler2D tSunVisO;
uniform vec4 tSunVisRectI;
uniform vec4 tSunVisRectO;
uniform float tSunVisOn;
float tSunVisAt(vec2 xz) {
  if (tSunVisOn < 0.5) return 1.0;
  vec2 uvI = (xz - tSunVisRectI.xy) * tSunVisRectI.zw;
  vec2 uvO = (xz - tSunVisRectO.xy) * tSunVisRectO.zw;
  float vo = texture(tSunVisO, uvO).r;
  float vi = texture(tSunVisI, uvI).r;
  vec2 eI = min(uvI, 1.0 - uvI);
  float wi = smoothstep(0.0, 0.02, min(eI.x, eI.y));
  vec2 eO = min(uvO, 1.0 - uvO);
  float wo = smoothstep(0.0, 0.02, min(eO.x, eO.y));
  return mix(mix(1.0, vo, wo), vi, wi);
}
`;
