// Clear sugar: what a piece of rock candy looks like close by (job M7-30).
//
// A sugar crystal is a window as much as a thing. Its skin gives back the lamp from one face in many and a thin edge of the room; most of
// what is seen of it is what comes through it: through each face, bent, the bright faces on its far side, where the light that fell in
// on the lamp's side goes out again, and through its floor the glaze it lies on. The farther a look goes through the sugar the more
// of the sugar's colour it has, so a thin edge is pale and bright and the heart of a piece is deep.
//
// The shader follows one look: bent at the face it meets, on through the crystal (taken for an upright prism of six sides, which it
// nearly is, shapes.ts crystal()), to the side or the floor it leaves by. That is a few pixels' worth of drawing in a piece of forty, and
// noise in one of ten: with a pixel's size it goes over into the plain faces (field.ts), which the far field's colours are worked out from.
// Both come to about the same lightness and colour over a patch of ground: the lights below are set so (tests/e2e/field.spec.ts).

/** Half the crystal's length and width, and its height, metres (shapes.ts crystal(), whose sides lie a little inside or outside this). */
export const CLEAR_HALF = [0.032, 0.0248, 0.0625] as const;

export const CLEAR_GLSL = /* glsl */ `
const vec3 CLEAR_HALF = vec3(${CLEAR_HALF.join(', ')});
// (the six sides' ways out, three and their opposites, in half lengths and widths: a corner of the model lies 0.3 round from its x)
const vec2 CLEAR_SIDE[3] = vec2[3](vec2(0.6796, 0.7336), vec2(-0.2955, 0.9553), vec2(-0.9751, 0.2217));
const float CLEAR_UNLIKE[3] = float[3](0.5, -0.35, 0.4);
const float CLEAR_OUT = 0.88;
const float CLEAR_ROOF = 0.9;
// how thick the sugar is that has the piece's own colour, metres; and how much of a look comes back from within before it is through (sugar
// is never quite clear)
const float CLEAR_DEEP = 0.034;
const float CLEAR_BODY = 0.34;

// Where a look goes on inside clear sugar: at q (in half lengths, half widths and heights from the foot of its middle) along d, a unit long.
struct Within { vec3 q; vec3 dq; vec3 d; vec3 l; vec2 lw; float lamp; vec3 a; vec3 ground; vec3 day; };

// What it sees where it leaves by a side (0 to 2), the floor (3) or the slanted faces (4), t metres on, a being the sugar's colour.
vec3 clearAt(int by, float t, Within w) {
  vec3 light;
  vec3 back = vec3(w.d.xy, -w.d.z);      // where the face throws it back to
  if (by == 3) {
    // the glaze it lies on, in its shade, with the light it gathers there on the side away from the lamp
    vec2 spot = w.q.xy + w.dq.xy * t + w.lw * 0.35;
    light = w.ground * (0.35 + 3.0 * exp(-3.5 * dot(spot, spot)) * w.lamp);
  } else if (by == 4) {
    light = vec3(1.1);
    back = w.d;
  } else {
    // the sides away from the lamp are bright with the light that fell in opposite them (and no two alike)
    float turn = dot(CLEAR_SIDE[by], w.dq.xy) < 0.0 ? -1.0 : 1.0;
    vec2 way = CLEAR_SIDE[by] * turn;
    float far = 0.5 - 0.5 * dot(way, w.lw);
    light = vec3((0.45 + (0.45 * far * far) * mix(0.3, 1.0, w.lamp)) * (1.0 + turn * CLEAR_UNLIKE[by]));
    vec2 o = normalize(way / CLEAR_HALF.xy);
    back = vec3(w.d.xy - 2.0 * dot(w.d.xy, o) * o, abs(w.d.z));
  }
  // (the way through in lengths of CLEAR_DEEP: with every one the colour deepens)
  vec3 deep = power(clamp(w.a, 0.02, 0.98), vec3(min(t / CLEAR_DEEP, 2.0)));
  // ... and one look in many is thrown back at the lamp itself
  float spark = smoothstep(0.95, 0.99, dot(back, w.l)) * w.lamp;
  return w.day * (light * deep + sqrt(deep) * (1.5 * spark));
}

// What comes through clear sugar of the colour a. p: where on the model the eye meets it (metres); n: the way its face is turned, e and l: the ways to the eye
// and to the lamp, all in the model's own axes; ground: the glaze, day: the light that falls on it; lamp: the share of the lamp's light that gets
// here; px: a pixel, metres.
vec3 clearThrough(vec3 a, vec3 p, vec3 n, vec3 e, vec3 l, vec3 ground, vec3 day, float lamp, float px) {
  vec3 d = refract(-e, n, 0.66);
  vec3 q = p / CLEAR_HALF;
  vec3 dq = d / CLEAR_HALF;
  // the first face it comes to, and the next: along the line between two each has a share, or it would run in steps
  float t1 = dq.z < 0.0 ? max(q.z, 0.0) / max(-dq.z, 1e-3) : max(CLEAR_ROOF - q.z, 0.0) / max(dq.z, 1e-3);
  int by1 = dq.z < 0.0 ? 3 : 4;
  float t2 = 1e3;
  int by2 = by1;
  for (int k = 0; k < 3; k++) {
    float to = dot(CLEAR_SIDE[k], dq.xy);
    float t = max(CLEAR_OUT - (to < 0.0 ? -1.0 : 1.0) * dot(CLEAR_SIDE[k], q.xy), 0.0) / max(abs(to), 1e-3);
    if (t < t1) { t2 = t1; by2 = by1; t1 = t; by1 = k; }
    else if (t < t2) { t2 = t; by2 = k; }
  }
  vec2 lw = l.xy / CLEAR_HALF.xy;
  Within w = Within(q, dq, d, l, lw / max(length(lw), 1e-3), lamp, a, ground, day);
  vec3 seen = clearAt(by1, t1, w);
  float apart = (t2 - t1) / (3.0 * px);
  if (apart < 1.0) seen = mix(seen, clearAt(by2, t2, w), 0.5 - 0.5 * apart);
  return seen;
}
`;
