/** What the look knows about light in general, and about the room that a surface stands in. */
import { POOLS } from './look';

export const roomShader = /* glsl */ `
uniform float uDay;
// What follows from those two and the sun, worked out once for the whole picture. See look.ts.
uniform float uNight;
uniform float uKnown;
uniform float uDim;
uniform float uShelf;
uniform float uViolet;
uniform float uSunBright;
uniform vec4 uBright;
uniform vec4 uGrey;
uniform vec2 uGold;
uniform vec3 uNightInk;
uniform vec3 uLampInk;
uniform vec3 uPlainTint;
uniform vec3 uPlainGrey;
uniform vec3 uPlainShade;
uniform float uLantern;
uniform float uAhead;
uniform int uPoolCount;
uniform vec4 uPools[${POOLS * 2}];

const vec3 EYE_FOR = vec3(0.2126, 0.7152, 0.0722);
float brightness(vec3 light) { return dot(light, EYE_FOR); }

float dice(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/** -1 to 1, from one hand's breadth to the next: nothing that hands have painted and polished is quite the same everywhere. */
float uneven(vec3 p) {
  return sin(p.x * 5.1 + p.y * 3.3 + 1.7 * sin(p.z * 4.1 - p.y * 2.3 + p.x * 1.9));
}

/** Share of light a surface sends back in the mirror direction: all of it at a shallow angle, less if it is rough. */
vec3 glossShare(vec3 atRight, float roughness, float facing) {
  float away = 1.0 - facing;
  float square = away * away;
  return atRight + max(vec3(1.0 - roughness) - atRight, 0.0) * square * square * away * (1.0 - 0.5 * roughness);
}

/** The bright spot the sun leaves on it. */
float spot(vec3 normal, vec3 view, vec3 sunward, float roughness) {
  vec3 between = normalize(view + sunward);
  float a = roughness * roughness;
  float nh = max(dot(normal, between), 0.0);
  float d = nh * nh * (a * a - 1.0) + 1.0;
  float lh = max(dot(sunward, between), 0.1);
  return a * a / (d * d * lh * lh * (roughness * 4.0 + 2.0));
}

/** What the volume knows about this place besides the light on one surface. */
struct Room {
  vec3 mean;       // light from all sides
  float here;      // how bright that is
  float under;     // 1 / here
  float share;     // how much of it comes from one side, 0 to 1, squared
#ifdef SKINNED
  vec3 main;       // the direction of that side
#endif
  float bright;    // what the film makes of this place: more where there is much light, less where there is little
};

Room roomAt(mat3x4 volume) {
  Room r;
  r.mean = max(vec3(volume[0].w, volume[1].w, volume[2].w), 1e-4);
  r.here = brightness(r.mean);
  r.under = 1.0 / r.here;
  vec3 way = (volume * EYE_FOR).xyz;
  float square = dot(way, way);
  r.share = min(0.25 * square * r.under * r.under, 1.0);
#ifdef SKINNED
  r.main = way * inversesqrt(max(square, 1e-10));
#endif
  // A dim room stays dim, but one can work in it, and by day no corner of the shop is so dark that one does not like to.
  r.bright = sqrt(clamp(r.here * uBright.w, uBright.x, uBright.y) * (uBright.z + uDay * clamp(0.36 * r.under, 1.0, 2.9))) * (1.0 + 0.3 * uLantern);
  if (outdoors >= 0.5) r.bright = 1.0;
  return r;
}

/**
 * Light from all sides on a surface facing n. The volume is smooth, and a smooth light makes everything look like putty; so
 * this curve is steeper than the volume by itself, with the same sum. It is made for every colour, so what a lamp and what a
 * window sends keep their own sides.
 */
vec3 fromAround(mat3x4 v, Room room, vec3 n) {
  vec3 side = vec3(dot(v[0].xyz, n), dot(v[1].xyz, n), dot(v[2].xyz, n));
  return max(room.mean * (1.0 - 0.5 * room.share) + side + (0.42 * room.under) * side * side, room.mean * (0.36 - 0.26 * room.share));
}

/**
 * Film for daylight: what the sun has touched stays golden, and all that has its light from the sky alone turns blue and
 * violet. At night it is the other way round, and lamps are islands of amber. But eyes know the colour of a thing in any
 * light: \`known\` is how much of the colour of the light they leave out, 0 for a wall, more for hair, print and mint.
 */
vec3 developed(vec3 light, Room room, float dim, float known, float cool, float pale) {
  // By day the colours of light and shade part by a quarter more than they do in nature. While the sun is low, all light in
  // the room has been golden once. In that light shade would be pink, and cream paint too: so shade takes the colour of the
  // sky then, and stands against the gold outside. Wood may keep more of it.
  // All of that is multiplied out into one product and one sum, because it is done for nearly every pixel there is.
  float own = 1.0 - known;
  float day = uGold.x + uGold.y * pale;
  float lamp = max(clamp(room.here * 5.6 - 0.35, 0.0, 1.0), uLantern);
  float grey = known * (uGrey.x + uGrey.y * lamp - uGrey.z * dim);
  vec3 tint = own * (day * (vec3(1.21, 1.25, 1.275) + dim * vec3(-0.087, -0.075, 0.2)) + uNightInk + lamp * uLampInk);
  float gold = own * (uDay - day);
  vec3 neutral = (grey + gold) * vec3(1.05, 1.0, 0.9) + grey * cool * vec3(-0.1, 0.0, 0.18) + gold * dim * vec3(-0.085, -0.015, 0.2) - 0.25 * own * day;
  return max(light * tint + brightness(light) * neutral, 0.0);
}

/**
 * Light from everywhere out of doors. Street lamps make pools; what lies between them belongs to the night, and the night is blue.
 */
vec3 inStreet(Light l, Room room, vec3 normal, float cool) {
  vec3 sky = lightFrom(l.volume, normal);
  sky = mix(sky, vec3(brightness(sky)), 0.7 * cool * smoothstep(0.0, 0.3, 1.0 - sky.b / max(sky.r, 1e-4)));
  sky *= mix(vec3(0.8, 1.0, 1.22), vec3(0.82, 0.86, 0.97), uDay);
  // Paving in the sun throws warm light back: most of it on the foot of a wall, nothing on its gutter. Without it a front that
  // never sees the sun is one grey board.
  sky += uSunColour * (max(uSun.y, 0.0) * (0.36 - 0.26 * normal.y) / (1.0 + 0.09 * vPosition.y * vPosition.y));
  vec3 lamps = l.lamps;
  lamps *= mix(clamp(brightness(lamps) * 1.4, 0.08, 0.9), 1.0, uDay) * mix(vec3(1.12, 0.92, 0.72), vec3(1.0), uDay);
  return sky + mix(lamps, vec3(brightness(lamps)), 0.4 * cool);
}

/**
 * What the strongest lamp throws here, 0 to 1. Its shade ends the light with an edge that one can see on every wall, and
 * what lies beyond it belongs to the night.
 */
float poolAt(vec3 position, vec3 normal) {
  float most = 0.0;
  for (int i = 0; i < uPoolCount; i++) {
    vec4 at = uPools[2 * i];
    vec4 size = uPools[2 * i + 1];
    vec3 way = at.xyz + vec3(clamp(position.x - at.x, -size.x, size.x), 0.0, clamp(position.z - at.z, -size.y, size.y)) - position;
    float square = dot(way, way);
    float inverse = inversesqrt(square);
    float cone = max(clamp(way.y * inverse * 8.0 - 2.4, 0.0, 1.0), at.w * 0.75);
    most = max(most, size.z * cone * max(0.15 + 0.85 * dot(normal, way) * inverse, 0.0) / (square + 0.6));
  }
  return smoothstep(0.02, 0.14, most);
}

/** Light in a corner has met its walls before: it is darker, but takes on their colour. */
vec3 inCorner(float openness, vec3 own) {
  return openness / (1.0 - 0.72 * (1.0 - openness) * own);
}
`;
