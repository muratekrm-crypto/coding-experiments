// Real Track + World through the real post-processing Pipeline (no cars) – for tuning exposure/bloom/grade.
import * as THREE from 'three';
import { Track } from '../track/Track.js';
import { LAIS } from '../data/trackdef.js';
import { Pipeline } from '../render/Pipeline.js';
import { createWorld } from '../world/World.js';

const P = new URLSearchParams(location.search);
const q = P.get('q') || 'high';
const pipe = new Pipeline(document.getElementById('v'), { quality: q });
const track = new Track(LAIS);
const t0 = performance.now();
const world = createWorld({ renderer: pipe.renderer, track, quality: q });
console.log('world build ms', (performance.now() - t0).toFixed(0), JSON.stringify(world.info));
const cam = new THREE.PerspectiveCamera(P.get('fov') ? Number(P.get('fov')) : 68, 16 / 9, 0.25, 7000);
world.scene.add(cam);
pipe.setScene(world.scene, cam);
if (P.get('exp')) pipe.setExposure(Number(P.get('exp'))); else if (world.info.exposureHint) pipe.setExposure(world.info.exposureHint);
if (P.get('nobloom') && pipe.bloom) pipe.bloom.enabled = false;
if (P.get('bloom') && pipe.bloom) pipe.bloom.strength = Number(P.get('bloom'));
if (P.get('bt') && pipe.bloom) pipe.bloom.threshold = Number(P.get('bt'));
const shots = {
  // low behind-the-car view on the front straight, looking along the direction of travel (s increasing)
  chase: () => { const w = track.worldFromTrack(-60, -2); const f = track.worldFromTrack(60, -2); cam.position.set(w.x, w.y + 1.9, w.z); cam.lookAt(f.x, f.y + 1.2, f.z); },
  turn: () => { const s = 700; const w = track.worldFromTrack(s, -4); const f = track.worldFromTrack(s + 90, -2); cam.position.set(w.x, w.y + 1.8, w.z); cam.lookAt(f.x, f.y + 1.6, f.z); },
  aerial: () => { cam.position.set(-900, 650, 1100); cam.lookAt(0, 0, 0); cam.fov = 52; cam.updateProjectionMatrix(); },
  stands: () => { const w = track.worldFromTrack(60, 10); const f = track.worldFromTrack(60, -60); cam.position.set(w.x, w.y + 3, w.z); cam.lookAt(f.x, f.y + 20, f.z); },
  pit: () => { const w = track.worldFromTrack(-120, track.pit.nLane); const f = track.worldFromTrack(60, track.pit.nLane + 3); cam.position.set(w.x, w.y + 2.2, w.z); cam.lookAt(f.x, f.y + 1.5, f.z); },
};
(shots[P.get('shot') || 'chase'])();
const focus = new THREE.Vector3(); focus.copy(cam.position);
for (let i = 0; i < 3; i++) { world.update(1 / 60, cam, focus); pipe.render(1 / 60); }
console.log('draw calls', pipe.renderer.info.render.calls, 'tris', pipe.renderer.info.render.triangles, 'size', pipe.size.x, pipe.size.y);
window.__ready = true;
