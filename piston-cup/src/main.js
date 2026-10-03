// Placeholder bootstrap (replaced by the integration step).
import * as THREE from 'three';
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x88aacc);
const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
const box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshNormalMaterial()); box.position.z = -3; scene.add(box);
window.__game = { ready: true, renderFrames: async (n) => { for (let i = 0; i < n; i++) { box.rotation.y += 0.3; renderer.render(scene, cam); await new Promise(requestAnimationFrame); } } };
