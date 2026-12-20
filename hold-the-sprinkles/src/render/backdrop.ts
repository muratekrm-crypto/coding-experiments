// The diner around the donut: backdrop only. One full-screen triangle drawn at
// the far plane after everything solid; the fragment shader works out what the
// view ray sees. The plate and the counter are found by intersecting planes; the
// room beyond is painted by direction alone, soft and low in contrast, because
// at this scale the walls are kilometres away. The ceiling fan hangs straight
// above the plate: it turns lazily, and a gust called with the Fan Remote spins
// it up. Its blades blur into a faint disc as it speeds up, so it never
// flickers (the brief's flash threshold), and with reduced flashing they blur
// sooner and fainter. Across the room, beyond the plate, the customer at
// Table 7 sits at the counter with the coffee mug and the napkin dispenser
// (render/customer.ts; glsl.ts tableSeven, which the glaze's reflection of the
// room draws too): soft shapes over the room, under the plate. At the ending,
// while the giant hand has the plate up (render/ending.ts), the room, the
// counter and Table 7 are seen turned and dropped away around the plate; the
// plate itself does not move.

import { BufferAttribute, BufferGeometry, GLSL3, Matrix3, Mesh, RawShaderMaterial, Vector2, Vector3, type IUniform } from 'three';
import { R_MAJOR, R_TUBE } from '../sim/geom.ts';
import { linearRgb } from './build.ts';
import { HASH, HEADER, LIGHTING } from './glsl.ts';

const c = (hex: string, k = 1): string => {
  const [r, g, b] = linearRgb(hex);
  return `vec3(${(r * k).toFixed(4)}, ${(g * k).toFixed(4)}, ${(b * k).toFixed(4)})`;
};

export const PLATE_Y = -R_TUBE - 0.25;
export const COUNTER_Y = -R_TUBE - 4.5;
/** The plate's rim: where the flat part ends, and its edge. */
export const PLATE_FLAT = R_MAJOR + R_TUBE + 38;
export const PLATE_R = R_MAJOR + R_TUBE + 92;

const VERT = /* glsl */ `
${HEADER}
in vec3 position;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform vec2 uTan;
out vec3 vDir;
void main() {
  vDir = uCamFwd + position.x * uTan.x * uCamRight + position.y * uTan.y * uCamUp;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

const FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
${HASH}
in vec3 vDir;
out vec4 fragColor;
uniform float uNeonLevel;
uniform float uFanAngle;   // the ceiling fan's turn, radians
uniform float uFanBlur;    // 0 blades seen sharp .. 1 a faint even disc
uniform mat3 uRoomRot;     // the room as the plate sees it (the identity unless the plate is up)
uniform float uRoomLift;   // how far the plate is up off the counter, metres
uniform float uRoomDrop;   // ... and how far the room's horizon has dropped with it (a slope)

const float PLATE_Y = ${PLATE_Y.toFixed(3)};
const float COUNTER_Y = ${COUNTER_Y.toFixed(3)};
const float PLATE_FLAT = ${PLATE_FLAT.toFixed(1)};
const float PLATE_R = ${PLATE_R.toFixed(1)};
const float R_MAJOR = ${R_MAJOR.toFixed(1)};
const float R_TUBE = ${R_TUBE.toFixed(1)};

const vec3 C_CEIL = ${c('#F6E7CE')};
const vec3 C_WALL = ${c('#EAD4B6')};
const vec3 C_BOOTH_FAR = ${c('#7FB3AC')};
const vec3 C_COUNTER = ${c('#BFE3D0')};
const vec3 C_PLATE = ${c('#FAFAF7')};
const vec3 C_SHADE = ${c('#D7263D')};
const vec3 C_FAN = ${c('#A9876A')};

// The pendant lamps as the room shows them (the glaze reflects the same, glsl.ts lampsAt): a cherry shade
// on its cord, and the lit bowl under it. Light in units of the key's colour, and how much of the view
// the lamp's shade and cord cover (0..1).
vec4 pendants(vec3 d, out float glow) {
  vec4 o = vec4(0.0);
  glow = 0.0;
  if (d.y < 0.03) return o;
  for (int row = 0; row < ROW_N; row++) {
    for (int j = -1; j <= 1; j++) {
      float k;
      vec4 l = lampNear(d, row, j, k);
      if (k <= 0.0) continue;
      // the soft glow round it: the bloom setting's halo, drawn in the room itself
      float gc = length(d - l.xyz) / l.w;
      glow += k * exp(-gc * gc * 0.35) * 0.25;
      // the lamp's own frame on the sky: x across, y up, in units of its radius
      vec3 ax = normalize(cross(vec3(0.0, 1.0, 0.0), l.xyz));
      vec3 ay = cross(l.xyz, ax);
      vec2 q = vec2(dot(d, ax), dot(d, ay)) / l.w;
      float bowl = (1.0 - smoothstep(0.9, 1.0, length(q))) * step(q.y, 0.1);
      float shade = (1.0 - smoothstep(1.15, 1.25, length(vec2(q.x, (q.y - 0.1) * 1.3)))) * step(0.1, q.y);
      float cord = (1.0 - smoothstep(0.03, 0.06, abs(q.x))) * step(0.9, q.y) * (1.0 - smoothstep(6.0, 7.0, q.y));
      o.rgb += vec3(bowl * k * smoothstep(0.03, 0.1, d.y));
      o.a = max(o.a, max(shade, cord) * smoothstep(0.03, 0.1, d.y));
    }
  }
  glow *= smoothstep(0.03, 0.1, d.y);
  return o;
}

// The room, by direction. Everything here is far away and deliberately soft.
vec3 room(vec3 d) {
  float up = d.y;
  float az = atan(d.z, d.x);
  vec3 col = mix(C_BOOTH_FAR * 0.8, C_WALL, smoothstep(-0.03, 0.07, up));
  col = mix(col, C_CEIL * 1.05, smoothstep(0.24, 0.42, up));
  col *= 0.9 + 0.1 * smoothstep(-0.2, 0.9, up);
  // a chrome trim line where the booths meet the wall, barely there
  col += vec3(0.05) * (1.0 - smoothstep(0.0, 0.012, abs(up - 0.02)));
  col *= uRoomTint;

  // the window, on the side the fill light comes from: three tall panes (the glaze reflects the same, glsl.ts)
  float wAz = atan(uFillDir.z, uFillDir.x);
  float da = wrapAngle(az - wAz);
  float win = windowAt(d, 0.0);
  vec3 sky = uWindowCol * (1.15 + 0.5 * smoothstep(0.05, 0.3, up));
  col = mix(col, sky, win * 0.92);
  // the pendants' light pooled on the wall (the glaze reflects the same, glsl.ts wallWash), softer here
  // (Low reflects none of it, glsl.ts envLite, and draws none)
  if (uFullRoom > 0.5) col += uKeyCol * C_LAMP * WASH_GAIN * 0.45 * wallWash(d, 0.0) * (1.0 - win);
  // window glow spilling onto the wall
  col += uFillCol * 0.1 * exp(-da * da * 2.2) * smoothstep(-0.1, 0.1, up) * (1.0 - smoothstep(0.3, 0.6, up));

  // the neon sign hanging in the window: a pink ring over an aqua bar, its glow with the bloom setting
  col += neonAt(d, 0.0, uHalo) * uNeonLevel;

  // the ceiling's light strips and the pendant lamps over the counter, the ones the glaze reflects; a soft
  // glow round each lamp with the bloom setting
  float px = length(fwidth(d));
  col = mix(col, uSkyCol * STRIP_SEEN, 0.6 * stripsAt(d, 0.0, px) * (1.0 - smoothstep(0.85, 0.9, up)));
  // the cove light round the top of the wall: warm, but paler than its reflection, so it reads as a light
  col = mix(col, mix(uKeyCol * C_LAMP, uSkyCol, 0.5) * COVE_SEEN, coveAt(d, 0.0, px));
  float glow;
  vec4 pl = pendants(d, glow);
  col = mix(col, C_SHADE * uSkyCol * 0.9, pl.a);
  col += uKeyCol * C_LAMP * (LAMP_GAIN * pl.rgb + 0.6 * glow * uHalo);

  // the ceiling fan, straight above the plate: a hub and four blades; spun up by a gust, the blades
  // smear round into a disc (still plainly a fan, never a flicker)
  if (up > 0.9) {
    vec2 fp = d.xz / up;
    float fr = length(fp);
    float fa = atan(fp.y, fp.x) - uFanAngle;
    float q = fract(fa / 1.5707963 + 0.5) - 0.5;
    float across = abs(q) * 1.5707963 * fr;
    float span = smoothstep(0.016, 0.024, fr) * (1.0 - smoothstep(0.12, 0.128, fr));
    float bw = mix(0.013, 0.06, uFanBlur);
    float blade = (1.0 - smoothstep(bw - 0.002, bw + 0.002, across)) * span * mix(1.0, 0.5, uFanBlur);
    float disc = span * 0.4 * uFanBlur;
    float hub = 1.0 - smoothstep(0.016, 0.02, fr);
    float cover = max(max(blade, disc) * 0.85, hub);
    col = mix(col, C_FAN * (0.8 + 0.2 * up), cover);
  }
  return col;
}

void main() {
  vec3 d = normalize(vDir);
  vec3 o = uCamPos;
  // the room and the counter as the plate sees them (they move while the plate is up; the plate does not)
  vec3 dr = uRoomRot * d;
  vec3 orr = uRoomRot * o + vec3(0.0, uRoomLift, 0.0);
  vec3 col = room(normalize(vec3(dr.x, dr.y + uRoomDrop, dr.z)));
  float tc = -1.0;
  if (dr.y < -1e-4) {
    // the counter: mint laminate with a fine fleck, fading into the room's haze
    tc = (COUNTER_Y - orr.y) / dr.y;
    vec3 pc = orr + dr * tc;
    float fleck = vnoise(pc.xz * 0.35) * 0.5 + vnoise(pc.xz * 0.045) * 0.5;
    vec3 counter = C_COUNTER * (0.9 + 0.14 * fleck);
    float rc = length(pc.xz);
    // contact shadow of the plate, softer and fainter as it goes up
    float shade = 0.3 * (1.0 - 0.7 * clamp(uRoomLift / 170.0, 0.0, 1.0));
    counter *= 1.0 - shade * (1.0 - smoothstep(PLATE_R - 6.0 - uRoomLift * 0.3, PLATE_R + 34.0 + uRoomLift * 0.6, rc));
    counter *= diffuseLight(vec3(0.0, 1.0, 0.0)) * 0.62;
    // a soft sheen from the lamps
    counter += uKeyCol * 0.05 * pow(max(dot(reflect(dr, vec3(0.0, 1.0, 0.0)), uKeyDir), 0.0), 24.0);
    float keep = exp(-tc * 0.00035);
    col = mix(mix(C_BOOTH_FAR * 0.8, C_WALL, 0.35) * uRoomTint, counter, keep);
    col = applyFog(col, tc * 0.5);
  }
  // the plate, where the ray meets it
  float tp = -1.0;
  vec3 pp = vec3(0.0);
  float r = 1e9;
  if (d.y < -1e-4) {
    tp = (PLATE_Y - o.y) / d.y;
    pp = o + d * tp;
    r = length(pp.xz);
  }
  bool onPlate = tp > 0.0 && r < PLATE_R;
  // the customer at Table 7, the mug and the napkin dispenser, on the counter beyond the plate (glsl.ts); they
  // turn and drop away with the room while the plate is up
  col = tableSeven(col, orr, dr, onPlate ? tp : (tc > 0.0 ? tc : 1e9), 0.0);
  if (onPlate) {
    vec2 rd = pp.xz / max(r, 1e-3);
    // the rim rises from the flat part; tilt the normal there
    float rim = smoothstep(PLATE_FLAT, PLATE_R - 14.0, r) * (1.0 - smoothstep(PLATE_R - 10.0, PLATE_R, r));
    vec3 n = normalize(vec3(-rd.x * rim * 0.55, 1.0, -rd.y * rim * 0.55));
    vec3 plate = C_PLATE * diffuseLight(n) * 0.64;
    // the donut's own soft shadow, a ring under the tube
    float under = abs(r - R_MAJOR);
    plate *= 1.0 - 0.42 * (1.0 - smoothstep(R_TUBE - 30.0, R_TUBE + 34.0, under));
    // a glaze of light across the ceramic
    vec3 refl = reflect(d, n);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-d, n), 0.0), 5.0);
    plate += envColorFrom(pp, refl, 0.0) * fres * 0.35;
    plate *= 1.0 - 0.1 * (1.0 - smoothstep(0.0, 3.0, abs(r - PLATE_FLAT)));
    float edge = 1.0 - smoothstep(PLATE_R - 1.5, PLATE_R, r);
    col = mix(tc > 0.0 ? col : applyFog(col, tp), applyFog(plate, tp), edge);
  }
  // under the spotlight on the last sprinkle the room goes down (render/spotlight.ts)
  col *= spotRoom();
  fragColor = finalize(col);
}
`;

export interface Backdrop {
  mesh: Mesh;
  uCamRight: IUniform<Vector3>;
  uCamUp: IUniform<Vector3>;
  uCamFwd: IUniform<Vector3>;
  uTan: IUniform<Vector2>;
  uNeonLevel: IUniform<number>;
  uFanAngle: IUniform<number>;
  uFanBlur: IUniform<number>;
  uRoomRot: IUniform<Matrix3>;
  uRoomLift: IUniform<number>;
  uRoomDrop: IUniform<number>;
}

export function makeBackdrop(shared: Record<string, IUniform>, hdr: boolean): Backdrop {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const uCamRight = { value: new Vector3(1, 0, 0) };
  const uCamUp = { value: new Vector3(0, 1, 0) };
  const uCamFwd = { value: new Vector3(0, 0, -1) };
  const uTan = { value: new Vector2(1, 1) };
  const uNeonLevel = { value: 1 };
  const uFanAngle = { value: 0 };
  const uFanBlur = { value: 0 };
  const uRoomRot = { value: new Matrix3() };
  const uRoomLift = { value: 0 };
  const uRoomDrop = { value: 0 };
  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { ...shared, uCamRight, uCamUp, uCamFwd, uTan, uNeonLevel, uFanAngle, uFanBlur, uRoomRot, uRoomLift, uRoomDrop },
    defines: hdr ? { HDR_TARGET: 1 } : {},
    depthWrite: false,
  });
  const mesh = new Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 9;
  return { mesh, uCamRight, uCamUp, uCamFwd, uTan, uNeonLevel, uFanAngle, uFanBlur, uRoomRot, uRoomLift, uRoomDrop };
}
