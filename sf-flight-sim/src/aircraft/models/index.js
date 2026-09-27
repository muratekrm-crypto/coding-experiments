// STUB — to be implemented by: Agent G2 (aircraft visuals)
// Contract: see ARCHITECTURE.md §Aircraft. Must export:
//   createAircraftModel(typeId, engine) -> AircraftModel { object3d, update(state, dt), setView(mode), dispose() }
import * as THREE from 'three';

export function createAircraftModel(typeId, engine) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 0.15, 1.5), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
  wing.position.set(0, 0.8, -0.3);
  g.add(body, wing);
  return { object3d: g, update() {}, setView() {}, dispose() {} };
}
