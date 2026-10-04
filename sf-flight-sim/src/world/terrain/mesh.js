// CDLOD terrain renderer: two instanced grid meshes (full N×N nodes + (N/2)² half-density quadrants)
// = 2 draw calls for the whole terrain out to the horizon. Node selection runs in the full mesh's
// onBeforeRender, i.e. with the camera of THIS render (after the camera system moved it), and the
// node list goes to the GPU through a float data texture (textures upload at bind time, after
// onBeforeRender; instance attributes would lag a frame).
import * as THREE from 'three';
import { createLodSelector, LOD_DEFAULTS } from './cdlod.js';
import { nodeBounds } from './prep.js';
import { NODE_TEX_W } from './shaders.js';
import { createTerrainMaterial } from './material.js';

/** Per-quality LOD settings (finest vertex spacing = leafSize / gridN = 4 m). */
export const LOD_QUALITY = Object.freeze({
  low: { gridN: 32, leafSize: 128, rangeFactor: 2.5, detail: 0.8 },
  medium: { gridN: 32, leafSize: 128, rangeFactor: 3.2, detail: 1 },
  high: { gridN: 32, leafSize: 128, rangeFactor: 4.2, detail: 1 },
});

/** Unit grid (x, z in 0..1) of m×m quads, one triangle diagonal orientation (matches the morph). */
function gridGeometry(m) {
  const g = new THREE.InstancedBufferGeometry();
  const pos = new Float32Array((m + 1) * (m + 1) * 3);
  for (let j = 0, o = 0; j <= m; j++) {
    for (let i = 0; i <= m; i++, o += 3) {
      pos[o] = i / m;
      pos[o + 2] = j / m;
    }
  }
  const idx = new Uint16Array(m * m * 6);
  for (let j = 0, o = 0; j < m; j++) {
    for (let i = 0; i < m; i++, o += 6) {
      const a = j * (m + 1) + i;
      const b = a + m + 1; // (i, j + 1)
      idx[o] = a;
      idx[o + 1] = b;
      idx[o + 2] = a + 1;
      idx[o + 3] = a + 1;
      idx[o + 4] = b;
      idx[o + 5] = b + 1;
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.instanceCount = 0;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7); // culling is ours
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e7, -1e4, -1e7), new THREE.Vector3(1e7, 1e4, 1e7));
  return g;
}

/**
 * @param {{uniforms:object, nGrids:number, pyramids:object, quality?:string, maxNodes?:number}} o
 */
export function createTerrainRenderer(o) {
  const maxNodes = o.maxNodes ?? 3072;
  const rows = Math.ceil((maxNodes * 2) / NODE_TEX_W);
  const nodeData = new Float32Array(NODE_TEX_W * rows * 4);
  const nodeTexture = o.uniforms.tNodes.value ?? new THREE.DataTexture(nodeData, NODE_TEX_W, rows, THREE.RGBAFormat, THREE.FloatType);
  nodeTexture.image.data = nodeData;
  nodeTexture.image.width = NODE_TEX_W;
  nodeTexture.image.height = rows;
  nodeTexture.minFilter = nodeTexture.magFilter = THREE.NearestFilter;
  nodeTexture.generateMipmaps = false;
  nodeTexture.needsUpdate = true;
  o.uniforms.tNodes.value = nodeTexture;

  const group = new THREE.Group();
  group.name = 'terrain';
  group.matrixAutoUpdate = false;

  let selector = null;
  let cfg = null;
  let fullMesh = null;
  let halfMesh = null;
  const matFull = createTerrainMaterial(o.uniforms, o.nGrids, 0);
  const matHalf = createTerrainMaterial(o.uniforms, o.nGrids, 0);

  const frustum = new THREE.Frustum();
  const projScreen = new THREE.Matrix4();
  const camPos = new THREE.Vector3();
  const lastKey = new Float64Array(17);
  const stats = { nodes: 0, full: 0, half: 0, triangles: 0, selectMs: 0, visited: 0, overflow: 0, selections: 0 };
  let frozen = false; // debug: keep the current selection (fly around it to inspect LOD/cracks)

  function build(quality) {
    cfg = { ...LOD_QUALITY[quality] ?? LOD_QUALITY.high };
    selector = createLodSelector({
      ...LOD_DEFAULTS,
      gridN: cfg.gridN,
      leafSize: cfg.leafSize,
      rangeFactor: cfg.rangeFactor,
      maxNodes,
      bounds: (x, z, s, out) => nodeBounds(o.pyramids, x, z, s, out),
    });
    for (const m of [fullMesh, halfMesh]) {
      if (!m) continue;
      group.remove(m);
      m.geometry.dispose();
    }
    fullMesh = new THREE.Mesh(gridGeometry(cfg.gridN), matFull);
    halfMesh = new THREE.Mesh(gridGeometry(cfg.gridN / 2), matHalf);
    for (const [m, order, name] of [
      [fullMesh, -20, 'terrain-full'],
      [halfMesh, -19, 'terrain-half'],
    ]) {
      m.name = name;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.receiveShadow = true;
      m.castShadow = false;
      m.renderOrder = order; // full first: its onBeforeRender selects for both
      group.add(m);
    }
    fullMesh.onBeforeRender = (renderer, scene, camera) => select(camera);
    o.uniforms.uDetail.value = cfg.detail;
    lastKey.fill(NaN);
  }

  function select(camera) {
    if (!camera || camera.isOrthographicCamera || frozen) return; // shadow passes reuse the last list
    // skip if this camera has not changed since the last selection (several passes per frame)
    const e = camera.matrixWorld.elements;
    const p = camera.projectionMatrix.elements;
    let same = true;
    for (let i = 0; i < 16; i++) {
      if (lastKey[i] !== e[i]) same = false;
      lastKey[i] = e[i];
    }
    if (lastKey[16] !== p[0] + p[5] * 7 + p[10] * 13) same = false;
    lastKey[16] = p[0] + p[5] * 7 + p[10] * 13;
    if (same) return;
    const t0 = performance.now();
    camPos.setFromMatrixPosition(camera.matrixWorld);
    projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreen, THREE.WebGLCoordinateSystem, camera.reversedDepth);
    const n = selector.select(camPos.x, camPos.y, camPos.z, frustum.planes);
    const src = selector.nodes;
    let nf = 0;
    let nh = 0;
    const nFull = n - selector.halfCount;
    for (let i = 0; i < n; i++) {
      const s = i * 8;
      const slot = src[s + 7] ? nFull + nh++ : nf++;
      const d = slot * 8;
      nodeData[d] = src[s];
      nodeData[d + 1] = src[s + 1];
      nodeData[d + 2] = src[s + 2];
      nodeData[d + 3] = src[s + 3];
      nodeData[d + 4] = src[s + 4];
      nodeData[d + 5] = src[s + 5];
      nodeData[d + 6] = src[s + 6];
      nodeData[d + 7] = 0;
    }
    nodeTexture.needsUpdate = true;
    fullMesh.geometry.instanceCount = nf;
    halfMesh.geometry.instanceCount = nh;
    matHalf.userData.nodeOffset.value = nf;
    o.uniforms.uSelCam.value.copy(camPos);
    const N = cfg.gridN;
    stats.nodes = n;
    stats.full = nf;
    stats.half = nh;
    stats.triangles = nf * N * N * 2 + (nh * N * N) / 2;
    stats.visited = selector.visited;
    stats.overflow = selector.overflow;
    stats.selectMs = performance.now() - t0;
    stats.selections++;
  }

  build(o.quality ?? 'high');

  return {
    group,
    stats,
    get config() {
      return cfg;
    },
    materials: [matFull, matHalf],
    setQuality(q) {
      build(q);
    },
    /** debug: freeze the node selection */
    freeze(on = true) {
      frozen = on;
    },
    /** Runs a selection for a camera immediately (tests / tools). */
    select,
    dispose() {
      for (const m of [fullMesh, halfMesh]) m?.geometry.dispose();
      matFull.dispose();
      matHalf.dispose();
      nodeTexture.dispose();
      group.removeFromParent();
    },
  };
}
