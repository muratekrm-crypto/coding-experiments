// The diner around the donut, as the player looks at it: backdrop only. One full-screen triangle drawn at the far
// plane after everything solid; the fragment shader works out what the view ray meets. The plate and the counter are
// found by intersecting planes, lit by the rig and polished enough to show the room; past the counter's edge the ray
// is looked up in the picture the game has drawn of the diner (room.ts), out of focus and as a box whose walls stand
// right from wherever the player is. The ceiling fan hangs straight above the plate: it turns lazily, and a gust
// called with the Fan Remote spins it up. Its blades blur into a faint disc as it speeds up, so it never flickers
// (the brief's flash threshold), and with reduced flashing they blur sooner and fainter. At the ending, while the
// giant hand has the plate up (render/ending.ts), the room, the counter and Table 7 are seen turned and dropped away
// around the plate; the plate itself does not move.

import { BufferAttribute, BufferGeometry, GLSL3, Matrix3, Mesh, RawShaderMaterial, Vector2, Vector3, type IUniform } from 'three';
import { R_MAJOR, R_TUBE } from '../sim/geom.ts';
import { linearRgb } from './build.ts';
import { SEAT } from './customer.ts';
import { EYE, FAN, KEY_LAMP, LAMP, PAINT, SHELL, STOOLS, toWorld } from './diner.ts';
import { HASH, HEADER, LIGHTING } from './glsl.ts';

const c = (hex: string, k = 1): string => {
  const [r, g, b] = linearRgb(hex);
  return `vec3(${(r * k).toFixed(4)}, ${(g * k).toFixed(4)}, ${(b * k).toFixed(4)})`;
};

const v3 = (a: readonly number[]): string => `vec3(${a.map((x) => x.toFixed(2)).join(', ')})`;

export const PLATE_Y = -R_TUBE - 0.25;
export const COUNTER_Y = SHELL.top;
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
${HASH}
${LIGHTING}
in vec3 vDir;
out vec4 fragColor;
uniform float uFanAngle;   // the ceiling fan's turn, radians
uniform float uFanBlur;    // 0 blades seen sharp .. 1 a faint even disc
uniform mat3 uRoomRot;     // the room as the plate sees it (the identity unless the plate is up)
uniform float uRoomLift;   // how far the plate is up off the counter, metres
uniform float uRoomDrop;   // ... and how far the room's horizon has dropped with it (a slope)

const float PLATE_Y = ${PLATE_Y.toFixed(3)};
const float PLATE_FLAT = ${PLATE_FLAT.toFixed(1)};
const float PLATE_R = ${PLATE_R.toFixed(1)};
const float R_MAJOR = ${R_MAJOR.toFixed(1)};
const float R_TUBE = ${R_TUBE.toFixed(1)};
const vec3 POOL = ${v3(toWorld([KEY_LAMP[0], KEY_LAMP[1] - SHELL.top, KEY_LAMP[2]]))};

const vec3 C_COUNTER = ${c('#A6DCC2')};
const vec3 C_EDGE = ${c('#D6D8D8')};
const vec3 C_PLATE = ${c('#FAFAF7')};
const vec3 C_BAND = ${c('#3E9C84')};
const vec3 C_LINE = ${c('#D9514A')};
const vec3 C_DOUGH = ${c('#D9A05B')};
const float TAU = 6.283185307;
const float STOOLS_R = ${STOOLS.dist.toFixed(1)};
const float STOOL_STEP = ${((2 * Math.PI) / STOOLS.n).toFixed(6)};
const float STOOL_Y = ${STOOLS.y.toFixed(1)};
const vec2 STOOL_HALF = vec2(${STOOLS.half.map((x) => x.toFixed(1)).join(', ')});
const float STOOL_ROUND = ${STOOLS.round.toFixed(1)};
const float STOOL_RIM = ${STOOLS.rim.toFixed(1)};
const vec2 STOOL_FREE = vec2(${SEAT.az.toFixed(5)}, ${STOOLS.free.toFixed(3)});   // where the customer sits, and how far either side is free
const vec3 C_STOOL = ${c(PAINT.stool)};
// (what of the ceiling's light each throws back, against the ceiling)
const vec3 C_FAN = vec3(0.56, 0.42, 0.32);
const vec3 C_HUB = vec3(0.42, 0.3, 0.22);
const vec3 LAMP_AT = ${v3(KEY_LAMP.map((x, i) => x - EYE[i]))};   // from the picture's eye (room axes)
const float LAMP_SHADE = ${LAMP.shade.toFixed(1)};
const float FAN_Y = ${FAN.y.toFixed(1)};
const float FAN_R = ${FAN.radius.toFixed(1)};

// The ceiling fan over the donut, against the ceiling (col): a hub and four blades of dark wood, in whatever light the
// ceiling round them has, as far out of focus as the rest. Spun up by a gust, each blade smears along its round until
// it meets the next: a faint even disc (still plainly a fan, never a flicker). The lamp over the counter hangs lower and
// stays in front of it, where the picture has it: in the way q from the picture's own eye.
vec3 fan(vec3 o, vec3 d, vec3 q, vec3 col) {
  float t = (FAN_Y - o.y) / d.y;
  vec2 p = (o.xz + d.xz * t) / FAN_R;
  float r = length(p);
  if (r > 1.2) return col;
  float soft = ROOM_BLUR * t / FAN_R;
  float next = 1.5707963 * r;                 // from blade to blade, along the round
  float a = abs(fract(((r > 1e-6 ? atan(p.y, p.x) : 0.0) - uFanAngle) / 1.5707963 + 0.5) - 0.5) * next;   // ... and from the nearest
  float w = 0.07 + 0.05 * r;                  // half a blade's width, wider at the tip
  float m = max(soft, uFanBlur * 0.5 * next); // half of what it smears over
  float blade = (max(min(a + m, w) - max(a - m, -w), 0.0) + max(a + m - next + w, 0.0)) / (2.0 * m);
  blade = min(blade, 1.0) * (1.0 + uFanBlur) * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, r));
  float hub = 1.0 - smoothstep(0.16 - soft, 0.16 + soft, r);
  float shown = smoothstep(LAMP_SHADE * 0.95, LAMP_SHADE * 1.1, length(q.xz * (LAMP_AT.y / q.y) - LAMP_AT.xz));
  return mix(col, col * mix(C_FAN, C_HUB, hub), max(min(blade, 1.0), hub) * shown);
}

// The room beyond the counter from o along d (world axes): the game's own picture of it (room.ts), and a soft glow
// round its lamps and, after dark, its neon, as much as the bloom setting asks.
vec3 roomSeen(vec3 o, vec3 d) {
  vec3 q = roomWay(roomAxes(o), roomAxes(d));
  vec3 col = roomTexel(q, 0.0);
  if (uHalo > 0.0) col += max(roomTexel(q, 3.6) - uHaloFrom, vec3(0.0)) * (uHalo * 0.3);
  return d.y > 0.5 ? fan(o, d, q, col) : col;
}

// The stools round the counter, as far as they show over its edge: padded backs with a bright rim, as much out of
// focus as the rest, but as near as they are, so they pass before the room behind them as one walks. How much of
// what is behind them they hide comes back in a. o, d: the world's axes; way: d along the counter (a unit), across: its length.
vec4 stools(vec3 o, vec3 d, vec2 way, float across) {
  float along = dot(o.xz, way);
  float s = sqrt(max(STOOLS_R * STOOLS_R - dot(o.xz, o.xz) + along * along, 0.0)) - along;
  float y = o.y + d.y / across * s;
  if (y > STOOL_Y + STOOL_HALF.y + 40.0) return vec4(0.0);
  vec2 p = o.xz + way * s;
  float at = atan(p.y, p.x) - STOOL_FREE.x;
  float k = floor(at / STOOL_STEP);
  float mid = (k + 0.5) * STOOL_STEP;
  // (none where the customer sits)
  if (abs(mid - TAU * round(mid / TAU)) < STOOL_FREE.y) return vec4(0.0);
  vec2 q = vec2((at - mid) * STOOLS_R, y - STOOL_Y);
  vec2 e = abs(q) - STOOL_HALF + STOOL_ROUND;
  float sd = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - STOOL_ROUND;
  float soft = ROOM_BLUR * s;
  float cover = 1.0 - smoothstep(-soft, soft, sd);
  if (cover <= 0.0) return vec4(0.0);
  // a round pad: it turns up to the lamps toward its top and away at its sides, with the lamps soft in its vinyl
  float up = clamp(q.y / STOOL_HALF.y, 0.0, 1.0);
  float round1 = q.x / STOOL_HALF.x;
  vec3 lit = diffuseLight(normalize(vec3(-way.x, 0.25 + 1.6 * up * up, -way.y)));
  vec3 col = C_STOOL * lit * (0.86 + 0.3 * up) * (1.0 - 0.28 * round1 * round1);
  col += uKeyCol * (0.12 * smoothstep(0.62, 0.86, up) * (1.0 - smoothstep(0.1, 0.75, abs(round1))));
  // the metal round it
  float rim = smoothstep(-soft - STOOL_RIM, soft - STOOL_RIM, sd);
  col = mix(col, C_EDGE * lit * (0.8 + 0.4 * up), rim * 0.9);
  return vec4(applyFog(col, s * 0.35), cover);
}

void main() {
  vec3 d = normalize(vDir);
  vec3 o = uCamPos;
  // the room and the counter as the plate sees them (they move while the plate is up; the plate does not)
  vec3 dr = uRoomRot * d;
  vec3 orr = uRoomRot * o + vec3(0.0, uRoomLift, 0.0);
  float tp = -1.0;
  vec3 pp = vec3(0.0);
  float r = 1e9;
  if (d.y < -1e-4) {
    tp = (PLATE_Y - o.y) / d.y;
    pp = o + d * tp;
    r = length(pp.xz);
  }
  float plateEdge = tp > 0.0 ? 1.0 - smoothstep(PLATE_R - 1.5, PLATE_R, r) : 0.0;
  vec3 col = vec3(0.0);
  if (plateEdge < 1.0) {
    // the counter: mint laminate, polished, a pool of lamplight on it, out to its bright edge; the edge is as far out
    // of focus as the room behind it (measured as an angle, so it is as soft from wherever one looks)
    float across = max(length(dr.xz), 1e-5);
    vec2 way = dr.xz / across;
    float along = dot(orr.xz, way);
    float toEdge = sqrt(max(COUNTER_R * COUNTER_R - dot(orr.xz, orr.xz) + along * along, 0.0)) - along;
    float edge = ((COUNTER_TOP - orr.y) / toEdge - dr.y / across) / ROOM_BLUR;   // 0 at the edge, 1 a blur's width inside it
    float cover = smoothstep(-1.0, 1.0, edge);
    vec3 way3 = normalize(vec3(dr.x, dr.y + uRoomDrop, dr.z));
    if (cover < 1.0) {
      col = roomSeen(orr, way3);
      if (dr.y < 0.03) {
        vec4 st = stools(orr, way3, way, across);
        col = mix(col, st.rgb, st.a);
      }
    }
    if (cover > 0.0) {
      float tc = min((COUNTER_TOP - orr.y) / min(dr.y, -1e-4), toEdge / across);
      vec3 pc = orr + dr * tc;
      float rc = length(pc.xz);
      // contact shadow of the plate, softer and fainter as it goes up
      float shade = 0.3 * (1.0 - 0.7 * clamp(uRoomLift / 170.0, 0.0, 1.0));
      shade = 1.0 - shade * (1.0 - smoothstep(PLATE_R - 6.0 - uRoomLift * 0.3, PLATE_R + 34.0 + uRoomLift * 0.6, rc));
      vec3 toLamp = (POOL - vec3(pc.x, 0.0, pc.z)) / POOL.y;
      float pool = 1.0 / dot(toLamp, toLamp);
      vec3 lit = (diffuseLight(vec3(0.0, 1.0, 0.0)) - uKeyCol * 0.9) + uKeyCol * 0.95 * pool * sqrt(pool);
      vec3 counter = C_COUNTER * lit * (0.8 * shade);
      vec3 refl = vec3(dr.x, -dr.y, dr.z);
      float fres = 0.04 + 0.34 * pow5(1.0 + dr.y);
      counter = mix(counter, envColorFrom(pc, refl, 0.17) * shade, fres);
      // the metal round it: a bright line, a dark one under it
      float rim = 1.0 - smoothstep(0.1, 1.5, abs(edge - 0.6));
      counter = mix(counter, C_EDGE * lit * 1.05, rim * 0.85);
      col = mix(col, applyFog(counter, tc * 0.25), cover);
    }
    vec4 seven = tableSeven(roomAxes(orr), roomAxes(way3));
    col = mix(col, seven.rgb, seven.a);
  }
  if (plateEdge > 0.0) {
    vec2 rd = pp.xz / max(r, 1e-3);
    // the rim rises from the flat part; tilt the normal there
    float rim = smoothstep(PLATE_FLAT, PLATE_R - 14.0, r) * (1.0 - smoothstep(PLATE_R - 10.0, PLATE_R, r));
    vec3 n = normalize(vec3(-rd.x * rim * 0.55, 1.0, -rd.y * rim * 0.55));
    // The donut on it: its shadow, laid away from the lamp and as soft as the lamp is wide; what it leaves open of the room, less the
    // nearer its foot and never much in the hole; and the warm light its dough throws back.
    float shaded = abs(length(pp.xz + uKeyDir.xz * (R_TUBE / uKeyDir.y)) - R_MAJOR) - R_TUBE;
    float lamp = smoothstep(-16.0, 14.0, shaded);
    float foot = abs(r - R_MAJOR) - R_TUBE;
    float open = r < R_MAJOR ? 0.42 + 0.4 * smoothstep(-20.0, 100.0, foot) : 1.0 - 0.5 * exp(-max(foot, 0.0) / 40.0);
    vec3 lit = diffuseShaded(n, lamp) * open;
    vec3 thrown = C_DOUGH * uKeyCol * (0.3 * exp(-max(foot, 0.0) / 24.0));
    // a diner's plate, with a band of the house's green round its rim and a line of its red
    float px = tp * 0.0026 / max(-d.y, 0.02);
    float band = 1.0 - smoothstep(4.5, 4.5 + px, abs(r - (PLATE_R - 25.0)));
    float line = 1.0 - smoothstep(0.9, 0.9 + px, abs(r - (PLATE_R - 16.0)));
    vec3 clay = mix(mix(C_PLATE, C_BAND, band), C_LINE, line * 0.9);
    vec3 plate = clay * (lit * 0.72 + thrown);
    plate *= 1.0 - 0.1 * (1.0 - smoothstep(0.0, 3.0, abs(r - PLATE_FLAT)));
    // Crumbs, where the dough has dropped them, one in a square of 4 m at the most. A crumb's shadow reaches out of its square: the four
    // squares about the point are looked into, and whether a crumb lies there is asked at its middle, so none is cut.
    float dim = 1.0;
    float crumb = 0.0;
    float tone = 0.0;
    vec2 corner = floor(pp.xz / 4.0 - 0.5);
    for (int i = 0; i < 4; i++) {
      vec2 g = corner + vec2(i & 1, i >> 1);
      uint h = hash32((uint(int(g.x) + 512) << 10u) + uint(int(g.y) + 512));
      vec2 at = (g + 0.25 + 0.5 * vec2(float(h & 255u), float((h >> 8u) & 255u)) / 255.0) * 4.0;
      float from = length(at);
      float odds = 0.4 * exp(-max(abs(from - R_MAJOR) - R_TUBE, 0.0) / 16.0) + 0.02;
      if (float(h >> 24u) / 255.0 > odds) continue;
      float size = (0.2 + 0.75 * float((h >> 16u) & 255u) / 255.0) * (1.0 - smoothstep(PLATE_FLAT - 12.0, PLATE_FLAT, from));
      if (size < 0.02) continue;
      vec2 off = pp.xz - at;
      float shows = size * size / (size * size + px * px);
      dim *= 1.0 - 0.45 * lamp * shows * (1.0 - smoothstep(0.5 * size, 2.0 * size + px, length(off + uKeyDir.xz * size)));
      float on = shows * (1.0 - smoothstep(size - 0.5 * px, size + 0.5 * px, length(off)));
      if (on > crumb) {
        crumb = on;
        tone = 1.1 - 0.5 * dot(off, -uKeyDir.xz) / size;
      }
    }
    plate = mix(plate * dim, C_DOUGH * (lit * 0.8 + thrown) * tone, crumb);
    // the room in the ceramic's glaze, where the donut does not stand before it
    vec3 refl = reflect(d, n);
    float fres = 0.04 + 0.96 * pow5(1.0 - max(dot(-d, n), 0.0));
    float up = length(refl.xz) < 1e-3 ? 1e3 : max(foot, 0.0) * refl.y / length(refl.xz);
    float wall = r < R_MAJOR ? smoothstep(20.0, 95.0, up + 60.0 * refl.y) : 1.0;
    plate += mix(C_DOUGH * uKeyCol * 0.25, envColorFrom(pp, refl, 0.1), wall) * (fres * 0.8);
    col = mix(col, applyFog(plate, tp), plateEdge);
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
  const uFanAngle = { value: 0 };
  const uFanBlur = { value: 0 };
  const uRoomRot = { value: new Matrix3() };
  const uRoomLift = { value: 0 };
  const uRoomDrop = { value: 0 };
  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { ...shared, uCamRight, uCamUp, uCamFwd, uTan, uFanAngle, uFanBlur, uRoomRot, uRoomLift, uRoomDrop },
    defines: hdr ? { HDR_TARGET: 1 } : {},
    depthWrite: false,
  });
  const mesh = new Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 9;
  return { mesh, uCamRight, uCamUp, uCamFwd, uTan, uFanAngle, uFanBlur, uRoomRot, uRoomLift, uRoomDrop };
}
