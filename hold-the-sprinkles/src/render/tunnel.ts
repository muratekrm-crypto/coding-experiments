// The ride down a tube, as the rider sees it (docs/SPEC.md: "Travelling by tube is a two-second ride with the option of a
// plain fade"). The mouth of the pipe comes up and takes the view in; inside, clear pipe in brass bands runs down through
// the donut, whose crumb goes by behind the wall; it bends toward where the trip goes, comes up again, and its far mouth
// opens on the place the trip ends at. Candy on its way to the register is carried along, a little faster or slower.
//
// All of it is worked out from how far along the trip is (pipePose), so nothing is kept from one ride to the next but the
// way the rider faced as it began: the pipe lies along that, and one can look round in it.
//
// It is drawn before the world and nearer than anything in it, so what the pipe hides costs nothing; and from the first
// mouth to half way, while the place left behind is out of sight and the place ahead is not in sight yet, the world is
// not drawn at all (renderer.ts, drawPicture). The wall is one full-screen triangle whose shader finds where each ray
// meets the pipe; the candy is one instanced draw, moved by its own shader.

import {
  AlwaysDepth,
  BufferAttribute,
  BufferGeometry,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix3,
  Mesh,
  RawShaderMaterial,
  Scene,
  Vector2,
  Vector3,
  Vector4,
  type IUniform,
  type PerspectiveCamera,
} from 'three';
import { PLATES, PLATE_DONUT, type PlateDef } from '../content/plates.ts';
import { TRAVEL } from '../content/travel.ts';
import { hash32, unit } from '../sim/hash.ts';
import { linearRgb } from './build.ts';
import { HASH, HEADER, LIGHTING } from './glsl.ts';
import { wholeSprinkle } from './shapes.ts';

/** The ride's length, seconds. */
const SECS = TRAVEL.tubeTicks / 60;

/** The pipe, metres. */
export const PIPE = {
  /** Half its bore, and how far its lip stands out round either mouth. */
  bore: 1.2,
  lip: 0.17,
  /** The brass bands from mouth to mouth, evenly spaced, the outer two half a space from it; and half a band's width. */
  bands: 5,
  band: 0.17,
} as const;

/** The ride: seconds into it, metres and metres a second. */
const RIDE = {
  /** The mouth comes up from this far off, and takes the whole view in when it is this near, after so many seconds. */
  from: 45,
  near: 0.9,
  mouth: 0.36,
  /** The rider is this near the far mouth so many seconds in: the view is all outside. */
  out: 1.84,
  /** At full speed in the middle, and at the far mouth. */
  fast: 25,
  slow: 13,
  /** The part of the way inside by which full speed is reached, and from which it falls off again. */
  up: 0.3,
  down: 0.6,
  /** The tightest bend, 1/metres. */
  bend: 0.052,
} as const;

/** How fast the mouth is nearing as it takes the view in: the nearer it is the slower, by the same share of its distance in every moment. */
const NEARING = Math.log(RIDE.from / RIDE.near) / RIDE.mouth;
const ENTRY = RIDE.near * NEARING;

const smooth = (a: number, b: number, x: number): number => {
  const y = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return y * y * (3 - 2 * y);
};
/** The area under smooth(a, b, x) from 0 to x. */
const smoothSum = (a: number, b: number, x: number): number => {
  const y = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return (b - a) * (y * y * y - 0.5 * y * y * y * y) + Math.max(0, x - b);
};
/** The way made inside, metres, at the share x of the time there. */
const wayAt = (x: number): number =>
  (RIDE.out - RIDE.mouth) * (ENTRY * x + (RIDE.fast - ENTRY) * smoothSum(0, RIDE.up, x) - (RIDE.fast - RIDE.slow) * smoothSum(RIDE.down, 1, x));

/** From the first mouth to the far one, metres. */
export const PIPE_LENGTH = wayAt(1);

export interface PipePose {
  /** How far in the rider is, metres from the first mouth; less than nothing before it. */
  at: number;
  /** Metres a second. */
  speed: number;
  /** The pipe's bend where the rider is, 1/metres: to the right, and up. */
  right: number;
  up: number;
}

export const newPipePose = (): PipePose => ({ at: 0, speed: 0, right: 0, up: 0 });

/** Where the rider is at `t` (0..1) of the ride, in a pipe that goes down into the donut, round to its `side` (1 right, -1 left) and up again. */
export function pipePose(t: number, side: number, out: PipePose): PipePose {
  const secs = t * SECS;
  if (secs < RIDE.mouth) {
    const far = RIDE.from * Math.exp(-NEARING * secs);
    out.at = -far;
    out.speed = far * NEARING;
    out.right = 0;
    out.up = 0;
    return out;
  }
  const x = Math.min(1, (secs - RIDE.mouth) / (RIDE.out - RIDE.mouth));
  out.at = wayAt(x) - RIDE.near + RIDE.slow * Math.max(0, secs - RIDE.out);
  out.speed = ENTRY + (RIDE.fast - ENTRY) * smooth(0, RIDE.up, x) - (RIDE.fast - RIDE.slow) * smooth(RIDE.down, 1, x);
  const k = RIDE.bend * smooth(0.02, 0.24, x) * (1 - smooth(0.55, 0.86, x));
  const way = Math.PI * (smooth(0.12, 0.74, x) - 0.5);
  out.right = side * k * Math.cos(way);
  out.up = k * Math.sin(way);
  return out;
}

/** Half of what goes by while the shutter is open, metres: next to nothing at the mouths, where the ride is slow, and a wide smear at full speed. */
const blurAt = (p: PipePose): number => (p.at < 0 ? 0 : (p.speed / 60) * 0.7 * smooth(0.36, 0.8, p.speed / RIDE.fast));

const c = (hex: string, k = 1): string => {
  const [r, g, b] = linearRgb(hex);
  return `vec3(${(r * k).toFixed(4)}, ${(g * k).toFixed(4)}, ${(b * k).toFixed(4)})`;
};

/** What the pipe's two shaders share: the pipe, its light and its haze. */
const PIPE_GLSL = /* glsl */ `
uniform mat3 uLook;      // the camera's right, up and ahead, in the pipe's
uniform vec4 uPipe;      // how far in the rider is and the pipe's length, metres; half of what goes by while the shutter is open, metres; 1 where the far mouth is open
uniform vec2 uBend;      // the pipe's bend where the rider is, 1/metres: to the right and up
uniform vec3 uGlow;      // the light far down the pipe
const float BORE = ${PIPE.bore.toFixed(3)};
const vec3 LAMP = ${c('#FFE9C8')};

uniform mat4 projectionMatrix;
// Depth in the pipe: as anywhere, but all of it within the nearest half a percent, before anything of the world's.
const float FRONT = 0.0045;

// How much of the picture the light far down the pipe has taken over at this distance.
float haze(float metres) { return 1.0 - exp(-metres * metres / 210.0); }
// What comes in at the two mouths, by how far from them (metres along the pipe).
float dayAt(float at) {
  return exp(-max(at, 0.0) / 0.7) + exp(-max(uPipe.y - at, 0.0) / 1.4) * uPipe.w;
}
`;

const WALL_VERT = /* glsl */ `
${HEADER}
in vec3 position;
out vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const WALL_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
${HASH}
${PIPE_GLSL}
in vec2 vAt;
out vec4 fragColor;
uniform vec3 uTan;       // half the view's width and height at one metre, and what a pixel takes in there
uniform vec3 uFrom;      // the frosting round the first mouth, and round the far one
uniform vec3 uTo;
uniform float uCalm;     // 1 with reduced flashing on

const float LIP = ${PIPE.lip.toFixed(3)};
const float EVERY = ${(PIPE_LENGTH / PIPE.bands).toFixed(4)};
const float BAND = ${PIPE.band.toFixed(3)};
const float TURN = 6.283185307179586;
#ifdef BAGEL
// (a bagel is boiled and baked, not fried: a paler, closer crumb under a browner crust)
const vec3 CRUMB = ${c('#F8E6C0')};
const vec3 PORE = ${c('#D2A263')};
const vec3 CRUST = ${c('#A8602A')};
#else
const vec3 CRUMB = ${c('#FFE3A8')};
const vec3 PORE = ${c('#CE8D42')};
const vec3 CRUST = ${c('#D69350')};
#endif
const vec3 BRASS = ${c('#F2C463')};
const vec3 BROWN = ${c('#965F20')};         // ... where it mirrors nothing bright
const vec3 SMEAR = ${c('#D29A4A')};         // ... and going by too fast to be seen as more than a tone, as light as the wall
const vec3 CLEAR = ${c('#FBFDF6')};

// Along a ray from the middle of the pipe, how far it is to the wall r from there: a and b are how far aside the ray and
// the pipe go, per metre and per metre squared. No step goes past the wall, so it is the first one the ray meets.
float reach(vec2 a, vec2 b, float r, float k) {
  float la = length(a);
  float lb = length(b);
  for (int i = 0; i < 10; i++) {
    float left = max(r - k * length(a - b * k), 0.0);
    float m = la + 2.0 * lb * k;
    k += 2.0 * left / (m + sqrt(m * m + 4.0 * lb * left) + 1e-5);
  }
  return min(k, 120.0);
}

// Noise along the pipe and round it, that meets itself after n steps round.
float ringNoise(vec2 p, float n) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float y0 = mod(i.y, n);
  float y1 = mod(i.y + 1.0, n);
  return mix(mix(hash1(vec2(i.x, y0)), hash1(vec2(i.x + 1.0, y0)), f.x), mix(hash1(vec2(i.x, y1)), hash1(vec2(i.x + 1.0, y1)), f.x), f.y);
}

// The bubbles in the crumb: 0 in the middle of one, 1 and more between them.
float bubbles(vec2 p, float n) {
  vec2 i = floor(p);
  vec2 f = p - i;
  float near = 4.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 at = vec2(i.x + g.x, mod(i.y + g.y, n));
      float h = hash1(at);
      vec2 o = g + vec2(0.2 + 0.6 * h, 0.2 + 0.6 * fract(h * 57.31)) - f;
      near = min(near, length(o) / (0.22 + 0.5 * fract(h * 13.7)));
    }
  }
  return near;
}

// The share of what lies within w of x that is within h of nothing.
float overlap(float x, float w, float h) { return max(min(x + w, h) - max(x - w, -h), 0.0) / (2.0 * w); }

// How far round v points, turns (-0.5..0.5); nothing points nowhere.
float turnOf(vec2 v) { return abs(v.x) + abs(v.y) > 1e-6 ? atan(v.y, v.x) / TURN : 0.0; }

// Brass, round in section, at the share t of its width (-1 the edge toward the rider, 1 the other) and so many turns
// round the pipe: the light from behind on the near edge, a dark line where it mirrors the wall beside it, and a bright
// one where it mirrors the light far down the pipe; brightest above and below, as a ring shows a lamp overhead.
vec3 brassAt(float t, float turns) {
  float near = 1.0 - smoothstep(-0.95, -0.35, t);
  float shine = smoothstep(0.05, 0.5, t) * (1.0 - 0.75 * smoothstep(0.62, 1.0, t));
  float arc = 0.5 + 0.5 * cos((turns - 0.21) * 2.0 * TURN);
  float arcs = 0.55 + 0.6 * arc * arc;
  return mix(BROWN, BRASS, min(0.16 + 0.6 * near + shine * arcs, 1.0)) + LAMP * (0.5 * shine * shine * arc * arc * arc);
}

// The depth of what is this many metres ahead of the camera.
float depthOf(float ahead) {
  float z = projectionMatrix[3][2] / max(ahead, 0.05) - projectionMatrix[2][2];
  return 0.5 * FRONT * (z + 1.0);
}

void main() {
  vec3 ray = vec3(vAt * uTan.xy, 1.0);
  float metre = length(ray);
  vec3 d = uLook * ray / metre;
  float s = uPipe.x;
  vec2 a = d.xy;
  if (s < 0.0) {
    // not in it yet: the pipe is what shows through its mouth, and the brass lip round that
    if (d.z < 0.01) discard;
    float off = length(a) * (-s / d.z);
    if (off > BORE + LIP) discard;
    if (off > BORE) {
      gl_FragDepth = depthOf(-s / (d.z * metre));
      fragColor = finalize(mix(brassAt(1.0 - 2.0 * (off - BORE) / LIP, turnOf(a)), BRASS * 0.8, uCalm) / uExposure);
      return;
    }
  }
  vec2 b = 0.5 * uBend * d.z * d.z;
  float k = reach(a, b, BORE, 0.0);
  float at = s + d.z * k;
  // out at the far mouth lies the place the trip goes to
  if (at > uPipe.y && uPipe.w > 0.5) discard;
  gl_FragDepth = depthOf(k / metre);

  vec2 q = k * (a - b * k);
  float out1 = length(q);
  vec2 aside = out1 > 1e-4 ? q / out1 : vec2(0.0, 1.0);
  float lean = dot(uBend, aside) * d.z * k;
  vec3 n = normalize(vec3(-aside, lean));
  float face = clamp(-dot(d, n), 0.0, 1.0);
  // half of what a pixel takes in along the pipe: its own width there, and what goes by while the shutter is open
  float wide = 0.5 * k * uTan.z / max(face, 0.03) + uPipe.z;
  float band = (fract(at / EVERY) - 0.5) * EVERY;

  // The crumb, behind the wall: bubbles where it goes by slowly, streaks where it does not.
  float k2 = reach(a, b, BORE + 0.09, k);
  vec2 q2 = k2 * (a - b * k2);
  float at2 = s + d.z * k2;
  float turn = turnOf(q2) + 0.5;
  float still = 1.0 - smoothstep(0.04, 0.2, wide);
  float streak = 0.62 * ringNoise(vec2(at2 * 0.1, turn * 46.0), 46.0) + 0.38 * ringNoise(vec2(at2 * 0.17 + 9.0, turn * 108.0), 108.0);
  float open = smoothstep(0.12, 0.76, streak);
  if (still > 0.0) {
    float big = smoothstep(0.35, 1.0, bubbles(vec2(at2 * 3.4, turn * 26.0), 26.0));
    float small = smoothstep(0.3, 0.95, bubbles(vec2(at2 * 8.3 + 5.0, turn * 62.0), 62.0));
    open = mix(open, big * (0.45 + 0.55 * small), still);
  }
  // The farther off the evener, so the bends do not flicker where all of it draws together; with reduced flashing on it
  // is all but even everywhere.
  vec3 body = mix(PORE, CRUMB, mix(0.62, open, exp(-k / 8.0) * (1.0 - 0.9 * uCalm)));
  // the frosting and the crust under it, at either mouth
  float deep = min(at2, uPipe.y - at2) + 0.12 * (streak - 0.5);
  body = mix(mix(CRUST, body, 0.7 * uCalm), body, smoothstep(0.46, 0.84, deep));
  body = mix(mix(at2 < 0.5 * uPipe.y ? uFrom : uTo, body, 0.35 * uCalm), body, smoothstep(0.26, 0.32, deep));
  // lit by the lamps in the bands, and by day at the mouths
  float lamp = mix(exp(-abs(band) / 1.3), 0.45, clamp(wide / 1.5, 0.0, 1.0));
  vec3 col = body * (LAMP * (0.68 + 0.16 * lamp) + vec3(dayAt(at2) * (0.4 - 0.14 * aside.y)));
  // (the wall is in the shade of a band beside it)
  col *= 1.0 - 0.25 * exp(-max(abs(band) - BAND, 0.0) / 0.1) * (1.0 - smoothstep(0.1, 0.5, wide));

  // The wall: clear, with a gleam down either side, and the farther it is the more of a mirror.
  vec3 far = mix(CRUMB * 0.55, uGlow, haze(k * 2.2));
  col = mix(col * CLEAR, far, (0.04 + 0.96 * pow5(1.0 - face)) * 0.8);
  float turns = turnOf(aside);
  float g1 = (turns - 0.155) / 0.009;
  float g2 = (turns - 0.172) / 0.003;
  float g3 = (turns - 0.36) / 0.006;
  col += LAMP * (0.4 * exp(-g1 * g1) + 0.4 * exp(-g2 * g2) + 0.3 * exp(-g3 * g3)) * (1.0 - haze(k)) * (1.0 - 0.7 * uCalm);

  // The brass bands, round in section.
  float on = overlap(band, wide, BAND);
  // (the far mouth's own lip is one more)
  float lip = at - uPipe.y + 0.5 * LIP;
  float last = overlap(lip, wide, 0.5 * LIP) * uPipe.w;
  if (last > on) {
    on = last;
    band = lip * (2.0 * BAND / LIP);
  }
  if (on > 0.0) {
    vec3 brass = brassAt(clamp(band / BAND, -1.0, 1.0), turns);
    // bolts round it, while they can be told apart
    float bolt = length(vec2(band, (fract(turns * 16.0) - 0.5) * (TURN * BORE / 16.0))) / 0.055;
    brass = mix(brass, mix(BRASS * 1.1, BROWN, smoothstep(0.2, 1.0, bolt)), (1.0 - smoothstep(0.95, 1.2, bolt)) * still);
    // ... and at speed it is a band of one tone, as light as the wall beside it: nothing blinks as it goes by
    brass = mix(brass, SMEAR, max(smoothstep(0.25, 1.1, wide / BAND), uCalm));
    col = mix(col, brass, on);
  }
  // (what shows past the wall's end, looking back or before the far mouth opens, is the haze)
  float gone = at < 0.0 || at > uPipe.y ? 1.0 : haze(k);
  col = mix(col, uGlow, gone);
  fragColor = finalize(col / uExposure);
}
`;

/** Pieces of candy in the pipe with the rider. */
export const RIDE_PIECES = 130;
/** They are drawn this much larger than on the glaze: they are seen for two seconds, on the move. */
const PIECE_SCALE = 1.5;

const CANDY_VERT = /* glsl */ `
${HEADER}
${PIPE_GLSL}
in vec3 position;
in vec3 normal;
in vec4 iAt;       // round the pipe (turns), how far out (metres), how far ahead half way through the ride (metres), and how fast it gains on the rider (metres a second)
in vec4 iTurn;     // two turns, radians, and how fast they go
in vec3 iCol;
uniform vec3 uRide;   // seconds into the ride, from its middle; how much wider the view is than the camera's
out vec3 vN;
out vec3 vP;
out vec3 vCol;
out float vAlong;
vec3 turned(vec3 p, vec2 w) {
  vec2 c = cos(w);
  vec2 s = sin(w);
  p = vec3(c.x * p.x - s.x * p.y, s.x * p.x + c.x * p.y, p.z);
  return vec3(c.y * p.x + s.y * p.z, p.y, c.y * p.z - s.y * p.x);
}
void main() {
  float z = iAt.z + iAt.w * uRide.x;
  float phi = 6.283185307179586 * iAt.x + 0.7 * uRide.x;
  vec2 w = iTurn.xy + iTurn.zw * uRide.x;
  // it shrinks away at the mouths, and as it passes the rider's face
  float at = uPipe.x + z;
  float size = smoothstep(0.2, 1.0, at) * smoothstep(0.2, 1.0, uPipe.y - at) * smoothstep(0.35, 1.0, z);
  vec3 p = vec3(0.5 * uBend * z * z + iAt.y * vec2(cos(phi), sin(phi)), z) + turned(position, w) * (size * ${PIECE_SCALE.toFixed(2)});
  vN = turned(normal, w);
  vP = p;
  vCol = iCol;
  vAlong = at;
  // to the camera's axes (the inverse of a turn is its transpose), and before all the world
  vec3 e = p * uLook;
  gl_Position = projectionMatrix * vec4(e.xy / uRide.y, -e.z, 1.0);
  gl_Position.z = FRONT * (gl_Position.z + gl_Position.w) - gl_Position.w;
}
`;

const CANDY_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
${PIPE_GLSL}
in vec3 vN;
in vec3 vP;
in vec3 vCol;
in float vAlong;
out vec4 fragColor;
void main() {
  float away = length(vP);
  vec3 V = -vP / max(away, 1e-4);
  vec3 n = normalize(vN);
  // lit by the lamps behind the rider and overhead, from round about, and by day at the mouths
  float face = max(dot(n, V), 0.0);
  vec3 lit = LAMP * (0.34 + 0.5 * face * face + 0.42 * max(dot(n, vec3(0.2, 0.74, -0.64)), 0.0)) + vec3(0.1 + dayAt(vAlong) * 0.3);
  vec3 col = vCol * lit;
  // a gleam of the lamps along it, and the light ahead round its edge
  vec3 h = normalize(vec3(0.2, 0.74, -0.64) + 1.6 * V);
  col += LAMP * (0.55 * power(max(dot(n, h), 0.0), 40.0));
  col += uGlow * (0.16 * pow5(1.0 - face));
  // (they keep more of their colour in the light than the wall does)
  fragColor = finalize(mix(col, uGlow, 0.4 * haze(away)) / uExposure);
}
`;

/** The way someone faces, as their axes over the glaze (forward along u and v, and out): right, up, ahead. */
function facing(yaw: number, pitch: number, out: number[]): void {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  out[0] = sy;
  out[1] = -cy;
  out[2] = 0;
  out[3] = -sp * cy;
  out[4] = -sp * sy;
  out[5] = cp;
  out[6] = cp * cy;
  out[7] = cp * sy;
  out[8] = sp;
}

/** What the renderer knows of a ride (View has all of it but the zones). */
export interface RideFrame {
  /** 0..1 along the ride. */
  t: number;
  /** The way the player looks now, radians. */
  yaw: number;
  pitch: number;
  /** From where the ride begins to where it ends, metres along u and v. */
  du: number;
  dv: number;
  /** The zones (1 to 10) at either end. */
  from: number;
  to: number;
  /** Reduced flashing is on. */
  calm: boolean;
}

export class TunnelView {
  readonly scene = new Scene();
  /** A ride is on and some of the pipe can be seen. */
  shown = false;
  /** ... and nothing of the world can. */
  whole = false;
  /** For tests: where the rider is in the pipe, and the zones at either end. */
  readonly pose = newPipePose();
  readonly zones: [from: number, to: number] = [0, 0];
  private readonly uniforms: Record<string, IUniform>;
  /** The way the pipe lies (facing), and the way the rider looks; whether a ride has set the first. */
  private readonly lies: number[] = new Array<number>(9).fill(0);
  private readonly looks: number[] = new Array<number>(9).fill(0);
  private riding = false;
  private side = 1;
  /** The plate on screen, and what is made of each that has been: the wall's material, the candy, the zones' frostings. */
  private plate: number = PLATE_DONUT;
  private readonly platefuls = new Map<number, { wall: RawShaderMaterial; candy: InstancedBufferGeometry; frostings: readonly (readonly number[])[] }>();
  private readonly wall: Mesh;
  private readonly candy: Mesh;

  constructor(shared: Record<string, IUniform>) {
    this.uniforms = {
      ...shared,
      uLook: { value: new Matrix3() },
      uPipe: { value: new Vector4(0, PIPE_LENGTH, 0, 0) },
      uBend: { value: new Vector2() },
      uTan: { value: new Vector3(1, 1, 0.001) },
      uFrom: { value: new Vector3() },
      uTo: { value: new Vector3() },
      uRide: { value: new Vector3(0, 1, 0) },
      uCalm: { value: 0 },
      uGlow: { value: new Vector3() },
    };
    const wall = new BufferGeometry();
    wall.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    // drawn over whatever is there, and into depth: nearer than anything of the world's
    const mat = this.wallOn(PLATE_DONUT);
    const pieces = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: CANDY_VERT, fragmentShader: CANDY_FRAG, uniforms: this.uniforms });
    const candy = candyAlong(PLATES[PLATE_DONUT]);
    const meshes = [new Mesh(wall, mat), new Mesh(candy, pieces)];
    [this.wall, this.candy] = meshes;
    this.platefuls.set(PLATE_DONUT, { wall: mat, candy, frostings: frostingsOf(PLATES[PLATE_DONUT]) });
    meshes.forEach((m, k) => {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.renderOrder = k;
      this.scene.add(m);
    });
    this.scene.matrixAutoUpdate = false;
    this.scene.matrixWorldAutoUpdate = false;
  }

  private wallOn(plate: number): RawShaderMaterial {
    return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: WALL_VERT, fragmentShader: WALL_FRAG, uniforms: this.uniforms, depthFunc: AlwaysDepth, defines: plate === PLATE_DONUT ? {} : { BAGEL: 1 } });
  }

  /** Another plate is on screen (content/plates.ts): the pipe goes through that, and its pieces are carried along. */
  serve(plate: number): void {
    let its = this.platefuls.get(plate);
    if (its === undefined) this.platefuls.set(plate, (its = { wall: this.wallOn(plate), candy: candyAlong(PLATES[plate]), frostings: frostingsOf(PLATES[plate]) }));
    this.plate = plate;
    this.wall.material = its.wall;
    this.candy.geometry = its.candy;
  }

  /** For tests: how nearly the rider looks straight down the pipe, 1 for just so (the cosine of the angle between). */
  get ahead(): number {
    return (this.uniforms.uLook.value as Matrix3).elements[8];
  }

  /** No ride is on (or another game is on screen: its rides lie their own way). */
  end(): void {
    this.riding = false;
    this.shown = false;
    this.whole = false;
  }

  /** The ride at this frame; `lines` is how many pixels tall the picture is. */
  ride(f: RideFrame, camera: PerspectiveCamera, lines: number): void {
    if (!this.riding) {
      this.riding = true;
      facing(f.yaw, f.pitch, this.lies);
      // the pipe goes round to the side the far end is on
      this.side = f.du * this.lies[0] + f.dv * this.lies[1] < 0 ? -1 : 1;
    }
    const p = pipePose(f.t, this.side, this.pose);
    this.shown = p.at < PIPE_LENGTH;
    this.whole = p.at >= 0 && f.t < 0.5;
    if (!this.shown) return;
    const u = this.uniforms;
    (u.uPipe.value as Vector4).set(p.at, PIPE_LENGTH, blurAt(p), f.t < 0.5 ? 0 : 1);
    (u.uBend.value as Vector2).set(p.right, p.up);
    u.uCalm.value = f.calm ? 1 : 0;
    // (with reduced flashing on it is softer: it goes about the view as the pipe bends)
    const glow = f.calm ? GLOW_CALM : GLOW;
    (u.uGlow.value as Vector3).set(glow[0], glow[1], glow[2]);
    // a touch wider at speed
    const wider = 1 + 0.12 * smooth(0, 1, (p.at < 0 ? 0 : p.speed) / RIDE.fast);
    const tv = Math.tan((camera.fov * Math.PI) / 360);
    (u.uTan.value as Vector3).set(tv * camera.aspect * wider, tv * wider, (2 * tv * wider) / Math.max(1, lines));
    (u.uRide.value as Vector3).set((f.t - 0.5) * SECS, wider, 0);
    facing(f.yaw, f.pitch, this.looks);
    const a = this.lies;
    const b = this.looks;
    const e = (u.uLook.value as Matrix3).elements;
    for (let k = 0; k < 9; k++) {
      const row = 3 * (k % 3);
      const col = 3 * Math.floor(k / 3);
      e[k] = a[row] * b[col] + a[row + 1] * b[col + 1] + a[row + 2] * b[col + 2];
    }
    this.zones[0] = f.from;
    this.zones[1] = f.to;
    const { frostings } = this.platefuls.get(this.plate)!;
    const from = frostings[f.from];
    const to = frostings[f.to];
    (u.uFrom.value as Vector3).set(from[0], from[1], from[2]);
    (u.uTo.value as Vector3).set(to[0], to[1], to[2]);
  }

  dispose(): void {
    this.scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as RawShaderMaterial).dispose();
    });
  }
}

/** The light far down the pipe, linear RGB. */
const GLOW = linearRgb('#FFE2B0').map((x) => 1.2 * x);
const GLOW_CALM = linearRgb('#EBC384').map((x) => 0.95 * x);

const lightOf = (c: readonly number[]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/**
 * Each zone's frosting round a mouth, linear RGB (index = zone id). The dark ones are seen cut and lit through, in the
 * lighter tone of their own glaze: a black ring going by between the bright pipe and the bright room would be a flash of
 * the whole view.
 */
const RING_LIGHT = 0.22;
const frostingsOf = ({ zones }: PlateDef): readonly (readonly number[])[] => [zones[0], ...zones].map((z) => {
  const c = linearRgb(z.frosting);
  if (lightOf(c) >= RING_LIGHT) return c;
  const tint = linearRgb(z.glazeTint);
  const k = Math.max(1, RING_LIGHT / lightOf(tint));
  return tint.map((x) => x * k);
});

/** The candy that is carried along: each piece its own place, way of tumbling and colour, all from its number. */
function candyAlong({ toppings }: PlateDef): InstancedBufferGeometry {
  const jimmy = toppings[0];
  const one = wholeSprinkle(jimmy);
  const geo = new InstancedBufferGeometry();
  // (the model rests on the glaze: here it turns about its own middle)
  const pos = (one.getAttribute('position') as BufferAttribute).clone();
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) - jimmy.thickness / 2);
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', one.getAttribute('normal'));
  const at = new Float32Array(RIDE_PIECES * 4);
  const turn = new Float32Array(RIDE_PIECES * 4);
  const col = new Float32Array(RIDE_PIECES * 3);
  let h = hash32(0x5b1f3);
  const roll = (): number => unit((h = hash32(h + 0x9e3779b9)));
  for (let i = 0; i < RIDE_PIECES; i++) {
    // thinly spread close by, where each is large, and thick farther on
    const share = (i + roll()) / RIDE_PIECES;
    at.set([roll(), PIPE.bore * (0.42 + 0.5 * Math.sqrt(roll())), 1.6 + 15 * share, (roll() - 0.55) * 2.6], 4 * i);
    turn.set([roll() * 6.28, roll() * 6.28, (roll() - 0.5) * 9, (roll() - 0.5) * 9], 4 * i);
    col.set(linearRgb(jimmy.variants[Math.floor(roll() * jimmy.variants.length)].color), 3 * i);
  }
  geo.setAttribute('iAt', new InstancedBufferAttribute(at, 4));
  geo.setAttribute('iTurn', new InstancedBufferAttribute(turn, 4));
  geo.setAttribute('iCol', new InstancedBufferAttribute(col, 3));
  geo.instanceCount = RIDE_PIECES;
  return geo;
}
