/** From craft index, palette colour and masks to a surface: what it is, how worn, how dirty. */
import { CRAFT_ROW, SCHEME_ROW } from '../book.ts';
import { FIRST_SLOT } from '../palette.ts';

export const TINT = /* glsl */ `
/** Colour behind a palette index; slots come from the object's own scheme. */
vec3 tintOf(float index, float scheme) {
  ivec2 at = ivec2(int(index + 0.5), 0);
  if (at.x >= ${FIRST_SLOT}) {
    int s = int(scheme + 0.5);
    at = ivec2((s % 32) * 8 + at.x - ${FIRST_SLOT}, ${SCHEME_ROW} + s / 32);
  }
  return texelFetch(uBook, at, 0).rgb;
}
`;

export const SURFACE = /* glsl */ `
struct Surface {
  vec3 pos;        // in the world
  vec3 eye;        // from the surface towards the eye
  vec3 plain;      // normal of the shape alone
  vec3 normal;     // with the relief of the material
  vec3 along;      // direction of the grain
  vec3 colour;     // of the body; for metals of the reflection
  float metal;
  float rough;
  float coat;      // clear layer: amount, roughness, normal
  float coatRough;
  vec3 coatNormal;
  float graze;     // how much of a mirror it becomes at a flat angle; 0 on edges finer than a pixel
  float fuzz;
  float bleed;
  float streak;
  float deep;
  float open;      // 1 in the open, 0 in a corner no light reaches
  vec3 glow;       // light it gives off itself
  float inside;    // 1 in the room, 0 outside
  float tone;      // 0..1, the dark and light places of the craft picture
  float stroke;    // 0..1, a number of its own for every stroke of a brush; elsewhere the dull and shiny places
  float near;      // 1 at arm's length, 0 across the room
  float pool;      // water that stands on the ground
  int craft;       // index of the craft material
};

struct Craft {
  float layer, scale, bump, hollow;
  vec3 low; float metal;
  vec3 high; float clouds;
  vec2 rough; float coat, coatRough;
  float fuzz, bleed, streak, soak;
  float under, underTint, deep, flakes;
  float mean, far, close;
};

uniform mediump sampler2DArray uCraft;
uniform float uGrimeLayer;
uniform vec4 uGrime;       // of the whole object: oil, dust, soot, water
uniform float uRain;       // how wet everything under the open sky is
uniform float uClock;
uniform float uGlowPower;  // of vertices that glow
uniform vec3 uDirt;
uniform vec3 uDust;

Craft readCraft(int i) {
  vec4 a = texelFetch(uBook, ivec2(i, ${CRAFT_ROW}), 0);
  vec4 b = texelFetch(uBook, ivec2(i, ${CRAFT_ROW + 1}), 0);
  vec4 c = texelFetch(uBook, ivec2(i, ${CRAFT_ROW + 2}), 0);
  vec4 d = texelFetch(uBook, ivec2(i, ${CRAFT_ROW + 3}), 0);
  vec4 e = texelFetch(uBook, ivec2(i, ${CRAFT_ROW + 4}), 0);
  vec4 f = texelFetch(uBook, ivec2(i, ${CRAFT_ROW + 5}), 0);
  vec4 g = texelFetch(uBook, ivec2(i, ${CRAFT_ROW + 6}), 0);
  return Craft(a.x, a.y, a.z, a.w, b.rgb, b.a, c.rgb, c.a, d.xy, d.z, d.w, e.x, e.y, e.z, e.w, f.x, f.y, f.z, f.w, g.x, g.y, g.z);
}

float dice(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/** Rings where drops hit standing water: how much the surface leans there. One drop at a time per square. */
vec2 ripples(vec2 p) {
  vec2 lean = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    vec2 q = p * (i == 0 ? 4.1 : 5.3) + float(i) * 7.7, square = floor(q);
    float beat = uClock * 1.3 + dice(square) * 7.0, age = fract(beat);
    vec2 drop = vec2(dice(square + floor(beat)), dice(square.yx + floor(beat) + 3.1)) * 0.4 + 0.3;
    vec2 way = fract(q) - drop;
    float d = length(way) + 1e-4, off = (d - age * 0.42) * 26.0;
    lean += way / d * sin(off) * exp(-off * off * 0.09) * (1.0 - age) * smoothstep(0.5, 0.34, d);
  }
  return lean;
}

/** As long as it rains the ground is as wet as it can be. As soon as it has stopped it begins to dry, and no drop falls any more. */
float rained() { return smoothstep(0.92, 1.0, uRain); }

/** 0 on the ground right before the door, 1 under the open sky: whoever has a gate that high has a roof over it. */
float underRoof(vec3 p) {
  if (uOpening.z <= uOpening.x) return 1.0;
  vec2 out_ = max(vec2(uOpening.x - 0.55 - p.x, uOpeningAt - p.z), vec2(p.x - uOpening.z - 0.55, p.z - uOpeningAt - 1.45));
  float ragged = (texture(uCraft, vec3(p.xz * 0.45, uGrimeLayer), 1.0).r - 0.5) * 0.7;
  // It splashes in a little way, and feet carry the rest.
  return mix(0.16, 1.0, smoothstep(-0.30, 0.02, max(out_.x, out_.y) + ragged * 0.35));
}

/** Directions of U and V on the surface, from how they change across the screen. */
mat3 grainFrame(vec3 n, vec3 p, vec2 uv) {
  vec3 px = dFdx(p), py = dFdy(p);
  vec2 ux = dFdx(uv), uy = dFdy(uv);
  vec3 a = cross(py, n), b = cross(n, px);
  vec3 t = a * ux.x + b * uy.x;
  vec3 v = a * ux.y + b * uy.y;
  float s = inversesqrt(max(max(dot(t, t), dot(v, v)), 1e-24));
  return mat3(t * s, v * s, n);
}

/**
 * Reads the material of a vertex. mask: open, bare, dirt, oil. shine: -1..1.
 */
Surface readSurface(vec3 pos, vec3 eye, vec3 plain, vec2 uv, vec3 tint, float shine, vec4 mask, vec4 grime,
                    int index, int flags, float inside) {
  Craft c = readCraft(index);
  mat3 frame = grainFrame(plain, pos, uv);
  vec2 at = uv * c.scale;
  vec2 across = dFdx(uv), upward = dFdy(uv);
  vec4 d = texture(uCraft, vec3(at, c.layer));
  vec2 slope = d.rg * 2.0 - 1.0;
  float tone = d.a;
  // What hands left behind belongs to what hands can reach. Across the room a surface is quiet.
  float near = smoothstep(5.5, 1.2, distance(pos, cameraPosition));

  // How many pixels of the picture fall on one of the screen: relief too small to see turns into
  // roughness instead of glitter.
  vec2 texels = fwidth(at) * float(textureSize(uCraft, 0).x);
  float far = log2(max(max(texels.x, texels.y), 1e-4));
  float lost = smoothstep(0.5, 5.0, far);

  #ifdef CLOSE_UP
    if (far < -0.4) {
      vec4 f = textureGrad(uCraft, vec3(at.yx * 3.7 + 0.31, c.layer), across.yx * c.scale * 3.7, upward.yx * c.scale * 3.7);
      float near = smoothstep(-0.4, -2.0, far) * c.close;
      slope += (f.gr * 2.0 - 1.0) * 0.4 * near;
      tone += (f.a - 0.5) * 0.35 * near;
    }
  #endif

  // Four kinds of unevenness every surface shares: clouds, spots, scuffs, runs.
  float clouds = texture(uCraft, vec3(uv * 0.37 + 0.17, uGrimeLayer)).r;
  tone = c.mean + (tone - c.mean) * mix(c.far, 1.0, near);
  vec4 patchy = texture(uCraft, vec3(uv * 1.9, uGrimeLayer));

  float bump = c.bump * ((flags & ${4}) != 0 ? 2.2 : 1.0);
  float rough = mix(c.rough.x, c.rough.y, clamp(d.b + (clouds - 0.5) * 0.3, 0.0, 1.0));
  vec3 colour = tint * mix(c.low, c.high, clamp(tone, 0.0, 1.0));
  colour *= 1.0 + (clouds - 0.5) * c.clouds * 1.6;
  float metal = c.metal, coat = c.coat, fuzz = c.fuzz, streak = c.streak, bleed = c.bleed, deep = c.deep;
  float hollow = mix(1.0, smoothstep(-0.15, 0.62, tone), c.hollow), pool = 0.0, runs = 0.0;

  // Rubbed bare: the edge follows scuffs and the picture itself, never the shape of the mesh.
  float rub = mask.y * smoothstep(0.02, 0.2, mask.y);
  float bare = smoothstep(0.44, 0.52, rub + ((patchy.b - 0.4) * 0.8 + (patchy.r - 0.5) * 0.35 + (tone - 0.5) * 0.25) * smoothstep(0.02, 0.25, mask.y));
  bare = max(bare, smoothstep(c.flakes + 0.03, c.flakes - 0.03, tone) * step(0.001, c.flakes));
  if (bare > 0.004) {
    Craft u = readCraft(int(c.under + 0.5));
    vec4 e = textureGrad(uCraft, vec3(uv * u.scale, u.layer), across * u.scale, upward * u.scale);
    vec3 below = c.underTint < 0.0 ? tint * 1.12 : tintOf(c.underTint, 0.0);
    vec3 belowColour = below * mix(u.low, u.high, e.a);
    // Bare iron doesn't stay bare: brown creeps in from the rim.
    float rim = bare * (1.0 - bare) * 4.0;
    belowColour = mix(belowColour, vec3(0.16, 0.065, 0.028), u.metal * clamp(rim * 0.9 + (0.55 - patchy.r) * 1.1, 0.0, 0.85));
    float belowMetal = u.metal * (1.0 - clamp(rim * 0.8 + (0.55 - patchy.r), 0.0, 0.8));
    float belowRough = mix(u.rough.x, u.rough.y, e.b) * (c.underTint < 0.0 ? 0.72 : 1.0);
    colour = mix(colour, belowColour, bare);
    colour *= 1.0 - rim * 0.35 * step(0.0, c.underTint);
    metal = mix(metal, belowMetal, bare);
    rough = mix(rough, mix(belowRough, 0.85, 1.0 - belowMetal), bare * step(0.0, c.underTint));
    rough = mix(rough, belowRough, bare * (1.0 - step(0.0, c.underTint)));
    slope = mix(slope * bump, (e.rg * 2.0 - 1.0) * u.bump, bare);
    bump = 1.0;
    coat *= 1.0 - bare * (u.coat > 0.0 ? 0.0 : 1.0);
    fuzz = mix(fuzz, u.fuzz, bare);
    streak = mix(streak, u.streak, bare);
  }

  // Dirt: black grease where nobody reaches, pale dust where things lie still.
  if ((flags & ${2}) == 0) {
    float up = smoothstep(0.35, 0.95, plain.y);
    // Dust comes from above, oil from below.
    float filth = mask.z + grime.z * (0.5 + 0.5 * (1.0 - mask.x)) + grime.x * 0.5 * (1.0 - hollow);
    float dirty = smoothstep(0.18, 0.95, filth * (0.55 + patchy.a * 0.45 + clouds * 0.45) + (0.5 - tone) * 0.25 * smoothstep(0.0, 0.3, filth));
    vec3 dirtColour = mix(uDirt, uDust, up * (1.0 - grime.z));
    colour = mix(colour, dirtColour * (0.7 + 0.6 * tone), dirty * 0.88);
    float dust = clamp(grime.y * (0.25 + 0.75 * up) * (0.55 + 0.9 * clouds), 0.0, 1.0);
    dust *= 1.0 - 0.5 * smoothstep(0.55, 0.8, patchy.b);
    colour = mix(colour, uDust * (0.85 + 0.3 * patchy.g), dust * 0.75);
    dirty = max(dirty, dust * 0.9);
    metal *= 1.0 - dirty * 0.9;
    rough = mix(rough, 0.93, dirty);
    coat *= 1.0 - dirty * 0.85;
    streak *= 1.0 - dirty;

    // Oil and water lie on top: darker below, a shiny skin above, relief filled up.
    float oil = clamp(mask.w + grime.x * (0.35 + 0.9 * patchy.a) * mix(1.15, 0.75, up), 0.0, 1.0);
    oil = smoothstep(0.25, 0.75, oil + (clouds - 0.5) * 0.5 * smoothstep(0.02, 0.4, oil));
    float flatness = smoothstep(0.6, 0.98, plain.y);
    float rain = clamp(uRain * smoothstep(0.35, 0.0, inside) * (flatness > 0.0 ? underRoof(pos) : 1.0) + grime.w, 0.0, 1.0);
    if (rain > 0.02 && flatness > 0.0) {
      // Puddles lie in the hollows of the ground, which know nothing of tiles or stones.
      // Water has a smooth shore, so the clouds are read from one of their small pictures.
      float low = texture(uCraft, vec3(pos.xz * 0.085 + 0.41, uGrimeLayer), 3.5).r;
      low += (texture(uCraft, vec3(pos.zx * 0.27 + 0.13, uGrimeLayer), 2.0).r - 0.5) * 0.16;
      pool = flatness * smoothstep(0.02, 0.5, rain) * smoothstep(0.50, 0.45, low + (tone - c.mean) * 0.10 + (1.0 - rain) * 0.25);
      // Between them it runs down to the drain in thin sheets.
      runs = flatness * rain * smoothstep(0.42, 0.62, texture(uCraft, vec3(pos.x * 0.61 + 0.3 * low, pos.z * 0.10 - uClock * 0.05 * rained(), uGrimeLayer), 1.0).r);
    }
    float water = clamp(max(rain * mix(0.45, 0.85, up), pool), 0.0, 1.0);
    float film = max(oil, water);
    // Wet stone is darker, and its colour is deeper than a shadow would make it.
    colour = mix(colour, colour * colour / (max(colour.r, max(colour.g, colour.b)) + 1e-3), 0.45 * water);
    colour *= mix(vec3(1.0), mix(vec3((1.0 - c.soak) * 0.62), vec3(0.42, 0.33, 0.25), oil * 0.8), film);
    rough = mix(rough, 0.34, film * 0.8);
    float skin = max(oil * 0.85, max(pool, water * mix(0.7, 0.95, runs)));
    c.coatRough = mix(c.coatRough, mix(mix(0.17, 0.10, runs), 0.035, max(pool, oil * 0.6)), step(coat, skin));
    coat = max(coat, skin);
    slope *= 1.0 - max(max(pool * 0.97, runs * 0.55), oil * 0.45);
    fuzz *= 1.0 - film * 0.8;
  }

  slope *= bump * (1.0 - lost * 0.8);
  vec3 n = normalize(plain - frame[0] * slope.x - frame[1] * slope.y);
  // Steep normals can point away from the eye, where nothing sensible is reflected.
  n = normalize(n + eye * max(0.0, 0.02 - dot(n, eye)));

  // Curves smaller than a pixel would sparkle. Their spread is added to the roughness.
  vec3 nx = dFdx(plain), ny = dFdy(plain);
  float curve = 0.5 * (dot(nx, nx) + dot(ny, ny));
  float spread = min(0.18, curve);
  float alpha = rough * rough;
  float relief = c.bump * c.bump * 0.12 * lost;
  rough = sqrt(sqrt(min(1.0, alpha * alpha + spread + relief)));
  float ca = c.coatRough * c.coatRough;

  Surface s;
  s.pos = pos;
  s.eye = eye;
  s.plain = plain;
  s.normal = n;
  // A single hair has one spot of the picture for all of its width. Any way across will do then.
  s.along = dot(frame[1], frame[1]) > 1e-6 ? frame[1] : normalize(cross(plain, abs(plain.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  s.colour = max(colour, vec3(0.0));
  s.metal = clamp(metal, 0.0, 1.0);
  s.rough = clamp(rough - shine * 0.3 * (0.3 + rough), 0.04, 1.0);
  s.coat = clamp(coat, 0.0, 1.0);
  s.coatRough = clamp(sqrt(sqrt(ca * ca + spread * 0.5)) - shine * 0.08, 0.02, 1.0);
  // Clear coat fills most of the relief and shows the rest as a slight waviness.
  s.coatNormal = normalize(mix(plain, n, 0.55));
  float hit = max(pool, runs * 0.45) * rained() * (1.0 - inside);
  if (hit > 0.02) {
    // Across the street a ring is finer than a pixel, but the water is still never quite even.
    float seen = smoothstep(13.0, 2.0, distance(pos, cameraPosition));
    if (seen > 0.0) {
      vec2 lean = ripples(pos.xz) * 0.24 * hit * seen;
      s.coatNormal = normalize(s.coatNormal + vec3(lean.x, 0.0, lean.y));
    }
    s.coatRough = mix(s.coatRough, 0.12, hit * (1.0 - seen) * 0.8);
  }
  s.graze = 1.0 - smoothstep(0.015, 0.2, curve);
  s.fuzz = fuzz;
  s.bleed = bleed;
  s.streak = streak;
  s.deep = deep;
  s.open = clamp(mask.x, 0.0, 1.0) * hollow;
  s.glow = (flags & ${1}) != 0 ? tint * uGlowPower : vec3(0.0);
  s.inside = inside;
  s.tone = clamp(tone, 0.0, 1.0);
  s.stroke = d.b;
  s.near = near;
  s.pool = pool;
  s.craft = index;
  return s;
}
`;
