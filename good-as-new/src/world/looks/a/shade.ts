/**
 * How a film set is lit. The renderer's own light stays the base; added is what lamps on stands do:
 * a highlight in the direction most of the light comes from, so that ridges of paint and thread
 * catch it, light that bleeds through clay, light thrown back from where the hand lamp points, and
 * light that hangs in the air, a cold sheet of paper that fills the shadows, and a bank of lamps
 * overhead that everything varnished mirrors.
 *
 * The beam through the door is worked out exactly from the opening and the sun instead of being
 * sampled along the way, so it has neither noise nor steps.
 */

export interface Opening {
  /** Metres. The opening stands upright and looks along Z. */
  left: number;
  right: number;
  bottom: number;
  top: number;
  z: number;
}

const f = (x: number): string => (Number.isInteger(x) ? `${x}.0` : `${x}`);

export const shade = ({ left, right, bottom, top, z }: Opening): string => /* glsl */ `
#define COLD 0.007   // share of the daylight in the door that a sheet of paper throws back into the room

/**
 * How much of a bank of lamps behind tracing paper is seen from p in the direction r. One hangs over
 * every few metres of every set, because gloss is only gloss when it has something to mirror.
 */
float lampBank(vec3 p, vec3 r, float rough) {
  if (r.y < 0.08) return 0.0;
  float way = max(4.6 - p.y, 0.5) / r.y;
  const vec2 EVERY = vec2(3.4, 3.0), HALF = vec2(1.05, 0.36);
  vec2 q = abs(fract((p.xz + r.xz * way) / EVERY + vec2(0.62, 0.30)) - 0.5) * EVERY;
  float blur = 0.02 + rough * rough * way * 2.2;
  vec2 on = 1.0 - smoothstep(HALF - blur, HALF + blur, q);
  float frame = 1.0 - 0.55 * (1.0 - smoothstep(0.02, 0.05 + blur, abs(q.x - 0.36)));
  return on.x * on.y * frame * smoothstep(0.08, 0.35, r.y);
}

/** Metres of the way from a to b that lie in the beam of the sun through the opening. */
float inBeam(vec3 a, vec3 b, vec2 low, vec2 high) {
  if (uSunTo.z < 0.05) return 0.0;
  vec2 lean = uSunTo.xy / uSunTo.z;
  // Where the sun came through the wall to reach a point of the way changes evenly along it.
  vec2 p = a.xy + lean * (${f(z)} - a.z), q = b.xy + lean * (${f(z)} - b.z);
  vec2 way = q - p;
  way = mix(way, vec2(1e-5), lessThan(abs(way), vec2(1e-5)));
  vec2 t0 = (low - p) / way, t1 = (high - p) / way;
  vec2 from = min(t0, t1), to = max(t0, t1);
  float run = b.z - a.z;
  run = abs(run) < 1e-5 ? 1e-5 : run;
  float wall = (${f(z)} - a.z) / run;
  float start = max(max(from.x, from.y), run < 0.0 ? wall : 0.0);
  float end = min(min(to.x, to.y), run > 0.0 ? wall : 1.0);
  return max(0.0, min(end, 1.0) - max(start, 0.0)) * distance(a, b);
}

vec3 hangingLight(vec3 p) {
  vec3 sum = vec3(0.0);
  vec3 way = normalize(p - cameraPosition);
  if (most(uSunColour) > 0.0) {
    // Three beams side by side, each soft at its rim: what is in the way of the sun out there cuts it up.
    const vec2 LOW = vec2(${f(left)}, ${f(bottom)}), HIGH = vec2(${f(right)}, ${f(top)});
    float wide = HIGH.x - LOW.x;
    float through = 0.0;
    for (int i = 0; i < 3; i++) {
      float rim = 0.05 + 0.10 * float(i);
      through += inBeam(cameraPosition, p, LOW + vec2(rim, 0.0), HIGH - vec2(rim + wide * 0.62, rim)) * 0.30;
      through += inBeam(cameraPosition, p, LOW + vec2(wide * 0.44 + rim, 0.0), HIGH - vec2(rim + wide * 0.26, rim)) * 0.20;
      through += inBeam(cameraPosition, p, LOW + vec2(wide * 0.80 + rim * 0.5, 0.0), HIGH - vec2(rim * 0.5, rim)) * 0.30;
    }
    float towards = max(dot(way, uSunTo), 0.0);
    sum += uSunColour * through * (0.0025 + 0.006 * towards * towards * towards);
  }
  if (most(uLampColour) > 0.0) {
    // A bare light in thin haze, summed along the way: brightest where the way passes closest.
    float along = dot(uLampAt - cameraPosition, way);
    float closest = max(length(uLampAt - cameraPosition - way * along), 0.05);
    float reach = distance(p, cameraPosition);
    sum += uLampColour * 0.0022 * (atan((reach - along) / closest) + atan(along / closest)) / closest;
  }
  return sum;
}

vec3 lookShade(Surface s) {
  // The baked light knows where it mostly comes from. On a set that is a lamp on a stand, and it is
  // put low and to the side, because only raking light shows that something was made by hand.
  float clearly;
  vec3 to = mainLight(clearly);
  vec3 rake = to - s.plain * dot(to, s.plain) + vec3(0.10, 0.22, 0.05);
  rake = normalize(rake - s.plain * dot(rake, s.plain) + 1e-4);
  float relief = clamp(1.0 + dot(s.normal, rake) * (s.craft == 14 ? 1.6 : 2.2), 0.45, 1.7);
  // A second, softer change over the whole shape: lamps on stands model a face, a cloudy sky doesn't.
  float model = 1.0 + clearly * (s.bleed > 0.5 || s.fuzz > 0.2 ? 0.85 : 0.30) * dot(s.plain, to);
  vec3 light = photographed(s) * relief * model;

  vec3 level = vec3(vRed.w, vGreen.w, vBlue.w) * clearly * 1.6 * s.open;
  if (clearly > 0.02) {
    vec3 h = normalize(to + s.eye);
    float hv = fresnel(max(dot(h, s.eye), 0.0)) * s.graze;
    vec3 f0 = bareMirror(s);
    vec3 glint = (f0 + (1.0 - f0) * hv) * highlight(s.normal, to, s.eye, s.along, max(s.rough, 0.30), s.streak);
    glint += s.coat * (0.04 + 0.96 * hv) * highlight(s.coatNormal, to, s.eye, s.along, max(s.coatRough, 0.20), 0.0);
    light += level * glint * 1.6;
  }

  if (s.inside > 0.0) {
    // Daylight from above and behind, thrown back by a cold sheet: it reaches what the lamps leave dark.
    light += uGlowIn[0] * vec3(0.55, 0.85, 1.25) * s.colour * (1.0 - s.metal) * s.open * s.open * (0.45 + 0.55 * max(s.normal.y, 0.0)) * COLD * s.inside;

    vec3 here = vec3(vRed.w, vGreen.w, vBlue.w);
    float seen = smoothstep(0.35, 0.85, s.open) * s.inside;
    vec3 cold = mix(vec3(lum(here)), here, 0.35) * vec3(0.92, 1.0, 1.10);
    if (s.coat > 0.01) {
      float clear = s.coat * (0.055 + 0.945 * s.graze * fresnel(max(dot(s.coatNormal, s.eye), 0.0)));
      light += cold * clear * lampBank(s.pos, reflect(-s.eye, s.coatNormal), s.coatRough) * seen * 11.0;
    }
    if (s.metal > 0.3) {
      light += cold * s.metal * s.colour * lampBank(s.pos, reflect(-s.eye, s.normal), s.rough) * seen * 3.2;
    }
  }

  if (s.bleed > 0.5) {
    // Clay is a little like wax: at an ear or the rim of a hand the light behind it comes through red.
    float nv = clamp(dot(s.plain, s.eye), 0.0, 1.0);
    float rim = (1.0 - nv) * (1.0 - nv);
    float behind = max(dot(to, -s.eye) * 0.5 + 0.5, 0.0);
    light += level * s.colour * vec3(1.5, 0.42, 0.24) * rim * behind * s.open * s.open * 0.9;
    float sun = max(dot(uSunTo, -s.eye), 0.0);
    light += uSunColour * s.colour * vec3(0.9, 0.18, 0.08) * rim * sun * sunlit(s.pos + uSunTo * 0.04, uSunTo, s.inside) * 0.5;
  }

  if (most(uLampColour) > 0.0) {
    // What the hand lamp lights up shines back: that is how the underside of a bonnet gets its glow.
    vec3 spot = uLampAt + uLampTo * 0.62;
    vec3 way = spot - s.pos;
    float d2 = dot(way, way);
    float facing = max(dot(s.normal, way / sqrt(d2)) * 0.8 + 0.2, 0.0);
    light += uLampColour * vec3(1.0, 0.82, 0.62) * s.colour * (1.0 - s.metal * 0.6) * facing * s.open * 0.10 / (d2 + 0.12);
  }

  // The backdrop has lamps of its own, turned down until the camera sees what is painted on it.
  light *= mix(pow(min(0.8 / uExposure, 1.0), 0.8), 1.0, s.inside);
  return light + hangingLight(s.pos) * mix(0.2, 1.0, s.inside);
}
`;
