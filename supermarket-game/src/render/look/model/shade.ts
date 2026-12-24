/**
 * How the stuffs of the model town answer to light. The sun is a lamp somebody has put beside the table: strong at the
 * window, weaker with every metre, with a border where its light bleeds. Everything else follows from what a thing is made
 * of (kinds.ts): paint has run together in corners and is worn off edges, heads are matt and let light in, wool has a rim
 * of fuzz, labels are thick paper, metal is foil.
 */
import { PICTURE_RAIL } from '../../building/measures';
import { KINDS } from './kinds';
import { noise } from './noise';

/** Up to here walls have boards, in every shop (building/character.ts). */
const BOARDS = 1.08;

export const shade = /* glsl */ `
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
${Object.entries(KINDS).map(([name, number]) => `const int ${name.toUpperCase()} = ${number};`).join('\n')}
/** For each stuff: how many lumps to a metre, how steep they are, how much it shines and how sharply. */
const vec4 FEEL[14] = vec4[](
  vec4(30.0, 0.0, 0.02, 0.6), vec4(26.0, 0.0, 0.055, 0.42), vec4(20.0, 0.0, 0.02, 0.6), vec4(34.0, 0.05, 0.04, 0.4),
  vec4(24.0, 0.0, 0.0, 1.0), vec4(30.0, 0.05, 0.014, 0.6), vec4(22.0, 0.17, 0.006, 0.7), vec4(26.0, 0.055, 0.012, 0.6),
  vec4(30.0, 0.0, 0.0, 0.3), vec4(12.0, 0.0, 0.0, 1.0), vec4(22.0, 0.1, 0.0, 1.0), vec4(48.0, 0.13, 0.05, 0.38),
  vec4(30.0, 0.05, 0.012, 0.6), vec4(22.0, 0.05, 0.0, 1.0));
/** The card and the wood under all that paint, and what is seen where light has gone through skin. */
const vec3 CARD = vec3(0.79, 0.69, 0.53);
const vec3 BARE = vec3(0.56, 0.38, 0.2);
const vec3 INSIDE = vec3(1.0, 0.34, 0.2);
${noise}

/** The bright place a lamp leaves on it. */
float spot(vec3 normal, vec3 view, vec3 towards, float roughness) {
  vec3 between = normalize(view + towards);
  float a = roughness * roughness;
  float nh = max(dot(normal, between), 0.0);
  float d = nh * nh * (a * a - 1.0) + 1.0;
  float lh = max(dot(towards, between), 0.1);
  return a * a / (d * d * lh * lh * (roughness * 4.0 + 2.0));
}

/** Light in a corner has met its walls before: it is darker, but takes on their colour. */
vec3 inCorner(float openness, vec3 own) {
  vec3 ink = mix(vec3(dot(own, LUMA)), own, 0.75);
  vec3 a = 2.0404 * ink - 0.3324;
  vec3 b = -4.7951 * ink + 0.6417;
  vec3 c = 2.7552 * ink + 0.6903;
  return max(vec3(openness), ((openness * a + b) * openness + c) * openness);
}

/**
 * How strong the lamp is here. One stands before every shop, a little way from the middle of its window: the light has a
 * heart, falls off to all sides, and is used up at the back of the room. The street has it before our door, and the far
 * ends of the table lie in the dusk.
 */
float lampAt(vec3 position, vec3 towards) {
  float way = max(-position.z, 0.0) / max(towards.z, 0.25);
  vec3 entry = position + towards * way;
  float middle = position.x < 8.25 ? 3.2 : position.x < 14.75 ? 11.5 : 18.0;
  vec2 aside = (entry.xy - vec2(middle, 1.5)) / vec2(2.9, 1.5);
  float near = 1.0 + way / 10.0;
  vec2 along = (position.xy - vec2(4.5, 1.0)) / vec2(15.0, 8.0);
  return mix(0.86 / (1.0 + 0.5 * dot(along, along)), 2.0 / (near * near * (1.0 + 0.8 * dot(aside, aside))), smoothstep(0.1, -0.2, position.z));
}

vec3 shade(Surface s, Light l) {
  int kind = clamp(int(s.opacity * 16.0 + 0.5), 0, 13);
  if (s.opacity > 0.95) kind = 0;
  vec4 feel = FEEL[kind];
  // Asked for in every pixel, because neighbours have to agree on them.
  vec3 dx = dFdx(s.position);
  vec3 dy = dFdy(s.position);
  vec3 ox = dFdx(s.own);
  vec3 oy = dFdy(s.own);
  float pixel = length(ox) + length(oy);
  float line = fwidth(s.uv.y);

  vec3 ink = s.ink;
  vec3 normal = s.normal;
  float rough = s.roughness;
  bool isPrint = s.label > 0.5;
  float far = length(uEye - s.position);
  float close = 1.0 - smoothstep(1.5, 5.0, far);

  if (kind == WALL || kind == PAINT || kind == WOOD) {
    // Whoever paints fills the middle of a wall calmly. Marks stay where the brush had to turn: in corners, along the
    // boards and under the rail, beside a door. So big surfaces rest, above all behind heads.
    float turned = 1.0 - smoothstep(0.7, 0.97, s.openness);
    bool isOutside = s.position.z > -0.05; // a house has neither boards nor a rail
    if (kind == WALL && !isOutside) turned = max(turned, 1.0 - smoothstep(0.03, 0.4 + 0.16 * lumps(s.own * 2.3).w, min(abs(s.position.y - ${BOARDS}), abs(s.position.y - ${PICTURE_RAIL}))));
    float marks = kind == WALL ? mix(0.2, 1.0, turned) * (isOutside ? 0.35 : 1.0) : mix(0.55, 1.0, turned);
    normal = normalize(mix(s.face, normal, marks));
  }

  if (kind == PAINT || kind == WOOD || kind == WALL || kind == STONE) {
    // No pot of paint is like the one before: ten shelves of a kind are told apart by where they stand.
    vec4 pot = lumps(s.position * vec3(0.9, 0.7, 0.9) + 7.1);
    ink *= 1.0 + pot.w * vec3(0.10, 0.075, 0.04);
  }

  float lump = 0.0;
#ifdef GLOSS
  bool isUneven = close > 0.0;
#else
  bool isUneven = close > 0.0 && kind == SKIN; // slow machines spare it, but not for heads and hands
#endif
  if (isUneven) {
    vec4 bumps = lumps(s.own * feel.x + 3.7);
    lump = bumps.w * close;
    vec3 rise = bumps.xyz * feel.y * close;
    vec3 a = cross(dy, normal);
    vec3 b = cross(normal, dx);
    float size = dot(dx, a);
    normal = normalize(normal * max(abs(size), 1e-14) - sign(size) * (a * dot(rise, ox) + b * dot(rise, oy)));
  }

  if (kind == PAINT || kind == PAPER || kind == TIN || kind == BOARD || kind == FOIL) {
    if (s.edge > 0.25) {
      // Knives, hands and boxes have been at the edges: here and there the paint is gone, and one sees what is under it.
      float chips = lumps(s.own * 13.0 + 1.3).w;
      if (pixel < 0.012) chips += 0.3 * lumps(s.own * 75.0).w * smoothstep(0.012, 0.005, pixel);
      float gone = smoothstep(0.45 - 12.0 * pixel, 0.55 + 12.0 * pixel, min(s.edge, 0.8) * 0.5 + 0.42 * chips);
      vec3 under = isPrint || kind == PAPER || kind == BOARD ? CARD : BARE;
      ink = mix(ink, under, 0.85 * gone * (1.0 - 0.5 * smoothstep(3.0, 9.0, far)));
      ink *= 1.0 + 0.16 * s.edge * (1.0 - gone);
      rough = mix(rough, 0.8, gone);
    }
  } else ink *= 1.0 + 0.25 * s.edge;
  if (isPrint) {
    // A label is thicker than it should be: one sees its cut edge, and a dark line where it stands off.
    float rim = min(s.uv.y, 1.0 - s.uv.y);
    ink = mix(ink, CARD * 1.1, smoothstep(0.021 + line, 0.016 - line, rim));
    ink *= 1.0 - 0.45 * smoothstep(0.012 + line, 0.004 - line, rim);
    ink *= 1.0 + 0.045 * lump;
  }
  float shiny = feel.w;
  float gloss = feel.z;
  float pool = 0.0;
  if (kind == PAINT) {
    // It was laid on thick and has run into the corners, where it lies deeper and smoother.
    pool = (1.0 - smoothstep(0.35, 0.8, s.openness)) * close;
    ink *= mix(vec3(1.0), 0.72 + 0.4 * ink, pool);
    shiny = mix(max(rough, 0.34), 0.3, pool);
    normal = normalize(mix(normal, s.face, 0.5 * pool));
  }

  float warm = kind == SKIN ? smoothstep(0.25, 1.0, s.uv.x) * step(s.uv.x, 1.0) : 0.0;
  float fair = smoothstep(0.03, 0.4, dot(ink, LUMA) * (1.0 - 0.5 * warm));
  // Blood shows through pale skin. On dark skin the same places are only a warmer brown, never red.
  if (kind == SKIN) ink = mix(ink, dot(ink, LUMA) * vec3(1.7, 0.83, 0.58), 0.8 * (1.0 - fair));

  vec3 body = ink * (1.0 - 0.7 * s.metal);
  float facing = clamp(dot(normal, s.view), 0.02, 1.0);
  float rimmed = 1.0 - clamp(dot(s.face, s.view), 0.0, 1.0);
  float focus = l.most.w;
  // The lamp stands a little to the side of where most light comes from, so that round things are round. At noon it goes over to the other side.
  float beside = clamp(3.0 * l.sunward.x, -1.0, 1.0);
  vec3 lampward = normalize(l.most.xyz + vec3(0.75 * beside, 0.35, 0.0) * (1.0 - 0.7 * abs(l.most.y)));
  float form = dot(normal, lampward);
  // People and labels before a window: on every set somebody holds a white card in front of them.
  bool isRound = kind == SKIN || kind == HAIR;
  vec3 ambient = l.ambient * (1.0 + (isRound ? 2.1 : isPrint ? 1.0 : kind == CLOTH ? 0.7 : 0.0) * focus * max(-dot(normal, l.most.xyz), 0.0));
  float bright = dot(ambient, LUMA);

  // The side that looks to the light has it, the other has not; every ridge throws a little shade.
  // Heads are spared the darkness: at night, too, one sees who stands there, whatever the skin.
  float share = clamp(bright / 0.55, 0.08, 2.5);
  float deep = pow(share, isPrint ? 0.1 : isRound ? mix(-0.14, 0.26, smoothstep(0.1, 0.6, share)) : 0.26);
  // Its light is warm, what comes back from the room is cooler.
  vec3 around = ambient * deep * max(1.0 + (isRound ? 0.7 : 0.5) * focus * form + 1.2 * focus * dot(normal - s.face, lampward), isRound ? 0.6 : 0.3);
  around *= mix(isRound ? vec3(1.03, 0.97, 0.95) : vec3(0.89, 0.975, 1.12), vec3(1.035, 1.0, 0.945), smoothstep(-0.7, 0.8, form * (0.4 + focus)) * smoothstep(0.05, 0.6, bright));
  float open = isPrint ? pow(s.openness, 0.72) : s.openness * (0.55 + 0.45 * s.openness);
  vec3 light = body * around * inCorner(open, ink);

  float straight = dot(normal, l.sunward);
  // Print gets less of it, or its colours would drown: the darkest ink stays dark, and a name can be read from the door.
  float lamp = (isPrint ? 0.65 : 1.45) * lampAt(s.position, l.sunward) * l.sunny;
  vec3 beam = mix(vec3(dot(l.sun, LUMA)), l.sun, isPrint ? 0.4 : 0.68);
  vec3 sunlight = beam * lamp * max(straight, 0.0);
  // Where the light ends it has gone through something: an edge of paper, a curtain, a finger.
  sunlight *= mix(vec3(1.0), vec3(1.12, 0.78, 0.55), 4.0 * l.sunny * (1.0 - l.sunny));
  light += body * sunlight;

  if (kind == SKIN) {
    // Dark skin keeps more of the light on its outside: a soft sheen shows its form.
    vec3 through = ink * mix(vec3(0.45, 0.24, 0.17), INSIDE, fair);
    gloss = mix(0.018, gloss, fair);
    shiny = mix(0.62, shiny, fair);
    // Light goes in on one side and comes out red on the other, most of all at ears and nose.
    float turned = smoothstep(0.75, -0.35, form) * smoothstep(-1.0, -0.2, form);
    light += through * around * (0.08 + (0.2 + 0.5 * warm) * turned) * (0.4 + 0.6 * s.openness);
    light += through * beam * lamp * max((straight + 0.5) / 1.5 - max(straight, 0.0), 0.0) * (0.7 + 0.6 * warm);
    // A thumb has pressed it, a brush has been over it: never quite one colour.
    light *= 1.0 + 0.07 * lump;
    light += around * 0.09 * rimmed * rimmed * rimmed;
  } else if (kind == CLOTH || kind == HAIR) {
    float fuzz = rimmed * rimmed * (kind == CLOTH ? 0.75 : 0.22);
    light += (ink * 0.75 + 0.1) * (around + 0.7 * beam * lamp * max(straight + 0.35, 0.0)) * fuzz * s.openness;
  } else if (kind == BEAD) {
    // A glass bead: dark, with one small window in it, and brown light at its lower edge.
    light = body * around * 0.6;
    // The window stands where whoever looks can see it, whatever the light does: an eye without it is a hole.
    vec3 window = vec3(0.0, 0.42, 0.0) + 0.2 * beside * cross(vec3(0.0, 1.0, 0.0), s.view);
    float seen = dot(s.face, normalize(s.view + window));
    light += vec3(1.0, 0.95, 0.86) * smoothstep(0.957, 0.978, seen) * (0.35 + 0.9 * bright);
    light += vec3(0.42, 0.22, 0.12) * smoothstep(0.55, 1.0, rimmed + 0.35 * max(-s.face.y, 0.0)) * 0.35 * bright;
  } else if (kind == FOIL || kind == TIN) {
    vec3 tint = mix(ink, vec3(dot(ink, LUMA)), 0.3);
#ifdef SHELVED
    vec3 around = l.soft; // hundreds of tins at once: not worth a look into the sharp mirror
#else
    vec3 around = mix(l.mirror, l.soft, 0.35);
#endif
    light += around * tint * (0.3 + 0.7 * s.metal) * s.openness * (isPrint ? 0.22 : 1.0);
  }

  // The lamp in the paint: a soft bright place that breaks on every ridge the brush has left.
  vec3 above = normalize(lampward + vec3(0.0, 0.25, 0.0));
  float shines = gloss * s.sheen * s.openness * (1.0 + 1.5 * pool);
  light += l.ambient * deep * focus * spot(normal, s.view, above, shiny) * shines * 6.0;
  if (kind == PAINT || kind == WOOD) light += l.soft * (0.02 + 0.28 * pow(1.0 - facing, 5.0)) * s.openness;
  light += min(sunlight * spot(normal, s.view, l.sunward, calm(shiny, s)) * gloss, vec3(1.6));

  // Far from the eye things are simpler: paler, warmer, one tone.
  float away = 0.24 * smoothstep(4.0, 13.0, far) * (1.0 - 0.6 * outdoors);
  light = mix(light, vec3(0.58, 0.53, 0.46) * l.ambient * deep, away);
  return light + s.ink * s.glow;
}

vec4 shadeGlass(Surface s, Light l) {
  float facing = clamp(abs(dot(s.normal, s.view)), 0.02, 1.0);
  float share = 0.035 + 0.85 * pow(1.0 - facing, 5.0);
  float sun = abs(dot(s.normal, l.sunward)) * l.sunny;
  vec3 body = s.ink * (l.ambient + l.sun * sun * 0.6) * s.opacity * (1.0 - share);
  vec3 gloss = l.mirror * share + l.sun * l.sunny * spot(s.normal, s.view, l.sunward, calm(0.16, s)) * 0.03;
  return vec4(body + gloss + s.ink * s.glow, clamp(s.opacity + share, 0.0, 1.0));
}
`;
