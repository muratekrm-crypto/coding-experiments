// Materials for the aircraft models + a small fallback environment map (used only if the env
// system has not provided scene.environment, so metal/glass never renders pitch black).
import * as THREE from 'three';

/**
 * @param {{map, ormMap, emissiveMap}} tex atlas textures
 * @param {{glassColor?:number, glassOpacity?:number}} opts
 */
export function createMaterials(tex, { glassColor = 0x0d1a26, glassOpacity = 0.42 } = {}) {
  const ext = new THREE.MeshStandardMaterial({
    map: tex.map,
    roughnessMap: tex.ormMap,
    metalnessMap: tex.ormMap,
    emissiveMap: tex.emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.9,
    vertexColors: true,
    roughness: 1,
    metalness: 1,
  });
  ext.name = 'aircraft-ext';
  const glass = new THREE.MeshStandardMaterial({
    color: glassColor,
    roughness: 0.04,
    metalness: 0.35,
    transparent: true,
    opacity: glassOpacity,
    depthWrite: false,
    envMapIntensity: 1.6,
  });
  glass.name = 'aircraft-glass';
  // interior: same atlas, never receives the (exterior-shell) shadow
  const int = ext.clone();
  int.name = 'aircraft-int';
  int.emissiveIntensity = 1.0;
  return { ext, glass, int };
}

let fallbackEnv = null;
/** Procedural sky/ground gradient PMREM, created once and shared. */
export function getFallbackEnv(renderer) {
  if (fallbackEnv) return fallbackEnv;
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const cols = [];
  const P = geo.attributes.position;
  const top = new THREE.Color(0x3d78c2);
  const hor = new THREE.Color(0xd9e6f2);
  const gnd = new THREE.Color(0x4a4a44);
  const c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i) / 10;
    if (y >= 0) c.copy(hor).lerp(top, Math.pow(y, 0.6));
    else c.copy(hor).lerp(gnd, Math.min(1, -y * 4));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const sky = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  scene.add(sky);
  // a bright "sun" blob so glossy paint gets a specular glint
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 7.5, 7) }));
  sun.position.set(4, 7, 3);
  scene.add(sun);
  const pm = new THREE.PMREMGenerator(renderer);
  fallbackEnv = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  geo.dispose();
  sky.material.dispose();
  sun.geometry.dispose();
  sun.material.dispose();
  return fallbackEnv;
}
