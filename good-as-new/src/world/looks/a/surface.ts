/**
 * What hands do to a surface after it has its craft: undercoat, a stroke that is a touch yellower
 * than the next, a wash in the corners, a dry brush over the edges, thumbs, runs. All of it is found
 * from the coordinates, masks and craft every model has anyway, so nothing is done by hand twice.
 *
 * Marks keep to `uv`, which is measured in metres along the grain, and so never swim.
 */

/** Layer of the picture `marks`: pictures.py keeps it first. */
export const MARKS_LAYER = 0;

export const SURFACE = /* glsl */ `
#define MARKS ${MARKS_LAYER}.0

vec4 chance(vec2 p) {
  vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}

vec2 turnedBy(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

/**
 * One of four pictures out of the sheet of marks, on some squares of a grid over the surface.
 * channel picks thumbs or runs. Returns height and strength, and how the height changes along U and V.
 */
struct Mark { float high; float there; vec2 slope; float luck; };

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
  vec2 across = dFdx(vUv), upward = dFdy(vUv);
  mat3 frame = grainFrame(s.plain, s.pos, vUv);
  float bareMetal = s.metal;
  vec3 tint = vTint.rgb;
  float open = vMask.x, edge = vMask.y;
  bool brushed = k == 0 || k == 1 || k == 17 || k == 20 || k == 22;
  bool smoothSkin = k == 0 || k == 1 || k == 4 || k == 5 || k == 6 || k == 9 || k == 10 || k == 22 || k == 25 || k == 30;

  // Close by, each hair of the brush shows; from afar only the strokes. Never less than a pixel.
  vec4 streaks = textureGrad(uCraft, vec3(vUv * 1.7, MARKS), across * 1.7, upward * 1.7);

  if (brushed) {
    Craft c = readCraft(k);
    float stroke = textureGrad(uCraft, vec3(vUv * c.scale, c.layer), across * c.scale, upward * c.scale).b;
    float mine = 1.0 - bareMetal;
    // Every stroke was mixed anew on the palette.
    vec3 hue = mix(vec3(1.07, 1.00, 0.88), vec3(0.92, 1.01, 1.08), smoothstep(0.15, 0.85, stroke));
    s.colour *= mix(vec3(1.0), hue, mine * (k == 22 ? 1.2 : k == 1 ? 0.5 : 0.9));
    // Where the paint is thin the ground coat looks through: an older, bluer coat on cars, brown card behind the rest, bone under dark colours.
    float light = smoothstep(0.05, 0.35, lum(tint));
    vec3 ground = mix(tint * 0.6 + vec3(0.10, 0.075, 0.05), tint * (k == 22 ? vec3(0.62, 0.36, 0.24) : k == 1 ? vec3(0.58, 0.80, 0.80) : vec3(0.74, 0.62, 0.52)), light);
    float thin = 1.0 - smoothstep(0.12, 0.46, s.tone);
    s.colour = mix(s.colour, ground, thin * mine * (k == 1 ? 0.45 : 0.75));
  }

  // Inside a car nobody paints as thickly, and the frame has to be quieter than what it holds.
  if (k == 1) s.colour *= mix(vec3(0.58, 0.60, 0.64), vec3(1.0), smoothstep(0.35, 0.97, open));
  // Enamel flows together before it dries: what it mirrors hardly knows of the strokes below.
  if (k == 1) s.coatNormal = normalize(mix(s.plain, s.normal, 0.35));

  // Model makers do two things to everything: a dark wash that stays in the corners …
  if (k != 14 && k != 31) {
    float wash = (1.0 - smoothstep(0.32, 0.98, open)) * (0.55 + 0.45 * streaks.a);
    s.colour *= mix(vec3(1.0), vec3(0.42, 0.37, 0.38), wash * 0.85);
  }
  // … and a nearly dry brush over the edges.
  if (edge > 0.01 && k != 14 && k != 31 && k != 15) {
    float dry = smoothstep(0.02, 0.30, edge) * smoothstep(0.42, 0.72, streaks.a + edge * 0.25);
    s.colour = mix(s.colour, s.colour * 1.35 + 0.05, dry * 0.7);
  }

  if (smoothSkin) {
    Mark thumb = markAt(vUv, across, upward, 0.36, 0.22, 0.24, 0.0, 6.28, vec4(1.0, 0.0, 0.0, 0.0), vec4(0.0, 1.0, 0.0, 0.0), 17.0 + float(k));
    if (thumb.there > 0.01) {
      // Most are only pressed into the varnish. Some thumbs came straight from the engine.
      float black = smoothstep(0.72, 0.8, thumb.luck);
      float touch = thumb.there * smoothstep(0.35, 0.65, thumb.high);
      s.colour = mix(s.colour, vec3(0.035, 0.026, 0.02), touch * mix(0.10, 0.62, black));
      s.coatRough = mix(s.coatRough, 0.42, thumb.there * 0.6);
      s.rough = mix(s.rough, min(1.0, s.rough + 0.25), touch * bareMetal);
      vec2 dent = thumb.slope * 0.0009 * thumb.there;
      vec3 push = frame[0] * dent.x + frame[1] * dent.y;
      s.coatNormal = normalize(s.coatNormal - push);
      s.normal = normalize(s.normal - push * 0.7);
    }
    vec2 down = vec2(-frame[0].y, -frame[1].y);
    if ((k == 0 || k == 1) && dot(down, down) > 0.55) {
      // Too much paint on something upright runs.
      Mark run = markAt(vUv, across, upward, 0.52, 0.22, 0.72, atan(down.x, down.y), 0.0, vec4(0.0, 0.0, 1.0, 0.0), vec4(0.0, 0.0, 1.0, 0.0), 71.0);
      if (run.there > 0.01) {
        vec2 dent = run.slope * 0.0032;
        vec3 push = frame[0] * dent.x + frame[1] * dent.y;
        s.coatNormal = normalize(s.coatNormal - push);
        s.normal = normalize(s.normal - push);
        s.colour *= mix(vec3(1.0), vec3(0.93, 0.88, 0.82), run.there);
      }
    }
  }

  if (k == 2) {
    // Graphite only sits where the thumb that rubbed it on could reach.
    float rubbed = smoothstep(0.42, 0.72, s.tone);
    s.metal *= 0.25 + 0.75 * rubbed;
    s.colour *= mix(0.8, 1.15, rubbed);
  } else if (k == 14) {
    // Red shows where skin is thin or folded, ochre where it was dabbed on afterwards.
    float dab = texture(uCraft, vec3(vUv * 3.1 + 0.37, uGrimeLayer)).r;
    s.colour *= mix(vec3(1.0), vec3(1.06, 0.86, 0.80), smoothstep(0.55, 0.85, dab) * 0.7);
    s.colour *= mix(vec3(0.78, 0.68, 0.68), vec3(1.0), smoothstep(0.05, 0.7, open));
  }

  // Beyond the door stands a backdrop: board and canvas, painted flat with a big brush.
  float scenery = 1.0 - s.inside;
  if (scenery > 0.0) {
    vec2 board = abs(s.plain.z) > 0.6 ? s.pos.xy : abs(s.plain.y) > 0.6 ? s.pos.xz : s.pos.zy;
    vec4 broad = texture(uCraft, vec3(board * 0.30, readCraft(20).layer));
    s.colour *= mix(1.0, 0.55 + 0.45 * broad.a, scenery);
    s.colour *= mix(vec3(1.0), mix(vec3(1.08, 0.98, 0.86), vec3(0.90, 1.0, 1.10), broad.b), scenery * 0.9);
    s.coat *= 1.0 - scenery;
  }
}
`;
