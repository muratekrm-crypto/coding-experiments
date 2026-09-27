// STUB — to be implemented by: Agent C1 (atmosphere, lighting, post-processing)
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';

export async function create(engine) {
  engine.scene.background = new THREE.Color(0x87a8d0);
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x445544, 1.2);
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(3000, 5000, 2000);
  engine.scene.add(hemi, sun);
  let tod = 17.25;
  return {
    name: 'sky', order: ORDER.ENV,
    setTimeOfDay(h) { tod = h; engine.env.timeOfDay = h; },
    getTimeOfDay() { return tod; },
  };
}
