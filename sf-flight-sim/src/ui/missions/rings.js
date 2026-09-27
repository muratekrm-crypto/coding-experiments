// 3D checkpoint rings: glowing additive tori (core + soft halo, instanced) plus a 1-px line loop per
// ring so distant rings never vanish below a pixel. 3 draw calls for any number of rings.
// Next ring = International-Orange-hot and pulsing; the one after = cyan; later ones dim; passed
// rings flash green and expand away. Unlit, fog-free (always readable, even inside Karl the Fog).

const MAX = 24;
const SEG = 72;

export function createRingMeshes(ctx) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'ui-mission-rings';
  group.visible = false;
  ctx.scene.add(group);

  const matOpts = {
    color: 0xffffff,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  };
  const cores = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.065, 12, 96), new THREE.MeshBasicMaterial(matOpts), MAX);
  const halos = new THREE.InstancedMesh(
    new THREE.TorusGeometry(1, 0.2, 8, 64),
    new THREE.MeshBasicMaterial({ ...matOpts, opacity: 0.32 }),
    MAX,
  );
  for (const m of [cores, halos]) {
    m.frustumCulled = false;
    m.count = 0;
    m.renderOrder = 10;
    m.setColorAt(0, new THREE.Color(0));
    group.add(m);
  }
  const linePos = new Float32Array(MAX * SEG * 2 * 3);
  const lineCol = new Float32Array(MAX * SEG * 2 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  lineGeo.setAttribute('color', new THREE.BufferAttribute(lineCol, 3));
  lineGeo.setDrawRange(0, 0);
  const lines = new THREE.LineSegments(
    lineGeo,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
  );
  lines.frustumCulled = false;
  lines.renderOrder = 10;
  group.add(lines);

  const obj = new THREE.Object3D();
  const col = new THREE.Color();
  const C_NEXT = new THREE.Color(0xff6a3d);
  const C_NEXT_HALO = new THREE.Color(0xff3b1f);
  const C_UP = new THREE.Color(0x5fd3ff);
  const C_PASS = new THREE.Color(0x3ee08b);
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  let rings = [];
  let passedAt = [];
  let current = 0;
  let clock = 0;

  function writeLoop(i, r) {
    // orthonormal basis of the ring plane
    let ux = -r.nz;
    let uy = 0;
    let uz = r.nx;
    let L = Math.hypot(ux, uy, uz);
    if (L < 1e-6) {
      ux = 1;
      uz = 0;
      L = 1;
    }
    ux /= L;
    uz /= L;
    // v = n × u
    const vx = r.ny * uz - r.nz * uy;
    const vy = r.nz * ux - r.nx * uz;
    const vz = r.nx * uy - r.ny * ux;
    let o = i * SEG * 6;
    for (let k = 0; k < SEG; k++) {
      for (const kk of [k, k + 1]) {
        const a = (kk / SEG) * Math.PI * 2;
        const c = Math.cos(a) * r.radius;
        const s = Math.sin(a) * r.radius;
        linePos[o++] = r.x + ux * c + vx * s;
        linePos[o++] = r.y + uy * c + vy * s;
        linePos[o++] = r.z + uz * c + vz * s;
      }
    }
  }

  function setLoopColor(i, c, k) {
    let o = i * SEG * 6;
    for (let v = 0; v < SEG * 2; v++) {
      lineCol[o++] = c.r * k;
      lineCol[o++] = c.g * k;
      lineCol[o++] = c.b * k;
    }
  }

  let linesDirty = true;

  function paint() {
    const n = Math.min(rings.length, MAX);
    const writeLines = linesDirty;
    linesDirty = false;
    const pulse = reduceMotion ? 1 : 1 + 0.05 * Math.sin(clock * 5.5);
    for (let i = 0; i < n; i++) {
      const r = rings[i];
      obj.position.set(r.x, r.y, r.z);
      obj.lookAt(r.x + r.nx, r.y + r.ny, r.z + r.nz);
      let scale = r.radius;
      let haloK = 0;
      let lineK = 0;
      if (i < current) {
        const t = Math.min(1, (clock - (passedAt[i] ?? -9)) / 0.7);
        scale = t >= 1 ? 0 : r.radius * (1 + 0.6 * t);
        col.copy(C_PASS).multiplyScalar(1 - t);
        haloK = 0.6 * (1 - t);
      } else if (i === current) {
        scale = r.radius * pulse;
        col.copy(C_NEXT);
        haloK = 1;
        lineK = 1;
      } else if (i === current + 1) {
        col.copy(C_UP).multiplyScalar(0.75);
        haloK = 0.35;
        lineK = 0.55;
      } else {
        col.copy(C_UP).multiplyScalar(0.38);
        lineK = 0.3;
      }
      obj.scale.setScalar(Math.max(scale, 1e-4));
      obj.updateMatrix();
      cores.setMatrixAt(i, obj.matrix);
      cores.setColorAt(i, col);
      if (i === current) col.copy(C_NEXT_HALO);
      col.multiplyScalar(haloK);
      halos.setMatrixAt(i, obj.matrix);
      halos.setColorAt(i, col);
      if (writeLines) setLoopColor(i, i === current ? C_NEXT : C_UP, lineK);
    }
    cores.count = n;
    halos.count = n;
    cores.instanceMatrix.needsUpdate = true;
    halos.instanceMatrix.needsUpdate = true;
    if (cores.instanceColor) cores.instanceColor.needsUpdate = true;
    if (halos.instanceColor) halos.instanceColor.needsUpdate = true;
    if (writeLines) lineGeo.attributes.color.needsUpdate = true;
  }

  return {
    group,
    /** Replaces the course. */
    set(list) {
      rings = list.slice(0, MAX);
      passedAt = [];
      current = 0;
      rings.forEach((r, i) => writeLoop(i, r));
      lineGeo.setDrawRange(0, rings.length * SEG * 2);
      lineGeo.attributes.position.needsUpdate = true;
      group.visible = rings.length > 0;
      linesDirty = true;
      paint();
    },
    /** Marks rings before `index` as passed (animates the newly passed one). */
    setCurrent(index) {
      for (let i = current; i < index; i++) passedAt[i] = clock;
      current = index;
      linesDirty = true;
      paint();
    },
    clear() {
      rings = [];
      group.visible = false;
      cores.count = 0;
      halos.count = 0;
      lineGeo.setDrawRange(0, 0);
    },
    update(dt) {
      if (!group.visible) return;
      clock += dt > 0 ? dt : 1 / 60;
      paint();
    },
    dispose() {
      ctx.scene.remove(group);
      cores.geometry.dispose();
      cores.material.dispose();
      halos.geometry.dispose();
      halos.material.dispose();
      lineGeo.dispose();
      lines.material.dispose();
    },
  };
}
