// STUB — to be implemented by: Agent B (terrain & water)
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';

export async function create(engine) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x55664a }));
  engine.scene.add(plane);
  engine.world.setTerrain({ getHeight: () => 4, getNormal: (x, z, o) => o.set(0, 1, 0), isWater: () => false });
  return { name: 'terrain', order: ORDER.WORLD };
}
