/**
 * Everything solid, as for a product photograph. Whatever has a polish shows the real windows in it, light comes from one
 * side, shade is violet and full of colour, and every kind of thing takes the light in its own way: tin has dark bands
 * beside the bright ones, boards are waxed where nobody walks, wool holds light in its fur, skin lets it in and turns red.
 *
 * Nothing here fetches a picture but the one of the room. Whatever only some things need stands behind ONLY_IF, so that the
 * others do not pay for it.
 */
import { frontShader } from './front';
import { glassShader } from './glass';
import { FLOOR, KIND } from './kinds';
import { roomShader } from './room';
import { plain } from './plain';
import { skinShader } from './skin';

const kinds = Object.entries(KIND).map(([name, value]) => `const float ${name.toUpperCase()} = ${value.toFixed(1)};`).join('\n');

const solid = /* glsl */ `
/** How much of the colour of the light one leaves out who knows this thing: little on a wall, much on hair and print. */
float knownAs(float kind, bool isPrinted, float cool) {
  float known = kind == HAIR ? 0.7 : isPrinted ? uKnown : kind == CLOTH ? 0.5 : kind == MATT || kind == FLOOR ? 0.2 : 0.4;
  return max(known, 0.8 * cool);
}

/** The glass of a lamp that is on. One sees where the light comes from: a white heart, and amber around it towards the edge. */
vec3 lampBehind(Surface s, float facing) {
  float heart = facing * facing;
  float shine = heart;
  // The panes of a lantern are flat. There it depends on how close one looks past the flame.
  if (outdoors > 0.5) {
    for (int i = 0; i < uLampCount; i++) {
      vec3 to = uLamps[2 * i].xyz - s.position;
      if (uLamps[2 * i + 1].w > 0.5 || dot(to, to) > 0.3) continue;
      vec3 beside = to - s.view * dot(to, s.view);
      float square = dot(beside, beside);
      heart = 1.0 / (1.0 + square * 420.0);
      shine = heart * heart;
    }
  }
  return s.glow * (mix(vec3(0.95, 0.42, 0.12), vec3(1.5, 0.95, 0.45), heart) + vec3(4.4, 3.6, 2.4) * shine * shine);
}

vec3 solid(Surface s, Light l, Room room, float kind) {
  bool isIn = outdoors < 0.5;
  bool isPaint = kind == PAINT;
  bool isPrinted = s.label > 0.5;
  bool isMetal = s.metal > 0.25 && !isPrinted;
  // Tinplate shines through its print; card and paper have none under it.
  bool isTin = s.metal > 0.25 && isPrinted;
  float facing = clamp(dot(s.normal, s.view), 0.02, 1.0);
#ifndef SHELVED
  float hand = 0.0;
  ONLY_IF(s.coat > 0.01) hand = uneven(s.position);
#else
  const float hand = 0.0;
#endif
  vec3 ink = s.ink * (1.0 + 0.22 * s.edge + 0.035 * hand);
  float most = max(max(ink.r, ink.g), max(ink.b, 0.02));
  float share = 1.0 / most;
  // 1 for inks that are green or blue, and 1 for white, cream and grey.
  float cool = smoothstep(-0.03, 0.12, (max(ink.b, 0.75 * ink.g) - ink.r) * share);
  float pale = smoothstep(0.3, 0.65, min(min(ink.r, ink.g), ink.b) * share);
  // Tin and steel are grey, whatever the sky does. Brass stays brass.
  if (isMetal) ink = mix(ink, brightness(ink) * vec3(1.05, 1.0, 0.93), cool);
  float known = knownAs(kind, isPrinted, cool);

  // Light from everywhere.
  vec3 ambient = vec3(0.0);
  float dim = 0.0;
#ifndef SHELVED
  ONLY_IF(isIn)
#endif
  {
    ambient = fromAround(l.volume, room, s.normal) * room.bright;
#ifdef SHELVED
    // A shelf is lit so that one finds things in it.
    ambient *= uShelf * inversesqrt(clamp(room.bright, 0.25, 1.0));
#endif
    dim = 1.0 - smoothstep(0.25, 0.9, brightness(ambient) * s.openness * uDim);
    // Letters on a pane hang between shop and street, and have the lamps of both.
    ambient = developed(ambient, room, dim, known, cool, pale) + l.lamps;
#if !defined(SHELVED) && !defined(LABELS)
    ONLY_IF(uPoolCount > 0) {
      float pool = poolAt(s.position, s.face) * smoothstep(0.02, 0.12, room.here);
      ambient *= mix(mix(mix(vec3(0.62, 0.65, 0.9), vec3(1.0, 0.96, 0.9), smoothstep(0.05, 0.2, room.here)), vec3(1.28, 1.24, 1.16), pool), vec3(1.0), uDay);
    }
#endif
  }
  ONLY_IF(!isIn) ambient = inStreet(l, room, s.normal, cool);

  float sun = max(dot(s.normal, l.sunward), 0.0) * l.sunny;
  ONLY_IF(isIn && sun > 0.0) sun *= ripples(s.position);
  vec3 sunlight = l.sun * sun;
  float strength = sun * uSunBright;
#ifndef LABELS
  sunlight = mix(sunlight, strength * vec3(1.06, 1.0, 0.86), 0.4 * cool);
#else
  // Print stays readable in the full sun: however much light falls on it, white stays under white, and the gold of the light
  // is known and half left out.
  float all = strength + brightness(ambient);
  float over = max(all - 0.8, 0.0);
  float held = min((0.8 + over / (1.0 + 2.4 * over)) / max(all, 0.01), 1.0);
  sunlight = mix(sunlight, strength * vec3(1.045, 1.0, 0.9), 0.65 + 0.14 * cool) * held;
  ambient *= held;
  // The film takes contrast from what is very light and from what is very dark: so there print gets darker inks.
  // White stays white.
  ink = mix(ink, 1.2 * ink * ink, s.label * (0.12 + 0.55 * over / (0.6 + over) + 0.25 * dim));
#endif
  // An ink in the shade is not greyer, it is deeper, and leans towards violet: as bright as before, but a third of the way to
  // indigo by day, two thirds at night.
  float deep = dim * (kind == MATT || isPrinted ? 0.25 : 0.5);
  float violet = isMetal ? 0.0 : dim * uViolet;
  vec3 deeper = ink * ((1.0 - violet) * (1.0 - deep + ink * (deep * share)) + violet * vec3(0.97, 0.93, 1.8)) + vec3(0.0, 0.0, 0.07 * violet);
  vec3 corner = inCorner(s.openness, ink);
#ifdef SHELVED
  // Even the last tin of a row gets a little sky on its label.
  corner = mix(corner, vec3(0.85, 1.0, 1.1), isPrinted ? 0.3 : 0.12);
#endif
  // What is green or blue has little to answer to a golden sun with. A film shows it paler there, not brighter: otherwise a
  // green dado turns into a swimming pool.
  vec3 inSun = mix(ink, vec3(brightness(ink)), 0.35 * cool) * (1.0 - 0.38 * cool);
  vec3 light = (1.0 - s.metal) * (inSun * sunlight + deeper * ambient * corner);

  vec3 highlight = vec3(0.0);
#ifndef SHELVED
  ONLY_IF(kind == CLOTH) {
    // Wool has a fine fur that holds the light at its edge. Cotton has less of it.
    float away = 1.0 - facing;
    float fur = away * away * smoothstep(0.0, 0.2, facing) * (0.35 + 0.65 * smoothstep(0.86, 0.96, s.roughness));
    light *= 0.96 - 0.12 * facing;
    light += sqrt(ink) * 0.62 * fur * (ambient + sunlight * 0.35) * s.openness;
    // The coat of an animal is combed and shines a little. What is black has nothing else to show its form with.
    ONLY_IF(s.roughness > 0.965) light += min((lightFrom(l.volume, reflect(-s.view, s.normal)) + l.lamps * 3.0 + sunlight * 0.25) * (0.013 + 0.15 * away * away * away) * s.openness, vec3(0.08));
  }
#ifdef SKINNED
  ONLY_IF(kind == HAIR) {
    // A band of light runs around the head, below the crown.
    float band = max(1.0 - abs(dot(s.normal, normalize(room.main + s.view + vec3(0.0, 0.35, 0.0))) - 0.93) * 7.0, 0.0);
    light += (ink * 0.8 + 0.05) * band * band * ambient * 1.1 * s.openness;
    light += sunlight * mix(vec3(0.04), ink, 0.5) * spot(s.normal, s.view, l.sunward, 0.42);
  }
#endif
#endif
  bool isPolished = s.coat > 0.01 || s.metal > 0.1 || s.roughness < 0.6;
  ONLY_IF(kind != CLOTH && kind != HAIR && isPolished) light = polished(light, s, l, room, kind, ink, sunlight, hand, highlight);
  vec3 burning = ink * s.glow;
#ifndef SHELVED
  ONLY_IF(kind == LAMP && s.glow > 0.01) burning = lampBehind(s, facing);
#endif
  // Brighter than this it would only make wires and thin edges sparkle.
  return light + min(highlight, vec3(2.2)) + burning;
}

`;

const ending = /* glsl */ `
/** Air between the thing and the eye: a breath of it everywhere, so that what is far off grows calm, and gold in the way of the sun. */
vec3 throughRoom(vec3 light, Surface s, Room room) {
  if (outdoors >= 0.5) light *= uAhead;
  // Whoever stands out in the dark sees one warm lamp behind the panes, and no white one.
  ONLY_IF(outdoors < 0.5 && uLantern > 0.0) light = max(mix(light, mix(vec3(brightness(light)), light, 1.1) * vec3(0.9, 0.76, 0.57), uLantern), 0.0);
#ifdef GLOSS
  float far = max(length(uEye - s.position) - 2.0, 0.0) * 0.012 * step(outdoors, 0.499);
  light = mix(light, mix(room.mean, vec3(room.here), 0.6) * vec3(0.96, 0.96, 1.04), far / (1.0 + far));
  // Only for looks towards the sun: with it behind one, nobody sees that air.
  float toSun = -dot(s.view, uSun);
  ONLY_IF(uSunColour.r > 0.0 && toSun > 0.15) light += uSunColour * vec3(1.0, 0.8, 0.55) * sunlitWay(s.position) * (0.0036 * toSun * toSun * toSun);
#endif
  return light;
}

vec3 shade(Surface s, Light l) {
  float kind = floor(s.metal * 0.5 + 0.01) * 2.0;
  s.metal = clamp(s.metal - kind, 0.0, 1.0);
  Room room = roomAt(l.volume);
  vec3 light = vec3(0.0);
#ifdef SKINNED
  bool isSkin = s.skin > 0.3;
  bool isEye = kind == EYE;
  ONLY_IF(isSkin) light = skin(s, l, room);
  ONLY_IF(isEye) light = eye(s, l, room);
  ONLY_IF(!isSkin && !isEye) light = solid(s, l, room, kind);
#else
  light = solid(s, l, room, kind);
#endif
  return throughRoom(light, s, room);
}
`;

/**
 * The same for goods, which fill most of the pictures of this game: shorter, and without the picture of the room. What one
 * sees of it in a tin is the window, and that is a formula.
 */
const polishOfGoods = /* glsl */ `
vec3 polished(vec3 light, Surface s, Light l, Room room, float kind, vec3 ink, vec3 sunlight, float hand, inout vec3 highlight) {
  bool isPrinted = s.label > 0.5;
  bool isTin = s.metal > 0.25 && isPrinted;
  float facing = clamp(dot(s.normal, s.view), 0.02, 1.0);
  // What a metal mirrors in a corner is the corner, which is dim but not black.
  float open = mix(s.openness, 0.35 + 0.65 * s.openness, s.metal) * s.sheen;
  // The very last pixel of something round would mirror the sky like a white hair.
  float steady = 1.0 / (1.0 + 60.0 * s.bend);
  vec3 mirrored = reflect(-s.view, s.normal);
  float way = mirrorLight(mirrored, vFront, vShelf);
  vec3 soft = lightFrom(l.volume, mirrored);
  vec3 picture = (soft + l.gleam + l.lamps * 0.7 * s.metal) * way * room.bright;
  picture = mix(picture, vec3(brightness(picture)), max(0.7 * s.metal, 0.5));
  ONLY_IF(outdoors < 0.5) {
    // A tin is photographed with a tall window beside it: how high the real one hangs does not matter. No two are quite alike.
    // It stands a little to the left, where it leaves the name alone.
    vec3 ray = normalize(vec3(mirrored.x + (isTin ? 0.55 : 0.0) + 0.16 * (s.piece - 0.5), 0.12 * mirrored.y, mirrored.z));
    float free = smoothstep(0.55, 1.15, brightness(soft) * room.under) * smoothstep(0.02, 0.25, room.here) * smoothstep(0.7, 1.1, way);
    // From afar a rim is a pixel wide: it would glitter while one walks, and go out at once where the simple shape takes over.
    free *= !isPrinted ? 1.8 * steady * s.near * s.near * s.near : s.bend < 1e-7 ? 0.12 : isTin ? 0.5 + 0.35 * s.piece : 0.4;
    vec2 seen = frontIn(vec3(s.position.x, 1.5, s.position.z), ray, 0.6 * (s.coat > 0.01 && s.metal < 0.1 ? 0.14 : s.roughness)) * free;
    // The wall beside a window has its back to the light: that is the dark band next to the bright one.
    float beside = clamp(seen.y * (1.0 - seen.x), 0.0, 1.0);
    picture = picture * (1.0 - 0.55 * beside) + (3.4 * uHorizon + 0.5 * uSunColour * max(uSun.y, 0.0)) * seen.x;
    if (isTin) light *= (1.0 - 0.22 * beside * (1.0 - smoothstep(0.1, 0.6, abs(ray.x)))) * (0.62 + 0.38 * smoothstep(0.1, 0.7, facing));
  }
  // Nothing made of metal is ever black: somebody holds a white card over it, and a dark one below.
  picture = max(picture, s.metal * room.here * room.bright * mix(0.34, 0.9, smoothstep(-0.25, 0.2, mirrored.y)));
  // A flat front seen straight on would send the whole window back at once, and nobody could read it.
  if (isPrinted && s.bend < 1e-7) picture *= 0.35;
  vec3 atRight = mix(vec3(0.04 * (1.0 - 0.7 * s.coat)), sqrt(ink), s.metal);
  light += (s.coat > 0.01 ? soft * room.bright : picture) * glossShare(atRight, mix(1.0, s.roughness, steady), facing) * open;
  float away = 1.0 - facing;
  float square = away * away;
  float share = s.coat * (1.0 - 0.7 * s.label) * (0.045 + 0.955 * steady * square * square * away);
  light = light * (1.0 - share) + picture * share * open;
  ONLY_IF(l.sunny > 0.0) highlight = sunlight * (atRight + 0.045 * s.coat) * spot(s.normal, s.view, l.sunward, s.roughness) * s.sheen * (1.0 - 0.8 * s.label);
  return light;
}
`;

const polish = /* glsl */ `
/** What lies on top: varnish, enamel, wax and metal, and what they mirror. */
vec3 polished(vec3 light, Surface s, Light l, Room room, float kind, vec3 ink, vec3 sunlight, float hand, inout vec3 highlight) {
  bool isIn = outdoors < 0.5;
  bool isPaint = kind == PAINT;
  bool isPrinted = s.label > 0.5;
  float facing = clamp(dot(s.normal, s.view), 0.02, 1.0);
  // What a metal mirrors in a corner is the corner, which is dim but not black.
  float open = mix(s.openness, 0.35 + 0.65 * s.openness, s.metal) * s.sheen;
  float roughness = s.roughness;
  float coat = s.coat;
  float polish = 0.14;
  float wax = 1.0;
  vec3 normal = s.normal;
#ifndef LABELS
  ONLY_IF(kind == FLOOR) {
    // Waxed where nobody walks, dull where everybody does, and every board lies a little differently.
    float worn = clamp((1.0 - vSurface.x / ${FLOOR.roughness.toFixed(2)}) / 0.3, 0.0, 1.0);
    wax = clamp((1.0 - smoothstep(0.12, 0.7, worn)) * (0.8 + 0.3 * hand), 0.0, 1.0);
    roughness = polish = mix(0.62, 0.26, wax) + 0.5 * (s.roughness - vSurface.x);
    coat = mix(0.04, 1.0, wax);
    float board = (s.position.x - roomOf(s.position.x)) / boardOf(s.position.x);
    float nth = floor(board);
    normal = normalize(normal + vec3((board - nth - 0.5) * 0.02 + (dice(vec2(nth, 7.0)) - 0.5) * 0.03, 0.0, (dice(vec2(nth, 19.0)) - 0.5) * 0.012));
  }
#endif
  if (coat > 0.3 && kind != FLOOR) coat = min(isPaint ? 2.2 * coat : coat, 1.0) * (0.85 + 0.15 * hand);
  // Enamel has run a little before it was hard.
  ONLY_IF(coat > 0.3 && kind != FLOOR) normal = normalize(normal + 0.012 * vec3(sin(s.position.y * 23.0 + s.position.z * 7.0 + 2.0 * hand), sin(s.position.x * 19.0 + s.position.z * 17.0 + hand), 0.0));
  bool isCoated = coat > 0.01;
  // The very last pixel of something round would mirror the sky like a white hair.
  float steady = 1.0 / (1.0 + 60.0 * s.bend);
  polish = calm(isCoated && s.metal < 0.1 ? polish : roughness, s);

  vec3 mirrored = reflect(-s.view, normal);
  vec3 soft = lightFrom(l.volume, mirrored);
  vec3 painted = vec3(0.0);
  vec3 picture = vec3(0.0);
  ONLY_IF(isIn) {
    // Leaf and brass catch a lamp from every side.
    picture = mirrorAt(s.position, mirrored, polish, soft) + l.gleam + l.lamps * 0.7 * s.metal;
    picture = mix(picture, vec3(brightness(picture)), 0.7 * s.metal);
    // What it mirrors: the picture of the room, with the windows drawn into it anew, sharp and with their bars. Not through
    // shelves and people: the light from there says whether the way is free.
    float free = smoothstep(0.55, 1.15, brightness(soft) * room.under) * smoothstep(0.02, 0.25, room.here);
    vec2 seen = vec2(0.0);
    float upright = isPaint ? 1.0 - smoothstep(0.2, 0.5, abs(normal.y)) : 0.0;
    if (upright > 0.5) {
      // Upright boards have it as a picture of its own.
      if (s.position.z < 0.2) painted = behindGlass(0.2) * 0.22 * (0.35 + brightness(ink)) * glassAt(onPaint(s.position, mirrored), windowOf(s.position.x), 0.09)
        * (smoothstep(-0.05, 0.2, mirrored.z) * free * (1.0 - s.edge) * (1.0 - smoothstep(0.0, 0.02, s.bend)) * (2.0 * upright - 1.0));
    } else {
      // Enamel on a lamp or a scale is round and finds the window from almost everywhere.
      vec3 at = s.position;
      vec3 ray = mirrored;
      if (isPaint) {
        ray = normalize(vec3(ray.x, 0.15 * ray.y, ray.z));
        at.y = 1.5;
      }
      seen = frontIn(at, ray, polish) * (free * (1.0 - 2.0 * upright));
    }
    // The wall beside a window has its back to the light: that is the dark band next to the bright one.
    float beside = clamp(seen.y * (1.0 - seen.x), 0.0, 1.0);
    // Seen in green paint, a golden evening is still seen in green paint.
    picture *= (1.0 - 0.55 * beside) * room.bright;
    if (s.metal < 0.5) picture = mix(picture, vec3(brightness(picture)), 0.5);
    picture += behindGlass(mirrored.y) * ((isPaint ? 8.0 : 4.6) * seen.x);
  }
  soft += l.gleam;
  ONLY_IF(!isIn) picture = streetIn(s.position, mirrored, polish) * mix(0.35, 1.0, s.openness) + lampsIn(s.position, mirrored, polish) * (1.0 - 0.8 * s.metal) * mix(ink / max(max(ink.r, ink.g), max(ink.b, 0.02)), vec3(1.0), 0.6);
  // Nothing made of metal is ever black: somebody holds a white card over it, and a dark one below.
  float over = smoothstep(-0.25, 0.2, mirrored.y);
  picture = max(picture, s.metal * room.here * room.bright * mix(0.34, 0.9, over));

  // Under a varnish little is left to shine. The ink of a metal is how it looks in a room; the metal itself is brighter.
  vec3 atRight = mix(vec3(0.04 * (1.0 - 0.7 * min(coat, 1.0))), sqrt(ink), s.metal);
  // A flat front seen straight on would send the whole window back at once, and nobody could read it.
  if (isPrinted && s.bend < 1e-7) picture *= 0.35;
  light += (isCoated ? soft * room.bright : picture) * glossShare(atRight, mix(1.0, roughness, steady), facing) * open;
  float share = 0.0;
  if (isCoated) {
    float away = 1.0 - facing;
    float square = away * away;
    share = min(coat, 1.0) * (1.0 - 0.7 * s.label) * (0.045 + 0.955 * steady * square * square * away) * mix(0.4, 1.0, wax);
    light = light * (1.0 - share) + (picture * share + painted * coat) * open;
  }
  ONLY_IF(l.sunny > 0.0) {
    highlight = sunlight * atRight * spot(s.normal, s.view, l.sunward, roughness);
    if (isCoated) highlight += sunlight * 0.045 * min(coat, 1.0) * spot(normal, s.view, l.sunward, calm(kind == FLOOR ? roughness : 0.16, s));
    highlight *= s.sheen * (1.0 - 0.8 * s.label);
  }
  return light;
}
`;

/** GLSL: `vec3 shade(Surface s, Light l)` and `vec4 shadeGlass(Surface s, Light l)`. Both structs are described in material/shaders/fragment.ts. */
export const shade = [
  kinds, roomShader, frontShader, `#ifdef SKINNED\n${skinShader}\n#endif`,
  `#ifdef GLOSS\n#ifdef SHELVED\n${polishOfGoods}\n#else\n${polish}\n#endif\n${solid}\n#else\n${plain}\n#endif`, ending, glassShader,
].join('\n');
