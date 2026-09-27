// Control tower, windsocks and parked airliners — Agent F.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function tintGeo(geo, color) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set(color, i * 3);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  geo.deleteAttribute('uv2');
  return geo;
}

/** SFO's 2016 tapered "torch" tower: a smooth Lathe shaft + a glass observation cab. */
function buildTower(pos, height) {
  const group = new THREE.Group();
  const h = Math.max(30, height || 67);
  const profile = [[4.7, 0], [4.0, h * 0.10], [3.35, h * 0.30], [2.85, h * 0.50], [2.5, h * 0.68], [2.25, h * 0.82], [2.1, h * 0.90]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(profile, 24), new THREE.MeshStandardMaterial({ color: 0xd9dce0, roughness: 0.55, metalness: 0.1 }));
  shaft.castShadow = true; shaft.receiveShadow = true;
  group.add(shaft);
  const cabH = h * 0.11, cabR = 5.8;
  const cabMat = new THREE.MeshPhysicalMaterial({ color: 0x16222c, roughness: 0.15, metalness: 0.3, emissive: 0x8fb8ff, emissiveIntensity: 0 });
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(cabR, cabR * 0.9, cabH, 24), cabMat);
  cab.position.y = h * 0.90 + cabH / 2;
  cab.castShadow = true;
  group.add(cab);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(cabR * 0.55, cabR * 0.98, h * 0.018, 24), new THREE.MeshStandardMaterial({ color: 0xaab0b6, roughness: 0.5, metalness: 0.25 }));
  roof.position.y = h * 0.90 + cabH + h * 0.009;
  group.add(roof);
  const mastTopY = roof.position.y + h * 0.018 / 2 + h * 0.05;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, h * 0.06, 6), new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6 }));
  mast.position.y = roof.position.y + h * 0.009 + h * 0.03;
  group.add(mast);
  group.position.set(pos.x, pos.y, pos.z);
  return { group, topPos: { x: pos.x, y: pos.y + mastTopY, z: pos.z }, cabMat };
}

function buildWindsock(pos) {
  const group = new THREE.Group();
  const poleH = 9;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, poleH, 8), new THREE.MeshStandardMaterial({ color: 0xb9bdc2, roughness: 0.5, metalness: 0.4 }));
  pole.position.y = poleH / 2; pole.castShadow = true;
  group.add(pole);
  const sockLen = 3.2;
  const sockGeo = new THREE.CylinderGeometry(0.5, 0.08, sockLen, 10, 3, true);
  sockGeo.translate(0, -sockLen / 2, 0);
  sockGeo.rotateZ(-Math.PI / 2); // mount end -> local origin, tip extends toward local -X
  const sock = new THREE.Mesh(sockGeo, new THREE.MeshStandardMaterial({ color: 0xe8622a, roughness: 0.85, side: THREE.DoubleSide, emissive: 0x2a0f04, emissiveIntensity: 0 }));
  const pivot = new THREE.Object3D();
  pivot.position.y = poleH;
  pivot.add(sock);
  group.add(pivot);
  group.position.set(pos.x, pos.y, pos.z);
  return { group, pivot, mat: sock.material };
}

const LIVERIES = [
  { body: [0.88, 0.90, 0.93], accent: [0.10, 0.28, 0.62] },
  { body: [0.92, 0.90, 0.87], accent: [0.62, 0.10, 0.12] },
];
const ENGINE_COLOR = [0.12, 0.12, 0.13];

function buildAirlinerGeometry(livery) {
  const bodyLen = 30, bodyR = 1.95;
  const parts = [];
  const fuselage = new THREE.CapsuleGeometry(bodyR, bodyLen - 2 * bodyR, 4, 10);
  fuselage.rotateZ(Math.PI / 2);
  parts.push(tintGeo(fuselage, livery.body));
  const fin = new THREE.BoxGeometry(2.6, 5.4, 0.32);
  fin.translate(-bodyLen * 0.40, bodyR * 0.95 + 2.7, 0);
  parts.push(tintGeo(fin, livery.accent));
  const stab = new THREE.BoxGeometry(1.5, 0.16, 7.2);
  stab.translate(-bodyLen * 0.44, bodyR * 0.15, 0);
  parts.push(tintGeo(stab, livery.body));
  const wing = new THREE.BoxGeometry(4.6, 0.22, 15.8);
  wing.translate(-bodyLen * 0.03, -bodyR * 0.35, 0);
  parts.push(tintGeo(wing, livery.body));
  for (const side of [-1, 1]) {
    const eng = new THREE.CylinderGeometry(0.85, 0.95, 3.4, 10);
    eng.rotateZ(Math.PI / 2);
    eng.translate(-bodyLen * 0.03 + 1.6, -bodyR * 1.15, side * 6.4);
    parts.push(tintGeo(eng, ENGINE_COLOR));
  }
  const geo = mergeGeometries(parts, false);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * data: engine.data.airport. lb: a lights.createLightBuilder() instance (beacon + obstruction
 * light are added to it so everything airfield-related ends up in one instanced draw call).
 */
export function buildStructures(engine, data, lb, fallbackElev) {
  const group = new THREE.Group();
  group.name = 'airport-structures';
  const groundY = (x, z) => { try { return engine.world.getGround(x, z).height; } catch { return fallbackElev; } };

  let beaconWhiteIdx = -1, beaconGreenIdx = -1, cabMat = null;
  const tower = data.tower;
  const towerPos = tower ? { x: tower.x, y: tower.y ?? groundY(tower.x, tower.z), z: tower.z } : null;
  if (towerPos) {
    const t = buildTower(towerPos, tower.height);
    group.add(t.group);
    cabMat = t.cabMat;
    beaconWhiteIdx = lb.add(t.topPos, { size: 0.7, colorA: [1, 1, 1], intensity: 8, dayFloor: 0.08, grow: 0.001 });
    beaconGreenIdx = lb.add(t.topPos, { size: 0.7, colorA: [0.15, 1, 0.35], intensity: 8, dayFloor: 0.08, grow: 0.001 });
  }

  const windsocks = [];
  for (const w of (data.windsocks || [])) {
    const wi = buildWindsock({ x: w.x, y: groundY(w.x, w.z), z: w.z });
    group.add(wi.group);
    windsocks.push(wi);
  }

  // Parked airliners at a sampling of gates.
  const gates = data.gates || [];
  const maxPlanes = 14;
  const step = Math.max(1, Math.ceil(gates.length / maxPlanes));
  const picked = gates.filter((_, i) => i % step === 0).slice(0, maxPlanes);
  const byLivery = LIVERIES.map(() => []);
  picked.forEach((g, i) => byLivery[i % LIVERIES.length].push(g));
  const fwd = new THREE.Vector3(1, 0, 0);
  const q = new THREE.Quaternion(); const m = new THREE.Matrix4(); const s = new THREE.Vector3(1, 1, 1);
  byLivery.forEach((list, li) => {
    if (!list.length) return;
    const geo = buildAirlinerGeometry(LIVERIES[li]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 });
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.name = `airport-airliner-${li}`;
    list.forEach((g, i) => {
      const hdg = (g.heading || 0) * Math.PI / 180;
      const dir = new THREE.Vector3(Math.sin(hdg), 0, -Math.cos(hdg));
      q.setFromUnitVectors(fwd, dir);
      m.compose(new THREE.Vector3(g.x, groundY(g.x, g.z), g.z), q, s);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  });

  const wind = new THREE.Vector3(); const down = new THREE.Vector3(0, -1, 0); const dir3 = new THREE.Vector3(); const tmpFwd = new THREE.Vector3(-1, 0, 0);
  function update(dt, t) {
    if (cabMat) cabMat.emissiveIntensity = (engine.env?.nightFactor || 0) * 0.9;
    wind.copy(engine.env?.wind || wind);
    const speed = wind.length();
    const strength = THREE.MathUtils.clamp(speed / 7.7, 0, 1);
    const flutter = Math.sin(t * 9.0) * 0.05 * strength;
    for (const w of windsocks) {
      if (speed > 0.05) dir3.copy(wind).normalize(); else dir3.set(1, 0, 0);
      dir3.multiplyScalar(0.25 + 0.75 * strength).addScaledVector(down, 1 - 0.35 * strength).normalize();
      w.pivot.quaternion.setFromUnitVectors(tmpFwd, dir3);
      w.pivot.rotateZ(flutter);
    }
  }
  return { group, update, beaconWhiteIdx, beaconGreenIdx };
}
