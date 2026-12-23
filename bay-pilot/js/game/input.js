import { clamp, damp } from '../core/geo.js';
import { store } from './store.js';

// Keyboard, mouse, gamepad and touch, all reduced to one set of pilot commands.
const MAP = { KeyW: 'down', ArrowUp: 'down', KeyS: 'up', ArrowDown: 'up', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyQ: 'yawL', KeyE: 'yawR', KeyR: 'thrUp', PageUp: 'thrUp', Equal: 'thrUp', NumpadAdd: 'thrUp', KeyF: 'thrDn', PageDown: 'thrDn', Minus: 'thrDn', NumpadSubtract: 'thrDn', Space: 'brake', KeyB: 'brake' };
const PRESS = { KeyX: 'flapDn', KeyZ: 'flapUp', KeyC: 'view', KeyM: 'map', KeyH: 'hud', KeyL: 'light', KeyO: 'ap', KeyP: 'pause', Escape: 'pause', Digit1: 'v0', Digit2: 'v1', Digit3: 'v2', Digit4: 'v3', KeyT: 'labels', KeyN: 'restart', KeyY: 'mouse' };

export class Input {
  constructor(game) {
    this.g = game; this.k = new Set(); this.x = 0; this.y = 0; this.r = 0; this.thr = null; this.touch = false; this.stick = { id: null, x: 0, y: 0 }; this.pad = null; this.pb = []; this.mx = 0; this.my = 0; this.look = { id: null, x: 0, y: 0 }; this.active = 'klavye';
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT') && e.code !== 'Escape') return; const a = PRESS[e.code]; if (this.g.flying) { if (MAP[e.code]) { if (t?.tagName === 'BUTTON') t.blur(); this.k.add(MAP[e.code]); this.active = 'klavye'; e.preventDefault(); } if (a) { e.preventDefault(); if (!e.repeat) this.g.command(a); } } else if (!e.repeat && (a === 'pause' || a === 'map' && this.g.state === 'map')) { e.preventDefault(); this.g.command(a); } });
    addEventListener('keyup', e => { if (MAP[e.code]) this.k.delete(MAP[e.code]); }); addEventListener('blur', () => this.k.clear());
    const c = this.c = document.getElementById('view'); c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => { if (!this.g.flying || this.look.id !== null) return; this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { c.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } this.g.rig.held = true; });
    c.addEventListener('pointermove', e => { this.mx = e.clientX / innerWidth * 2 - 1; this.my = e.clientY / innerHeight * 2 - 1; if (e.pointerId !== this.look.id) return; const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y; this.look.x = e.clientX; this.look.y = e.clientY; this.g.rig.drag(dx, dy); });
    const up = e => { if (e.pointerId === this.look.id) { this.look.id = null; this.g.rig.held = false; } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', e => { if (this.g.flying) { e.preventDefault(); this.g.rig.wheel(e.deltaY); } }, { passive: false });
    this.bindTouch();
  }
  bindTouch() {
    const zone = document.getElementById('stick'), knob = zone.querySelector('i'), R = 54; const set = e => { const s = this.stick; let dx = (e.clientX - s.x0) / R, dy = (e.clientY - s.y0) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } s.x = dx; s.y = dy; knob.style.transform = `translate(${dx * R}px,${dy * R}px)`; };
    zone.addEventListener('pointerdown', e => { if (this.stick.id !== null) return; const b = zone.getBoundingClientRect(), s = this.stick; s.id = e.pointerId; s.x0 = clamp(e.clientX, b.left + 40, b.right - 40); s.y0 = clamp(e.clientY, b.top + 40, b.bottom - 40); zone.style.setProperty('--x', s.x0 - b.left + 'px'); zone.style.setProperty('--y', s.y0 - b.top + 'px'); zone.classList.add('on'); try { zone.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } set(e); this.active = 'dokunma'; e.preventDefault(); });
    zone.addEventListener('pointermove', e => { if (e.pointerId === this.stick.id) set(e); }); const end = e => { if (e.pointerId !== this.stick.id) return; Object.assign(this.stick, { id: null, x: 0, y: 0 }); knob.style.transform = ''; zone.classList.remove('on'); zone.style.removeProperty('--x'); zone.style.removeProperty('--y'); }; zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    const th = document.getElementById('gaz'), mv = e => { const b = th.getBoundingClientRect(); this.g.f.ctl.thr = clamp(1 - (e.clientY - b.top - 14) / (b.height - 28), 0, 1); }; let id = null; th.addEventListener('pointerdown', e => { id = e.pointerId; try { th.setPointerCapture(id); } catch { /* pointer already gone */ } mv(e); e.preventDefault(); }); th.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); const te = e => { if (e.pointerId === id) id = null; }; th.addEventListener('pointerup', te); th.addEventListener('pointercancel', te);
    const br = document.getElementById('fren'); br.addEventListener('pointerdown', e => { this.k.add('brake'); br.classList.add('on'); e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) br.addEventListener(n, () => { this.k.delete('brake'); br.classList.remove('on'); });
    this.touch = matchMedia('(pointer: coarse)').matches; addEventListener('touchstart', () => { if (!this.touch) { this.touch = true; document.body.classList.add('touch'); } }, { once: true, passive: true }); document.body.classList.toggle('touch', this.touch);
  }
  gamepad(dt) {
    let p = null; try { for (const q of navigator.getGamepads?.() || []) if (q && q.connected && q.axes.length >= 2) { p = q; break; } } catch { return null; } if (!p) return null; const dz = v => Math.abs(v) < 0.1 ? 0 : (v - Math.sign(v) * 0.1) / 0.9, b = i => p.buttons[i]?.value || 0, hit = (i, a) => { const d = p.buttons[i]?.pressed; if (d && !this.pb[i]) this.g.command(a); this.pb[i] = d; };
    hit(9, 'pause'); if (!this.g.flying) return null; hit(3, 'view'); hit(1, 'flapDn'); hit(2, 'flapUp'); hit(8, 'map'); hit(12, 'light'); hit(13, 'ap'); const o = { x: dz(p.axes[0] || 0), y: dz(p.axes[1] || 0), r: b(5) - b(4), t: b(7) - b(6), brake: b(0) }; const lx = dz(p.axes[2] || 0), ly = dz(p.axes[3] || 0); if (lx || ly) this.g.rig.drag(lx * dt * 620, ly * dt * 420); if (Math.abs(o.x) + Math.abs(o.y) + Math.abs(o.t) + Math.abs(o.r) > 0.05) this.active = 'kol'; return o;
  }
  update(dt) {
    const f = this.g.f, c = f.ctl, K = this.k, s = store.get('sens'), inv = store.get('invert') ? -1 : 1, pad = this.gamepad(dt); if (!this.g.flying) return; const has = a => K.has(a) ? 1 : 0;
    let kx = has('right') - has('left'), ky = (has('up') - has('down')) * inv, tx = kx, ty = ky; const go = (cur, t) => { const rate = t === 0 ? 5.5 : Math.sign(t) !== Math.sign(cur) && cur ? 8 : f.easy ? 3.2 : 2.6; return cur + clamp(t - cur, -rate * dt, rate * dt); };
    this.x = go(this.x, tx); this.y = go(this.y, ty); this.r = go(this.r, has('yawR') - has('yawL')); const ex = v => v * (0.45 + 0.55 * Math.abs(v)); let x = this.x, y = this.y, r = this.r;
    if (this.stick.id !== null) { x = ex(this.stick.x); y = ex(this.stick.y) * inv; } if (pad) { if (pad.x) x = ex(pad.x); if (pad.y) y = ex(pad.y) * inv; if (pad.r) r = pad.r; if (pad.t) c.thr = clamp(c.thr + pad.t * dt * 0.6, 0, 1); }
    if (store.get('mouse') && !this.touch && this.look.id === null && !kx && !ky) { const m = v => { const a = Math.max(0, Math.abs(v) - 0.05) / 0.62; return Math.sign(v) * Math.min(1, a) ** 1.5; }; x = m(this.mx * Math.min(1.6, innerWidth / innerHeight)); y = m(this.my) * inv; }
    c.ail = clamp(x * s, -1, 1); c.ele = clamp(y * s, -1, 1); c.rud = clamp(r, -1, 1); c.thr = clamp(c.thr + (has('thrUp') - has('thrDn')) * dt * 0.55, 0, 1); c.brake = Math.max(has('brake'), pad?.brake || 0);
    if (!f.easy && !f.ap.on && !f.onGround) c.trim = clamp(c.trim + c.ele * dt * 0.16, -1, 1); // trim follows the hand, so nobody has to hold a key
    if (f.ap.on && (Math.abs(c.ail) > 0.5 || Math.abs(c.ele) > 0.5)) this.g.command('apOff'); if (c.park && (c.thr > 0.25 && this.g.live) && !has('brake')) { c.park = false; }
    // glances left and right
    const L = this.g.rig; L.lookY = damp(L.lookY, 0, 6, dt); L.lookP = damp(L.lookP, 0, 6, dt);
  }
}
