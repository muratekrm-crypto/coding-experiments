import { RAYS } from '../../squeeze/types.ts';
import { GLSL_EYE, GLSL_PRINT, LIGHT, REG } from '../ink.ts';
import { AROUND, HEAD, KIND, LIMB0, PART0, PART_TEXELS } from './layout.ts';

const f = (n: number): string => (Number.isInteger(n) ? `${n}.0` : String(n));

export const VERTEX = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec3 aWho;   // row, kind, part
in vec2 aAt;    // place on the part
uniform highp sampler2D uData;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec4 uPress;  // time of the boil, its strength, atlas pixels

out vec2 vUv;
out vec2 vP;        // body: person frame / eye: eye frame / limb: across, along
out vec2 vHere;     // design units from the person's centre: halftone and grain sit on this
flat out vec2 vSlip;
flat out vec4 vA;   // first colour, alpha
flat out vec4 vB;   // second colour, tone gain
flat out vec4 vC;   // body: skin, blush / eye: lids and pupil
flat out vec4 vD;   // kind, line width, seed, turn of the light
flat out vec4 vBox;

int row;
vec4 T(int i) { return texelFetch(uData, ivec2(i, row), 0); }
vec3 unpack(float c) { return vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0; }
float at(int i) { int k = ((i % ${RAYS}) + ${RAYS}) % ${RAYS}; return T(${HEAD} + k / 4)[k % 4]; }

// The outline at a world angle, and how fast it grows there (per radian).
vec2 ray(float a) {
  float s = a * ${f(RAYS / (Math.PI * 2))};
  float i = floor(s);
  float t = s - i;
  int k = int(i);
  float a0 = at(k - 1), a1 = at(k), a2 = at(k + 1), a3 = at(k + 2);
  float m1 = (a2 - a0) * 0.5, m2 = (a3 - a1) * 0.5;
  float t2 = t * t, t3 = t2 * t;
  float r = a1 * (2.0 * t3 - 3.0 * t2 + 1.0) + m1 * (t3 - 2.0 * t2 + t) + a2 * (3.0 * t2 - 2.0 * t3) + m2 * (t3 - t2);
  float d = a1 * (6.0 * t2 - 6.0 * t) + m1 * (3.0 * t2 - 4.0 * t + 1.0) + a2 * (6.0 * t - 6.0 * t2) + m2 * (3.0 * t2 - 2.0 * t);
  return vec2(r, d * ${f(RAYS / (Math.PI * 2))});
}
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float wander(float x, float seed) { return 0.6 * sin(x * 3.0 + seed * 7.1) + 0.4 * sin(x * 7.0 - seed * 3.7); }

void main() {
  row = int(aWho.x);
  int kind = int(aWho.y);
  vec4 h0 = T(0), h1 = T(1), h2 = T(2), h3 = T(3);
  vec2 c = h0.xy;
  float tilt = h0.z, rest = h0.w;
  float line = h2.z, seed = h2.w;
  float boil = seed + uPress.x * 1.7;
  float size = clamp(rest / 58.0, 0.45, 1.5);
  vec2 reg = vec2(${f(REG.x)}, ${f(REG.y)}) * size;
  vec2 w = c;
  vUv = vec2(0.0); vP = vec2(0.0); vSlip = vec2(0.0); vA = vec4(0.0); vB = vec4(0.0); vC = vec4(0.0); vBox = vec4(0.0);
  vD = vec4(aWho.y, line, seed, tilt);

  if (kind <= ${KIND.line}) {
    float a = aAt.x * ${f((Math.PI * 2) / AROUND)};
    vec2 dir = vec2(cos(a), sin(a));
    vec2 r = ray(a);
    if (kind == ${KIND.shadow}) {
      w += dir * (r.x + line * 0.46) * aAt.y;
    } else if (kind == ${KIND.fill}) {
      float over = length(reg) + 0.5;
      w += dir * (r.x + over) * aAt.y;
      vP = turn(-tilt) * dir * aAt.y * (r.x + over) / r.x;
      vSlip = turn(-tilt) * reg / (0.5 * (h1.xz + h1.yw));
      vA = vec4(unpack(h3.x), 1.0);
      vB = vec4(unpack(h3.y), h3.w);
      vC = vec4(unpack(h3.z), h2.y);
      vBox = T(${PART0 - 1});
      vUv.x = T(${PART0 - 2}).z;
      vUv.y = 1.0 - 0.45 * smoothstep(1.0, 0.62, h2.x);  // less shade in the crowd
    } else {
      vec2 n = normalize(dir * r.x - vec2(-dir.y, dir.x) * r.y);
      float w2 = line * (0.5 + 0.16 * wander(a, seed) + 0.05 * wander(a * 2.0, boil));
      // Between neighbours one line stands for two, so it is a stronger one.
      w2 *= 1.0 + 0.62 * smoothstep(1.0, 0.62, h2.x);
      w2 *= 1.0 - 0.34 * dot(n, vec2(${f(LIGHT.x)}, ${f(LIGHT.y)}));
      float shift = 0.12 * line * uPress.y * wander(a * 1.5 + 2.0, boil + 3.0);
      w += dir * r.x + n * (shift + aAt.y * (w2 + 1.0));
      vP = vec2(aAt.y * (w2 + 1.0), w2);
    }
  } else if (kind == ${KIND.limb}) {
    int i = ${LIMB0} + int(aWho.z) * 2;
    vec4 l0 = T(i), l1 = T(i + 1);
    float t = aAt.x, u = 1.0 - t;
    vec2 p = u * u * l0.xy + 2.0 * u * t * l0.zw + t * t * l1.xy;
    vec2 d = 2.0 * u * (l0.zw - l0.xy) + 2.0 * t * (l1.xy - l0.zw);
    vec2 n = normalize(vec2(-d.y, d.x) + 1e-5);
    float w2 = l1.z * (1.0 + 0.10 * wander(t * 2.0, boil));
    w = p + n * aAt.y * (w2 + 1.0);
    vP = vec2(aAt.y * (w2 + 1.0), w2);
    vA = vec4(unpack(l1.w), step(0.01, l1.z));
    vB.x = dot(n, vec2(${f(-LIGHT.x)}, ${f(-LIGHT.y)}));
  } else {
    int i = ${PART0} + int(aWho.z) * ${PART_TEXELS};
    vec4 p0 = T(i), p1 = T(i + 1), box = T(i + 2), p3 = T(i + 3);
    float mode = floor(p1.w * 0.5);
    float value = p1.w - mode * 2.0;
    vec2 l = mix(box.xy, box.zw, aAt);
    vec2 q = turn(p0.z) * (l * p1.xy);
    mat2 toWorld;
    if (kind == ${KIND.bent}) {
      q += p0.xy;
      float a = atan(q.y, q.x), rho = length(q);
      vec2 r = ray(a + tilt);
      vec2 dir = vec2(cos(a + tilt), sin(a + tilt));
      w += dir * (rho < 1.0 ? rho * r.x : r.x + (rho - 1.0) * rest * h2.x);
      toWorld = turn(tilt + p0.z) * mat2(p1.x * rest, 0.0, 0.0, p1.y * rest);
    } else {
      // The middle of the part moves with the outline; the part itself is only squashed, so that no line breaks.
      vec2 m = p0.xy;
      vec2 k = smoothstep(vec2(-1.0), vec2(1.0), m);
      m *= vec2(mix(h1.x, h1.y, k.x), mix(h1.z, h1.w, k.y));
      vec2 s = mode == 1.0 ? vec2(rest) : T(${PART0 - 2}).xy;
      w += turn(tilt) * (m + q * s);
      toWorld = turn(tilt) * mat2(s.x, 0.0, 0.0, s.y) * turn(p0.z) * mat2(p1.x, 0.0, 0.0, p1.y);
    }
    if (p1.x == 0.0) w = c;
    vA = vec4(unpack(p0.w), 1.0);
    vBox = p3;
    vD.x = mode == 2.0 ? 9.0 : aWho.y;
    if (mode == 2.0) {
      vP = l;
      vC = p3;
      vB = vec4(value, p1.z, line * 0.98 / max(1.0, abs(toWorld[0].x) + abs(toWorld[0].y)), 0.0);
    } else {
      vA.a = min(value, 1.0);
      vB = vec4(unpack(p1.z), 1.0);
      vUv = mix(p3.xy, p3.zw, aAt);
      vSlip = inverse(toWorld) * reg * 0.8 / (box.zw - box.xy) * (p3.zw - p3.xy);
      // The boil moves the whole drawing a hair's breadth; the edges move in the fragment shader.
      w += uPress.y * 0.35 * vec2(sin(boil * 5.0 + aWho.z), cos(boil * 3.0 + aWho.z * 2.0));
    }
  }
  vHere = w - c;
  mat3 m = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((m * vec3(w, 1.0)).xy, 0.0, 1.0);
}
`;

export const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vP;
in vec2 vHere;
flat in vec2 vSlip;
flat in vec4 vA;
flat in vec4 vB;
flat in vec4 vC;
flat in vec4 vD;
flat in vec4 vBox;
uniform sampler2D uAtlas;
uniform sampler2D uNoise;
uniform vec4 uPress;
out vec4 finalColor;
${GLSL_PRINT}
${GLSL_EYE}

mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  int kind = int(vD.x + 0.5);
  float step_ = floor(uPress.x) * 0.37;
  vec4 n = texture(uNoise, grainAt(vHere + vD.z * 131.0));
  float rough = (n.r - 0.5) * 0.34;

  if (kind == ${KIND.shadow}) {
    finalColor = vec4(cInk, 1.0);
    return;
  }
  if (kind == ${KIND.line}) {
    float d = abs(vP.x) - vP.y - rough * 1.6;
    float aa = max(fwidth(vP.x), 1e-3);
    float a = smoothstep(aa * 0.6, -aa * 0.6, d);
    finalColor = vec4(cInk, 1.0) * a;
    return;
  }
  if (kind == ${KIND.limb}) {
    if (vA.a < 0.5) discard;
    float aa = max(fwidth(vP.x), 1e-3);
    float d = abs(vP.x) - vP.y - rough;
    float edge = smoothstep(aa * 0.6, -aa * 0.6, d);
    float inner = smoothstep(-aa * 0.6, aa * 0.6, d + vD.y * 0.72);
    float side = vP.x / max(vP.y, 0.1) * vB.x;
    vec3 col = mix(vA.rgb, overprint(vA.rgb, 1.0), halftone(vHere, 0.7 * smoothstep(0.0, 0.9, side)));
    col = mix(grain(col, n), cInk, inner);
    finalColor = vec4(col, 1.0) * edge;
    return;
  }
  if (kind == ${KIND.fill}) {
    vec2 q = vP, q1 = vP - vSlip;
    float aa = max(fwidth(length(q)), 1e-4);
    float in0 = smoothstep(1.0 + aa * 0.5, 1.0 - aa * 0.5, length(q));
    float in1 = smoothstep(1.0 + aa * 0.5, 1.0 - aa * 0.5, length(q1));
    vec2 g0 = vec2(-1.12, vUv.x), gs = vec2(1.12) - g0;  // the clothes' box in the person's frame
    vec2 g = (q - g0) / gs, g1 = (q1 - g0) / gs;
    vec2 size = vBox.zw - vBox.xy;
    vec2 uv = vBox.xy + clamp(g, 0.004, 0.996) * size;
    vec2 uv1 = vBox.xy + clamp(g1, 0.004, 0.996) * size;
    float k = length(vec2(dFdx(vP.x), dFdy(vP.x))) / 2.24 * size.x * uPress.z;
    vec4 t = texture(uAtlas, uv);
    vec4 t1 = texture(uAtlas, uv1);
    vec3 col = vC.rgb;
    float cloth = plate(t1.g, k, 0.0);
    col = mix(col, vA.rgb, cloth);
    col = mix(col, vB.rgb, plate(t1.b, k, 0.0));
    // Round: shade on the side away from the light, whichever way the bean is lying; blush on the cheeks.
    vec2 up = turn(vD.w) * q;
    float dark = dot(up, vec2(${f(-LIGHT.x)}, ${f(-LIGHT.y)}));
    float tone = 0.82 * smoothstep(0.42, 1.18, dark * 0.72 + dot(q, q) * 0.44);
    vec2 cheek = vec2(abs(q.x) - 0.56, q.y - 0.14);
    tone = max(tone, vB.a * (1.0 - cloth) * smoothstep(0.34, 0.05, length(cheek)));
    tone = max(tone, t.a * 0.9);
    // Lighter on skin: a face is not to look as if it had measles.
    tone *= mix(0.62, 1.0, cloth) * vUv.y;
    col = mix(col, overprint(col, mix(0.62, 0.95, cloth)), halftone(vHere, tone));
    col = grain(col, n);
    col = mix(cPaper, col, in1);
    col = mix(col, cInk, plate(t.r, k, rough));
    float a = max(in0, in1);
    finalColor = vec4(col, 1.0) * a;
    return;
  }
  if (kind == 9) {
    float flags = floor(vC.w / 4.0);
    finalColor = openEye(vP, vC.xy, vec2(vC.z, vC.w - flags * 4.0 - 2.0), vB.x, vB.y, vB.z, vA.rgb, vD.z, mod(flags, 2.0), floor(flags / 2.0), vHere, rough);
    return;
  }

  // Everything drawn on the plates.
  float k = length(vec2(dFdx(vUv.x), dFdy(vUv.x))) * uPress.z;
  vec2 wob = (texture(uNoise, (vHere + step_ * 97.0) / 200.0).gb - 0.5) * uPress.y * k * 1.1 / uPress.z;
  vec4 t = texture(uAtlas, vUv + wob);
  vec4 t1 = texture(uAtlas, vUv - vSlip);
  float ink = plate(t.r, k, rough);
  float here = plate(t.g, k, 0.0);
  float col1 = plate(t1.g, k, 0.0);
  float a = max(max(here, col1), ink);
  if (a < 0.004) discard;
  vec3 col = mix(vA.rgb, vB.rgb, plate(t1.b, k, 0.0));
  col = mix(col, overprint(col, 0.8), halftone(vHere, t.a * 0.8));
  col = grain(col, n);
  col = mix(cPaper, col, col1);
  col = mix(col, cInk, ink);
  finalColor = vec4(col, 1.0) * a * vA.a;
}
`;
