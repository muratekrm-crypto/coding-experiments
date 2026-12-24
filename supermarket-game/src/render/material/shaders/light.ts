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
uniform mat4 uSunMaps[5];          // from the world to each of them; the last one is for the fronts across the street
uniform vec4 uSunTiles[5];         // left, lower, right and upper edge on the texture
uniform float uSunKeep[5];         // metres a wall keeps away from its own shadow
uniform vec2 uSunTexel;
uniform sampler2D uSunFront;       // how much sun passes each point behind the shop windows
uniform vec4 uSunFrontAt;          // its left edge, 1 / width, 1 / height, texels of blur per metre of way

uniform highp samplerCube uEnvironment;
uniform vec4 uEnvironmentAt;       // where it was captured; w: 1 / how bright it is there
uniform vec3 uEnvironmentMin;      // the room around it
uniform vec3 uEnvironmentMax;

uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform float uAir;                // how thick the air is: share of light lost per metre
uniform float uWet;                // 0 dry, 1 after rain
uniform int uLampCount;            // lamps and lit windows in the street
uniform vec4 uLamps[LAMPS * 2];    // see outdoorLamps()

/** Towards the sun. The fronts across the street would be in the shade from morning to evening: for them it stands on our side. */
#ifdef ACROSS
#define SUNWARD (uSun * vec3(1.0, 1.0, -1.0))
#else
#define SUNWARD uSun
#endif

/** 1 out of doors: before our front, round the corner, and wherever the volume ends. */
float outdoors = 0.0;

mat3x4 volumeAt(vec3 position, vec3 normal) {
  vec3 at = (position + normal * uVolumeBias - uVolumeMin) * uVolumeScale;
  vec3 beyond = max(abs(at - 0.5) - 0.5, 0.0) / uVolumeScale;
  float outside = clamp(2.0 * max(beyond.x, max(beyond.y, beyond.z)), 0.0, 1.0);
  outdoors = max(outside, max(smoothstep(FRONT - 0.2, FRONT - 0.02, position.z), smoothstep(CORNER - 0.2, CORNER - 0.02, position.x)));
  mat3x4 inside = mat3x4(texture(uVolumeRed, at.xzy), texture(uVolumeGreen, at.xzy), texture(uVolumeBlue, at.xzy));
  return inside * (1.0 - outside) + mat3x4(uOutside[0], uOutside[1], uOutside[2]) * outside;
}

vec3 lightFrom(mat3x4 volume, vec3 direction) {
  return max(vec4(direction, 1.0) * volume, 0.12 * vec3(volume[0].w, volume[1].w, volume[2].w));
}

/** Where most of the light of a place comes from. A single lamp far away would give 1, a cloudy sky over snow 0. */
vec4 mostFrom(mat3x4 volume) {
  vec4 all = volume * vec3(0.2126, 0.7152, 0.0722);
  float most = length(all.xyz);
  return vec4(all.xyz / max(most, 1e-5), clamp(most / max(all.w, 1e-5), 0.0, 1.0));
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

/** Soft edges run along columns and rows of the map, and both kinds get softer by two samples across the corner. */
float shadowAt(vec3 at) {
#if SUN_TAPS == 1
  return textureLod(uSunMap, at, 0.0);
#else
  vec3 side = vec3(0.7 * uSunTexel, 0.0);
  return 0.5 * (textureLod(uSunMap, at + side, 0.0) + textureLod(uSunMap, at - side, 0.0));
#endif
}

/** 1 in the sun, 0 in shadow. */
#ifdef ACROSS
float sunAt(vec3 position, vec3 normal) {
  vec3 at = position + vec3(normal.x, 0.4 * length(normal.xz), normal.z) * uSunKeep[4] + vec3(0.0, 0.0025, 0.0);
  at = (uSunMaps[4] * vec4(at, 1.0)).xyz;
  vec2 edge = min(at.xy - uSunTiles[4].xy, uSunTiles[4].zw - at.xy) - 2.0 * uSunTexel;
  return min(edge.x, edge.y) < 0.0 ? 1.0 : shadowAt(at);
}
#else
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
  return comes * mix(beyond, shadowAt(at), known);
}
#endif

/** What one sees in a polished surface. \`here\` is the soft light from the same direction and keeps corners dark. */
vec3 mirrorAt(vec3 position, vec3 direction, float roughness, vec3 here) {
#ifdef ACROSS
  // Panes across the street show our side of it: pavement, fronts and roofs in the light, and the sky above them.
  float roofs = 0.42 + 0.05 * sin(position.x * 1.3 + direction.x * 7.0);
  float blur = 0.03 + 0.5 * roughness;
  vec3 sky = mix(uHorizon, uZenith, 1.0 - exp(-3.2 * max(direction.y, 0.0)));
  vec3 street = 0.5 * here + 0.2 * uSunColour * max(uSun.y, 0.0);
  return mix(street, sky, smoothstep(roofs - blur, roofs + blur, direction.y));
#elif defined(GLOSS)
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

/**
 * Lamp posts and lit windows, worked out at every point: no picture has to be fetched for them. Each has two rows: where it
 * hangs and how wide it is along x, then its colour and what it is. Lamps (0) throw most of their light down, windows (1)
 * straight ahead, to +z. \`diffuse\` is what a white, matt surface sends back, \`gloss\` what a surface as rough as this mirrors.
 */
void outdoorLamps(vec3 position, vec3 normal, vec3 mirrored, float roughness, out vec3 diffuse, out vec3 gloss) {
  diffuse = vec3(0.0);
  gloss = vec3(0.0);
  float sharp = 2.0 / max(roughness * roughness * roughness, 0.004);
  for (int i = 0; i < uLampCount; i++) {
    vec4 at = uLamps[2 * i];
    vec4 kind = uLamps[2 * i + 1];
    vec3 way = vec3(clamp(position.x, at.x - at.w, at.x + at.w), at.yz) - position;
    float square = dot(way, way);
    if (square > 330.0) continue;
    vec3 towards = way * inversesqrt(square);
    float away = kind.w < 0.5 ? 0.12 + 0.88 * smoothstep(-0.25, 0.55, towards.y) : max(-towards.z, 0.0);
    // Nothing is left after eighteen metres, and right at the lamp it does not grow without end.
    float fading = 1.0 - square / 330.0;
    vec3 light = kind.rgb * (away * fading * fading / (square + 2.0));
    diffuse += light * max(0.12 + 0.88 * dot(normal, towards), 0.0);
    gloss += light * pow(max(dot(mirrored, towards), 0.0), sharp) * (sharp + 2.0) * 0.16;
  }
}

/**
 * What the air between a thing and the eye adds and takes: far things grow paler and bluer, or golden towards a low sun. Over
 * the water it is thicker than in the street, so it counts for more behind the last houses.
 */
vec3 throughAir(vec3 light, vec3 view, float distance) {
  float haze = max(distance - 60.0, 0.0);
  float air = 1.0 - exp(-(max(distance - 14.0, 0.0) + 2.4 * haze * haze / (haze + 60.0)) * uAir);
  float toSun = max(-dot(view, uSun), 0.0);
  return mix(light, uHorizon + uSunColour * (0.093 * pow(toSun, 6.0)), air);
}
`;
