/**
 * How the street is lit: like a film set that is the size of a table. The renderer's light stays the
 * base. Added is what a lighting cameraman would do: relief shows because light rakes over it, what
 * looks at the light is warmer than what turns away, faces get a rim from the door, the sun comes
 * through a tree and hangs in the air, and whatever the hand lamp finds shines back on the rest.
 *
 * The beam through the door is worked out exactly from the opening and the sun instead of being
 * sampled along the way, so it has neither noise nor steps.
 */
import { OUTDOORS } from '../render/daylight.ts';
import { MARKS_LAYER } from './surface.ts';

export const SHADE = /* glsl */ `
const float OUTDOORS = ${OUTDOORS};
const vec3 SEAM = vec3(0.95, 0.16, 0.05);   // tomato, where the sun ends

/** Metres of the way from a to b that lie in the beam of the sun through a hole in the wall. */
float inBeam(vec3 a, vec3 b, vec2 low, vec2 high) {
  if (uSunTo.z < 0.05) return 0.0;
  vec2 lean = uSunTo.xy / uSunTo.z;
  // Where the sun came through the wall to reach a point of the way changes evenly along it.
  vec2 p = a.xy + lean * (uOpeningAt - a.z), q = b.xy + lean * (uOpeningAt - b.z);
  vec2 way = q - p;
  way = mix(way, vec2(1e-5), lessThan(abs(way), vec2(1e-5)));
  vec2 t0 = (low - p) / way, t1 = (high - p) / way;
  vec2 from = min(t0, t1), to = max(t0, t1);
  float run = b.z - a.z;
  run = abs(run) < 1e-5 ? 1e-5 : run;
  float wall = (uOpeningAt - a.z) / run;
  float start = max(max(from.x, from.y), run < 0.0 ? wall : 0.0);
  float end = min(min(to.x, to.y), run > 0.0 ? wall : 1.0);
  return max(0.0, min(end, 1.0) - max(start, 0.0)) * distance(a, b);
}

/** Light that hangs in the air between the eye and p. */
vec3 hangingLight(vec3 p) {
  vec3 sum = vec3(0.0), way = normalize(p - cameraPosition);
  if (most(uSunColour) > 0.0 && uOpening.z > uOpening.x) {
    // Two beams side by side, each soft at its rim: what stands in the sun out there cuts it up.
    float wide = uOpening.z - uOpening.x, through = 0.0;
    for (int i = 0; i < 3; i++) {
      float rim = 0.05 + 0.12 * float(i);
      through += inBeam(cameraPosition, p, uOpening.xy + vec2(rim, 0.0), uOpening.zw - vec2(rim + wide * 0.55, rim)) * 0.33;
      through += inBeam(cameraPosition, p, uOpening.xy + vec2(wide * 0.52 + rim, 0.0), uOpening.zw - vec2(rim, rim)) * 0.33;
    }
    float towards = max(dot(way, uSunTo), 0.0);
    sum += uSunColour * through * (0.0016 + 0.005 * towards * towards * towards);
  }
  if (most(uLampColour) > 0.0) {
    // A bare light in thin haze, summed along the way: brightest where the way passes closest.
    float along = dot(uLampAt - cameraPosition, way);
    float closest = max(length(uLampAt - cameraPosition - way * along), 0.05);
    sum += uLampColour * 0.0018 * (atan((distance(p, cameraPosition) - along) / closest) + atan(along / closest)) / closest;
  }
  return sum;
}

/** What the plane tree across the street leaves of the sun, 0..1. In the air only its big gaps show. */
float throughLeaves(vec3 p) {
  vec2 at = vec2(dot(p, uSunRight), dot(p, uSunUp));
  vec2 sway = vec2(sin(uClock * 0.7) + 0.5 * sin(uClock * 1.63), cos(uClock * 0.53)) * 0.010;
  return mix(1.0, texture(uCraft, vec3((at + sway) * 0.155 + 0.21, ${MARKS_LAYER}.0)).a, uLeaves);
}

/** A row of sheets seen through a blur w periods wide: how much of what is seen is sheet. */
vec2 sheets(vec2 x, vec2 w, vec2 share) {
  vec2 a = x - w * 0.5, b = x + w * 0.5;
  return (floor(b) * share + max(fract(b) - 1.0 + share, 0.0) - floor(a) * share - max(fract(a) - 1.0 + share, 0.0)) / w;
}

/**
 * How much of a sheet of tracing paper under the roof is seen from p in the direction r. One hangs
 * over every few metres of every set, because gloss is only gloss when it has something to mirror;
 * it is as bright as the light is where it is seen, so it is never a lamp that isn't there.
 *
 * turn is how far r swings from one pixel to the next. A bend crams the whole roof into a few
 * pixels: what is too fine to be drawn there has to become grey, or a mudguard gets the rungs of a
 * ladder and a rocker cover crackles like foil. For the same reason only the sheets close by count.
 */
float paper(vec3 p, vec3 r, vec3 turn, float rough) {
  const vec2 EVERY = vec2(3.6, 3.2), SHARE = vec2(0.69, 0.26);
  float up = max(r.y, 0.08), way = max(4.4 - p.y, 0.5) / up;
  vec2 to = r.xz * way;
  vec2 blur = 0.10 + rough * way + (turn.xz + abs(r.xz) / up * turn.y) * way;
  vec2 on = sheets((p.xz + to) / EVERY + vec2(1.12, 0.80) - SHARE * 0.5, blur / EVERY, SHARE);
  return on.x * on.y * (1.0 - smoothstep(2.4, 5.4, length(to))) * smoothstep(0.08, 0.4, r.y);
}

/**
 * How much of the light on a surface is left when there is more of it than a white sheet can show. It
 * rolls off here, before it meets the colour: so concrete in the sun keeps its grain, cloth its folds
 * and red its red. In the shade, which is anything up to a white sheet's worth, nothing changes.
 */
float rolledOff(vec3 light, float eye) {
  float all = lum(light) * eye, over = all - 0.92;
  return over <= 0.0 ? 1.0 : (0.92 + over / (1.0 + over * 1.5)) / all;
}

/**
 * By night the lamps of the shop throw a carpet out at the door, as wide as the shutter is high, and whoever
 * stands on it has a long shadow to the street. The near tube does it: it hangs so far in and so high.
 */
void outOfTheDoor(inout Lit sum, Surface s) {
  vec3 lamp = uGlowIn[2] * 34.0 + uGlowIn[3] * 5.0;
  float beyond = s.pos.z - uOpeningAt;
  if (most(lamp) < 0.01 || uOpening.z <= uOpening.x || beyond <= 0.0) return;
  vec3 way = vec3(-0.24, 3.05, uOpeningAt - 3.34) - s.pos;
  float far = length(way), through = beyond / -way.z, soft = 0.04 + 0.42 * through;
  vec2 at = s.pos.xy + way.xy * through;
  float lit = smoothstep(uOpening.x - soft, uOpening.x + soft, at.x) * smoothstep(uOpening.z + soft, uOpening.z - soft, at.x)
    * smoothstep(uOpening.w + soft * 0.3, uOpening.w - soft * 0.3, at.y);
  if (lit <= 0.0) return;
  #if SHADES > 0 && defined(STILL)
    lit *= shades(s.pos, s.plain, way / far, 0.12).y;
  #endif
  addLight(sum, s, way / far, lamp / (far * far), lit * (1.0 - s.inside));
}

vec3 lookShade(Surface s) {
  // From the dark of a room the street would be white. A cameraman turns its lamps down, and hangs a net
  // before the sun that comes in by the door. The sky does the same (dimmed in stage.ts).
  float dimmed = min(OUTDOORS / uExposure, 1.0), outdoors = mix(dimmed, 1.0, s.inside);
  vec3 sunlight = uSunColour * mix(1.0, dimmed, s.inside);
  vec3 body = s.colour * (1.0 - s.metal);
  // Where the lacquer and the bare metal look, and how far that swings within a pixel.
  vec3 overCoat = reflect(-s.eye, s.coatNormal), overMetal = reflect(-s.eye, s.normal);
  vec3 turnCoat = fwidth(overCoat), turnMetal = fwidth(overMetal);
  float clearly, freely;
  vec3 to = mainLight(clearly);
  vec3 baked = bakedLight(s, freely);

  // ---- The light of the room.
  // On a set the main lamp stands low and to the side: only raking light shows that hands were here.
  vec3 rake = to - s.plain * dot(to, s.plain) + vec3(0.10, 0.22, 0.05);
  rake = normalize(rake - s.plain * dot(rake, s.plain) + 1e-4);
  float relief = clamp(1.0 + dot(s.normal, rake) * (s.craft >= 20 && s.craft <= 22 ? 1.0 : 1.8), 0.5, 1.6);
  // What looks at the light is warmer and brighter than what turns away. In shade there is still
  // colour: the blue of the sky and of the tiles.
  float facing = dot(s.normal, to) * clearly;
  baked *= mix(vec3(0.86, 0.985, 1.13), vec3(1.10, 1.0, 0.88), smoothstep(-0.55, 0.75, facing));
  baked *= relief * (1.0 + facing * (s.bleed > 0.5 || s.fuzz > 0.2 ? 0.55 : 0.22));
  Lit sum = Lit(baked * cornered(s.open, body), vec3(0.0));

  // ---- The sun, with a seam of red where it ends.
  float sun = sunlit(s.pos, s.plain, s.inside);
  // Light goes on a little way inside wax: on a head the day ends slowly. A line across the temple is paint.
  if (s.bleed > 0.5) sun *= smoothstep(0.0, 0.4, dot(s.plain, uSunTo));
  if (sun > 0.0) {
    float lit = s.inside > 0.0 ? sun * mix(1.0, mix(0.08, 1.0, throughLeaves(s.pos)), s.inside) : sun;
    addLight(sum, s, uSunTo, sunlight, lit);
    sum.body += sunlight * SEAM * lit * (1.0 - lit) * 1.1 * max(dot(s.normal, uSunTo), 0.0) * s.inside;
  }

  if (s.inside < 1.0) outOfTheDoor(sum, s);

  // ---- The lamp in the hand. What it lights up shines back, and that is how the underside of a
  // bonnet gets its glow and a dark engine its depth.
  vec3 around = vec3(0.0);
  if (most(uLampColour) > 0.0) {
    vec3 way;
    float distance;
    vec3 lamp = lampLight(s.pos, way, distance);
    float lit = most(lamp) > 0.0005 ? lamplit(s.pos, s.plain, way, distance) : 0.0;
    if (lit > 0.0) addLight(sum, s, way, lamp, lit);
    vec3 back = uLampAt + uLampTo * 0.62 - s.pos;
    float d2 = dot(back, back);
    vec3 bounced = uLampColour * vec3(1.0, 0.80, 0.58);
    // From there it goes on to the next wall, so what turns away from both is dark and not black.
    sum.body += bounced * max(dot(s.normal, back / sqrt(d2)) * 0.72 + 0.28, 0.14) * s.open * 0.11 / (d2 + 0.12);
    around = bounced * s.open / (1.0 + 2.0 * d2);
    if (s.metal > 0.3) {
      // Metal has no colour of its own to show, only what it mirrors, and by night that is this
      // lamp, as big and soft as its reflector, and the wall it lights.
      vec3 r = reflect(-s.eye, s.normal);
      float wide = 0.15 + s.rough * 1.6;
      float wall = smoothstep(0.55 - wide, 0.55 + wide * 0.6, dot(r, back / sqrt(d2)));
      // What turns its back on that wall is on the other side of it: a bumper in front of the bonnet.
      wall = mix(0.10, 1.0, wall) * smoothstep(-0.30, 0.25, dot(s.plain, back / sqrt(d2)));
      sum.shine += bareMirror(s) * s.metal * around * wall;
      sum.shine += bareMirror(s) * s.metal * lamp * highlight(s.normal, way, s.eye, s.along, max(s.rough, 0.5), s.streak) * mix(0.5, 1.6, lit);
    }
    // On varnish and enamel the reflector lies as a soft patch, or a mug by lamp would be a mug of felt.
    if (s.coat > 0.4) sum.shine += s.coat * lamp * lit * highlight(s.coatNormal, way, s.eye, s.along, max(s.coatRough, 0.34), 0.0) * 0.10;
  }

  // ---- What shines.
  vec3 level = vec3(vRed.w, vGreen.w, vBlue.w) * clearly * s.open;
  if (clearly > 0.02) {
    vec3 h = normalize(to + s.eye);
    float hv = fresnel(max(dot(h, s.eye), 0.0)) * s.graze;
    vec3 f0 = bareMirror(s);
    vec3 glint = (f0 + (1.0 - f0) * hv) * highlight(s.normal, to, s.eye, s.along, max(s.rough, 0.30), s.streak);
    glint += s.coat * (0.04 + 0.96 * hv) * highlight(s.coatNormal, to, s.eye, s.along, max(s.coatRough, 0.22), 0.0);
    sum.shine += level * glint * 1.8;
  }
  sum.shine += roomIn(s, baked, freely);
  if (s.inside > 0.0 && (s.coat > 0.4 || s.metal > 0.5) && s.craft != 21) {
    vec3 here = (vec3(vRed.w, vGreen.w, vBlue.w) + around * 0.35) * smoothstep(0.35, 0.85, s.open) * s.inside;
    vec3 sheet = mix(vec3(lum(here)), here, 0.5) * vec3(0.94, 1.0, 1.08);
    float coated = s.coat * (0.05 + 0.95 * s.graze * fresnel(max(dot(s.coatNormal, s.eye), 0.0)));
    sum.shine += sheet * coated * smoothstep(0.4, 0.8, s.coat) * paper(s.pos, overCoat, turnCoat, s.coatRough) * 9.0;
    if (s.metal > 0.5) sum.shine += sheet * s.metal * s.colour * paper(s.pos, overMetal, turnMetal, s.rough) * 2.2;
  }
  float rim = 1.0 - clamp(dot(s.plain, s.eye), 0.0, 1.0);
  if (s.bleed > 0.5) {
    // Clay is a little like wax: at an ear or the rim of a hand the light behind it comes through red.
    sum.body += level * vec3(1.6, 0.42, 0.24) * rim * rim * max(dot(to, -s.eye) * 0.5 + 0.5, 0.0) * s.open;
    sum.body += sunlight * vec3(0.9, 0.18, 0.08) * rim * rim * max(dot(uSunTo, -s.eye), 0.0) * sun * 0.5;
  }
  if (uOpening.z > uOpening.x && s.inside > 0.0 && (s.bleed > 0.5 || s.fuzz > 0.2)) {
    // Whoever stands before the door has its light round the edges.
    vec3 door = vec3((uOpening.xy + uOpening.zw) * 0.5, uOpeningAt) - s.pos;
    float far = length(door);
    float behind = clamp(dot(door / far, -s.eye) * 0.6 + 0.4, 0.0, 1.0) * max(dot(s.plain, door / far) + 0.25, 0.0);
    sum.shine += uGlowIn[0] * mix(s.colour, vec3(lum(s.colour)), 0.4) * rim * rim * rim * behind * s.open * 0.42 / (1.0 + far * far * 0.05);
  }

  vec3 light = sum.body * rolledOff(sum.body, uExposure * outdoors) * body + sum.shine + s.glow;
  if (s.deep > 0.0) light = throughClear(s, light, sum.shine);
  return light * outdoors + hangingLight(s.pos) * mix(0.2, 1.0, s.inside);
}
`;
