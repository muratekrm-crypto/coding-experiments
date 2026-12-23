/**
 * Everything a surface can ask about light. All values are "what a white, matt surface would send back", so that
 * an ink only has to be multiplied with them.
 *
 * The volume: three 3D textures, one per colour, each with first-order harmonics in its four channels. For a surface
 * that faces n the light is x * n.x + y * n.y + z * n.z + w. Their layers lie one above the other: z of the texture is y.
 */
export const lightShader = /* glsl */ `
uniform highp sampler3D uVolumeRed;
uniform highp sampler3D uVolumeGreen;
uniform highp sampler3D uVolumeBlue;
uniform vec3 uVolumeMin;
uniform vec3 uVolumeScale;         // 1 / size of the box in metres
uniform vec3 uVolumeBias;          // half a cell: so far a point moves out of its surface before it asks
uniform vec4 uOutside[3];          // the same harmonics for everything outside the box

uniform vec3 uSun;                 // direction towards it
uniform vec3 uSunColour;
uniform highp sampler2DShadow uSunMap; // seen from the sun: street, rooms through the front, through glass roofs, from the side
uniform mat4 uSunMaps[4];          // from the world to each of them
uniform vec4 uSunTiles[4];         // left, lower, right and upper edge on the texture
uniform vec4 uSunKeep;             // metres a wall keeps away from its own shadow
uniform vec2 uSunTexel;
uniform sampler2D uSunFront;       // how much sun passes each point behind the shop windows
uniform vec4 uSunFrontAt;          // its left edge, 1 / width, 1 / height, texels of blur per metre of way

uniform highp samplerCube uEnvironment;
uniform vec4 uEnvironmentAt;       // where it was captured; w: 1 / how bright it is there
uniform vec3 uEnvironmentMin;      // the room around it
uniform vec3 uEnvironmentMax;

mat3x4 volumeAt(vec3 position, vec3 normal) {
  vec3 at = (position + normal * uVolumeBias - uVolumeMin) * uVolumeScale;
  vec3 beyond = max(abs(at - 0.5) - 0.5, 0.0) / uVolumeScale;
  float outside = clamp(2.0 * max(beyond.x, max(beyond.y, beyond.z)), 0.0, 1.0);
  mat3x4 inside = mat3x4(texture(uVolumeRed, at.xzy), texture(uVolumeGreen, at.xzy), texture(uVolumeBlue, at.xzy));
  return inside * (1.0 - outside) + mat3x4(uOutside[0], uOutside[1], uOutside[2]) * outside;
}

vec3 lightFrom(mat3x4 volume, vec3 direction) {
  return max(vec4(direction, 1.0) * volume, 0.12 * vec3(volume[0].w, volume[1].w, volume[2].w));
}

/**
 * Eyes know the colour of a thing in any light. Warm light turns red and yellow things deeper, but it would turn mint into
 * khaki: green and blue inks get most of it without its colour.
 */
vec3 forInk(vec3 light, vec3 ink) {
  float cool = smoothstep(-0.03, 0.1, (ink.b - ink.r) / max(max(ink.r, ink.g), max(ink.b, 0.02)));
  float warm = clamp(1.0 - light.b / max(light.r, 1e-4), 0.0, 1.0);
  return mix(light, vec3(dot(light, vec3(0.2126, 0.7152, 0.0722))), 0.85 * cool * smoothstep(0.0, 0.3, warm));
}

/** 1 in the sun, 0 in shadow. */
float sunAt(vec3 position, vec3 normal) {
  int map = 0;
  float comes = 1.0;
  /** The answer for what does not lie on the map. */
  float beyond = step(0.25, position.z);
  if (position.z <= SPLIT) {
    // Follow the ray back to the front of the house. If it does not get there, it came from the side or from above.
    float way = (SPLIT - position.z) / max(uSun.z, 0.08);
    vec2 through = position.xy + uSun.xy * way;
    map = position.y + (21.25 - position.x) * uSun.y / max(uSun.x, 0.05) < 3.3 ? 3 : 2;
    beyond = 0.0;
    if (through.y < 3.3 && through.x > uSunFrontAt.x && through.x < 21.5) {
      vec2 place = vec2(through.x - uSunFrontAt.x, through.y) * uSunFrontAt.yz;
      comes = textureLod(uSunFront, place, log2(max(1.0, uSunFrontAt.w * way))).r;
      comes = comes * comes * (3.0 - 2.0 * comes);
      if (comes < 0.004) return 0.0;
      map = 1;
      beyond = 1.0;
    }
  }
#ifdef SKINNED
  // The same for what is round and also looks down: chins, arms, bellies.
  vec3 at = position + normal * (uSunKeep[map] * length(normal.xz) + 0.004);
#else
  // Depth on the map is height, so floors and boards need next to nothing; only what stands upright would shade itself.
  vec3 at = position + vec3(normal.x, 0.4 * length(normal.xz), normal.z) * uSunKeep[map] + vec3(0.0, 0.0025, 0.0);
#endif
  at = (uSunMaps[map] * vec4(at, 1.0)).xyz;
  vec2 edge = min(at.xy - uSunTiles[map].xy, uSunTiles[map].zw - at.xy) - 2.0 * uSunTexel;
  if (min(edge.x, edge.y) < 0.0) return comes * beyond;
  // The map of the street ends somewhere up the fronts when the sun is low: there shadows fade, instead of being cut off.
  vec2 way = edge / (uSunTiles[map].zw - uSunTiles[map].xy);
  float known = map == 0 ? smoothstep(0.0, 0.15, min(way.x, way.y)) : 1.0;
#if SUN_TAPS == 1
  return comes * mix(beyond, textureLod(uSunMap, at, 0.0), known);
#else
  // Edges run along columns and rows, and both kinds get softer by two samples across the corner.
  vec3 side = vec3(0.7 * uSunTexel, 0.0);
  return comes * mix(beyond, 0.5 * (textureLod(uSunMap, at + side, 0.0) + textureLod(uSunMap, at - side, 0.0)), known);
#endif
}

/** What one sees in a polished surface. \`here\` is the soft light from the same direction and keeps corners dark. */
vec3 mirrorAt(vec3 position, vec3 direction, float roughness, vec3 here) {
#ifdef GLOSS
  vec3 walls = mix(uEnvironmentMin, uEnvironmentMax, step(0.0, direction));
  vec3 steps = (walls - position) / (direction + vec3(1e-5));
  float reach = min(steps.x, min(steps.y, steps.z));
  // What lies in another room has nothing to do with this picture.
  if (reach <= 0.0) return here;
  vec3 seen = position + direction * reach - uEnvironmentAt.xyz;
  vec3 light = textureLod(uEnvironment, seen, roughness * 5.0).rgb;
  return light * min(dot(here, vec3(0.2126, 0.7152, 0.0722)) * uEnvironmentAt.w, 2.5);
#else
  return here;
#endif
}
`;
