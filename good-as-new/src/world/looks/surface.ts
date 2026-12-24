/**
 * What hands do to a surface after it has its craft. All of it is found from the coordinates, masks
 * and craft every model has anyway, so nobody has to paint it twice.
 *
 * The rule: marks of the hand belong to what one can reach. Strokes, thumbs and runs are there at
 * arm's length and gone across the room, and walls, floors and tiles never have any. Marks keep to
 * `uv`, which is measured in metres along the grain, and so never swim.
 */

/** Layer of the picture `marks`: assets-src/textures/crafts.py keeps it first. */
export const MARKS_LAYER = 0;

export const SURFACE = /* glsl */ `
#define MARKS ${MARKS_LAYER}.0

vec4 chance(vec2 p) {
  vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}

vec2 turnedBy(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

struct Mark { float high; float there; vec2 slope; float luck; };

/**
 * One of four pictures out of the sheet of marks, on some squares of a grid over the surface.
 * channel picks thumbs or runs. Returns height and strength, and how the height changes along U and V.
 */
Mark markAt(vec2 uv, vec2 across, vec2 upward, float cell, float often, float size, float turn, float loose, vec4 channel, vec4 whole, float seed) {
  Mark m = Mark(0.0, 0.0, vec2(0.0), 0.0);
  vec2 square = floor(uv / cell);
  vec4 h = chance(square + seed);
  if (h.x > often) return m;
  float a = turn + (h.w - 0.5) * loose;
  vec2 way = uv - (square + 0.5 + (h.yz - 0.5) * 0.35) * cell;
  vec2 p = turnedBy(way, a) / size;
  if (max(abs(p.x), abs(p.y)) > 0.245) return m;
  vec2 at = p + vec2(h.y > 0.5 ? 0.25 : 0.75, h.z > 0.5 ? 0.25 : 0.75);
  vec2 gx = turnedBy(across, a) / size, gy = turnedBy(upward, a) / size;
  const float STEP = 1.6 / 512.0;
  vec4 here = textureGrad(uCraft, vec3(at, MARKS), gx, gy);
  float right = dot(textureGrad(uCraft, vec3(at + vec2(STEP, 0.0), MARKS), gx, gy), channel);
  float up = dot(textureGrad(uCraft, vec3(at + vec2(0.0, STEP), MARKS), gx, gy), channel);
  m.high = dot(here, channel);
  m.there = dot(here, whole);
  m.slope = turnedBy(vec2(right, up) - m.high, -a) / (STEP * size);
  m.luck = h.w;
  return m;
}

void lookSurface(inout Surface s) {
  int k = s.craft;
  bool paint = k == 0 || k == 17, enamel = k == 1, chalky = k == 20 || k == 21 || k == 27, clay = k == 14, glows = k == 31;
  float open = vMask.x;

  // A brush is never washed out quite clean: every stroke is a touch yellower or bluer than the last.
  // Its ridges are half drowned in varnish: gloss that jumps from stroke to stroke looks like wood.
  if (paint) {
    s.coatNormal = normalize(mix(s.plain, s.coatNormal, 0.2));
    s.normal = normalize(mix(s.plain, s.normal, 0.5));
    s.colour *= mix(vec3(1.0), mix(vec3(1.05, 1.00, 0.91), vec3(0.94, 1.005, 1.05), smoothstep(0.15, 0.85, s.stroke)), s.near * (1.0 - s.metal));
  }

  // Model makers put a dark wash into the corners of everything. White enamel gets next to none, or
  // it wouldn't be white.
  if (!clay && !glows) s.colour *= mix(vec3(1.0), vec3(0.50, 0.46, 0.48), (1.0 - smoothstep(0.25, 0.9, open)) * (enamel ? 0.35 : chalky ? 0.3 : 0.65));

  if (enamel) {
    // Enamel flows together before it dries. The colour is one colour; only its gloss still knows
    // which way the brush went, and only where the panel bends or one is close.
    s.normal = s.plain;
    s.coatNormal = normalize(mix(s.plain, s.coatNormal, mix(0.45, 1.0, s.near)));
  } else if (k == 22) {
    // Glaze is a pool on clay: it hides every roughness below, and lies deepest where a tile dips.
    // Along a wall it mirrors the door and not the whole sky, or old tiles look like wet glass.
    s.normal = s.plain;
    s.graze *= 0.12;
  } else if (k == 21) {
    // A floor that has been swept for fifty years has a dull shine and carries the door in it.
    float worn = smoothstep(0.75, 0.97, s.plain.y) * s.inside * smoothstep(1.0, 0.75, s.rough);
    s.coat = max(s.coat, worn * 0.55);
    s.coatRough = s.pool > 0.3 ? s.coatRough : 0.30;
    s.coatNormal = s.pool > 0.3 ? s.coatNormal : s.plain;
  } else if (k == 2) {
    // Hands have polished the tops of the grains; between them iron is nearly black.
    float rubbed = smoothstep(0.38, 0.72, s.tone);
    s.metal *= 0.4 + 0.6 * rubbed;
  } else if (clay) {
    // Red where skin is thin or folded, ochre where some was dabbed on afterwards.
    float dab = texture(uCraft, vec3(vUv * 3.1 + 0.37, uGrimeLayer)).r;
    s.colour *= mix(vec3(1.0), vec3(1.05, 0.88, 0.82), smoothstep(0.55, 0.85, dab) * 0.6);
    s.colour *= mix(vec3(0.86, 0.72, 0.70), vec3(1.0), smoothstep(0.05, 0.7, open));
  }

  if (s.near > 0.05 && (paint || enamel || k == 4 || k == 9 || k == 10 || k == 30)) {
    vec2 across = dFdx(vUv), upward = dFdy(vUv);
    mat3 frame = grainFrame(s.plain, s.pos, vUv);
    Mark thumb = markAt(vUv, across, upward, 0.42, 0.16, 0.24, 0.0, 6.28, vec4(1.0, 0.0, 0.0, 0.0), vec4(0.0, 1.0, 0.0, 0.0), 17.0 + float(k));
    if (thumb.there > 0.01) {
      // Pressed into the varnish: seen where light glances off, and nowhere else. On tools some
      // thumbs came straight from the engine.
      float touch = thumb.there * s.near;
      float black = paint ? smoothstep(0.72, 0.8, thumb.luck) * 0.5 : 0.0;
      s.colour = mix(s.colour, vec3(0.035, 0.026, 0.02), touch * smoothstep(0.35, 0.65, thumb.high) * black);
      s.coatRough = mix(s.coatRough, 0.38, touch * 0.55);
      vec3 push = (frame[0] * thumb.slope.x + frame[1] * thumb.slope.y) * 0.0008 * touch;
      s.coatNormal = normalize(s.coatNormal - push);
      if (s.metal > 0.5) s.rough = mix(s.rough, 0.34, touch * 0.6);
    }
    vec2 down = vec2(-frame[0].y, -frame[1].y);
    if (k == 0 && dot(down, down) > 0.55) {
      // Too much paint on something upright runs.
      Mark run = markAt(vUv, across, upward, 0.52, 0.16, 0.72, atan(down.x, down.y), 0.0, vec4(0.0, 0.0, 1.0, 0.0), vec4(0.0, 0.0, 1.0, 0.0), 71.0);
      if (run.there > 0.01) {
        vec3 push = (frame[0] * run.slope.x + frame[1] * run.slope.y) * 0.0028 * s.near;
        s.coatNormal = normalize(s.coatNormal - push);
        s.normal = normalize(s.normal - push);
      }
    }
  }
}
`;
