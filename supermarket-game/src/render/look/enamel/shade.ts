/**
 * Enamel: a shop as for a product photograph. Whatever has a polish shows the real windows in it, light comes from one
 * side, shade is cool and full of colour, and every kind of thing takes the light in its own way: tin has dark bands beside
 * the bright ones, boards are waxed where nobody walks, wool holds light in its fur, skin lets it in and turns it red.
 *
 * Nothing here fetches a picture. All of it is worked out from the light that the socket has brought anyway.
 */
import { frontShader } from './front';
import { FLOOR, KIND } from './kinds';
import { skinShader } from './skin';

const kind = (value: number) => value.toFixed(1);

const tools = /* glsl */ `
const vec3 EYE_FOR = vec3(0.2126, 0.7152, 0.0722);
float brightness(vec3 light) { return dot(light, EYE_FOR); }

float dice(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/** -1 to 1, from one hand's breadth to the next: nothing that hands have painted and polished is quite the same everywhere. */
float uneven(vec3 p) {
  return (sin(p.x * 5.1 + 1.7 * sin(p.y * 3.7 + p.z * 2.9)) + sin(p.y * 6.3 + 1.9 * sin(p.z * 4.1 - p.x * 2.3)) + sin(p.z * 5.7 + 1.5 * sin(p.x * 3.1 + p.y * 4.7))) / 3.0;
}

/** Share of light a glossy surface sends back, for light from everywhere. Fitted curves instead of a table. */
vec3 glossShare(vec3 atRight, float roughness, float facing) {
  vec4 r = roughness * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a = min(r.x * r.x, exp2(-9.28 * facing)) * r.x + r.y;
  vec2 share = vec2(-1.04, 1.04) * a + r.zw;
  return atRight * share.x + share.y;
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

/** Light in a corner has met its walls before: it is darker, but takes on their colour. */
vec3 inCorner(float openness, vec3 own) {
  vec3 ink = mix(vec3(brightness(own)), own, 0.7);
  vec3 a = 2.0404 * ink - 0.3324;
  vec3 b = -4.7951 * ink + 0.6417;
  vec3 c = 2.7552 * ink + 0.6903;
  return max(vec3(openness), ((openness * a + b) * openness + c) * openness);
}
`;

const light = /* glsl */ `
/** What the volume knows about this place besides the light on one surface. */
struct Room {
  vec3 mean;       // light from all sides
  float here;      // how bright that is
  vec3 main;       // direction most of it comes from
  float share;     // how much of it all that is, 0 to 1
  float day;       // 1 by day, 0 when only lamps are on
  float lantern;   // 1 for the shop at night, seen from the street
  float bright;    // what the film makes of this place: more where there is much light, less where there is little
};

Room roomAt(mat3x4 volume) {
  Room r;
  r.mean = max(vec3(volume[0].w, volume[1].w, volume[2].w), 1e-4);
  r.here = brightness(r.mean);
  vec3 way = volume[0].xyz * EYE_FOR.r + volume[1].xyz * EYE_FOR.g + volume[2].xyz * EYE_FOR.b;
  float size = length(way);
  r.main = way / max(size, 1e-5);
  r.share = clamp(size / (2.0 * r.here), 0.0, 1.0);
  r.day = smoothstep(0.08, 0.5, brightness(uHorizon));
  r.bright = outdoors < 0.5 ? sqrt(clamp(r.here / mix(0.34, 0.7, r.day), 0.15, mix(1.25, 3.0, r.day))) : 1.0;
  // Whoever stands out in the dark sees the whole shop glow.
  r.lantern = (1.0 - r.day) * step(0.3, uEye.z);
  r.bright *= 1.0 + 0.7 * r.lantern;
  return r;
}

/**
 * Light from all sides on a surface facing n. The volume is smooth, and a smooth light makes everything look like putty; so
 * this curve is steeper than the volume by itself, with the same sum. It is made for every colour, so what a lamp and what a
 * window sends keep their own sides. A smaller \`wrap\` lets it reach further around.
 */
vec3 fromAround(mat3x4 v, vec3 mean, vec3 n, vec3 wrap) {
  vec3 size = max(vec3(length(v[0].xyz), length(v[1].xyz), length(v[2].xyz)), 1e-5);
  vec3 along = vec3(dot(v[0].xyz, n), dot(v[1].xyz, n), dot(v[2].xyz, n)) / size;
  vec3 ratio = min(size / (2.0 * mean), 0.92);
  vec3 power = 1.0 + 2.0 * ratio * wrap;
  vec3 least = (1.0 - ratio) / (1.0 + ratio);
  return mean * (least + (1.0 - least) * (power + 1.0) * pow(clamp(0.5 + 0.5 * along, 0.0, 1.0), power));
}

/**
 * What is green or blue has little to answer to a golden sun with. A film shows it paler there, not brighter: otherwise a
 * green dado turns into a swimming pool.
 */
vec3 inSun(vec3 ink) {
  float most = max(max(ink.r, ink.g), max(ink.b, 0.02));
  float cool = smoothstep(0.0, 0.3, (max(ink.g, ink.b) - ink.r) / most);
  return mix(ink, vec3(brightness(ink)), 0.35 * cool) * (1.0 - 0.38 * cool);
}

/**
 * Film for daylight: what the sun has touched stays golden, and all that has its light from the sky or from a green dado turns
 * blue and green. At night it is the other way round, and lamps are islands of amber.
 */
vec3 developed(vec3 light, Room room, float dim, float share) {
  vec3 byDay = light * mix(vec3(0.95, 1.0, 1.05), vec3(0.76, 1.015, 1.14), dim);
  byDay = max(mix(vec3(brightness(byDay)), byDay, 1.75), 0.1 * byDay);
  vec3 byNight = light * mix(vec3(0.66, 0.92, 1.34), vec3(1.16, 1.0, 0.76), max(smoothstep(0.08, 0.34, room.here), room.lantern));
  return mix(light, mix(byNight, byDay, room.day), share);
}

/** Air between the thing and the eye: a breath of it everywhere, so that what is far off grows calm, and gold in the way of the sun. */
vec3 throughRoom(vec3 light, Surface s, vec3 mean) {
  // From indoors the street is bright, but a film can take it.
  light *= 1.0 - 0.24 * step(0.5, outdoors) * (1.0 - smoothstep(-0.3, 0.3, uEye.z));
  if (outdoors < 0.5) light = mix(light, mix(mean, vec3(brightness(mean)), 0.6) * vec3(0.88, 0.98, 1.0), 1.0 - exp(-max(length(uEye - s.position) - 2.0, 0.0) * 0.012));
#ifdef GLOSS
  float toSun = max(-dot(s.view, uSun), 0.0);
  light += uSunColour * vec3(1.0, 0.8, 0.55) * sunlitWay(s.position) * (0.001 + 0.007 * toSun * toSun * toSun);
#endif
  return light;
}
`;

const solid = /* glsl */ `
vec3 shade(Surface s, Light l) {
  float kind = floor(s.metal * 0.5 + 0.01) * 2.0;
  s.metal = clamp(s.metal - kind, 0.0, 1.0);
  bool isIn = outdoors < 0.5;
  Room room = roomAt(l.volume);
#ifdef GLOSS
  if (isIn && l.sunny > 0.0) l.sun *= ripples(s.position);
#endif
  if (s.skin > 0.3) return throughRoom(skin(s, l, room), s, room.mean);
  if (kind == ${kind(KIND.eye)}) return throughRoom(eye(s, l, room), s, room.mean);

  // Three coats of paint fill the grain of the wood.
  if (kind == ${kind(KIND.paint)}) s.normal = normalize(mix(s.normal, s.face, 0.5));
  float facing = clamp(dot(s.normal, s.view), 0.02, 1.0);
#if defined(SHELVED) || !defined(GLOSS)
  float hand = 0.0;
#else
  float hand = uneven(s.position);
#endif
  vec3 ink = s.ink * (1.0 + 0.22 * s.edge + 0.035 * hand);
  bool isMatt = kind == ${kind(KIND.matt)};
  bool isPaint = kind == ${kind(KIND.paint)};
  bool isPrinted = s.label > 0.5;
  // Tinplate shines through its print; card and paper have none under it.
  bool isTin = isPrinted && s.metal > 0.25;

  // Light from everywhere.
  vec3 plainly = max(lightFrom(l.volume, s.normal), 1e-4);
  vec3 ambient = l.ambient;
  if (isIn) {
    ambient *= clamp(fromAround(l.volume, room.mean, s.normal, vec3(1.0)) / plainly, 0.3, 2.2) * room.bright;
#ifdef SHELVED
    // A shelf is lit so that one finds things in it.
    ambient *= 1.3 / sqrt(clamp(room.bright, 0.25, 1.0));
#endif
  }
  float dim = 1.0 - smoothstep(0.25, 0.9, brightness(ambient) * s.openness / mix(0.3, 0.7, room.day));
  if (isIn) ambient = developed(ambient, room, dim, isPrinted ? 0.55 : 1.0);
  else ambient = lampsApart(ambient, forInk(plainly, s.ink), room.day);
  // An ink in the shade is not greyer, it is deeper.
  vec3 deeper = ink * mix(vec3(1.0), ink / max(max(ink.r, ink.g), max(ink.b, 0.02)), dim * (isMatt || isPrinted ? 0.25 : 0.5));

  float sun = max(dot(s.normal, l.sunward), 0.0) * l.sunny;
  vec3 sunlight = l.sun * sun;
#ifdef LABELS
  // Print stays readable in the full sun: white gives in first, and the ink on it gets darker instead of paler.
  float much = brightness(sunlight + ambient);
  float over = max(much - 0.8, 0.0);
  float held = (0.8 + over / (1.0 + 1.25 * over)) / max(much, 0.8);
  sunlight *= much > 0.8 ? held : 1.0;
  ambient *= much > 0.8 ? held : 1.0;
  ink = pow(max(ink, 1e-4), vec3(1.0 + 0.45 * min(over, 1.2)));
#endif
  vec3 corner = inCorner(s.openness, ink);
#ifdef SHELVED
  // Even the last tin of a row gets a little sky on its label.
  corner = mix(corner, vec3(0.8, 1.0, 1.12), isPrinted ? 0.3 : 0.12);
#endif
  vec3 light = (1.0 - s.metal) * (inSun(ink) * sunlight + deeper * ambient * corner);

  // Gloss needs a free way in the mirror direction, so it leaves corners sooner than matt light does. What a metal mirrors
  // in a corner is the corner, which is dim but not black.
  float open = clamp(pow(facing + s.openness, exp2(-16.0 * s.roughness - 1.0)) - 1.0 + s.openness, 0.0, 1.0);
  open = mix(open, 0.35 + 0.65 * open, s.metal) * s.sheen;
  float roughness = s.roughness;
  float coat = s.coat;
  float polish = 0.14;
  vec3 normal = s.normal;
  float wax = 1.0;
  if (kind == ${kind(KIND.floor)}) {
    // Waxed where nobody walks, dull where everybody does, and every board lies a little differently.
    float worn = clamp((1.0 - vSurface.x / ${kind(FLOOR.roughness)}) / 0.3, 0.0, 1.0);
    wax = clamp((1.0 - smoothstep(0.12, 0.7, worn)) * (0.8 + 0.3 * hand), 0.0, 1.0);
    roughness = polish = mix(0.62, 0.26, wax) + 0.5 * (s.roughness - vSurface.x);
    coat = mix(0.04, 1.0, wax);
    float board = (s.position.x - roomOf(s.position.x)) / boardOf(s.position.x);
    float nth = floor(board);
    normal = normalize(normal + vec3((board - nth - 0.5) * 0.02 + (dice(vec2(nth, 7.0)) - 0.5) * 0.03, 0.0, (dice(vec2(nth, 19.0)) - 0.5) * 0.012));
  } else if (coat > 0.3) {
    // Enamel has run a little before it was hard.
    normal = normalize(normal + 0.012 * vec3(sin(s.position.y * 23.0 + s.position.z * 7.0 + 2.0 * hand), sin(s.position.x * 19.0 + s.position.z * 17.0 + hand), sin(s.position.x * 21.0 + s.position.y * 9.0)));
    coat = min(isPaint ? 2.2 * coat : coat, 1.0) * (0.85 + 0.15 * hand);
  }
  bool isCoated = coat > 0.01;
  polish = calm(isCoated && s.metal < 0.1 ? polish : roughness, s);

  // What it mirrors: the picture of the room, with the windows drawn into it anew, sharp and with their bars.
  vec3 mirrored = reflect(-s.view, normal);
  vec3 picture = mix(l.mirror, vec3(brightness(l.mirror)), 0.55 * s.metal);
  vec3 window = vec3(0.0);
  vec3 painted = vec3(0.0);
#ifdef GLOSS
  if (isIn) {
    vec3 at = s.position;
    vec3 ray = mirrored;
#ifndef SHELVED
    // Enamel on a lamp or a scale is round and finds the window from almost everywhere.
    if (isPaint) {
      ray = normalize(vec3(ray.x, 0.15 * ray.y, ray.z));
      at.y = 1.5;
    }
#endif
    // Not through shelves and people: the light from there says whether the way is free.
    float free = smoothstep(0.55, 1.15, brightness(isPaint ? lightFrom(l.volume, ray) : l.soft) / room.here) * smoothstep(0.02, 0.25, room.here);
#ifdef SHELVED
    // A tin is photographed with a tall window beside it: how high the real one hangs does not matter. No two are quite alike.
    // It stands a little to the left, where it leaves the name alone.
    ray = normalize(vec3(ray.x + (isTin ? 0.55 : 0.0) + 0.16 * (s.piece - 0.5), 0.12 * ray.y, ray.z));
    at.y = 1.5;
    free *= smoothstep(0.7, 1.1, mirrorLight(ray, vFront, vShelf)) * (!isPrinted ? 1.8 : isTin ? 0.5 + 0.35 * s.piece : 0.4);
#endif
#ifdef SHELVED
    vec2 seen = frontIn(at, ray, 0.6 * polish) * free;
#else
    vec2 seen = frontIn(at, ray, polish) * free;
    float upright = isPaint ? 1.0 - smoothstep(0.2, 0.5, abs(normal.y)) : 0.0;
    float onPaint = upright > 0.0 ? glassOn(s.position, mirrored) * free * (1.0 - s.edge) * (1.0 - smoothstep(0.0, 0.02, s.bend)) : 0.0;
    seen = mix(seen, vec2(0.0), upright);
    painted = behindGlass(0.2) * 0.22 * (0.35 + brightness(ink)) * onPaint * upright;
#endif
    window = behindGlass(mirrored.y) * (isPaint ? 8.0 : 4.6) * seen.x;
    // The wall beside a window has its back to the light: that is the dark band next to the bright one.
    float beside = clamp(seen.y * (1.0 - seen.x), 0.0, 1.0);
    picture *= 1.0 - 0.55 * beside;
#ifdef SHELVED
    if (isTin) light *= (1.0 - 0.22 * beside * (1.0 - smoothstep(0.1, 0.6, abs(ray.x)))) * (0.62 + 0.38 * smoothstep(0.1, 0.7, facing));
#endif
  } else {
    picture = streetIn(s.position, mirrored, polish) * mix(0.35, 1.0, s.openness) + lampsIn(s.position, mirrored, polish) * (1.0 - 0.8 * s.metal);
  }
#endif
  picture = picture * room.bright + window;
  // Seen in green paint, a golden evening is still seen in green paint.
  if (isIn && s.metal < 0.5) picture = forInk(developed(picture, room, 0.4, 0.5), ink);

  vec3 highlight = vec3(0.0);
  if (kind == ${kind(KIND.cloth)}) {
    // Wool has a fine fur that holds the light at its edge. Cotton has less of it.
    float fur = pow(1.0 - facing, 2.2) * smoothstep(0.0, 0.2, facing) * (0.35 + 0.65 * smoothstep(0.86, 0.96, s.roughness));
    vec3 pale = mix(sqrt(ink), vec3(brightness(sqrt(ink))), 0.25);
    light *= 0.96 - 0.12 * facing;
    light += pale * fur * 0.4 * (l.soft * room.bright + l.sun * l.sunny * 0.35) * s.openness;
  } else if (kind == ${kind(KIND.hair)}) {
    // A band of light runs around the head, below the crown.
    float band = pow(max(1.0 - abs(dot(s.normal, normalize(room.main + s.view + vec3(0.0, 0.35, 0.0))) - 0.93) * 7.0, 0.0), 2.0);
    light += (ink * 0.8 + 0.05) * band * room.mean * 1.1 * s.openness * room.bright;
    light += sunlight * mix(vec3(0.04), ink, 0.5) * spot(s.normal, s.view, l.sunward, 0.42);
  } else {
    // Under a varnish little is left to shine. The ink of a metal is how it looks in a room; the metal itself is brighter.
    vec3 atRight = mix(vec3(0.04 * (1.0 - 0.7 * min(coat, 1.0))), sqrt(ink), s.metal);
    float matt = isMatt && !isPrinted ? 0.15 : 1.0;
    light += (isCoated ? l.soft * room.bright : picture) * glossShare(atRight, roughness, facing) * open * matt;
    highlight = sunlight * atRight * spot(s.normal, s.view, l.sunward, roughness) * matt;
    if (isCoated) {
      float share = min(coat, 1.0) * (1.0 - 0.7 * s.label) * (0.045 + 0.955 * pow(1.0 - facing, 5.0)) * mix(0.4, 1.0, wax);
      light = light * (1.0 - share) + (picture * share + painted * coat) * open;
      highlight += sunlight * 0.045 * min(coat, 1.0) * spot(normal, s.view, l.sunward, calm(kind == ${kind(KIND.floor)} ? roughness : 0.16, s));
    }
  }
  return throughRoom(light + min(highlight, vec3(3.0)) + ink * s.glow, s, room.mean);
}
`;

const outside = /* glsl */ `
/** Street lamps make pools. What lies between them belongs to the night, and the night is blue. */
vec3 lampsApart(vec3 light, vec3 fromSky, float day) {
  if (uLampCount == 0) return light;
  vec3 lamps = max(light - fromSky, 0.0);
  float much = brightness(lamps);
  lamps *= mix(clamp(much * 1.4, 0.08, 0.9), 1.0, day) * mix(vec3(1.12, 0.92, 0.72), vec3(1.0), day);
  return fromSky * mix(vec3(0.8, 1.02, 1.2), vec3(1.0), day) + lamps;
}

/** The same lamps in enamel and glass: long upright streaks, as in the door of a car. */
vec3 lampsIn(vec3 position, vec3 mirrored, float roughness) {
  vec3 sum = vec3(0.0);
  vec2 ray = mirrored.xz;
  float level = max(length(ray), 0.05);
  float sharp = 2.0 / max(roughness * roughness * roughness, 0.012);
  for (int i = 0; i < uLampCount; i++) {
    vec3 at = uLamps[2 * i].xyz - position;
    vec4 kind = uLamps[2 * i + 1];
    float away = max(length(at.xz), 0.05);
    float apart = mirrored.y / level - at.y / away;
    float streak = pow(max(dot(ray, at.xz) / (level * away), 0.0), sharp) / (1.0 + 7.0 * apart * apart);
    sum += kind.rgb * (1.0 - min(kind.w, 1.0)) * streak / (1.0 + 0.03 * away * away);
  }
  return sum;
}
`;

const glass = /* glsl */ `
vec4 shadeGlass(Surface s, Light l) {
  float facing = clamp(abs(dot(s.normal, s.view)), 0.02, 1.0);
  // Old glass was drawn, not poured: what it mirrors swims a little.
  vec3 normal = normalize(s.normal + 0.02 * vec3(sin(s.position.y * 9.0 + 2.0 * sin(s.position.x * 5.0)), sin(s.position.x * 8.0 + 1.5 * sin(s.position.y * 6.0)), 0.0));
  float share = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
  float sun = abs(dot(s.normal, l.sunward)) * l.sunny;
  vec3 picture = l.mirror;
#ifdef GLOSS
  vec3 mirrored = reflect(-s.view, dot(normal, s.view) < 0.0 ? -normal : normal);
  if (outdoors < 0.5) {
    float here = brightness(vec3(l.volume[0].w, l.volume[1].w, l.volume[2].w));
    picture += behindGlass(mirrored.y) * 4.6 * frontIn(s.position, mirrored, 0.12).x * smoothstep(0.4, 1.1, brightness(l.soft) / max(here, 1e-3));
  } else if (s.view.z > 0.0) picture = streetIn(s.position, mirrored, 0.05) + lampsIn(s.position, mirrored, 0.2);
#endif
  vec3 body = s.ink * (l.ambient + l.sun * sun * 0.6) * s.opacity * (1.0 - share);
  vec3 gloss = picture * share + l.sun * l.sunny * spot(s.normal, s.view, l.sunward, calm(0.1, s)) * 0.04;
  return vec4(body + gloss + s.ink * s.glow, clamp(s.opacity + share, 0.0, 1.0));
}
`;

export const shade = tools + frontShader + light + skinShader + outside + solid + glass;
