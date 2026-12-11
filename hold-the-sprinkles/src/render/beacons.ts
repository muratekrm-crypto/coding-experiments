// Last Call's beacons (docs/SPEC.md, "Endgame, ending and after"): from Last
// Call until only the protected sprinkle is left, every unfinished tile with
// anything left gets a soft column of light standing up from its middle, so
// the last scraps can be found from across the donut. Each column turns about
// its own upright to face the camera, is brightest at the glaze and fades
// upward, and keeps a few pixels wide however far away it stands. Drawn
// additively and never into depth, so the donut's own body hides the ones
// beyond it; faint enough that a row of them seen end on stays a row of
// columns, not a wall, and faded out close by, where the patch itself is in
// plain view. With reduced flashing they do not pulse.

import { AdditiveBlending, BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, RawShaderMaterial, Vector2, Vector3, type IUniform } from 'three';
import { TILES, surfDist, surfacePoint, tileCenterU, tileCenterV } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { HEADER, LIGHTING } from './glsl.ts';

/** Beacons drawn at once, at most: the nearest, when more tiles than this are left. */
export const MAX_BEACONS = 512;
/** A column's height and half width at its foot, metres. */
const BEAM_H = 16;
const BEAM_W = 0.2;
/** Beyond this distance a column widens with distance, so that it stays a few pixels wide, metres. */
const WIDEN_FROM = 36;
/** A column fades in between these distances from the camera: close by, the patch is in plain view, metres. */
const NEAR_FADE: readonly [number, number] = [4, 10];
/** How often the set of beacons is looked at again, display seconds. */
const RESCAN = 0.25;

const VERT = /* glsl */ `
${HEADER}
in vec3 position;          // x: across (-1..1), y: up (0..1)
in vec3 iBase;             // the column's foot on the glaze (world)
in vec4 iAxis;             // the glaze's normal there (world), and a phase for the pulse
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uCamPos;
uniform vec2 uBeam;        // height, half width
out vec2 vC;
out float vPhase;
out float vNear;
void main() {
  vec3 n = iAxis.xyz;
  vec3 toCam = uCamPos - iBase;
  vec3 side = cross(n, toCam);
  float sl = length(side);
  side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
  float dist = length(toCam);
  float w = uBeam.y * max(1.0, dist / ${WIDEN_FROM.toFixed(1)});
  vec3 p = iBase + side * position.x * w + n * position.y * uBeam.x;
  vC = position.xy;
  vPhase = iAxis.w;
  vNear = smoothstep(${NEAR_FADE[0].toFixed(1)}, ${NEAR_FADE[1].toFixed(1)}, dist);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vC;
in float vPhase;
in float vNear;
uniform vec3 uBeamCol;
uniform float uBeamPulse;  // 0: steady, 1: a slow swell
out vec4 fragColor;
void main() {
  float across = exp(-vC.x * vC.x * 6.0);
  float core = exp(-vC.x * vC.x * 40.0);
  float up = pow(1.0 - vC.y, 2.0);
  float foot = exp(-vC.y * 18.0);
  float swell = 1.0 - uBeamPulse * 0.25 * (0.5 + 0.5 * sin(uTime * 2.2 + vPhase));
  float a = ((across * 0.2 + core * 0.5) * up + foot * across * 0.35) * swell * vNear;
  if (a < 0.003) discard;
  fragColor = vec4(finalize(uBeamCol * a).rgb, 1.0);
}
`;

const _p = new Float64Array(3);
const _n = new Float64Array(3);

/** Which tiles get a beacon now: unfinished, something left, nearest first, at most `max` (sorted by distance from u, v). */
export function beaconTiles(sim: Sim, u: number, v: number, max: number, out: number[]): number[] {
  out.length = 0;
  const s = sim.s;
  if (s.lastCall < 0 || s.lastOne >= 0) return out;
  const near: { t: number; d: number }[] = [];
  for (let t = 0; t < TILES; t++) {
    if (s.tileRem[t] <= 0 || s.tileDone[t]) continue;
    near.push({ t, d: surfDist(u, v, tileCenterU(t), tileCenterV(t)) });
  }
  near.sort((a, b) => a.d - b.d || a.t - b.t);
  for (let i = 0; i < near.length && i < max; i++) out.push(near[i].t);
  return out;
}

export class Beacons {
  readonly mesh: Mesh;
  /** For tests: beacons standing now. */
  count = 0;
  private readonly geo: InstancedBufferGeometry;
  private readonly base: InstancedBufferAttribute;
  private readonly axis: InstancedBufferAttribute;
  private readonly uniforms: Record<string, IUniform>;
  private wait = 0;
  private readonly tiles: number[] = [];

  constructor(shared: Record<string, IUniform>, colour: [number, number, number], hdr: boolean) {
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.base = new InstancedBufferAttribute(new Float32Array(MAX_BEACONS * 3), 3);
    this.axis = new InstancedBufferAttribute(new Float32Array(MAX_BEACONS * 4), 4);
    geo.setAttribute('iBase', this.base);
    geo.setAttribute('iAxis', this.axis);
    geo.instanceCount = 0;
    this.geo = geo;
    this.uniforms = {
      ...shared,
      uBeam: { value: new Vector2(BEAM_H, BEAM_W) },
      uBeamCol: { value: new Vector3(colour[0], colour[1], colour[2]).multiplyScalar(1.2) },
      uBeamPulse: { value: 1 },
    };
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.uniforms,
      defines: hdr ? { HDR_TARGET: 1 } : {},
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.mesh = new Mesh(geo, mat);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }

  /** A new world: look again at once. */
  reset(): void {
    this.wait = 0;
  }

  /** Follow the rules' tiles; the set is looked at again a few times a second. */
  update(sim: Sim, u: number, v: number, dt: number, reduceFlashing: boolean): void {
    this.uniforms.uBeamPulse.value = reduceFlashing ? 0 : 1;
    const on = sim.s.lastCall >= 0 && sim.s.lastOne < 0;
    if (!on) {
      this.mesh.visible = false;
      this.count = 0;
      return;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = RESCAN;
    const tiles = beaconTiles(sim, u, v, MAX_BEACONS, this.tiles);
    const b = this.base.array as Float32Array;
    const a = this.axis.array as Float32Array;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const tu = tileCenterU(t);
      const tv = tileCenterV(t);
      surfacePoint(tu, tv, 0, _p);
      surfacePoint(tu, tv, 1, _n);
      b[i * 3] = _p[0];
      b[i * 3 + 1] = _p[1];
      b[i * 3 + 2] = _p[2];
      a[i * 4] = _n[0] - _p[0];
      a[i * 4 + 1] = _n[1] - _p[1];
      a[i * 4 + 2] = _n[2] - _p[2];
      a[i * 4 + 3] = (t * 2.399963) % 6.283185;
    }
    this.base.needsUpdate = true;
    this.axis.needsUpdate = true;
    this.geo.instanceCount = tiles.length;
    this.count = tiles.length;
    this.mesh.visible = tiles.length > 0;
  }
}
