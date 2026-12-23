// Test helpers for the aeroplane: fly(...) poses it, look(...) puts the camera around or inside it.
import { THREE } from './engine.js';
import { PlaneModel } from './aircraft/model.js';
import { EYE } from './aircraft/plane.js';
import { Flight } from './sim/flight.js';
const tx = new THREE.TextureLoader().load('data/chart.webp', t => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; if (window.PM) window.PM.gauges.u.tChart.value = t; });
const e = window.E, w = e.world; const m = window.PM = e.add(new PlaneModel(e, w)); const f = window.F = new Flight({ ground: w.surface });
window.fly = (o = {}, st = {}) => { f.reset({ x: -7000, y: 420, z: -3200, hdg: 1.1, speed: 55, ...o }); f.update(1 / 60); Object.assign(f, st.f || {}); Object.assign(f.d, st.d || {}); m.pose(f, 1 / 60); };
window.look = (yaw, pitch, dist, hour = 10, fov = 45, up = 0.2) => { m.cockpit = false; const a = f.hdg + yaw * Math.PI / 180, p = pitch * Math.PI / 180; const d = new THREE.Vector3(Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)); e.pos.copy(m.pos).addScaledVector(d, dist); e.pos.y += up; e.quat.setFromEuler(new THREE.Euler(-p, -a + Math.PI, 0, 'YXZ')); e.fov = fov; e.setTime(hour, 172); e.pipe.snap = 3; m.pose(f, 0); };
window.pit = (yaw = 0, pitch = -8, hour = 10, fov = 62, eye = EYE) => { m.cockpit = true; m.pose(f, 0); e.pos.set(...eye).applyQuaternion(m.quat).add(m.pos); e.quat.copy(m.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * Math.PI / 180, -yaw * Math.PI / 180, 0, 'YXZ'))); e.fov = fov; e.setTime(hour, 172); e.pipe.snap = 3; };
