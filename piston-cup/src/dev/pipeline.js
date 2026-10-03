import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Pipeline } from '../render/Pipeline.js';

const q = new URLSearchParams(location.search).get('q') || 'ultra';
const P = new URLSearchParams(location.search);
const p = new Pipeline(document.getElementById('v'), { quality: q, exposure: Number(P.get('exp') || 0.9) });
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(65, 16 / 9, 0.3, 6000);
const sky = new Sky(); sky.scale.setScalar(4500); scene.add(sky);
const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 32), THREE.MathUtils.degToRad(140));
sky.material.uniforms.sunPosition.value.copy(sun);
sky.material.uniforms.turbidity.value = 4; sky.material.uniforms.rayleigh.value = 1.6;
const light = new THREE.DirectionalLight(0xfff0d8, 3.2); light.position.copy(sun).multiplyScalar(200); light.castShadow = true;
light.shadow.mapSize.set(2048, 2048); Object.assign(light.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 500 });
scene.add(light); scene.add(new THREE.HemisphereLight(0x9ec8ff, 0x4a3b2a, 0.7));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.9 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
for (let i = 0; i < 24; i++) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.2, 4.8), new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setHSL(i / 24, 0.8, 0.45), roughness: 0.3, metalness: 0.3, clearcoat: 1 }));
  m.position.set((i % 3 - 1) * 5, 0.7, -i * 12); m.castShadow = true; m.receiveShadow = true; scene.add(m);
}
// emissive 'spark' to test bloom
const spark = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3, 1) })); spark.position.set(2, 0.8, -12); scene.add(spark);
cam.position.set(0, 2.2, 8); cam.lookAt(0, 1, -40);
p.setScene(scene, cam);
if (P.get('nobloom') && p.bloom) p.bloom.enabled = false;
if (P.get('noao') && p.gtao) p.gtao.enabled = false;
if (P.get('nomb') && p.motionPass) p.motionPass.enabled = false;
window.__render = (n = 3, move = 0.8) => { for (let i = 0; i < n; i++) { cam.position.z -= move; p.speedBlur = 0.6; p.render(1 / 60); } };
window.__render(2, 0);
const t0 = performance.now(); window.__render(1, 1.2);
console.log('quality', q, 'size', p.size.x, p.size.y, 'frame ms', (performance.now() - t0).toFixed(0), p.renderer.info.render.calls, 'calls');
window.__ready = true;
