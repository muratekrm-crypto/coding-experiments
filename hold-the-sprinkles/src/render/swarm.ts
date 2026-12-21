// The trained flies, drawn: one swarm as a small cloud of flies. Following the
// player, it hovers over the ground it last took sprinkles from (beside and
// behind the tool, where the rules send it), or at the player's shoulder when
// it has had nothing to take for a moment. Parked, it hovers over the tile it
// is working from its flag, or over the flag itself when there is nothing in
// reach. With the swarm split, both clouds are drawn, each with its share.
//
// Decoration driven by the rules: the pieces it takes fly up into it (the
// renderer's pulls, using `centre`), and how many flies are drawn follows the
// swarm's size and share; the count is capped. Each fly is a small camera-facing
// card animated wholly in the vertex shader from a few seeds, so the cost does
// not depend on what the swarm does. The card shows a fly from above (head and
// red eyes, thorax, a banded abdomen, two wings swept back and beating), in the
// housefly's colours, turned to a heading of its own that drifts.

import { BufferAttribute, BufferGeometry, DoubleSide, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, RawShaderMaterial, Vector3, type IUniform } from 'three';
import { wrapPi } from '../sim/dmath.ts';
import { DU, DV, GU_MASK, GU_SHIFT, R_TUBE, V_MAX, ringAt, surfaceFrame, surfacePoint, tileCenterU, tileCenterV } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { flagShare, followShare, hasSwarm } from '../sim/swarm.ts';
import { saw } from '../platform/sights.ts';
import { linearRgb } from './build.ts';
import { HEADER, LIGHTING } from './glsl.ts';
import { FLAG_TOP } from './placed.ts';

/** Flies drawn at most, both clouds together. */
export const SWARM_CAP = 48;
/** A fly's card, metres across: the fly is about a sprinkle long, so the cloud reads at a few metres (the housefly of the small moments is a set piece, larger). */
const FLY_SIZE = 0.11;
/** The housefly's colours (render/moments.ts), as GLSL. */
const glslRgb = (hex: string): string => `vec3(${linearRgb(hex).map((x) => x.toFixed(4)).join(', ')})`;
/** How long the swarm stays over ground it took from before it drifts back to the player, seconds. */
const WORK_HOLD = 1.6;
/** Rate at which a cloud's centre closes on where it is going, per second. */
const FOLLOW_RATE = 2.6;
/** Once everything else has stopped (the protected sprinkle the only one left), the flies leave over this long, seconds. */
const REST_FADE = 2.5;
/** Farther than this from where it should be (a trip, a new game), a cloud is simply put there, metres. */
const SNAP = 25;

const VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec4 aFly;               // three seeds, and the fly's place in the swarm
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uCentre[2];
uniform vec3 uUp[2];
uniform float uSpread[2];
uniform float uCount[2];
uniform float uSwarmTime;
uniform float uCalm;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
out vec2 vP;
out vec3 vWorld;
out float vBeat;
void main() {
  float i = aFly.w;
  if (i >= uCount[0] + uCount[1]) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  int g = i < uCount[0] ? 0 : 1;
  vec3 N = uUp[g];
  vec3 X = normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 Y = cross(N, X);
  vec3 s = aFly.xyz;
  float t = uSwarmTime * mix(1.0, 0.55, uCalm);
  // a slow loop of its own about the centre, and a quick dart on top (less with reduced motion)
  vec3 off = X * sin(t * (1.1 + 1.9 * s.x) + 6.2832 * s.y)
           + Y * sin(t * (0.9 + 1.7 * s.y) + 6.2832 * s.z)
           + N * (0.55 * sin(t * (1.6 + 1.2 * s.z) + 6.2832 * s.x));
  off += (X * sin(t * 12.0 + s.z * 40.0) + Y * cos(t * 10.0 + s.x * 40.0)) * 0.07 * (1.0 - uCalm);
  vec3 P = uCentre[g] + off * uSpread[g] * (0.4 + 0.6 * s.z);
  vWorld = P;
  vP = position.xy;
  vBeat = fract(uSwarmTime * (7.0 + 3.0 * s.y) + s.x);
  // a heading of its own, turning slowly
  float th = 6.2832 * s.x + 0.7 * sin(t * (0.5 + 0.7 * s.y) + 6.2832 * s.z);
  float c = cos(th);
  float sn = sin(th);
  vec2 q = vec2(c * position.x - sn * position.y, sn * position.x + c * position.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(P + (uCamRight * q.x + uCamUp * q.y) * ${(FLY_SIZE / 2).toFixed(4)}, 1.0);
}
`;

const FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vP;
in vec3 vWorld;
in float vBeat;
out vec4 fragColor;
/** Coverage of the ellipse about c with radii r, smoothed over a pixel. */
float inside(vec2 p, vec2 c, vec2 r) {
  float e = length((p - c) / r);
  float aa = fwidth(e) + 1e-4;
  return 1.0 - smoothstep(1.0 - aa, 1.0 + aa, e);
}
vec2 turn(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
void main() {
  vec2 p = vP;
  // the fly from above, head up the card: head and eyes, thorax, abdomen
  float head = inside(p, vec2(0.0, 0.56), vec2(0.2, 0.17));
  float eyes = max(inside(p, vec2(-0.12, 0.6), vec2(0.1, 0.12)), inside(p, vec2(0.12, 0.6), vec2(0.1, 0.12)));
  float thorax = inside(p, vec2(0.0, 0.26), vec2(0.25, 0.26));
  float abdo = inside(p, vec2(0.0, -0.24), vec2(0.22, 0.4));
  float body = max(max(head, thorax), max(abdo, eyes));
  // two wings swept back from the thorax, beating (a blur of a sweep)
  float sweep = 0.42 + 0.18 * sin(vBeat * 6.2832);
  vec2 pw = turn(vec2(abs(p.x), p.y) - vec2(0.2, 0.2), -sweep);
  float wing = inside(pw, vec2(0.0, -0.42), vec2(0.2, 0.46)) * 0.55;
  float a = max(body, wing);
  if (a < 0.02) discard;
  float bands = step(0.5, fract((p.y + 0.64) * 3.2)) * abdo * (1.0 - thorax);
  vec3 bodyCol = mix(${glslRgb('#3D3C40')}, ${glslRgb('#8C7B5A')}, bands * 0.4);
  bodyCol = mix(bodyCol, ${glslRgb('#8A1D12')}, eyes);
  vec3 col = mix(${glslRgb('#D8D3C6')}, bodyCol, body);
  col = applyFog(col * diffuseLight(vec3(0.0, 1.0, 0.0)) * spotAt(vWorld), length(uCamPos - vWorld));
  fragColor = vec4(finalize(col).rgb, a);
}
`;

const _p = new Float64Array(3);
const _f = new Float64Array(9);

/** Where one cloud is (u, v, height over the glaze) and where it is going. */
interface Cloud {
  u: number;
  v: number;
  h: number;
  /** Seconds it will still hold over the ground it last took from. */
  hold: number;
  workU: number;
  workV: number;
  placed: boolean;
}

function cloud(): Cloud {
  return { u: 0, v: 0, h: 0, hold: 0, workU: 0, workV: 0, placed: false };
}

export class SwarmView {
  readonly mesh: Mesh;
  /** Where the pieces each cloud takes fly to: 0 the swarm with the player, 1 the swarm on its flag (world). */
  readonly centre = [new Vector3(), new Vector3()];
  /** For tests: flies drawn in each cloud this frame. */
  readonly drawn = [0, 0];
  /** Where the flag stood at the last frame drawn with a swarm (u, v), or null. */
  private flagAt: [number, number] | null = null;
  private readonly clouds = [cloud(), cloud()];
  private readonly uCentre: IUniform<Vector3[]>;
  private readonly uUp: IUniform<Vector3[]>;
  private readonly uSpread: IUniform<number[]>;
  private readonly uCount: IUniform<number[]>;
  private readonly uTime: IUniform<number> = { value: 0 };
  private readonly uCalm: IUniform<number> = { value: 0 };
  private seenSim: Sim | null = null;
  /** How far the flies have gone off to rest at the end, 0..1. */
  private rest = 0;

  constructor(shared: Record<string, IUniform>, camRight: IUniform, camUp: IUniform, hdr: boolean) {
    const quad = new BufferGeometry();
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', quad.getAttribute('position'));
    geo.setIndex(quad.getIndex());
    // seeds from a fixed little generator: the swarm looks the same every time
    const fly = new Float32Array(SWARM_CAP * 4);
    let x = 0x2545f491;
    const rnd = (): number => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return x / 4294967296;
    };
    for (let i = 0; i < SWARM_CAP; i++) {
      fly[i * 4] = rnd();
      fly[i * 4 + 1] = rnd();
      fly[i * 4 + 2] = rnd();
      fly[i * 4 + 3] = i;
    }
    geo.setAttribute('aFly', new InstancedBufferAttribute(fly, 4));
    geo.instanceCount = SWARM_CAP;
    this.uCentre = { value: [new Vector3(), new Vector3()] };
    this.uUp = { value: [new Vector3(0, 1, 0), new Vector3(0, 1, 0)] };
    this.uSpread = { value: [0.6, 0.6] };
    this.uCount = { value: [0, 0] };
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        ...shared,
        uCentre: this.uCentre,
        uUp: this.uUp,
        uSpread: this.uSpread,
        uCount: this.uCount,
        uSwarmTime: this.uTime,
        uCalm: this.uCalm,
        uCamRight: camRight,
        uCamUp: camUp,
      },
      defines: hdr ? { HDR_TARGET: 1 } : {},
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
    this.mesh = new Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  /** The swarm took a piece from this cell: 0 the one with the player, 1 the one on the flag. */
  took(which: 0 | 1, cell: number): void {
    const c = this.clouds[which];
    c.hold = WORK_HOLD;
    c.workU = ((cell & GU_MASK) + 0.5) * DU;
    c.workV = -V_MAX + ((cell >>> GU_SHIFT) + 0.5) * DV;
  }

  /**
   * Follow the rules: how many flies each cloud has, and where each should be
   * (`u`, `v`, `aimYaw`: the player's place and heading). `calm` is reduced motion.
   */
  update(sim: Sim, u: number, v: number, aimYaw: number, dt: number, calm: boolean): void {
    if (sim !== this.seenSim) {
      this.seenSim = sim;
      for (const c of this.clouds) {
        c.placed = false;
        c.hold = 0;
      }
      this.rest = sim.s.lastOne >= 0 ? 1 : 0;
    }
    // everything else stops at the end: the flies have nothing left to take and leave the last one alone
    this.rest = sim.s.lastOne >= 0 ? Math.min(1, this.rest + dt / REST_FADE) : 0;
    if (!hasSwarm(sim)) {
      this.mesh.visible = false;
      this.drawn[0] = 0;
      this.drawn[1] = 0;
      return;
    }
    // more flies as the swarm grows: a quarter of the cap untrained, all of it fully trained
    const total = Math.round(SWARM_CAP * Math.min(1, 0.25 + (0.75 * sim.d.flySwarm) / 1.1));
    const fs = followShare(sim);
    const ps = flagShare(sim);
    const keep = 1 - this.rest;
    const n0 = Math.round(total * fs * keep);
    const n1 = ps > 0 ? Math.min(SWARM_CAP - n0, Math.round(total * ps * keep)) : 0;
    this.drawn[0] = n0;
    this.drawn[1] = n1;
    const counts = this.uCount.value;
    counts[0] = n0;
    counts[1] = n1;
    this.uTime.value += dt;
    this.uCalm.value = calm ? 1 : 0;
    const k = 1 - Math.exp(-dt * FOLLOW_RATE);
    // the swarm with the player: over the ground it took from a moment ago, else ahead and to the left, at shoulder height
    {
      const c = this.clouds[0];
      let tu: number;
      let tv: number;
      let th: number;
      if (c.hold > 0) {
        c.hold -= dt;
        tu = c.workU;
        tv = c.workV;
        th = 0.55;
      } else {
        const ahead = 0.9;
        const left = 1.1;
        const cy = Math.cos(aimYaw);
        const sy = Math.sin(aimYaw);
        tu = u + (ahead * cy - left * sy) / ringAt(v);
        tv = v + (ahead * sy + left * cy) / R_TUBE;
        th = 1.45;
      }
      this.move(c, tu, tv, th, k);
      this.place(0, c, 0.55 + 0.35 * fs);
    }
    // the swarm on its flag: over the tile it is working, else about the pennant
    {
      const c = this.clouds[1];
      const f = sim.s.flag;
      // the flag stands somewhere new (moved by the player, or by itself at Last Call): the cloud follows it
      if (f !== null && this.flagAt !== null && (f.u !== this.flagAt[0] || f.v !== this.flagAt[1])) saw('cloudMove');
      this.flagAt = f !== null ? [f.u, f.v] : null;
      if (f !== null && n1 > 0) {
        let tu = f.u;
        let tv = f.v;
        let th = FLAG_TOP + 0.3;
        if (c.hold > 0) {
          c.hold -= dt;
          tu = c.workU;
          tv = c.workV;
          th = 0.6;
        } else if (sim.flagTarget >= 0) {
          tu = tileCenterU(sim.flagTarget);
          tv = tileCenterV(sim.flagTarget);
          th = 0.6;
        }
        this.move(c, tu, tv, th, k);
        this.place(1, c, 0.6 + 0.3 * ps);
      } else {
        c.placed = false;
      }
    }
    this.mesh.visible = n0 + n1 > 0;
  }

  /** For tests: where cloud `i` is (u, v, metres over the glaze), or null while none of it is drawn. */
  at(i: 0 | 1): [number, number, number] | null {
    const c = this.clouds[i];
    return this.drawn[i] > 0 && c.placed ? [c.u, c.v, c.h] : null;
  }

  private move(c: Cloud, tu: number, tv: number, th: number, k: number): void {
    const du = wrapPi(tu - c.u);
    const dv = tv - c.v;
    const far = Math.hypot(du * ringAt(c.v), dv * R_TUBE) > SNAP;
    if (!c.placed || far) {
      c.u = tu;
      c.v = tv;
      c.h = th;
      c.placed = true;
      return;
    }
    c.u += du * k;
    c.v += dv * k;
    c.h += (th - c.h) * k;
  }

  private place(i: 0 | 1, c: Cloud, spread: number): void {
    surfacePoint(c.u, c.v, c.h, _p);
    surfaceFrame(c.u, c.v, _f);
    this.centre[i].set(_p[0], _p[1], _p[2]);
    this.uCentre.value[i].set(_p[0], _p[1], _p[2]);
    this.uUp.value[i].set(_f[6], _f[7], _f[8]);
    this.uSpread.value[i] = spread;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as RawShaderMaterial).dispose();
  }
}
