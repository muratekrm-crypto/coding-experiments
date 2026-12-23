// Test view: ?x=&y=&z=&yaw=&pitch=&fov=&hour=&q=
import { Engine, THREE, U } from './engine.js';
const p = new URLSearchParams(location.search), n = (k, d) => p.has(k) ? +p.get(k) : d;
window.addEventListener('error', e => { console.error('ERR', e.message, e.filename, e.lineno); }); window.addEventListener('unhandledrejection', e => { console.error('REJ', e.reason?.stack || e.reason); });
const e = new Engine(document.getElementById('view'), p.get('q') || 'low'); window.E = e; window.U = U; window.THREE = THREE;
if (p.has('scale')) { e.q.scale = n('scale', 1); e.can.most = 1000; }
await e.load((f, l) => console.log('load', f.toFixed(2), l));
if (!p.has('bare')) { const { buildWorld } = await import('./world/world.js'); await buildWorld(e, l => console.log('world', l)); }
window.view = (x, y, z, yaw, pitch, fov = 60, hour = 10, day = 172) => { e.pos.set(x, y, z); e.quat.setFromEuler(new THREE.Euler(pitch * Math.PI / 180, -yaw * Math.PI / 180, 0, 'YXZ')); e.fov = fov; e.setTime(hour, day); e.pipe.snap = 3; };
view(n('x', -7500), n('y', 350), n('z', -5200), n('yaw', 85), n('pitch', -6), n('fov', 60), n('hour', 10), n('day', 172));
window.settle = async (max = 60) => { e.warm = true; const t = performance.now(); for (let i = 0; i < max; i++) { e.clip.update(e.pos.x, e.pos.z); e.clip.flush(40); e.streamCity(); for (const s of e.systems) s.stream?.(e.pos, e); if (!e.busy()) break; await new Promise(r => setTimeout(r, 120)); } return [e.busy(), Math.round(performance.now() - t)]; };
window.shot = (k = 2, dt = 0.05) => { const t = performance.now(); for (let i = 0; i < k; i++) e.frame(dt); const b = new Uint8Array(4); e.gl.readPixels(0, 0, 1, 1, e.gl.RGBA, e.gl.UNSIGNED_BYTE, b); return Math.round(performance.now() - t); };
window.ready = true;
const hf = h => { const s = h & 0x8000 ? -1 : 1, x = h >> 10 & 31, f = h & 1023; return x === 0 ? s * f * 5.96e-8 : x === 31 ? (f ? NaN : Infinity) : s * (1 + f / 1024) * 2 ** (x - 15); };
window.probe = (t, x = 0.5, y = 0.5) => { const b = t.texture.type === THREE.FloatType ? new Float32Array(4) : t.texture.type === THREE.HalfFloatType ? new Uint16Array(4) : new Uint8Array(4); e.renderer.readRenderTargetPixels(t, Math.floor(x * t.width), Math.floor(y * t.height), 1, 1, b); return Array.from(b).map(v => t.texture.type === THREE.HalfFloatType ? +hf(v).toFixed(4) : v); };
window.dbg = () => ({ main: probe(e.pipe.main), top: probe(e.pipe.main, 0.5, 0.95), comp: probe(e.pipe.comp), lum: probe(e.pipe.lum), exp: probe(e.pipe.exp[e.pipe.ei]), mip: probe(e.pipe.mip[0]), sky: probe(e.atmo.view, 0.5, 0.2), sun: U.uSunCol.value.toArray(), dir: U.uSunDir.value.toArray(), sh0: U.uSH.value[0].toArray(), err: e.gl.getError() });
