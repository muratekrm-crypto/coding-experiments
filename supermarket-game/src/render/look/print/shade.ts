/**
 * Light as flat shapes. Every point asks two questions, how much light comes from all sides and whether the sun or a lamp
 * finds it, and gets one of four inks for the answer: the paper in the sun, the ink itself, its partner in the shade, and
 * the deep one that all things share. Nothing here depends on where the eye is, so borders stand still while one walks.
 */
import { linear } from '../../material/inks';
import { DEEP, DUSK, FAR, glsl, PAPER, skins } from './inks';
import { KIND } from './kinds';

const column = (at: 1 | 2 | 3 | 4) => `vec3[${skins.length}](${skins.map((row) => glsl(row[at])).join(', ')})`;
const luma = ([r, g, b]: readonly [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** What stands on something has a dark foot with an edge, and goods throw a second, darker one into the shelf. */
export const contact = /* glsl */ `
vec3 contact(vec3 left) {
  float w = fwidth(left.g) * 0.75 + 0.002;
  float half1 = smoothstep(0.8 - w, 0.8 + w, left.g);
  float half2 = smoothstep(0.4 - w, 0.4 + w, left.g);
  return mix(vec3(0.3, 0.28, 0.48), mix(vec3(0.56, 0.5, 0.7), vec3(1.0), half1), half2);
}
`;

export const shade = /* glsl */ `
uniform float uOwnExposure;
uniform vec3 uOwnLevel;        // light on white in the middle of the shop, in the street, and how much of it is night
uniform vec3 uOwnSunInk;
uniform vec3 uOwnRoomInk;
uniform vec3 uOwnShadeInk;
uniform vec3 uOwnLampInk;
uniform vec3 uOwnCut;          // where daylight ends on the walls of a front room: height at the window, fall per metre into the room and across it
uniform int uOwnLampCount;
uniform vec4 uOwnLamps[16];    // place, 1 if it shines to all sides; half its length along x and z, strength

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const vec3 DEEP = ${glsl(DEEP)};
const vec3 FAR = ${glsl(FAR)};
const vec3 DUSK = ${glsl(DUSK)};
const vec3 PAPER = ${glsl(PAPER)};

float luma(vec3 colour) { return dot(colour, LUMA); }

/** The hand that cut the stencil: slow waves through the world, −1 to 1. */
float hand(vec3 p) {
  return 0.5 * sin(p.x * 6.1 + 1.7 * sin(p.z * 4.3 + 0.6) + 1.1) + 0.3 * sin(p.y * 7.7 + 1.9 * sin(p.x * 3.1)) + 0.2 * sin(p.z * 11.3 + 2.0 * sin(p.y * 5.7 + 2.0));
}

/** A border as soft as two pixels where v passes the edge. */
float cut(float edge, float v) {
  float w = clamp(fwidth(v), 1e-5, 0.3);
  return smoothstep(edge - w, edge + w, v);
}

/**
 * The large cut of the day: one slanting plane through a front room, from the head of its window down into the depth and
 * away from the sun. Below it lies the light of the window, above it the shade. It turns through the room with the hours.
 */
float window(vec3 p) {
  float middle = p.x < 8.25 ? 4.0 : p.x < 14.75 ? 11.5 : 18.0;
  return cut(0.0, uOwnCut.x + uOwnCut.y * min(p.z, 0.0) + uOwnCut.z * (p.x - middle) + 0.012 * hand(p) - p.y);
}

/** What the strongest lamp throws here: its cone has a clean edge on every wall. */
float lampLight(vec3 position, vec3 normal) {
  float most = 0.0;
  for (int i = 0; i < uOwnLampCount; i++) {
    vec4 at = uOwnLamps[2 * i];
    vec4 size = uOwnLamps[2 * i + 1];
    vec3 way = at.xyz + vec3(clamp(position.x - at.x, -size.x, size.x), 0.0, clamp(position.z - at.z, -size.y, size.y)) - position;
    float square = dot(way, way);
    float down = way.y * inversesqrt(square);
    float cone = max(smoothstep(0.2, 0.62, down), at.w * 0.7);
    most = max(most, size.z * cone * max(dot(normal, way) * inversesqrt(square), 0.0) / (square + 0.6));
  }
  return most;
}

/** Skin has its own partners, from light to dark. */
void skinOf(vec3 ink, out vec3 light, out vec3 dim, out vec3 seam, out vec3 sunlit) {
  const float KNOWN[${skins.length}] = float[${skins.length}](${skins.map(([ink]) => luma(linear(ink)).toFixed(4)).join(', ')});
  const vec3 LIGHT[${skins.length}] = ${column(1)};
  const vec3 DIM[${skins.length}] = ${column(2)};
  const vec3 SEAM[${skins.length}] = ${column(3)};
  const vec3 SUNLIT[${skins.length}] = ${column(4)};
  float x = luma(ink);
  int i = 0;
  while (i < ${skins.length - 2} && x > KNOWN[i + 1]) i++;
  float t = clamp((x - KNOWN[i]) / (KNOWN[i + 1] - KNOWN[i]), 0.0, 1.0);
  light = mix(LIGHT[i], LIGHT[i + 1], t);
  dim = mix(DIM[i], DIM[i + 1], t);
  seam = mix(SEAM[i], SEAM[i + 1], t);
  sunlit = mix(SUNLIT[i], SUNLIT[i + 1], t);
}

vec3 shade(Surface s, Light l) {
  int kind = int(s.metal * 16.0 + 0.5);
  // No two pulls from the press are the same: forty tins side by side are forty prints.
  s.ink *= 1.0 + (s.piece - 0.5) * (s.label > 0.5 ? vec3(0.14, 0.1, 0.03) : vec3(0.05, 0.035, 0.02));
  bool isBig = kind == ${KIND.plane} || kind == ${KIND.ground};
  float distance = length(uEye - s.position);
  float level = mix(uOwnLevel.x, uOwnLevel.y, outdoors);
  float night = uOwnLevel.z * (1.0 - outdoors);

  // The sun: one border, a little uneven, as if cut by hand.
  float facing = dot(s.face, l.sunward);
  // Where it only just grazes a wall the map of its shadows knows too little: there it fades, all of the wall at once.
  float grazing = mix(smoothstep(0.14, 0.32, facing), smoothstep(0.03, 0.1, facing), step(0.7, abs(s.face.y)));
  float sun = cut(mix(0.12, 0.5, smoothstep(0.1, 0.45, facing)), l.sunny + 0.05 * hand(s.position)) * (isBig ? grazing : cut(0.05 + 0.25 * s.skin, facing)) * step(0.05, l.sun.r);

  // Light from all sides. Threads and stitches only matter where it ends, so wool has a woolly border.
  vec3 turned = kind == ${KIND.cloth} || kind == ${KIND.hair} ? s.face + 0.5 * (s.normal - s.face) : s.face;
  float even = (luma(l.around) + dot(l.from, s.face)) / level;
  float light = (luma(l.around) + 1.35 * dot(l.from, turned)) / level;
  if (outdoors > 0.0) {
    even = mix(even, luma(l.ambient) / level, outdoors);
    light = mix(light, even, outdoors);
  }
  // Faces come first: they are read in any light, also with the window behind them.
  // Lamps hang above, and a chin in the shade looks like a beard: on skin light comes from the side.
  vec3 from = l.from * vec3(1.0, 1.0 - 0.85 * s.skin * night, 1.0);
  if (s.skin > 0.0) light = (1.45 + 0.9 * night) * (luma(l.around) + 0.8 * dot(from, turned)) / level;
  light *= mix(mix(0.22, 0.9, s.skin), 1.0, s.openness);
  if (s.skin > 0.0 || kind == ${KIND.cloth} || kind == ${KIND.hair}) {
    // A person always has a side in the shade, or a head would be a disc: away from the light, and below.
    float mean = luma(l.around);
    // The light of a printer always comes a little from one side: straight from the front it would draw nothing.
    vec3 way = mix(1.0, 0.6, s.skin) * from + vec3(mix(-0.75, -0.95, s.skin), mix(0.6, 0.5 - 0.25 * night, s.skin), 0.0) * mean;
    float form = 0.6 + 1.1 * (dot(way, turned) / length(way) + mix(0.42, 0.12, s.skin));
    // Two inks are enough for a face; the third only where it is truly dark.
    light = min(light, max(form, 0.3 * s.skin));
  }
  float lamp = night > 0.0 ? lampLight(s.position, normalize(s.face + vec3(0.0, 1.1 * s.skin, 0.0))) * 5.0 : 0.0;

  // On large plain surfaces one ink fades into the other, everywhere else it is cut.
  // Goods in a shelf are small, and there are thousands: from afar they get fewer tones, not finer ones.
  float small = 0.0;
#ifdef SHELVED
  small = smoothstep(2.2, 4.5, distance);
#endif
  float room = isBig ? smoothstep(0.3, 1.0, even) : mix(cut(0.6, light), smoothstep(0.1, 1.1, light), small);
  float deep = isBig ? smoothstep(0.42, 0.1, even) : (1.0 - cut(mix(0.27, 0.12, s.skin), light)) * (1.0 - small);
  bool isWall = kind == ${KIND.plane} || kind == ${KIND.wood};
  if (isWall && outdoors < 0.5) {
    // Behind the front rooms no window draws; there only the ceiling lies in the shade.
    // The wall around the window has all light behind it.
    float drawn = s.position.z > -6.1 ? window(s.position) * step(-0.7, s.face.z) : 1.0 - step(0.5, -s.face.y);
    room = min(room, mix(drawn, 1.0, kind == ${KIND.wood} ? night : 0.0));
  }
  if (isBig && night > 0.0) {
    float reached = smoothstep(0.12, 0.4, even);
    room = mix(room, max(cut(0.3, lamp) * reached, 0.0), night);
    deep = mix(deep, max(deep, 1.0 - cut(0.12, lamp) * reached), night);
  }
  float lit = uOwnLevel.z * outdoors * cut(1.5, light) + night * cut(isBig ? 0.62 : 0.5, lamp) * (isBig ? smoothstep(0.25, 0.5, even) : cut(0.42, light));

  float pale = smoothstep(0.1, 0.4, luma(s.ink));
  vec3 bright = s.ink;
  vec3 dim = s.shadeInk;
  vec3 dark = mix(DEEP, s.shadeInk, 0.12);
  // Warm light would turn mint into khaki; eyes know better.
  float cool = smoothstep(-0.1, 0.1, (s.ink.b - s.ink.r) / max(max(s.ink.r, s.ink.g), max(s.ink.b, 0.02)));
  vec3 sunInk = mix(uOwnSunInk, vec3(luma(uOwnSunInk)) * vec3(1.02, 1.0, 0.92), 0.65 * cool);
  vec3 sunlit = mix(s.ink * sunInk * 1.25, sunInk, 0.1 + 0.28 * pale);
  vec3 lampInk = mix(uOwnLampInk, vec3(luma(uOwnLampInk)) * vec3(1.03, 1.0, 0.88), 0.7 * cool);
  // Full white is kept for print, enamel and eyes: walls and paint are calmer, or they would be louder than the goods.
  if (isBig) {
    bright = mix(s.shadeInk, s.ink, 0.72);
    // Walls at night are the largest thing there is: blue, not grey.
    dark = mix(dark, DUSK * (0.35 + 0.75 * luma(s.shadeInk)), 0.7 * night);
  }
  if (!isBig && kind != ${KIND.enamel}) bright = mix(s.shadeInk, s.ink, 1.0 - 0.25 * smoothstep(0.55, 0.85, luma(s.ink)));
  if (s.label > 0.5) {
    dim = s.ink * vec3(0.58, 0.54, 0.74) + DEEP * 0.25;
    dark = mix(DEEP, s.ink, 0.16);
    sunlit = min(s.ink * sunInk * 1.3 + 0.04, vec3(1.0));
  }
  // Far away the deep ink is left out.
  float far = max(smoothstep(4.0, 12.0, distance), 0.7 * outdoors);
  dark = mix(dark, mix(mix(FAR, DUSK, night), dim, 0.4 - 0.2 * night), 0.65 * far);

  // In the sun a colour keeps its hue: what would be too bright grows less, and does not turn into lemon.
  sunlit /= max(1.0, max(sunlit.r, max(sunlit.g, sunlit.b)));

  vec3 seam = vec3(0.0);
  float hasSeam = 0.0;
  if (s.skin > 0.0) {
    vec3 a, b, c, d;
    skinOf(vInk, a, b, c, d);
    // Cheeks, ears and nose are printed with the ink of the seam: a round spot, not a blush.
    float warm = vGrain.z > 2.5 ? 0.0 : smoothstep(0.34, 0.52, s.uv.x);
    a = mix(a, c, 0.42 * warm);
    d = mix(d, c, 0.3 * warm);
    bright = mix(bright, a, s.skin);
    dim = mix(dim, b, s.skin);
    dark = mix(dark, mix(DEEP, b, 0.45), s.skin);
    sunlit = mix(sunlit, d, s.skin);
    seam = c;
    // A line of the same width everywhere, also where a cheek is almost flat.
    hasSeam = s.skin * (cut(0.6 - min(0.05, 2.0 * fwidth(light)), light) - room);
  }

  // The blue of the evening lies over everything, but thinner over skin and over what has to be read.
  vec3 hush = mix(uOwnShadeInk, mix(vec3(1.0, 0.93, 0.95), vec3(1.08, 0.86, 0.84), s.skin) * mix(0.75, 1.0, luma(uOwnShadeInk)), max(0.55 * s.skin, 0.45 * s.label));
  vec3 colour = mix(dim * hush, bright * mix(uOwnRoomInk, vec3(1.0), 0.4 * s.skin), room);
  colour = mix(colour, dark * mix(vec3(1.0), uOwnShadeInk, 0.5), deep);
  colour = mix(colour, seam * uOwnRoomInk, max(hasSeam, 0.0));
  // Skin takes less of the yellow, or everybody would be an orange.
  vec3 inLamp = mix(mix(bright * 1.12, vec3(1.0), 0.1 * pale) * lampInk, mix(bright, sunlit, 0.6) * mix(lampInk, vec3(1.0), 0.45), s.skin);
  colour = mix(colour, inLamp, lit);

  // Gloss, one shape for each material.
  float open = 1.0 - deep;
  vec3 beside = normalize(vec3(l.from.x, 0.0, l.from.z) + 1e-4);
  if (kind == ${KIND.tin} || kind == ${KIND.varnish}) {
#ifdef SHELVED
    // A tin has a white stripe and a thin one left of its middle, and grows dark at the right.
    vec2 ahead = normalize(vFront);
    vec2 level2 = s.face.xz / max(length(s.face.xz), 1e-3);
    float round = atan(ahead.y * level2.x - ahead.x * level2.y, dot(ahead, level2)) * step(abs(s.face.y), 0.5) + 0.16 * (s.piece - 0.5);
    float stripe = cut(-0.98, round) - cut(-0.74, round) + cut(-0.67, round) - cut(-0.62, round);
    float turnedAway = cut(0.92, round);
    float much = (kind == ${KIND.tin} ? 0.62 : 0.28) * (1.0 - small);
    colour = mix(colour, colour * vec3(0.62, 0.58, 0.78), turnedAway * open * (kind == ${KIND.tin} ? 1.0 : 0.6) * (1.0 - small));
    colour = mix(colour, PAPER * mix(vec3(0.6, 0.58, 0.72), vec3(1.0), room), stripe * much * open);
#endif
  } else if (kind == ${KIND.metal}) {
    // Sky above, a dark horizon, the floor below.
    float m = dot(s.face, normalize(vec3(beside.x, 1.0, beside.z)));
    float high = cut(0.8, m);
    float line = cut(0.02, m) - cut(0.3, m);
    colour = mix(colour, mix(dim, DEEP, 0.4), line * open * (1.0 - small));
    colour = mix(colour, mix(bright, PAPER, 0.7) * uOwnRoomInk, high * open);
  } else if (kind == ${KIND.enamel}) {
    float h = dot(s.face, normalize(vec3(beside.x * 0.7, 0.8, beside.z * 0.7)));
    colour = mix(colour, mix(bright, PAPER, 0.7) * uOwnRoomInk, cut(0.955, h) * room);
  } else if (kind == ${KIND.hair}) {
    float h = dot(turned, normalize(vec3(beside.x * 0.5, 1.0, beside.z * 0.5)));
    colour = mix(colour, mix(bright, PAPER, 0.2) * uOwnRoomInk, (cut(0.84, h) - cut(0.94, h)) * room);
  } else if (kind == ${KIND.wood}) {
    // Edges that hands have worn catch the light.
    colour = mix(colour, mix(bright, PAPER, 0.3) * uOwnRoomInk, cut(0.5, s.edge) * room);
  }
  colour = mix(colour, sunlit, sun);
  if (kind == ${KIND.eye}) {
    colour = s.ink * 0.7;
    colour = mix(colour, PAPER, cut(0.93, dot(s.face, normalize(s.view + 0.75 * normalize(vec3(beside.x, 1.2, beside.z))))));
  }
  // A lit window is the brightest thing in a dark street.
  if (s.glow > 0.0) colour = min(colour + s.ink * s.glow * (1.0 + 1.4 * uOwnLevel.z * outdoors), uOwnLampInk * 1.25 + 0.12);
  return colour / uOwnExposure;
}

vec4 shadeGlass(Surface s, Light l) {
  // Two slanting stripes, as every poster draws a pane. They lie on the glass.
  float across = dot(s.position, normalize(vec3(1.0, 0.55, 1.0)));
  float a = fract(across * 0.42 + 0.1);
  float stripe = cut(0.5, a) - cut(0.66, a) + cut(0.71, a) - cut(0.74, a);
  float share = 0.13 * stripe * step(0.97, max(abs(s.face.x), abs(s.face.z)));
  float opacity = clamp(s.opacity + share, 0.0, 1.0);
  vec3 body = s.ink * uOwnRoomInk * s.opacity + PAPER * uOwnRoomInk * share;
  return vec4((body + s.ink * s.glow) / uOwnExposure, opacity);
}
`;
