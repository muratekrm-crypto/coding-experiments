// The trained flies, drawn: one swarm as a small cloud of flies. Following the
// player, it hovers over the ground it last took sprinkles from (beside and
// behind the tool, where the rules send it), or at the player's shoulder when
// it has had nothing to take for a moment. Parked, it hovers over the tile it
// is working from its flag, or over the flag itself when there is nothing in
// reach. With the swarmSplit perk it does both, and two clouds are drawn, thinner
// each where together they would pass the cap.
//
// Decoration driven by the rules: the pieces it takes fly up into it (the
// renderer's pulls, using `centre`), and how many flies are drawn follows the
// swarm's size and share; the count is capped. Each fly is a small model (crewmodel.ts
// flyModel: a red cap, red eyes, wings in a blur) flown wholly in the vertex
// shader from a few seeds, so the cost does not depend on what the swarm does.
// It looks the way it flies. None may hide what the player aims at: the swarm
// parts round the line of sight, and a fly close to the eye is not there.

import { DoubleSide, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, RawShaderMaterial, Vector3, type BufferGeometry, type IUniform } from 'three';
import { wrapPi } from '../sim/dmath.ts';
import { DU, DV, GU_MASK, GU_SHIFT, R_TUBE, V_MAX, ringAt, surfaceStand, tileCenterU, tileCenterV } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { flagShare, followShare, hasSwarm } from '../sim/swarm.ts';
import { saw } from '../platform/sights.ts';
import { flyModel } from './crewmodel.ts';
import { HEADER, LIGHTING } from './glsl.ts';
import { Making } from './making.ts';
import { FLAG_TOP } from './placed.ts';

/** Flies drawn at most, both clouds together. */
export const SWARM_CAP = 48;
/** Nearer the eye than the first a fly is not drawn, metres; from the second on it is all there. */
export const NEAR_EYE = [0.7, 1.35] as const;
/** How far from the line of sight the swarm parts round it: this share of the distance (as wide as the reticle and a little), out to so many metres off. */
export const PART = 0.075;
const PART_TO = 9;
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
in vec3 normal;
in vec4 color;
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
uniform vec3 uCamPos;
out vec3 vWorld;
out vec3 vN;
out vec4 vCol;
/** A slow loop of its own about the centre, across, along and up. */
vec3 loop(vec3 s, float t) {
  return vec3(sin(t * (1.1 + 1.9 * s.x) + 6.2832 * s.y), sin(t * (0.9 + 1.7 * s.y) + 6.2832 * s.z), 0.55 * sin(t * (1.6 + 1.2 * s.z) + 6.2832 * s.x));
}
void main() {
  float i = aFly.w;
  vWorld = vec3(0.0);
  vN = vec3(0.0, 1.0, 0.0);
  vCol = color;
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
  // the loop, and a quick dart on top (less with reduced motion)
  vec3 at = loop(s, t);
  vec3 way = loop(s, t + 0.06) - at;
  at.xy += vec2(sin(t * 12.0 + s.z * 40.0), cos(t * 10.0 + s.x * 40.0)) * 0.07 * (1.0 - uCalm);
  vec3 P = uCentre[g] + (X * at.x + Y * at.y + N * at.z) * uSpread[g] * (0.4 + 0.6 * s.z);
  // apart from the line of sight
  vec3 to = P - uCamPos;
  vec3 F = cross(uCamUp, uCamRight);
  float deep = max(dot(to, F), 0.0);
  vec2 off = vec2(dot(to, uCamRight), dot(to, uCamUp)) + vec2(1e-3, 2e-3);
  float d = length(off);
  float r = ${PART.toFixed(3)} * deep * (1.0 - smoothstep(${(PART_TO * 0.7).toFixed(2)}, ${PART_TO.toFixed(2)}, deep));
  vec2 aside = off * (sqrt(d * d + r * r) / d - 1.0);
  P += uCamRight * aside.x + uCamUp * aside.y;
  // none close to the eye
  float size = smoothstep(${NEAR_EYE[0].toFixed(2)}, ${NEAR_EYE[1].toFixed(2)}, length(P - uCamPos));
  // it looks the way it flies, its nose a little up, and banks as it turns
  float th = atan(way.y, way.x + 1e-5);
  vec3 ahead = X * cos(th) + Y * sin(th);
  vec3 left = cross(N, ahead);
  float up = 0.3 + 0.12 * sin(t * 2.3 + s.y * 20.0);
  vec3 up1 = N * cos(up) - ahead * sin(up);
  vec3 ah1 = ahead * cos(up) + N * sin(up);
  float bank = 0.3 * sin(t * 1.7 + s.x * 30.0);
  vec3 le2 = left * cos(bank) + up1 * sin(bank);
  vec3 up2 = up1 * cos(bank) - left * sin(bank);
  // the wings beat
  vec3 p = position;
  if (color.a < 0.0) p.z += abs(p.y) * 0.55 * sin(uSwarmTime * (44.0 + 13.0 * s.y) + 6.2832 * s.x);
  vWorld = P + (ah1 * p.x + le2 * p.y + up2 * p.z) * size;
  vN = ah1 * normal.x + le2 * normal.y + up2 * normal.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec3 vWorld;
in vec3 vN;
in vec4 vCol;
out vec4 fragColor;
void main() {
  vec3 to = uCamPos - vWorld;
  float dist = length(to);
  vec3 V = to / max(dist, 1e-4);
  vec3 n = vN * inversesqrt(max(dot(vN, vN), 1e-6));
  if (!gl_FrontFacing) n = -n;
  vec3 col = vCol.rgb * diffuseLight(n);
  // the lamp and the sky in what shines: eyes, back, wings
  float gloss = abs(vCol.a);
  vec3 H = normalize(uKeyDir + V * 1.01);
  float at = max(dot(n, H), 0.0);
  float rim = 1.0 - abs(dot(n, V));
  col += uKeyCol * (gloss * 0.9 * pow5(pow5(at))) + uSkyCol * (gloss * 0.45 * rim * rim * rim);
  col = applyFog(col * spotAt(vWorld), dist);
  fragColor = vec4(finalize(col).rgb, vCol.a < 0.0 ? -vCol.a : 1.0);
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

  private readonly geo = new InstancedBufferGeometry();
  private readonly model: BufferGeometry;
  private readonly making: Making;

  constructor(shared: Record<string, IUniform>, camRight: IUniform, camUp: IUniform, hdr: boolean, making: Making = new Making(true)) {
    this.making = making;
    this.model = making.geo(flyModel);
    const geo = this.geo;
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
    const all = total * (fs + ps);
    const keep = (1 - this.rest) * (all > SWARM_CAP ? SWARM_CAP / all : 1);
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
    if (this.mesh.visible && this.geo.index === null) this.dress();
  }

  /** The flies' model, once it is made (making.ts). */
  private dress(): void {
    this.making.need(this.model);
    if (this.model.index === null) return;
    for (const name of ['position', 'normal', 'color']) this.geo.setAttribute(name, this.model.getAttribute(name));
    this.geo.setIndex(this.model.index);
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
    surfaceStand(c.u, c.v, c.h, _p, _f);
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
