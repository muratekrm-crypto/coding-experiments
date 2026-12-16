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
//
// All of them are one instanced draw. An instance holds nothing but its tile:
// the column's foot and upright are worked out on the GPU from the tile's
// middle, on the same torus the glaze is drawn with (glsl.ts, TORUS), so every
// tile in the game can have its beacon for 4 bytes each.

import { AdditiveBlending, BufferAttribute, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, RawShaderMaterial, Vector2, Vector3, type IUniform } from 'three';
import { TILE_SHIFT, TILES, TU } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { HEADER, LIGHTING, TORUS } from './glsl.ts';

/**
 * Beacons that can stand at once: one for every tile in the game. An unfinished tile holds a sprinkle at
 * least, and Last Call can begin with 157,079 left (fewer than lastCallShare of the 31,415,926: 0.5% in
 * src/content/stats.ts; 628,318 with the 2% perk in perks.ts), more than there are tiles: the tables bound
 * the unfinished tiles no tighter than every tile in the game.
 */
export const MAX_BEACONS = TILES;
/** A column's height and half width at its foot, metres. */
const BEAM_H = 16;
const BEAM_W = 0.2;
/** Beyond this distance a column widens with distance, so that it stays a few pixels wide, metres. */
const WIDEN_FROM = 36;
/** A column fades in between these distances from the camera: close by, the patch is in plain view, metres. */
const NEAR_FADE: readonly [number, number] = [4, 10];
/** How often the set of beacons is looked at again, display seconds. */
const RESCAN = 0.25;
/** Cells along a tile's side. */
const TILE_CELLS = 1 << TILE_SHIFT;

const VERT = /* glsl */ `
${HEADER}
${TORUS}
in vec3 position;          // x: across (-1..1), y: up (0..1)
in float iTile;            // the tile the column stands on
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uCamPos;
uniform vec2 uBeam;        // height, half width
out vec2 vC;
out float vPhase;
out float vNear;
void main() {
  // the tile's middle, as src/sim/geom.ts has it (tileCenterU, tileCenterV); exact in floats for every tile
  float tu = mod(iTile, ${TU.toFixed(1)});
  float tv = floor(iTile / ${TU.toFixed(1)});
  float u = (tu * ${TILE_CELLS.toFixed(1)} + ${(TILE_CELLS / 2).toFixed(1)}) * DU;
  float v = -V_MAX + (tv * ${TILE_CELLS.toFixed(1)} + ${(TILE_CELLS / 2).toFixed(1)}) * DV;
  vec3 base = torusPos(u, v, 0.0);
  vec3 n = torusNormal(u, v);
  vec3 toCam = uCamPos - base;
  vec3 side = cross(n, toCam);
  float sl = length(side);
  side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
  float dist = length(toCam);
  float w = uBeam.y * max(1.0, dist / ${WIDEN_FROM.toFixed(1)});
  vec3 p = base + side * position.x * w + n * position.y * uBeam.x;
  vC = position.xy;
  // neighbours swell out of step: the golden angle from one tile to the next
  vPhase = fract(iTile * 0.3819660113) * TAU;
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

/**
 * Which tiles get a beacon now: every unfinished tile with anything left, in tile order, from Last Call
 * until only the protected sprinkle is left; none before or after.
 */
export function beaconTiles(sim: Sim, out: number[]): number[] {
  out.length = 0;
  const s = sim.s;
  if (s.lastCall < 0 || s.lastOne >= 0) return out;
  for (let t = 0; t < TILES; t++) if (s.tileRem[t] > 0 && s.tileDone[t] === 0) out.push(t);
  return out;
}

export class Beacons {
  readonly mesh: Mesh;
  /** For tests: beacons standing now. */
  count = 0;
  private readonly geo: InstancedBufferGeometry;
  /** Each beacon's tile. */
  private readonly tile: InstancedBufferAttribute;
  private readonly uniforms: Record<string, IUniform>;
  private wait = 0;
  private readonly tiles: number[] = [];

  constructor(shared: Record<string, IUniform>, colour: [number, number, number], hdr: boolean) {
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.tile = new InstancedBufferAttribute(new Float32Array(MAX_BEACONS), 1);
    this.tile.setUsage(DynamicDrawUsage);
    geo.setAttribute('iTile', this.tile);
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

  /** Follow the rules' tiles; the set is looked at again a few times a second, and sent to the GPU only when it changed. */
  update(sim: Sim, dt: number, reduceFlashing: boolean): void {
    this.uniforms.uBeamPulse.value = reduceFlashing ? 0 : 1;
    const on = sim.s.lastCall >= 0 && sim.s.lastOne < 0;
    if (!on) {
      this.mesh.visible = false;
      this.count = 0;
      this.geo.instanceCount = 0;
      return;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = RESCAN;
    const tiles = beaconTiles(sim, this.tiles);
    const n = tiles.length;
    const a = this.tile.array as Float32Array;
    let changed = false;
    for (let i = 0; i < n; i++) {
      if (a[i] === tiles[i]) continue;
      a[i] = tiles[i];
      changed = true;
    }
    if (changed) {
      // only the part in use goes up, with any part asked for earlier and not sent yet (each starts at 0)
      const asked = this.tile.updateRanges;
      const end = asked.length > 0 ? Math.max(n, asked[0].start + asked[0].count) : n;
      this.tile.clearUpdateRanges();
      this.tile.addUpdateRange(0, end);
      this.tile.needsUpdate = true;
    }
    this.geo.instanceCount = n;
    this.count = n;
    this.mesh.visible = n > 0;
  }
}
