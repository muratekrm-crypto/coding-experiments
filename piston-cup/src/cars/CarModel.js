import * as THREE from 'three';
import { buildBody, ATLAS } from './bodyGeometry.js';
import { WHEEL } from './archetypes.js';

function debugAtlas(lay) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#888'; g.fillRect(0, 0, 2048, 1024);
  const reg = [['left', '#c33'], ['right', '#33c'], ['top', '#3a3']];
  for (const [k, col] of reg) { g.fillStyle = col; g.fillRect(0, ATLAS[k].y0 * 1024, 2048, (ATLAS[k].y1 - ATLAS[k].y0) * 1024); }
  g.fillStyle = '#cc3'; g.fillRect(0, ATLAS.ends.y0 * 1024, 1024, 140); g.fillStyle = '#3cc'; g.fillRect(1024, ATLAS.ends.y0 * 1024, 1024, 140);
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1;
  for (let x = 0; x < 2048; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  for (let y = 0; y < 1024; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(2048, y); g.stroke(); }
  g.fillStyle = '#fff'; g.font = 'bold 60px sans-serif';
  for (const side of ['left', 'right']) {
    for (const z of [-1.5, 0, 1.5]) { const x = lay.sideX(z, side) * 2048, y = lay.sideY(0.3, side) * 1024; g.fillText(side.toUpperCase() + ' ' + z, x - 100, y); }
  }
  g.save(); g.translate(lay.topX(1.8) * 2048, lay.topY(0) * 1024); g.rotate(-Math.PI / 2); g.fillText('HOOD', -80, 20); g.restore();
  g.save(); g.translate(lay.topX(-0.5) * 2048, lay.topY(0) * 1024); g.rotate(Math.PI / 2); g.fillText('ROOF', -80, 20); g.restore();
  g.fillText('FRONT', lay.endX(-0.2, 'front') * 2048, lay.endY(0.4) * 1024);
  g.fillText('REAR', lay.endX(0.2, 'rear') * 2048, lay.endY(0.4) * 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function createCarModel(racer, opts = {}) {
  const root = new THREE.Group();
  const body = buildBody(racer.archetype, 'hi');
  const map = debugAtlas(body.layout);
  const mats = [
    new THREE.MeshPhysicalMaterial({ map, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 }),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 }),
    new THREE.MeshPhysicalMaterial({ color: 0x223344, roughness: 0.1, clearcoat: 1 }),
  ];
  const mesh = new THREE.Mesh(body.geometry, mats);
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  const tg = new THREE.CylinderGeometry(WHEEL.r, WHEEL.r, WHEEL.w, 32); tg.rotateZ(Math.PI / 2);
  const tm = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 });
  for (const [x, z] of [[WHEEL.xF, WHEEL.zF], [-WHEEL.xF, WHEEL.zF], [WHEEL.xR, WHEEL.zR], [-WHEEL.xR, WHEEL.zR]]) {
    const w = new THREE.Mesh(tg, tm); w.position.set(x, WHEEL.r, z); w.castShadow = true; root.add(w);
  }
  return { object3d: root, update() {}, setQuality() {}, setLOD() {}, dispose() {}, _body: body };
}
export function carModelStats(m) { return { tris: m._body.geometry.index.count / 3 }; }
