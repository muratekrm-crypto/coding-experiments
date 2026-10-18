// Grass verges: the draped Sentinel-2 imagery shows every paved edge as a pale, 10 m-blurred band
// (real shoulders + the sensor's point spread), which next to the sharp modelled pavement read as a
// smear of snow. One ground-hugging overlay per airfield MULTIPLIES the frame buffer toward a dry
// grass tone, strongest at the pavement edge and fading out over ~15 m, and only inside the flatten
// zones (where the terrain is exactly flat at the zone height). It is drawn after the terrain and
// before the pavement (renderOrder), never writes depth, and the pavement simply paints over it.
//
// The fade field is a box-blurred mask of the airport's own paved-surface raster (surfaces.js), so it
// follows runways, shoulders, taxiways and aprons exactly. Pure-JS part is unit-tested.
import * as THREE from 'three';
import { DEPTH_BIAS_GLSL } from '../../core/depth.js';
import { FLATTEN_ZONES } from './flatten.js';
import { rasterizePolygons } from './surfaces.js';

/**
 * In-place separable box blur (running sums) of a W×H Float32 field, radius `r` cells. O(W·H).
 * One box pass per axis = a square kernel: across a straight edge it gives a linear ramp.
 */
export function boxBlur(f, W, H, r) {
  const n = 2 * r + 1;
  const line = new Float32Array(Math.max(W, H));
  for (let y = 0; y < H; y++) {
    const o = y * W;
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += x >= 0 && x < W ? f[o + x] : 0;
    for (let x = 0; x < W; x++) {
      line[x] = acc / n;
      const add = x + r + 1;
      const sub = x - r;
      if (add < W) acc += f[o + add];
      if (sub >= 0) acc -= f[o + sub];
    }
    f.set(line.subarray(0, W), o);
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += y >= 0 && y < H ? f[y * W + x] : 0;
    for (let y = 0; y < H; y++) {
      line[y] = acc / n;
      const add = y + r + 1;
      const sub = y - r;
      if (add < H) acc += f[add * W + x];
      if (sub >= 0) acc -= f[sub * W + x];
    }
    for (let y = 0; y < H; y++) f[y * W + x] = line[y];
  }
  return f;
}

/**
 * Verge fade field of one airfield: Uint8 (255 = full tint) on a `res`-metre grid over the airport
 * bounds (row 0 = minZ). Ramps from 1 at the pavement edge to 0 about `reach` metres out (box-blurred
 * paved mask), times a ramp-in from the flatten-zone edge so the overlay never ends abruptly.
 * @param {{ id, data, surface }} field buildAirfield() result
 */
export function buildVergeField(field, { res = 4, reach = 16, zoneFade = 10 } = {}) {
  const b = field.data.bounds;
  const W = Math.ceil((b.maxX - b.minX) / res);
  const H = Math.ceil((b.maxZ - b.minZ) / res);
  const paved = new Float32Array(W * H);
  // downsample the 2 m surface raster (taxiways, aprons, shoulders)
  const g = field.surface.grid;
  for (let r = 0; r < g.rows; r++) {
    const y = Math.floor((g.minZ + (r + 0.5) * g.cell - b.minZ) / res);
    if (y < 0 || y >= H) continue;
    const row = r * g.cols;
    for (let c = 0; c < g.cols; c++) {
      if (g.data[row + c] === 0) continue;
      const x = Math.floor((g.minX + (c + 0.5) * g.cell - b.minX) / res);
      if (x >= 0 && x < W) paved[y * W + x] = 1;
    }
  }
  // runways + blast pads (analytic rectangles)
  for (const rc of field.surface.rects) {
    const ex = Math.abs(rc.dx) * rc.hl + Math.abs(rc.dz) * rc.hw;
    const ez = Math.abs(rc.dz) * rc.hl + Math.abs(rc.dx) * rc.hw;
    const x0 = Math.max(0, Math.floor((rc.cx - ex - b.minX) / res));
    const x1 = Math.min(W - 1, Math.ceil((rc.cx + ex - b.minX) / res));
    const y0 = Math.max(0, Math.floor((rc.cz - ez - b.minZ) / res));
    const y1 = Math.min(H - 1, Math.ceil((rc.cz + ez - b.minZ) / res));
    for (let y = y0; y <= y1; y++) {
      const pz = b.minZ + (y + 0.5) * res - rc.cz;
      for (let x = x0; x <= x1; x++) {
        const px = b.minX + (x + 0.5) * res - rc.cx;
        const a = px * rc.dx + pz * rc.dz;
        const cr = pz * rc.dx - px * rc.dz;
        if (a <= rc.hl && a >= -rc.hl && cr <= rc.hw && cr >= -rc.hw) paved[y * W + x] = 1;
      }
    }
  }
  // flatten zone(s) of this airport (terrain is exactly flat inside)
  const zoneGrid = { data: new Uint8Array(W * H), cols: W, rows: H, minX: b.minX, minZ: b.minZ, cell: res };
  const zones = FLATTEN_ZONES.filter((z) => z.airport === field.id);
  rasterizePolygons(zoneGrid, zones.map((z) => [z.polygon.flat()]), 1);
  const zone = new Float32Array(W * H);
  for (let i = 0; i < zone.length; i++) zone[i] = zoneGrid.data[i];
  const isPaved = Uint8Array.from(paved);
  // box radius = reach: at a straight edge the blurred mask is 0.5, falling linearly to 0 at `reach`
  boxBlur(paved, W, H, Math.max(1, Math.round(reach / res)));
  boxBlur(zone, W, H, Math.max(1, Math.round(zoneFade / res)));
  const data = new Uint8Array(W * H);
  let any = 0;
  for (let i = 0; i < data.length; i++) {
    if (!zoneGrid.data[i]) continue;
    const p = isPaved[i] ? 1 : Math.min(1, paved[i] * 2);
    const zf = Math.min(1, Math.max(0, zone[i] * 2 - 1));
    const f = p * p * (3 - 2 * p) * zf; // smooth shoulder at the far end
    if (f > 0.004) {
      data[i] = Math.round(255 * f);
      any++;
    }
  }
  return { data, W, H, res, minX: b.minX, minZ: b.minZ, height: zones[0]?.height ?? field.elevation - 0.1, cells: any };
}

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
varying float vDist;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uField;
uniform vec3 uTint;
uniform float uStrength;
uniform float uDepthBias;
varying vec2 vUv;
varying float vDist;
void main() {
  #include <logdepthbuf_fragment>
  ${DEPTH_BIAS_GLSL}
  float f = texture2D(uField, vUv).r * uStrength;
  // far away the band is sub-pixel and fogged: leave the frame untouched
  f *= 1.0 - smoothstep(3000.0, 8000.0, vDist);
  // multiplied into the (sRGB) frame buffer by the blend unit: dst * src
  gl_FragColor = vec4(mix(vec3(1.0), uTint, f), 1.0);
}
`;

/**
 * One overlay mesh for all airfields (single draw): 32 m quads wherever the fade field is non-zero,
 * texture coordinates into a shared R8 atlas of the fields.
 * @param {ReturnType<typeof buildVergeField>[]} vf fade fields (one per airfield)
 * @returns {{ mesh: THREE.Mesh, dispose(): void, stats: {quads:number, texels:number} }}
 */
export function createVergeMesh(vf, { quad = 32 } = {}) {
  const AW = vf.reduce((s, v) => s + v.W, 0);
  const AH = Math.max(...vf.map((v) => v.H));
  const atlas = new Uint8Array(AW * AH);
  const pos = [];
  const uv = [];
  const idx = [];
  let ox = 0;
  for (const v of vf) {
    for (let y = 0; y < v.H; y++) atlas.set(v.data.subarray(y * v.W, (y + 1) * v.W), y * AW + ox);
    const n = Math.ceil(quad / v.res);
    const QW = Math.ceil(v.W / n);
    const QH = Math.ceil(v.H / n);
    // quads touching any non-zero texel (incl. its one-texel bilinear footprint)
    const used = new Uint8Array(QW * QH);
    for (let ty = 0; ty < v.H; ty++) {
      const row = ty * v.W;
      const qy0 = (Math.max(ty - 1, 0) / n) | 0;
      const qy1 = (Math.min(ty + 1, v.H - 1) / n) | 0;
      for (let tx = 0; tx < v.W; tx++) {
        if (!v.data[row + tx]) continue;
        const qx0 = (Math.max(tx - 1, 0) / n) | 0;
        const qx1 = (Math.min(tx + 1, v.W - 1) / n) | 0;
        used[qy0 * QW + qx0] = 1;
        used[qy0 * QW + qx1] = 1;
        used[qy1 * QW + qx0] = 1;
        used[qy1 * QW + qx1] = 1;
      }
    }
    const y = v.height + 0.02;
    for (let qy = 0; qy < QH; qy++) {
      for (let qx = 0; qx < QW; qx++) {
        if (!used[qy * QW + qx]) continue;
        const x0 = v.minX + qx * n * v.res;
        const x1 = v.minX + Math.min((qx + 1) * n, v.W) * v.res;
        const z0 = v.minZ + qy * n * v.res;
        const z1 = v.minZ + Math.min((qy + 1) * n, v.H) * v.res;
        const base = pos.length / 3;
        for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) {
          pos.push(x, y, z);
          uv.push((ox + (x - v.minX) / v.res) / AW, ((z - v.minZ) / v.res) / AH);
        }
        // CCW seen from above (+Y): (x0,z0) → (x0,z1) → (x1,z1)
        idx.push(base, base + 3, base + 2, base, base + 2, base + 1);
      }
    }
    ox += v.W;
  }
  const tex = new THREE.DataTexture(atlas, AW, AH, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uField: { value: tex },
      // sRGB-space multiplier at the pavement edge: pale imagery (≈ 200,200,195) → dry grass (≈ 180,172,150)
      uTint: { value: new THREE.Vector3(0.9, 0.86, 0.77) },
      uStrength: { value: 1 },
      uDepthBias: { value: 0.0006 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthWrite: false,
    depthTest: true,
    transparent: false,
    toneMapped: false,
    fog: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'airport-verges';
  // after the terrain (−20/−19) and water (−10), before city roads (−1) and the pavement (0)
  mesh.renderOrder = -2;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return {
    mesh,
    stats: { quads: idx.length / 6, texels: AW * AH },
    dispose() {
      g.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

/** Convenience: fields → overlay (≈ 50–100 ms of CPU per airfield; index.js spreads it over frames). */
export function createVerge(fields, opts) {
  return createVergeMesh(fields.map((f) => buildVergeField(f)), opts);
}
