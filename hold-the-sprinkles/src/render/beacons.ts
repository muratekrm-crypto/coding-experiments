// Last Call's beacons (docs/SPEC.md, "Endgame, ending and after"): from Last
// Call until only the protected sprinkle is left, every unfinished tile with
// anything left gets a soft column of light standing up from its middle, so
// the last scraps can be found from across the donut. Each column turns about
// its own upright to face the camera, is brightest at the glaze and fades
// upward, and keeps a few pixels wide however far away it stands. They are
// never drawn into depth, so the donut's own body hides the ones beyond it,
// and faded out close by, where the patch itself is in plain view. Seen end on
// a row of them stays a row of columns, not a wall: each is laid over what is
// behind it, all in one colour, so their order does not matter and however
// many stand one behind the other they come to gold and never to white; and
// where many stand close together they share their light, so that a field of
// them is a soft glow with the patch showing through, and the last few on
// their own are the bright ones. With reduced flashing they do not pulse.
//
// All of them are one instanced draw. An instance holds its tile and its share
// of the light: the column's foot and upright are worked out on the GPU from
// the tile's middle, on the same torus the glaze is drawn with (glsl.ts,
// TORUS), so every tile in the game can have its beacon for 8 bytes each.

import { BufferAttribute, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, RawShaderMaterial, Vector2, Vector3, type IUniform } from 'three';
import { TILE_SHIFT, TILES, TU, TV } from '../sim/geom.ts';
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
/** A beacon counts its neighbours up to this many tiles away each way: a square of 9 x 9 tiles, about 18 m x 15 m. */
export const CROWD_REACH = 4;
/** Up to this many beacons in that square stand at full strength; more share the light of this many. */
export const CROWD_FULL = 16;
/** A column stands lower the less light it has, toward this part of its full height: 7 m of the 16 in the thickest crowd. */
const CROWD_LOW = 0.3;
/** How often the set of beacons is looked at again, display seconds. */
const RESCAN = 0.25;
/** Cells along a tile's side. */
const TILE_CELLS = 1 << TILE_SHIFT;

const VERT = /* glsl */ `
${HEADER}
${TORUS}
in vec3 position;          // x: across (-1..1), y: up (0..1)
in vec2 iTile;             // the tile the column stands on, and its share of the light
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uCamPos;
uniform vec2 uBeam;        // height, half width
out vec2 vC;
out float vPhase;
out float vLight;
void main() {
  // the tile's middle, as src/sim/geom.ts has it (tileCenterU, tileCenterV); exact in floats for every tile
  float tu = mod(iTile.x, ${TU.toFixed(1)});
  float tv = floor(iTile.x / ${TU.toFixed(1)});
  float u = (tu * ${TILE_CELLS.toFixed(1)} + ${(TILE_CELLS / 2).toFixed(1)}) * DU;
  float v = -V_MAX + (tv * ${TILE_CELLS.toFixed(1)} + ${(TILE_CELLS / 2).toFixed(1)}) * DV;
  vec3 base = torusPos(u, v, 0.0);
  vec3 n = torusNormal(u, v);
  vec3 toCam = uCamPos - base;
  vec3 side = cross(n, toCam);
  float sl = length(side);
  side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
  float dist = length(toCam);
  // a crowd of them is seen from afar without widening, and stands lower, so that the view over it stays open
  float w = uBeam.y * (1.0 + max(0.0, dist / ${WIDEN_FROM.toFixed(1)} - 1.0) * iTile.y * iTile.y);
  float h = uBeam.x * mix(${CROWD_LOW.toFixed(2)}, 1.0, iTile.y);
  vec3 p = base + side * position.x * w + n * position.y * h;
  vC = position.xy;
  // neighbours swell out of step: the golden angle from one tile to the next
  vPhase = fract(iTile.x * 0.3819660113) * TAU;
  vLight = smoothstep(${NEAR_FADE[0].toFixed(1)}, ${NEAR_FADE[1].toFixed(1)}, dist) * iTile.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vC;
in float vPhase;
in float vLight;           // its share of the light, less near the camera
uniform vec3 uBeamCol;
uniform float uBeamPulse;  // 0: steady, 1: a slow swell
out vec4 fragColor;
void main() {
  float across = exp(-vC.x * vC.x * 6.0);
  float core = exp(-vC.x * vC.x * 40.0);
  float up = (1.0 - vC.y) * (1.0 - vC.y);
  float foot = exp(-vC.y * 18.0);
  float swell = 1.0 - uBeamPulse * 0.25 * (0.5 + 0.5 * sin(uTime * 2.2 + vPhase));
  float a = ((across * 0.2 + core * 0.5) * up + foot * across * 0.35) * swell * vLight;
  if (a < 0.003) discard;
  // drawn straight to the screen the layers mix in the screen's own units, where the same share of light looks darker
  if (uPost < 0.5) a = power(a, 0.75);
  fragColor = vec4(finalize(uBeamCol).rgb, min(a, 1.0));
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

const standing = new Uint8Array(TILES);
const inRow = new Uint8Array(TILES);

/**
 * Each of these beacons' share of the light, in their order: 1 while no more than CROWD_FULL stand in the square
 * round it (itself among them), and beyond that what shares the light of CROWD_FULL among them all. Counted by rows
 * and then across them, so its cost does not hang on how thick they stand; round the ring the rows close on
 * themselves, at the glaze's two edges the square ends.
 */
export function beaconShares(tiles: readonly number[], out: number[]): number[] {
  out.length = 0;
  standing.fill(0);
  for (const t of tiles) standing[t] = 1;
  for (let row = 0; row < TILES; row += TU) {
    let n = 0;
    for (let d = -CROWD_REACH; d <= CROWD_REACH; d++) n += standing[row + ((d + TU) % TU)];
    for (let c = 0; c < TU; c++) {
      inRow[row + c] = n;
      n += standing[row + ((c + CROWD_REACH + 1) % TU)] - standing[row + ((c - CROWD_REACH + TU) % TU)];
    }
  }
  for (const t of tiles) {
    const tv = Math.floor(t / TU);
    let n = 0;
    for (let r = Math.max(0, tv - CROWD_REACH); r <= Math.min(TV - 1, tv + CROWD_REACH); r++) n += inRow[t + (r - tv) * TU];
    out.push(n <= CROWD_FULL ? 1 : Math.fround(CROWD_FULL / n));
  }
  return out;
}

export class Beacons {
  readonly mesh: Mesh;
  /** For tests: beacons standing now. */
  count = 0;
  private readonly geo: InstancedBufferGeometry;
  /** Each beacon's tile, and its share of the light. */
  private readonly tile: InstancedBufferAttribute;
  private readonly uniforms: Record<string, IUniform>;
  private wait = 0;
  private readonly tiles: number[] = [];
  private readonly shares: number[] = [];

  constructor(shared: Record<string, IUniform>, colour: [number, number, number], hdr: boolean) {
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.tile = new InstancedBufferAttribute(new Float32Array(MAX_BEACONS * 2), 2);
    this.tile.setUsage(DynamicDrawUsage);
    geo.setAttribute('iTile', this.tile);
    geo.instanceCount = 0;
    this.geo = geo;
    this.uniforms = {
      ...shared,
      uBeam: { value: new Vector2(BEAM_H, BEAM_W) },
      uBeamCol: { value: new Vector3(colour[0], colour[1], colour[2]).multiplyScalar(1.5) },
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
      blending: NormalBlending,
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
    const shares = beaconShares(tiles, this.shares);
    const n = tiles.length;
    const a = this.tile.array as Float32Array;
    let changed = false;
    for (let i = 0; i < n; i++) {
      if (a[2 * i] === tiles[i] && a[2 * i + 1] === shares[i]) continue;
      a[2 * i] = tiles[i];
      a[2 * i + 1] = shares[i];
      changed = true;
    }
    if (changed) {
      // only the part in use goes up, with any part asked for earlier and not sent yet (each starts at 0)
      const asked = this.tile.updateRanges;
      const end = asked.length > 0 ? Math.max(2 * n, asked[0].start + asked[0].count) : 2 * n;
      this.tile.clearUpdateRanges();
      this.tile.addUpdateRange(0, end);
      this.tile.needsUpdate = true;
    }
    this.geo.instanceCount = n;
    this.count = n;
    this.mesh.visible = n > 0;
  }
}
