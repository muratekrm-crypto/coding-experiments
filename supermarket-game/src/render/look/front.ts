/**
 * The shop windows as a formula. What a waxed board, a tin or an eye shows of them is worked out from where they really
 * are, bars and all, so no picture of them has to be fetched. All three are alike, see building/window.ts.
 */
import { rooms, walls } from '../../data/index';
import { nth } from '../street/nth';

const windows = walls.all.filter(({ id }) => id === 'front').flatMap(({ openings }) => openings.filter(({ kind }) => kind === 'window')).toSorted((a, b) => a.from - b.from);
const { from, to, sill, top } = nth(windows, 0);
const behind = rooms.all.filter(({ z, use }) => z[1] === 0 && use !== 'outside').toSorted((a, b) => a.x[0] - b.x[0]);

/** Width of the bars, distance from one to the next, and where the small lights above begin. */
const POST = 0.056;
const LIGHTS = 3;
const every = (to - from - POST) / LIGHTS;
const TRANSOM = top - 0.46;
/** The lath of the blind hangs in front of the uppermost part of the small lights. */
const HIGHEST = top - 0.22;
/** Width that a board of the floor should have, see building/floor.ts. */
const BOARD = 0.178;

const number = (value: number) => value.toFixed(4);
/** One value for every room behind the front. Each reaches as far as the middle of its wall. */
const byRoom = (values: readonly number[]) => values.map((value, i) => (i === values.length - 1 ? number(value) : `x < ${number(nth(behind, i).x[1] + 0.25)} ? ${number(value)} : `)).join('');

export const frontShader = /* glsl */ `
/** Left edge of the window that belongs to the room at this x, left edge of that room, and the width of its boards. */
float windowOf(float x) { return ${byRoom(windows.map((window) => window.from))}; }
float roomOf(float x) { return ${byRoom(behind.map(({ x }) => x[0]))}; }
float boardOf(float x) { return ${byRoom(behind.map(({ x }) => (x[1] - x[0]) / Math.round((x[1] - x[0]) / BOARD)))}; }

/** Where the panes stand in the wall. */
const float PANES = 0.345;
const float SILL = ${number(sill + POST)};
const float HIGHEST = ${number(HIGHEST)};
const float EVERY = ${number(every)};
const float BAR = ${number(POST)};

/** Share of bright glass around this point of the window, for a picture of it that is out of focus by \`blur\` metres. */
float glassAt(vec2 at, float left, float blur) {
  float x = abs(at.x - left - ${number((to - from) / 2)});
  float bars = 1.0 / (1.0 + 16.0 * blur);
  // Straight ramps for soft edges: on something round and waxed nobody can tell.
  vec4 edges = clamp(vec4(${number((to - from) / 2 - POST)} - x, ${number((HIGHEST - sill - POST) / 2)} - abs(at.y - ${number((HIGHEST + sill + POST) / 2)}), abs(x - 0.5 * EVERY) - 0.028, abs(at.y - ${number(TRANSOM + 0.022)}) - 0.022) * (0.6 / blur) + 0.5, 0.0, 1.0);
  return edges.x * edges.y * (1.0 - bars + bars * edges.z) * (1.0 - bars + bars * edges.w);
}

/** What lies in this direction. x: light of a window, y: the dark wall that it is in. */
vec2 frontIn(vec3 position, vec3 ray, float roughness) {
  if (position.z > 0.2 || ray.z < 0.02) return vec2(0.0);
  float way = (PANES - position.z) / ray.z;
  vec2 at = position.xy + ray.xy * way;
  float blur = way * roughness * roughness * 1.1 + 0.01;
  float ahead = smoothstep(0.02, 0.2, ray.z);
  return vec2(glassAt(at, windowOf(position.x), blur), step(-0.1, at.y) * step(at.y, 3.3) / (1.0 + 0.5 * blur)) * ahead;
}

/**
 * The same on painted wood. A brush leaves waves, and they show a window from far more places than a mirror would. So it lies
 * on every upright board as a soft bright shape with its bars in it, half as large as the window itself, and wanders while one walks.
 */
vec2 onPaint(vec3 position, vec3 ray) {
  float left = windowOf(position.x);
  float x = 2.0 * position.x + 0.7 * (PANES - position.z) * ray.x / (max(ray.z, 0.0) + 0.35) + 0.25 * position.y - left;
  return vec2(mod(x, ${number(to - from + 2.6)}) + left, 1.5 + 2.0 * (position.y - 0.7) + 0.3 * ray.y);
}

/** The colour behind the panes at this height of the ray: fronts in the sun, and the sky over them. */
vec3 behindGlass(float up) {
  vec3 sky = mix(uHorizon, uZenith, 1.0 - exp(-3.0 * max(up, 0.0)));
  vec3 fronts = 0.42 * uHorizon + 0.2 * uSunColour * max(uSun.y, 0.0) + 0.1 * uZenith;
  return mix(fronts, sky, smoothstep(0.02, 0.3, up));
}

/** Out of doors, as on the door of a car: a bright street, dark roofs, the sky. */
vec3 streetIn(vec3 position, vec3 ray, float roughness) {
  float blur = 0.03 + 0.6 * roughness;
  float roofs = 0.34 + 0.05 * sin(position.x * 0.9 + ray.x * 6.0) + 0.02 * sin(ray.x * 23.0);
  vec3 sky = mix(uHorizon, uZenith, 1.0 - exp(-2.4 * max(ray.y, 0.0)));
  float sun = max(uSun.y, 0.0);
  vec3 low = mix(0.3 * uHorizon + 0.3 * uSunColour * sun, 0.34 * uHorizon + 0.14 * uSunColour * sun, smoothstep(-blur, blur * 0.5, ray.y));
  return mix(low, sky * 1.15, smoothstep(roofs - blur, roofs + blur, ray.y));
}

/** Street lamps in enamel and glass: long upright streaks, as in the door of a car. */
vec3 lampsIn(vec3 position, vec3 mirrored, float roughness) {
  vec3 sum = vec3(0.0);
  vec2 ray = mirrored.xz;
  float level = max(length(ray), 0.05);
  float sharp = 2.0 / max(roughness * roughness * roughness, 0.012);
  for (int i = 0; i < uLampCount; i++) {
    vec4 kind = uLamps[2 * i + 1];
    // Lit windows leave no streak.
    if (kind.w > 0.99) continue;
    vec3 at = uLamps[2 * i].xyz - position;
    float away = max(length(at.xz), 0.05);
    float apart = mirrored.y / level - at.y / away;
    float beside = max(1.0 - dot(ray, at.xz) / (level * away), 0.0) * sharp;
    sum += kind.rgb * (1.0 - kind.w) / ((1.0 + beside * (1.0 + 0.5 * beside)) * (1.0 + 7.0 * apart * apart) * (1.0 + 0.03 * away * away));
  }
  return sum;
}

/** Old panes are not flat: each gathers the sun in one slow fold, and the more the further it falls. */
float ripples(vec3 position) {
  if (position.z > 0.0 || uSun.z < 0.05) return 1.0;
  float way = (PANES - position.z) / uSun.z;
  vec2 at = position.xy + uSun.xy * way;
  // One bend in every pane, another one in each.
  float across = (at.x - ${number(from)}) / EVERY;
  float pane = floor(across);
  float own = dice(vec2(pane, 3.0));
  float bend = 3.4 * (across - pane - 0.5) + 1.4 * (own - 0.5) + 0.5 * sin(at.y * 1.7 + 6.0 * own);
  return 1.0 + smoothstep(0.6, 4.0, way) * (0.5 * exp(-1.8 * bend * bend) - 0.18);
}

/** Metres that the line of sight runs through sunlit air behind the window. */
float sunlitWay(vec3 position) {
  vec3 way = position - uEye;
  if (uSun.z < 0.05 || uSun.y < 0.0 || (uEye.z > 0.0 && way.z >= 0.0)) return 0.0;
  // Only what lies indoors.
  float share = clamp(-uEye.z / (abs(way.z) < 1e-4 ? 1e-4 : way.z), 0.0, 1.0);
  float start = way.z < 0.0 ? share : 0.0;
  float end = way.z > 0.0 ? share : 1.0;
  if (uEye.z <= 0.0 && way.z < 0.0) start = 0.0;
  // Seen along the sun every light of the window is a rectangle, and the line of sight a line across it.
  vec2 lean = uSun.xy / uSun.z;
  vec2 q = uEye.xy + lean * (PANES - uEye.z);
  vec2 inverse = 1.0 / (way.xy - lean * way.z + vec2(1e-5));
  vec2 high = (vec2(SILL, HIGHEST) - q.y) * inverse.y;
  start = max(start, min(high.x, high.y));
  end = min(end, max(high.x, high.y));
  float left = windowOf(0.5 * (uEye.x + position.x)) - q.x;
  float sum = 0.0;
  for (int i = 0; i < ${LIGHTS}; i++) {
    vec2 across = (left + float(i) * EVERY + vec2(BAR, EVERY)) * inverse.x;
    sum += max(min(end, max(across.x, across.y)) - max(start, min(across.x, across.y)), 0.0);
  }
  return sum * length(way);
}
`;
