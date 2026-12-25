/** All light a surface can get: baked, sun, hand lamp, reflections, and what stands in the way. */

export const LIGHT = /* glsl */ `
uniform vec3 uSunTo;        // towards the sun
uniform vec3 uSunRight;
uniform vec3 uSunUp;
uniform vec3 uSunColour;
uniform float uLeaves;       // how much of the sun in the door falls through a tree
uniform mat4 uSunMatrix;
uniform vec4 uSunMap4;      // side of a texel in metres, 1 / size of the map, depth in metres, softness per metre
uniform highp sampler2DShadow uSunMap;
#ifdef SOFTENING
  uniform highp sampler2DShadow uSunWide;  // half the size, for wide edges
  uniform highp sampler2D uSunNear;        // the map as plain numbers, to find what casts the shadow
#endif

uniform vec3 uLampAt;
uniform vec3 uLampTo;       // the way it shines
uniform vec3 uLampColour;
uniform vec3 uLampCone;     // cosine of the inner and the outer angle, reach in metres
uniform mat4 uLampMatrix;
uniform vec2 uLampMap2;     // angle of a texel, 1 / size of the map
uniform highp sampler2DShadow uLampMap;

uniform mediump samplerCube uMirrorIn;
uniform mediump samplerCube uMirrorOut;
uniform vec3 uMirrorAtIn;
uniform vec3 uMirrorAtOut;
uniform vec3 uMirrorBoxIn[2];
uniform vec3 uMirrorBoxOut[2];
uniform vec4 uMirrorKnown;  // strength in and out, last mip level in and out

uniform vec3 uAirColour;
uniform float uAirDensity;
uniform float uAirInside;   // share of the outdoor haze that also hangs in the room

#if SHADES > 0
  uniform vec4 uShade[SHADES * 3];  // centre and radius; half lengths and strength; rotation
  uniform int uShadeCount;
#endif

varying vec4 vRed;
varying vec4 vGreen;
varying vec4 vBlue;

#ifdef LIGHTMAP
  uniform mediump sampler2D uLightmap;
  uniform vec4 uLightmapReach;
  uniform vec3 uLightmapGlow[4];
#endif

// ---- Baked light -------------------------------------------------------------------------------

/** Light from everywhere on a surface facing n, from level and lean. Never negative. */
vec3 fromVolume(vec3 n) {
  vec3 level = vec3(vRed.w, vGreen.w, vBlue.w) + 1e-5;
  vec3 lean = vec3(dot(vRed.xyz, n), dot(vGreen.xyz, n), dot(vBlue.xyz, n));
  vec3 size = vec3(length(vRed.xyz), length(vGreen.xyz), length(vBlue.xyz)) + 1e-6;
  vec3 r = min(size / (2.0 * level), vec3(1.0));
  vec3 q = max(0.5 + 0.5 * lean / size, vec3(0.0));
  vec3 p = 1.0 + 2.0 * r;
  vec3 a = (1.0 - r) / (1.0 + r);
  return level * (a + (1.0 - a) * (p + 1.0) * pow(q, p));
}

/** Where most of the baked light comes from, and how clearly: 0 from all around, 1 from one side. */
vec3 mainLight(out float clearly) {
  vec3 lean = vRed.xyz * 0.2126 + vGreen.xyz * 0.7152 + vBlue.xyz * 0.0722;
  float level = vRed.w * 0.2126 + vGreen.w * 0.7152 + vBlue.w * 0.0722;
  float size = length(lean);
  clearly = clamp(size / (2.0 * level + 1e-5), 0.0, 1.0);
  return lean / (size + 1e-6);
}

// ---- What moving things keep away from the light -----------------------------------------------

vec3 turned(vec3 v, vec4 q) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }

/**
 * How much of the light is left near cars and people, which baked light knows nothing about. Each
 * is a box with round edges: x is what remains of light from all around, y of the main light, which
 * spreads by so much for every metre.
 */
vec2 shades(vec3 p, vec3 n, vec3 to, float spread) {
  vec2 left = vec2(1.0);
  #if SHADES > 0
    for (int i = 0; i < SHADES; i++) {
      if (i >= uShadeCount) break;
      vec4 at = uShade[i * 3], halves = uShade[i * 3 + 1], q = uShade[i * 3 + 2];
      vec3 away = p - at.xyz;
      float reach = at.w * 5.0 + length(halves.xyz);
      if (dot(away, away) > reach * reach) continue;
      vec4 back = vec4(-q.xyz, q.w);
      vec3 local = turned(away, back), ln = turned(n, back), lt = turned(to, back);
      float r2 = at.w * at.w;

      vec3 v = clamp(local, -halves.xyz, halves.xyz) - local;
      float d2 = max(dot(v, v), r2);
      float facing = max(0.0, 0.25 + 0.75 * dot(ln, v) / sqrt(d2));
      left.x *= 1.0 - facing * (r2 / d2) * halves.w;

      // The nearest that the way to the light comes to the thing, in two steps.
      float t = max(0.0, dot(v, lt));
      vec3 w = clamp(local + lt * t, -halves.xyz, halves.xyz) - local;
      t = max(0.0, dot(w, lt));
      float miss = length(w - lt * t);
      float wide = 0.06 + t * spread;
      float hit = 1.0 - smoothstep(at.w - wide * 0.6, at.w + wide, miss);
      left.y *= 1.0 - hit * min(1.0, 1.6 * at.w / wide) * halves.w * smoothstep(0.0, at.w * 0.5, t);
    }
  #endif
  return left;
}

// ---- Shadows -----------------------------------------------------------------------------------

/**
 * How much light gets past, seen through a soft pane of glass reach texels to each side, at most
 * SHADOW_TAPS. Every texel under it counts, with weights like a tent. Neighbours are read in pairs, four
 * texels at once, at the point between them where the card itself mixes them by these weights:
 * samples further apart than their texels leave a pattern like basketwork.
 */
float softly(highp sampler2DShadow map, float side, vec3 at, vec2 lean, float reach) {
  const int N = SHADOW_TAPS;
  vec2 here = at.xy * side, left = floor(here - 0.5) + 0.5;
  vec2 spot[SHADOW_TAPS], much[SHADOW_TAPS];
  for (int i = 0; i < N; i++) {
    vec2 a = left + float(2 * i + 1 - N);
    vec2 one = max(vec2(0.0), reach - abs(a - here)), two = max(vec2(0.0), reach - abs(a + 1.0 - here));
    much[i] = one + two;
    spot[i] = (a + two / max(much[i], vec2(1e-4))) / side;
  }
  float lit = 0.0, all = 0.0;
  for (int y = 0; y < N; y++) {
    for (int x = 0; x < N; x++) {
      vec2 uv = vec2(spot[x].x, spot[y].y);
      float weight = much[x].x * much[y].y;
      lit += weight * texture(map, vec3(uv, at.z + dot(lean, uv - at.xy)));
      all += weight;
    }
  }
  return lit / all;
}

/** 1 in the sun, 0 in shadow. */
float sunlit(vec3 p, vec3 plain, float inside) {
  if (most(uSunColour) <= 0.0) return 0.0;
  vec3 n = vec3(dot(plain, uSunRight), dot(plain, uSunUp), dot(plain, uSunTo));
  if (n.z <= 0.0) return 0.0;
  float texel = uSunMap4.x, side = 1.0 / uSunMap4.y;
  // Looked up a little above the surface, more so where light only grazes it.
  vec3 q = p + plain * texel * (0.7 + 1.3 * sqrt(1.0 - n.z * n.z));
  vec3 at = (uSunMatrix * vec4(q, 1.0)).xyz;
  if (any(lessThan(at, vec3(0.0))) || any(greaterThan(at, vec3(1.0)))) return 1.0;
  // How depth changes across the map if the surface goes on flat; keeps wide samples from
  // shadowing the surface they start from.
  vec2 lean = clamp(n.xy / max(n.z, 0.12), -4.0, 4.0) * (side * texel / uSunMap4.z);
  float reach = 2.6, lit;
  #ifdef SOFTENING
    // How far away the things are that stand in the light round here. Each counts by its own distance,
    // so that one that comes into sight does so from nothing: a step in here is an edge in the light.
    float sum = 0.0, all = 0.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y)) * 8.0 * uSunMap4.y;
        float over = max(0.0, at.z + dot(lean, o) - textureLod(uSunNear, at.xy + o, 3.0).r - 0.006);
        sum += over * over;
        all += over;
      }
    }
    if (all > 0.0) reach = clamp(sum / all * uSunMap4.z * uSunMap4.w / texel + 1.0, reach, 2.0 * float(SHADOW_TAPS));
    if (reach > float(SHADOW_TAPS)) {
      // Only what is far away throws an edge this wide. A map of half the size is fine enough for it.
      at.z -= 0.0012 + 1.5 * uSunMap4.y * (abs(lean.x) + abs(lean.y));
      lit = softly(uSunWide, side * 0.5, at, lean, reach * 0.5);
    } else
  #endif
  lit = softly(uSunMap, side, vec3(at.xy, at.z - 0.0004), lean, reach);
  // Fades out before the edge of the map instead of ending in a line.
  vec2 rim = smoothstep(vec2(0.0), vec2(0.04), min(at.xy, 1.0 - at.xy));
  return mix(1.0 - inside, lit, rim.x * rim.y);
}

float lamplit(vec3 p, vec3 plain, vec3 to, float distance) {
  float texel = distance * uLampMap2.x;
  float graze = clamp(dot(plain, to), 0.0, 1.0);
  vec3 q = p + plain * texel * (0.8 + 2.4 * sqrt(1.0 - graze * graze));
  vec4 at = uLampMatrix * vec4(q, 1.0);
  vec3 s = at.xyz / at.w;
  if (any(lessThan(s, vec3(0.0))) || any(greaterThan(s, vec3(1.0)))) return 1.0;
  return softly(uLampMap, 1.0 / uLampMap2.y, vec3(s.xy, s.z - 0.0006 / distance), vec2(0.0), min(3.7, float(SHADOW_TAPS)));
}

// ---- Reflection --------------------------------------------------------------------------------

float fresnel(float x) { float y = clamp(1.0 - x, 0.0, 1.0); float y2 = y * y; return y2 * y2 * y; }

/** Share of light from all around that a surface reflects, by angle and roughness. */
vec3 mirrored(vec3 f0, float rough, float nv) {
  vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  vec2 ab = vec2(-1.04, 1.04) * a + r.zw;
  return f0 * ab.x + ab.y * clamp(50.0 * f0.g, 0.0, 1.0);
}

/** A cube picture was taken from one point; this turns the way to where the wall really is. */
vec3 toWall(vec3 p, vec3 r, vec3 box[2], vec3 at) {
  vec3 safe = mix(r, vec3(1e-5), lessThan(abs(r), vec3(1e-5)));
  vec3 t = max((box[0] - p) / safe, (box[1] - p) / safe);
  float d = max(0.0, min(t.x, min(t.y, t.z)));
  return p + r * d - at;
}

/** What is seen in the direction r from p, blurred by roughness. */
vec3 surroundings(vec3 p, vec3 r, float rough, float inside) {
  vec3 c = vec3(0.0);
  if (inside > 0.001 && uMirrorKnown.x > 0.0) {
    c += textureLod(uMirrorIn, toWall(p, r, uMirrorBoxIn, uMirrorAtIn), rough * uMirrorKnown.z).rgb * inside * uMirrorKnown.x;
  }
  if (inside < 0.999 && uMirrorKnown.y > 0.0) {
    c += textureLod(uMirrorOut, toWall(p, r, uMirrorBoxOut, uMirrorAtOut), rough * uMirrorKnown.w).rgb * (1.0 - inside) * uMirrorKnown.y;
  }
  return c;
}

/** Highlight of a small light. streak stretches it across the grain. */
float highlight(vec3 n, vec3 l, vec3 v, vec3 along, float rough, float streak) {
  vec3 h = normalize(l + v);
  float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 1e-3), nh = max(dot(n, h), 0.0);
  float a = max(rough * rough, 0.0025);
  float d;
  if (streak > 0.01) {
    // Fine lines along the grain scatter light across it.
    vec3 t = normalize(along - n * dot(along, n));
    vec3 b = cross(n, t);
    float at = max(a * (1.0 - streak * 0.8), 0.0025), ab = min(1.0, a * (1.0 + streak * 2.0));
    vec3 k = vec3(dot(t, h) / at, dot(b, h) / ab, nh);
    float s = dot(k, k);
    d = 1.0 / (PI * at * ab * s * s);
  } else {
    float s = nh * nh * (a * a - 1.0) + 1.0;
    d = a * a / (PI * s * s);
  }
  float vis = 0.5 / mix(2.0 * nl * nv, nl + nv, a);
  return min(d * vis * nl, 60.0);
}

// ---- One light on one surface ------------------------------------------------------------------

struct Lit { vec3 body; vec3 shine; };

/** What the surface mirrors when looked at squarely. Paint under lacquer hardly does: the two are alike. */
vec3 bareMirror(Surface s) {
  return mix(vec3(0.04 - 0.03 * s.coat), s.colour, s.metal);
}

void addLight(inout Lit sum, Surface s, vec3 l, vec3 light, float lit) {
  if (lit <= 0.0) return;
  vec3 f0 = bareMirror(s);
  float nl = dot(s.normal, l);
  // Skin and paper let light round the corner, red furthest. Cloth is soft because it is hairy.
  vec3 wrap = vec3(0.42, 0.16, 0.10) * s.bleed + 0.22 * s.fuzz;
  vec3 body = clamp((nl + wrap) / ((1.0 + wrap) * (1.0 + wrap)), 0.0, 1.0);
  // Small hollows of the relief shade themselves when light comes in low.
  float cranny = mix(1.0, smoothstep(0.0, 0.5, s.open + max(nl, 0.0) * 0.6), 0.6);
  vec3 h = normalize(l + s.eye);
  float hv = fresnel(max(dot(h, s.eye), 0.0)) * s.graze;
  float coated = s.coat * (0.04 + 0.96 * hv);
  sum.body += light * lit * cranny * body * (1.0 - coated);
  vec3 f = f0 + (1.0 - f0) * hv;
  vec3 shine = f * highlight(s.normal, l, s.eye, s.along, max(s.rough, 0.09), s.streak) * (1.0 - coated);
  shine += coated * highlight(s.coatNormal, l, s.eye, s.along, max(s.coatRough, 0.045), 0.0);
  float rim = pow(1.0 - clamp(dot(s.normal, s.eye), 0.0, 1.0), 3.0) * s.fuzz;
  shine += s.colour * rim * 0.35 * clamp(nl * 0.5 + 0.5, 0.0, 1.0);
  sum.shine += light * PI * lit * cranny * shine;
}

vec3 lampLight(vec3 p, out vec3 to, out float distance) {
  vec3 d = uLampAt - p;
  distance = length(d);
  to = d / distance;
  float c = dot(-to, uLampTo);
  float cone = smoothstep(uLampCone.y, uLampCone.x, c);
  // The reflector throws a bright middle and a faint ring.
  float ring = 0.75 + 0.35 * smoothstep(uLampCone.x, 1.0, c) + 0.12 * smoothstep(0.03, 0.0, abs(c - mix(uLampCone.y, uLampCone.x, 0.8)));
  float end = clamp(1.0 - pow(distance / uLampCone.z, 4.0), 0.0, 1.0);
  // The beam leaves a reflector as wide as a hand, so close by it doesn't grow without end.
  return uLampColour * cone * ring * end * end / (distance * distance + 0.4);
}

/** Baked light on the surface, in the direction of its relief, with what moving things take away. */
vec3 bakedLight(Surface s, out float freely) {
  vec3 soft = fromVolume(s.normal);
  if (s.bleed > 0.0) soft = mix(soft, vec3(fromVolume(s.plain).r, soft.gb), 0.7 * s.bleed);
  vec3 light = soft;
  #ifdef LIGHTMAP
    vec4 e = texture(uLightmap, vLightUv);
    e *= e * uLightmapReach;
    vec3 flatLight = uLightmapGlow[0] * e.x + uLightmapGlow[1] * e.y + uLightmapGlow[2] * e.z + uLightmapGlow[3] * e.w;
    // The lightmap knows how much light arrives, the volume from where: together the relief shows.
    vec3 turn = soft / max(fromVolume(s.plain), vec3(1e-4));
    light = flatLight * clamp(turn, vec3(0.25), vec3(2.2));
  #endif
  freely = 1.0;
  #if SHADES > 0 && defined(STILL)
    float clearly;
    vec3 to = mainLight(clearly);
    vec2 left = shades(s.pos, s.plain, to, 0.55);
    freely = left.x;
    light *= left.x * mix(1.0, left.y, 0.85 * clearly);
  #endif
  return light;
}

/** Light bounces between the walls of a corner, so a bright corner is never as dark as a black one. */
vec3 cornered(float open, vec3 body) {
  vec3 a = 2.0404 * body - 0.3324, b = -4.7951 * body + 0.6417, c = 2.7552 * body + 0.6903;
  return max(vec3(open), ((open * a + b) * open + c) * open);
}

/**
 * The room in the surface. The cube picture can't know how light it is right here, so a rough
 * surface mixes that in, and from under the bench nobody sees the door.
 */
vec3 roomIn(Surface s, vec3 baked, float freely) {
  float nv = clamp(dot(s.normal, s.eye), 1e-3, 1.0);
  float coated = s.coat * (0.04 + 0.96 * s.graze * fresnel(max(dot(s.coatNormal, s.eye), 0.0)));
  vec3 r = reflect(-s.eye, s.normal);
  if (s.streak > 0.01) {
    // Whoever looks straight along the grain has no way across it: then it's the plain mirror.
    vec3 t = cross(s.along, s.eye);
    vec3 bent = cross(t / max(length(t), 1e-4), s.along);
    bent /= max(length(bent), 1e-4);
    r = reflect(-s.eye, normalize(mix(s.normal, bent * sign(dot(bent, s.normal)), s.streak * 0.45)));
  }
  r = normalize(mix(r, s.normal, s.rough * s.rough * 0.5));
  float hidden = clamp(pow(nv + s.open, exp2(-16.0 * s.rough - 1.0)) - 1.0 + s.open, 0.0, 1.0);
  vec3 around = surroundings(s.pos, s.normal, 1.0, s.inside);
  float here = clamp(lum(baked) / max(lum(around), 1e-4), 0.0, 1.6);
  float local = mix(1.0, here, smoothstep(0.08, 0.5, s.rough));
  vec3 shine = surroundings(s.pos, r, s.rough, s.inside) * mirrored(bareMirror(s), s.rough, mix(1.0, nv, s.graze)) * hidden * local * (1.0 - coated);
  if (coated > 0.001) {
    vec3 rc = reflect(-s.eye, s.coatNormal);
    float gap = clamp(mix(0.35, 1.0, smoothstep(0.0, 0.7, s.open)), 0.0, 1.0);
    gap *= mix(1.0, min(here, 1.0), 0.5);
    vec3 seen = surroundings(s.pos, rc, s.coatRough, s.inside);
    float wet = uRain * (1.0 - s.inside) * smoothstep(0.6, 0.95, s.plain.y);
    if (s.pool > 0.0 || wet > 0.05) {
      // Lamps and doors on wet ground are drawn out towards whoever looks: every ripple and every stone
      // shows them a bit higher or lower, and none of them to the side. A puddle keeps more of the picture.
      vec3 sum = vec3(0.0);
      float all = 0.0;
      for (int i = 0; i < 5; i++) {
        float step_ = float(i) - 1.6, weight = exp(-step_ * step_ * 0.22);
        vec3 way = normalize(vec3(rc.x, max(rc.y, 0.015) * exp2(step_ * mix(1.05, 0.55, s.pool)), rc.z));
        sum += surroundings(s.pos, way, min(s.coatRough + 0.04, 0.20), s.inside) * weight;
        all += weight;
      }
      // And a little more of it than water gives back in truth: this street is lit for a film.
      seen = mix(seen, sum / all, max(wet, s.pool) * mix(0.95, 0.55, s.pool)) * (1.0 + 0.7 * max(wet, s.pool));
    }
    shine += seen * coated * gap * mix(1.0, freely, 0.5);
  }
  if (s.fuzz > 0.0) {
    float rim = pow(1.0 - nv, 2.6) * s.fuzz;
    shine += baked * s.open * rim * 0.75 * mix(s.colour, vec3(lum(s.colour)), 0.3);
  }
  return shine;
}

/** Thick clear stuff bends the light from behind and dyes it on the way. */
vec3 throughClear(Surface s, vec3 light, vec3 shine) {
  vec3 through = refract(-s.eye, s.coatNormal, 0.68);
  vec3 behind = surroundings(s.pos, through, 0.18 + 0.4 * s.tone * s.rough, s.inside);
  return mix(light, behind * s.colour * 1.1 + shine, s.deep * (1.0 - s.metal) * 0.75);
}

/** The usual, photographic way to light a surface. */
vec3 photographed(Surface s) {
  vec3 body = s.colour * (1.0 - s.metal);
  float freely;
  vec3 baked = bakedLight(s, freely);
  Lit sum = Lit(baked * cornered(s.open, body), vec3(0.0));
  addLight(sum, s, uSunTo, uSunColour, sunlit(s.pos, s.plain, s.inside));
  if (most(uLampColour) > 0.0) {
    vec3 to;
    float distance;
    vec3 lamp = lampLight(s.pos, to, distance);
    if (most(lamp) > 0.0005) addLight(sum, s, to, lamp, lamplit(s.pos, s.plain, to, distance));
  }
  sum.shine += roomIn(s, baked, freely);
  vec3 light = sum.body * body + sum.shine + s.glow;
  return s.deep > 0.0 ? throughClear(s, light, sum.shine) : light;
}

vec3 throughAir(vec3 colour, vec3 p, float inside) {
  float density = uAirDensity * mix(1.0, uAirInside, inside);
  float far = distance(p, cameraPosition) * density;
  // In fog whatever is brighter than the fog itself gets through better: first there are two lamps, then a car.
  float lamps = mix(1.0, 0.4, smoothstep(0.02, 0.05, uAirDensity));
  vec3 bright = max(colour - uAirColour, vec3(0.0));
  return mix(uAirColour, colour - bright, exp(-far)) + bright * exp(-far * lamps);
}
`;
