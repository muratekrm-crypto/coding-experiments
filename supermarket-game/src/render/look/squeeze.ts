/**
 * The scene is drawn with several samples per pixel, and these are averaged before the film sees them. A frame in the sun is
 * a hundred times as bright as the shade beside it: a quarter of it would already be white, and the edge would jump from pixel
 * to pixel while one walks. So whatever is brighter than 1 is squeezed when it is written, into 1 to 2, and stretched again
 * by the film, after the averaging. Up to 1 light stays as it is, and what blends or multiplies does so with light.
 *
 * The core of a lamp is written as it is, above 2: the hem around it needs its strength in the small pictures.
 */

/** GLSL: `vec3 squeezed(vec3 light)`, for everybody who draws into the scene. */
export const squeezeShader = /* glsl */ `
/** 1 while the picture is drawn that polished things mirror. It has no samples, and whoever reads it wants the light itself. */
uniform float uIsMirror;
vec3 squeezed(vec3 light) {
  float peak = max(max(light.r, light.g), light.b);
  return peak > 1.0 && uIsMirror < 0.5 ? light * ((2.0 - 1.0 / peak) / peak) : light;
}
`;

/** GLSL: `vec3 stretched(vec3 light)`, for the film. */
export const stretchShader = /* glsl */ `
vec3 stretched(vec3 light) {
  float peak = max(max(light.r, light.g), light.b);
  return peak > 1.0 && peak < 2.0 ? light * (1.0 / (2.0 - min(peak, 1.95)) / peak) : light;
}
`;
