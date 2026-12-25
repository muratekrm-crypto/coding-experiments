// Candy far larger than life (job M7-30; docs/DECISIONS.md), for the two pictures whose camera is not the player's: the title and
// the cold open's flight.
//
// A sprinkle is 9 cm long. From the title's camera a pixel takes in some sixty of them, and what those come to is a flat colour
// (D509): right, and nothing anybody would take for a donut with sprinkles on. So from out there the candy is drawn far larger than it
// is: a rod seven to thirty pixels long at every height, each kind in its own shape, colours and finish. On the way up the true
// pieces go over into ones nearly twice as large, those into ones twice as large again, and so on for AFAR_LEVELS sizes, one piece at
// a time: each block of the larger ones' lattice has a turn of its own (afarTurn), in which its large piece grows up among the four small
// ones it stands for and they shrink away. On the way down, the other way round: what looked like one sprinkle turns out to be many.
//
// It stays honest: a large piece lies there with the chance of the share of the sprinkles that are left on its ground (the pieces texture,
// worldtex.ts, which the far field reads too), so cleared ground is bare up there and ground half worked is half as full. And it is
// only a picture: at work the level is none and the shader leaves all of it out (uAfar.x), so what the player sees of the far field is
// the grid's own truth, as before.
//
// Which level it is goes by one figure for the whole picture, how high the camera is over the glaze (afarAt), and not by how far
// each pixel sees: pieces round the far side of the ring are smaller on the screen than those near by, as in a photograph. Where they
// come to less than a few pixels they go over into the far field's mean colour, by how large they are on the screen.
//
// The shader looks at two lattices of pieces a level, the second lying over the first. A piece is met by the pixel's line of sight as
// a thing of its height, not as a mark on the ground: rods, balls and curls are round, tablets, stars and flakes lie flat, lumps are in
// between. They are laid over each other from the lowest to the highest, each with its shadow on what lies below it.

import { Vector4 } from 'three';
import type { ToppingDef, ToppingShape } from '../content/toppings.ts';
import { CELL_H, DU, GU, R_MAJOR } from '../sim/geom.ts';
import { ZONE_BLEND } from './zoneblend.ts';

/** How many sizes there are of them. The last but one is the title's, the last the flight's at its highest, and the title's in a small window. */
export const AFAR_LEVELS = 7;
/** How many blocks of the last level's lattice lie round the ring (an even number: neighbours lie over each other by turns). Each level before has twice as many. */
export const AFAR_COLS = 120;
/** How many times life size a piece of the last level is. */
export const AFAR_SCALE = 114;
/** The camera's height over the glaze, metres, at which the true pieces begin to go over into the first level's, and how many times as high each turn takes it. */
export const AFAR_FROM = 2.2;
export const AFAR_STEP = 2.04;
/** While the camera flies, the near field's modelled pieces give way to painted ones between these heights: before the first turn has them all. */
export const AFAR_FIELD = [1.75, 3.4] as const;
/** What a pixel takes in, as a share of its distance, in a window 800 pixels high: in a smaller one the candy goes over into larger sooner. */
export const AFAR_PIXEL = 0.00118;
/** On the title a rod is at least this many of the window's pixels long, as far off as the middle of the ring. */
export const AFAR_ROD = 6.5;

/** The state of the larger candy: the level whose turn it is (-1: none, only the true pieces) and how far that turn has come, 0..1. */
export interface Afar {
  level: number;
  turn: number;
}

/** What the flight shows from `height` metres over the glaze, in a window whose pixel takes in `pixel` of its distance. */
export function afarAt(height: number, pixel: number, out: Afar): void {
  let x = Math.max(0, Math.log(Math.max(height, 1e-3) / AFAR_FROM) / Math.log(AFAR_STEP));
  // (from the first turn on, not before it: at the foot of the flight there are only true pieces in every window)
  x += Math.min(x, 1) * Math.max(0, Math.log(pixel / AFAR_PIXEL) / Math.log(AFAR_STEP));
  x = Math.min(x, AFAR_LEVELS);
  out.level = Math.ceil(x) - 1;
  out.turn = x - out.level;
}

/** What the title shows, whose camera keeps its place, `away` metres from the middle of the donut: one level, all of it there. */
export function afarTitle(away: number, pixel: number, out: Afar): void {
  const rod = (0.09 * AFAR_SCALE) / 2 / (away * pixel);
  out.level = rod < AFAR_ROD ? AFAR_LEVELS - 1 : AFAR_LEVELS - 2;
  out.turn = 1;
}

/** What shape a kind is for the shader: 0 a rod or a ball, 1 a curl, 2 a tablet, 3 a star, 4 a nut, 5 a crystal, 6 a flake; and the bagel's own: 7 a seed, 8 a ring. */
const KIND: Record<ToppingShape, number> = {
  jimmy: 0, bead: 0, pearl: 0, curl: 1, quin: 2, star: 3, nut: 4, crystal: 5, leaf: 6,
  drop: 7, crescent: 1, scale: 6, bean: 0, ring: 8, corn: 0, seed: 7, slice: 7, block: 5,
};

/** Of the places the lattices have, the share that has a piece where no sprinkle is gone: so that each kind covers about as much of the glaze as it does close by. */
const FILL: Record<ToppingShape, number> = {
  jimmy: 0.88, bead: 0.8, pearl: 0.95, curl: 0.66, quin: 0.66, star: 0.62, nut: 0.88, crystal: 0.88, leaf: 0.8,
  drop: 0.8, crescent: 0.88, scale: 0.7, bean: 0.72, ring: 0.62, corn: 0.9, seed: 0.8, slice: 0.62, block: 0.88,
};

/** Half its length without its round ends, or how far out it goes; its radius (metres); how high it is against how wide. */
function shapeOf(tp: ToppingDef): [half: number, radius: number, height: number] {
  const L = tp.length;
  switch (tp.shape) {
    case 'jimmy': {
      const r = tp.thickness * 0.575;     // (a shade stouter than life, as the painted ones are)
      return [L / 2 - r, r, 1];
    }
    case 'curl':
      return [L * 0.37, 0.0098, 1];
    case 'bead':
      return [0, L / 2, 1];
    case 'pearl':
      return [0, L * 0.45, 1];
    case 'quin':
      return [L / 2, L / 2, 0.16];
    case 'star':
      return [L * 0.53, L * 0.53, 0.2];
    case 'nut':
      return [L / 2, L * 0.33, 0.75];
    case 'crystal':
      return [L * 0.42, L * 0.33, 0.85];
    case 'leaf':
      return [L * 0.48, L * 0.41, 0.25];
    case 'drop':
      return [L / 2, L * 0.25, 0.5];
    case 'crescent':
      return [L / 2 - 0.012, 0.012, 1];
    case 'scale':
      return [L * 0.48, L * 0.36, 0.4];
    case 'bean':
      return [L * 0.09, L * 0.41, 1];
    case 'corn':
      return [0, L * 0.47, 1];
    case 'ring':
      return [L / 2, L / 2, 0.24];
    case 'seed':
      return [L / 2, L * 0.28, 0.6];
    case 'slice':
      return [L / 2, L * 0.27, 0.35];
    case 'block':
      return [L * 0.42, L * 0.34, 0.8];
  }
}

/** A piece at life size as the shader reads it: its shape, and in w its kind and, past the point, the share of places filled. */
export function afarUniform(tp: ToppingDef): Vector4 {
  return new Vector4(...shapeOf(tp), KIND[tp.shape] + FILL[tp.shape]);
}

const f = (x: number): string => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/** A block of the last level, cells round the ring and across it (square on the crest), and the mean width of a cell there, metres. */
const BLOCK_U = GU / AFAR_COLS;
const BLOCK_V = (BLOCK_U * R_MAJOR * DU) / CELL_H;
const CELL_MEAN = Math.sqrt(R_MAJOR * DU * CELL_H);

/**
 * GLSL (ES 3.00), after TORUS, HASH, LIGHTING, PATTERN_GLSL and the zones' tables of donut.ts:
 * `vec3 strewn(vec3 col, ...)` lays the larger candy over a colour.
 */
export const AFAR_GLSL = /* glsl */ `
uniform vec4 uAfar;            // candy larger than life (afar.ts): 1 while it is drawn, the level whose turn it is, how far that has come (0..1)
uniform vec4 uAfarShape[11];   // a piece at life size: half its length, its radius (metres), how high it is against how wide; its kind and, past the point, the share of places filled

const vec2 AFAR_BLOCK = vec2(${f(BLOCK_U)}, ${f(BLOCK_V)});      // cells a block of the last level takes in, round the ring and across it
const float AFAR_LAST = ${f(AFAR_LEVELS - 1)};
const float AFAR_JIT = 0.62;               // a piece lies anywhere within this share of its block
const float AFAR_TURN = 0.45;              // a turn takes this much of the time they all take, against how far their beginnings are spread
const float AFAR_SHADE = 0.5;               // how dark a piece's shadow is on what lies below it
const float AFAR_MOST = ${f(Math.max(...Object.values(FILL)))};               // no kind fills more of its places
const float AFAR_VIVID = 1.3;              // so small and so many, colours look duller than they are: as the far field's mean, they are given some back
const float AFAR_LOW = 0.5;                // pieces are seen from no lower than this (a sine): lower, they would reach past the blocks searched

// How large pieces of a level are, times life size.
float afarScale(float level) { return ${f(AFAR_SCALE)} * exp2(level - AFAR_LAST); }
// How much of a piece of that size shows on the screen as a piece: px is a pixel at its distance, metres.
// (sinE: how steeply the line of sight meets the glaze; near the edge of the donut they are crowded together.)
float afarSeen(float level, float px, float sinE) {
  return level < 0.0 ? 0.0 : smoothstep(3.0, 6.0, 0.09 * afarScale(level) / px) * smoothstep(0.05, 0.2, sinE);
}

uint afarHash(ivec2 b, int level, int lattice) {
  int n = ${AFAR_COLS} << (${AFAR_LEVELS - 1} - level);
  return hash32(uint((b.x + n) % n) ^ (uint(b.y + 16) << 14) ^ (uint(level * 2 + lattice) << 27) ^ 0x51ed270bu);
}
// A block's turn, 0..1 of the time it takes: 0 not begun, 1 over. (h: its own hash)
float afarTurn(uint h, float turn) {
  return clamp((turn * (1.0 + AFAR_TURN) - float(h >> 24u) / 255.0) / AFAR_TURN, 0.0, 1.0);
}
// The large piece grows first, then the small ones it stands for shrink away, so that the glaze never lies bare between the two.
float afarGrown(float x) { return smoothstep(0.0, 0.7, x); }
float afarShrunk(float x) { return 1.0 - smoothstep(0.3, 1.0, x); }

// What is left of the true pieces about here while the first level's take over, 1 all of them: the blocks' own turns, run smoothly from one into the next.
float afarTrue(vec2 cell, float turn) {
  vec2 p = cell / (AFAR_BLOCK * exp2(-AFAR_LAST)) - 0.5;
  ivec2 i = ivec2(floor(p));
  vec2 t = fract(p);
  t = t * t * (3.0 - 2.0 * t);
  vec4 x = vec4(afarTurn(afarHash(i, 0, 0), turn), afarTurn(afarHash(i + ivec2(1, 0), 0, 0), turn),
                afarTurn(afarHash(i + ivec2(0, 1), 0, 0), turn), afarTurn(afarHash(i + ivec2(1, 1), 0, 0), turn));
  return afarShrunk(mix(mix(x.x, x.y, t.x), mix(x.z, x.w, t.x), t.y));
}
`;

/** The second part, after what it reads of donut.ts's own. */
export const STREWN_GLSL = /* glsl */ `
// Where a pixel looks, for strewn(): the way to the eye (V; out of the glaze its sine sinE, along it eyeH, whose way along u and v is toEye), the glaze's
// normal N and the way across acrossH; the glaze's u and v (Tu, Tv), metres a cell (m), a pixel (px, metres across the line of sight).
struct Look { vec3 V; vec3 N; vec3 Tu; vec3 Tv; vec3 eyeH; vec3 acrossH; vec2 toEye; float sinE; vec2 m; float px; vec2 toLamp; float lamp; float open; float kf; float high; };

vec3 strewn(vec3 col, vec2 cell, Look o) {
  float sinK = max(o.sinE, AFAR_LOW);
  float cosK = sqrt(1.0 - sinK * sinK);
  float flat2 = sinK / max(o.sinE, 0.02);      // how much more of the glaze a pixel takes in than it would from there
  vec2 across = vec2(-o.toEye.y, o.toEye.x);
  vec3 up = o.N * sqrt(1.0 - o.sinE * o.sinE) - o.eyeH * o.sinE;    // up the screen, across the line of sight
  float size = sqrt(o.m.x * o.m.y) * ${f(1 / CELL_MEAN)};          // (blocks are narrower inside the ring than outside: so are the pieces)
  vec2 inv = 1.0 / vec2(GU, GV);
  int top = int(uAfar.y + 0.5);
  float turn = uAfar.z;
  // From the highest to the lowest: the large ones and then the small, each its two lattices. What a piece shows is added by how much
  // of the pixel those above it leave it and by their shade; past the point where they leave nothing there is no more to look at.
  vec3 sum = vec3(0.0);
  float left = 1.0;
  for (int pass = 3; pass >= 0; pass--) {
    int level = top - 1 + (pass >> 1);
    bool small = pass < 2;
    if (level < 0 || left < 0.02 || (small && turn >= 1.0) || (!small && turn <= 0.0)) continue;
    float vis = afarSeen(float(level), o.px, o.sinE);
    if (vis <= 0.0) continue;
    int lattice = pass & 1;
    vec2 bs = AFAR_BLOCK * exp2(float(level) - AFAR_LAST);
    float F = afarScale(float(level)) * size;
    vec2 off = lattice == 0 ? vec2(0.0) : AFAR_BLOCK / 3.0;   // (a third: whatever the level, the blocks of the second lie across those of the first)
    float lift = lattice == 0 ? 0.0 : 0.014 * F;
    // the four blocks nearest to where the line of sight passes the middle of a piece
    vec2 p0 = (cell + o.toEye * ((o.high * F + lift) * cosK / sinK) / o.m + off) / bs - 0.5;
    ivec2 b0 = ivec2(floor(p0));
    float px2 = o.px * flat2;
    for (int q = 3; q >= 0; q--) {
      if (left < 0.02) break;
      // (of four neighbours one is the lowest and one the highest, by where they lie)
      ivec2 b = b0 + ((b0 ^ ivec2(q, q >> 1)) & 1);
      uint h = afarHash(b, level, lattice);
      vec2 at = (vec2(b) + 0.5 + (vec2(float(h & 255u), float((h >> 8u) & 255u)) / 255.0 - 0.5) * AFAR_JIT) * bs - off;
      if (at.y < 0.0 || at.y > GV) continue;
      vec2 d = (cell - at) * o.m;          // metres on the glaze from its foot
      vec2 seen = vec2(dot(d, across), dot(d, o.toEye) * sinK + lift * cosK);      // ... and across the line of sight: to the side, up
      float reach = 0.07 * F + px2;
      if (dot(seen, seen) > reach * reach) continue;
      uint h2 = hash32(h ^ 0x2f6e2b1u);
      float roll = float(h2 & 255u) / 256.0;
      if (roll >= AFAR_MOST) continue;
      // is it there: with the chance of the share of the sprinkles that lie about there still
      vec2 mix2 = (vec2(float((h2 >> 8u) & 255u), float((h2 >> 16u) & 255u)) / 255.0 - 0.5) * 1.2 / o.m;
      uint z = uint(1.5 + textureLod(uZoneField, (at + mix2) * inv, 0.0).r * ${f(255 / ZONE_BLEND.levels)});
      vec4 shape = uAfarShape[z];
      int kind = int(shape.w);
      if (roll >= fract(shape.w)) continue;
      float share = textureLod(uPieces, at * inv, max(log2(bs.x) - 1.0, 0.0)).a * o.kf;
      if (roll >= min(share * 1.05, 1.0) * fract(shape.w)) continue;
      float x = small ? afarShrunk(afarTurn(afarHash(b >> 1, level + 1, lattice), turn)) : afarGrown(afarTurn(h, turn));
      float s = F * x * (0.86 + 0.2 * float(h2 >> 24u) / 255.0);
      if (s * 0.09 < 0.5 * o.px) continue;
      float a = shape.x * s;
      float r = shape.y * s;
      float rot = float((h >> 16u) & 255u) * (6.283185307179586 / 256.0);
      vec2 ax = vec2(cos(rot), sin(rot));
      vec2 ay = vec2(-ax.y, ax.x);
      float mid = r * min(shape.z, 1.0);   // how high its middle is

      // its shadow on what lies below
      vec2 e = d + o.toLamp * (mid + lift);
      float body = kind < 2 ? a : 0.0;
      float dark = length(e - ax * clamp(dot(e, ax), -body, body)) - r;
      float soft = 0.4 * r + 0.8 * o.px;
      vec2 far2 = abs(p0 - vec2(b));       // (1: its block is about to drop out of the four)
      float keeps = 1.0 - (vis * AFAR_SHADE) * (1.0 - smoothstep(-0.8 * soft, soft, dark)) * (1.0 - smoothstep(0.75, 1.0, max(far2.x, far2.y)));

      seen.y += mid * cosK;
      vec3 n;
      vec2 on;             // where on it: along it and across it, against its length
      float dd;            // how far outside its outline the pixel is, metres
      float w;             // what a pixel takes in across that
      float tone = 1.0;
      if (kind < 2) {
        // round: how near the line of sight comes to its axis
        vec2 half2 = vec2(dot(ax, across), dot(ax, o.toEye) * sinK) * a;
        float t = clamp(dot(seen, half2) / max(dot(half2, half2), 1e-6), -1.0, 1.0);
        vec2 c = half2 * t;
        if (kind == 1) c += vec2(dot(ay, across), dot(ay, o.toEye) * sinK) * (a * 0.55 * (0.4 - t * t));
        vec2 out2 = seen - c;
        float l = length(out2);
        dd = l - r;
        out2 /= max(l, 1e-4);
        w = o.px * length(vec2(out2.x, out2.y * flat2));
        float k = min(l / r, 1.0);
        n = (o.acrossH * out2.x + up * out2.y) * k + o.V * sqrt(1.0 - k * k);
        on = vec2(t * 0.5, dot(vec2(out2.x, out2.y), vec2(-half2.y, half2.x)) >= 0.0 ? 0.25 * k : -0.25 * k);
      } else {
        // flat, or a lump: where the line of sight passes its middle, its height taken for what of it is seen from the side
        float squash = sqrt(sinK * sinK + shape.z * shape.z * cosK * cosK);
        vec2 g = across * seen.x + o.toEye * (seen.y / squash);
        vec2 p = vec2(dot(g, ax), dot(g, ay));
        vec2 way;          // the way out of its outline there
        vec3 lean;         // its face there, along it, across it and up
        if (kind == 2) {
          float l = length(p);
          way = p / max(l, 1e-4);
          dd = l - r;
          float k = min(l / r, 1.0);
          lean = vec3(way * (k * k * k * 0.9), 1.0);
        } else if (kind == 3) {
          // a star: one half of one of its arms
          float ang = dot(p, p) > 0.0 ? atan(p.y, p.x) : 0.0;
          float arm = floor(ang / 1.2566371 + 0.5) * 1.2566371;
          vec2 u2 = vec2(cos(arm), sin(arm));
          vec2 v2 = vec2(-u2.y, u2.x);
          vec2 f2 = vec2(dot(p, u2), dot(p, v2));
          float side = f2.y < 0.0 ? -1.0 : 1.0;
          // (from an arm's tip to the notch beside it, half as far out)
          const vec2 edge = vec2(0.4430, 0.8965);
          dd = dot(vec2(f2.x, abs(f2.y)) - vec2(r, 0.0), edge);
          way = u2 * edge.x + v2 * (edge.y * side);
          lean = vec3(way * 0.42, 1.0);
#ifdef BAGEL
        } else if (kind == 7) {
          // a seed, or a slice: rounder at one end than at the other, its back round
          vec2 k2 = vec2(p.x / a, p.y / (r * (1.0 - 0.3 * p.x / a)));
          float l = length(k2);
          way = k2 / max(vec2(a, r), vec2(1e-4));
          float steep = max(length(way), 1e-4) / max(l, 1e-4);     // how fast l grows for each metre
          dd = l < 1e-3 ? -r : (l - 1.0) / steep;
          way = l < 1e-3 ? vec2(0.0, 1.0) : normalize(way);
          float k = min(l, 1.0);
          lean = vec3(way * (k * k * 1.1), 1.0);
          tone = k > 0.8 ? 0.85 : 1.08;
        } else if (kind == 8) {
          // a slice of chilli: a ring, a rib across it
          float l = length(p);
          way = p / max(l, 1e-4);
          float in2 = r * 0.62;
          dd = max(l - r, min(in2 - l, abs(p.y) - r * 0.13));
          float k = clamp((l - in2) / (r - in2), 0.0, 1.0);
          lean = vec3(way * (l > in2 ? (k - 0.35) * 1.5 : 0.0), 1.0);
          tone = l < in2 ? 1.45 : k < 0.7 ? 1.3 : 0.95;
#endif
        } else {
          // cut or torn: five sides, no two alike, and as many faces
          dd = -1e3;
          int face = 0;
          vec2 p1 = vec2(p.x, p.y * (a / r));      // (as if it were as wide as long)
          for (int k = 0; k < 5; k++) {
            float turned = (float(k) + 0.35 * float((h2 >> uint(k * 3)) & 7u) / 7.0) * 1.2566371;
            vec2 u2 = vec2(cos(turned), sin(turned));
            float at2 = dot(p1, u2) - a * (0.74 + 0.2 * float((h >> uint(k * 4)) & 15u) / 15.0);
            if (at2 > dd) { dd = at2; way = u2; face = k; }
          }
          way.y *= a / r;
          float deep = -dd / a;                       // how far in from its edge
          dd /= length(way);
          way = normalize(way);
          uint hf = hash32(h2 ^ uint(face * 977));
          if (kind == 4) {
            // a nut: its back in its skin, round, and where the knife went through a pale flat face
            float k = clamp(1.0 - deep / 0.8, 0.0, 1.0);
            bool cut = p1.x + 0.35 * p1.y > a * (float(h2 >> 28u) / 60.0 - 0.1);
            lean = cut ? vec3(0.42, 0.15, 1.0) : vec3(way * (0.35 + 1.1 * k), 1.0);
            tone = cut ? 1.5 : 0.82;
          } else if (kind == 5) {
            // a crystal: a small table on top, and slanted sides
            bool table = deep > 0.42;
            lean = table ? vec3(0.12, -0.08, 1.0) : vec3(way * 0.95, 0.8);
            tone = table ? 1.25 : 0.62 + 0.75 * float(hf & 255u) / 255.0;
          } else {
            // foil: every crease another light
            lean = vec3((vec2(float(hf & 255u), float((hf >> 8u) & 255u)) / 127.5 - 1.0) * 0.55, 1.0);
            tone = 0.75 + 0.5 * float((hf >> 16u) & 255u) / 255.0;
          }
        }
        // (no two lie quite as flat)
        lean.xy += (vec2(float((h2 >> 4u) & 63u), float((h2 >> 10u) & 63u)) / 31.5 - 1.0) * 0.16;
        n = normalize(o.Tu * (ax.x * lean.x + ay.x * lean.y) + o.Tv * (ax.y * lean.x + ay.y * lean.y) + o.N * lean.z);
        vec2 wayG = ax * way.x + ay * way.y;
        w = o.px * length(vec2(dot(wayG, across), dot(wayG, o.toEye) * flat2 / squash));
        on = p / (2.0 * a);
      }
      float cover = clamp(0.5 - dd / w, 0.0, 1.0) * min(1.0, 2.0 * r / w) * vis;
      if (cover <= 0.004) {
        left *= keeps;
        continue;
      }

      vec4 pal = texelFetch(uPalette, ivec2((((h2 >> 12u) & 255u) * uint(uZoneTint[z].w + 0.5)) >> 8u, z), 0);
      vec3 c = vivid(pal.rgb, AFAR_VIVID + 0.4 * uZoneMade2[z].y);
      float id = patternOf(pal.a);
      if (id > 0.5) {
        float ww = o.px / (2.0 * (a + (kind < 2 ? r : 0.0)));
        c = mix(c, patternMark(c), patternMask(id, on.x, on.y, ww, ww));
      }
      c *= tone;
      float rough = o.px / r;
      float rho = 1.0 - min(0.09 * rough * rough, 0.4);
      vec3 kd, kb, ks;
      float foot = 0.62 + 0.38 * smoothstep(-0.5, 0.6, dot(n, o.N));
      candyParts(n, o.V, uZoneMade[z], uZoneMade2[z], o.lamp, o.open * foot, rho, kd, kb, ks);
      sum += (c * kd + c * c * kb + ks) * (left * cover);
      left *= keeps * (1.0 - cover);
    }
  }
  return sum + col * left;
}
`;
