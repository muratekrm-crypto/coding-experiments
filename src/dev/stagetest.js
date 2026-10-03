import * as THREE from 'three';
import { createStage } from '../render/stage.js';
import { getTrack } from '../sim/track.js';

const q = new URLSearchParams(location.search);
const stage = createStage({ canvas: document.getElementById('view'), width: innerWidth, height: innerHeight, shot: true, preset: q.get('preset') || 'afternoon', dpr: 1 });
const { scene, camera, THREE: T } = stage;
document.getElementById('boot')?.remove();

// ground + sphere + a glossy red "car" block, to check lighting/shadows/IBL
const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: '#3b3b3e', roughness: 0.9 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const paint = new T.MeshPhysicalMaterial({ color: '#d6202b', metalness: 0.4, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03 });
const body = new T.Mesh(new T.CapsuleGeometry(0.9, 3.2, 12, 32).rotateZ(Math.PI / 2), paint);
body.position.set(0, 0.85, 0); body.scale.set(1, 0.7, 1); body.castShadow = true; scene.add(body);
const chrome = new T.Mesh(new T.SphereGeometry(0.7, 48, 24), new T.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.05 }));
chrome.position.set(4, 0.7, 1); chrome.castShadow = true; scene.add(chrome);

// verify the track module runs in the browser too
const tr = getTrack();
document.title = `track ${tr.length.toFixed(0)} m`;

camera.position.set(-5, 2.0, 7); camera.lookAt(1, 0.8, 0);
stage.followShadow(new T.Vector3(0, 0, 0), 30);
stage.render();
window.__ready = true;
console.log('[test] stage ok; track length', tr.length.toFixed(1), 'renderer', stage.renderer.capabilities.isWebGL2);
