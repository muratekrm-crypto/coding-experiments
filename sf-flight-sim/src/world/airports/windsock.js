// Windsocks: striped orange/white socks on the poles built by structures.js, pointing downwind and
// drooping in light wind (settings.wind), with a little flutter. One InstancedMesh for all.
import * as THREE from 'three';

function sockGeometry() {
  const seg = 12;
  const rings = 11;
  const len = 3.66; // 12 ft sock
  const pos = [];
  const nrm = [];
  const col = [];
  const idx = [];
  const orange = new THREE.Color(0xff5a14);
  const white = new THREE.Color(0xf2f2ee);
  for (let k = 0; k <= rings; k++) {
    const f = k / rings;
    const x = 0.25 + f * len;
    const r = 0.46 - 0.26 * f;
    const stripe = Math.min(4, Math.floor(f * 5 - 1e-6));
    const c = stripe % 2 === 0 ? orange : white;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(x, Math.cos(a) * r, Math.sin(a) * r);
      nrm.push(0.07, Math.cos(a), Math.sin(a));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let k = 0; k < rings; k++) {
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      const a = k * seg + i;
      const b = k * seg + j;
      const c = (k + 1) * seg + j;
      const d = (k + 1) * seg + i;
      idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export function createWindsocks(positions) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  mat.name = 'windsocks';
  // windsocks are floodlit at night
  const uNight = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = uNight;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNight * 0.35;');
  };
  mat.customProgramCacheKey = () => 'windsocks-v1';
  const mesh = new THREE.InstancedMesh(sockGeometry(), mat, Math.max(positions.length, 1));
  mesh.count = positions.length;
  mesh.name = 'windsocks';
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  let time = 0;
  return {
    mesh,
    /** wind: { speedKt, fromDeg }; night 0..1 */
    update(dt, wind, night = 0) {
      time += dt;
      uNight.value = night;
      const kt = wind?.speedKt ?? 0;
      const from = wind?.fromDeg ?? 0;
      // sock points downwind: direction = from + 180
      const to = ((from + 180) * Math.PI) / 180;
      const dx = Math.sin(to);
      const dz = -Math.cos(to);
      const yaw = Math.atan2(-dz, dx);
      // full extension at 15 kt, hanging nearly straight down in calm air
      const ext = Math.min(kt / 15, 1);
      positions.forEach((pos, i) => {
        const flutter = (0.06 + 0.1 * ext) * Math.sin(time * (3 + 0.7 * i) + i * 1.7);
        const droop = (1 - ext) * 1.35 + 0.04 + flutter * 0.4;
        e.set(0, yaw + flutter * 0.25, -droop, 'YXZ');
        q.setFromEuler(e);
        p.set(pos.x, pos.y, pos.z);
        m.compose(p, q, one);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
