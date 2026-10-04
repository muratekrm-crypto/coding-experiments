// Windsocks driven by settings.wind: the orange/white sock points downwind, fills out with wind
// speed (limp below ~3 kt, horizontal at 15 kt) and flutters a little. Instanced (one draw).
import * as THREE from 'three';

const LEN = 3.7;

function sockGeometry() {
  // cone along +X from the pivot (x = 0) to the tail, 5 bands orange / white; slightly tapered
  const seg = 14;
  const bands = 5;
  const pos = [];
  const col = [];
  const idx = [];
  const ORANGE = [0.9, 0.11, 0.008];
  const WHITE = [0.92, 0.92, 0.9];
  for (let b = 0; b <= bands * 2; b++) {
    const t = b / (bands * 2);
    const r = 0.45 * (1 - t) + 0.2 * t;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(t * LEN, Math.cos(a) * r, Math.sin(a) * r);
      const band = Math.min(Math.floor(t * bands - 1e-6), bands - 1);
      const c = band % 2 === 0 ? ORANGE : WHITE;
      col.push(...c);
    }
  }
  // duplicate ring vertices at band edges are shared: colour by the segment's lower ring instead
  for (let b = 0; b < bands * 2; b++) {
    for (let i = 0; i < seg; i++) {
      const a = b * (seg + 1) + i;
      const c = a + seg + 1;
      idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * @param {{x:number,y:number,z:number}[]} socks base positions (pole foot)
 */
export function createWindsocks(socks) {
  const geo = sockGeometry();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(socks.length, 1));
  mesh.count = socks.length;
  mesh.name = 'airport-windsocks';
  mesh.castShadow = true;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YZX');
  const p = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);
  let t = 0;
  function update(dt, wind) {
    t += dt;
    const kt = Math.max(0, wind?.speedKt ?? 0);
    const from = ((wind?.fromDeg ?? 0) * Math.PI) / 180;
    // the sock points downwind: toward heading (from + 180)
    const to = from + Math.PI;
    const fill = Math.min(kt / 15, 1);
    for (let i = 0; i < socks.length; i++) {
      const k = socks[i];
      const ph = i * 1.7;
      const flutter = (0.05 + 0.08 * fill) * Math.sin(t * (3.1 + fill * 4) + ph) + 0.03 * Math.sin(t * 7.3 + ph * 2);
      // heading -> yaw about +Y: model +X must map to the downwind direction (sin h, 0, -cos h)
      const yaw = Math.PI / 2 - to + flutter * (0.3 + fill);
      const droop = -(1 - fill) * 1.25 - 0.08 + flutter * 0.25;
      e.set(0, yaw, droop);
      q.setFromEuler(e);
      s.set(0.55 + 0.45 * Math.max(fill, 0.15), 1 - 0.25 * (1 - fill), 1 - 0.25 * (1 - fill));
      p.set(k.x, k.y + 6.1, k.z);
      m4.compose(p, q, s);
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0, { speedKt: 8, fromDeg: 280 });
  mesh.computeBoundingSphere();
  // bounding sphere covers all poles (animated socks stay within 4 m)
  if (mesh.boundingSphere) mesh.boundingSphere.radius += 5;
  return {
    mesh,
    update,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
