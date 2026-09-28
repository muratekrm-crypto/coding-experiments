// On-screen touch controls (phones/tablets): virtual stick (pitch/roll), absolute throttle slider,
// buttons. Appears on coarse-pointer devices or after the first touch. Writes engine.input.virtual
// and injects ordinary key presses for discrete actions.
const CSS = `
.tc-root{position:fixed;inset:0;pointer-events:none;z-index:40;font:600 12px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#e8eef7;user-select:none;-webkit-user-select:none}
.tc-root[hidden]{display:none!important}
.tc-stick{position:absolute;left:calc(22px + env(safe-area-inset-left,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));width:148px;height:148px;border-radius:50%;background:rgba(8,12,18,.5);border:1.5px solid rgba(220,235,255,.28);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);pointer-events:auto;touch-action:none}
.tc-knob{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;background:rgba(235,242,252,.85);box-shadow:0 2px 10px rgba(0,0,0,.45)}
.tc-right{position:absolute;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));display:flex;gap:12px;align-items:flex-end}
.tc-thr{position:relative;width:56px;height:176px;border-radius:14px;background:rgba(8,12,18,.55);border:1.5px solid rgba(220,235,255,.28);pointer-events:auto;touch-action:none;overflow:hidden}
.tc-thr-fill{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(to top,rgba(255,138,76,.55),rgba(255,190,120,.35))}
.tc-thr-val{position:absolute;left:0;right:0;bottom:8px;text-align:center;font-variant-numeric:tabular-nums}
.tc-btns{display:grid;grid-template-columns:repeat(2,66px);gap:8px}
.tc-btn{height:42px;border-radius:12px;background:rgba(8,12,18,.55);border:1.5px solid rgba(220,235,255,.28);display:flex;align-items:center;justify-content:center;pointer-events:auto;touch-action:none}
.tc-btn.on{background:rgba(255,138,76,.55)}
.tc-menu{position:absolute;left:calc(14px + env(safe-area-inset-left,0px));top:calc(14px + env(safe-area-inset-top,0px));width:44px;height:44px;border-radius:12px;background:rgba(8,12,18,.55);border:1.5px solid rgba(220,235,255,.28);display:flex;align-items:center;justify-content:center;pointer-events:auto;font-size:16px}`;
const LABELS = { en: { flapsUp: 'FLAPS −', flapsDown: 'FLAPS +', gear: 'GEAR', cam: 'VIEW', brake: 'BRAKE' }, tr: { flapsUp: 'FLAP −', flapsDown: 'FLAP +', gear: 'İNİŞ T.', cam: 'KAMERA', brake: 'FREN' } };
const KEY = { gear: 'KeyG', flapsDown: 'BracketRight', flapsUp: 'BracketLeft', cam: 'KeyV', menu: 'Escape' };

export class TouchControls {
  constructor(engine) {
    this.engine = engine; this.input = engine.input; this.enabled = false;
    this.stick = { x: 0, y: 0, id: null }; this.thr = null;
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    if (coarse) this.enable(); else window.addEventListener('touchstart', () => this.enable(), { once: true, passive: true });
    engine.events.on('spawn', () => { this.thr = null; });
    engine.events.on('settings', ({ key }) => { if (key === 'language') this._label(); });
  }
  enable() {
    if (this.enabled) return;
    this.enabled = true; this.input.virtual.active = true;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const r = document.createElement('div'); r.className = 'tc-root';
    r.innerHTML = `<div class="tc-menu" data-act="menu">&#9776;</div><div class="tc-stick"><div class="tc-knob"></div></div>
      <div class="tc-right"><div class="tc-btns"><div class="tc-btn" data-act="flapsUp"></div><div class="tc-btn" data-act="flapsDown"></div>
      <div class="tc-btn" data-act="gear"></div><div class="tc-btn" data-act="cam"></div><div class="tc-btn" data-act="brake" style="grid-column:span 2"></div></div>
      <div class="tc-thr"><div class="tc-thr-fill"></div><div class="tc-thr-val">0%</div></div></div>`;
    document.body.appendChild(r); this.root = r;
    this.knob = r.querySelector('.tc-knob'); const stick = r.querySelector('.tc-stick'); const thr = r.querySelector('.tc-thr');
    this.fill = r.querySelector('.tc-thr-fill'); this.val = r.querySelector('.tc-thr-val');
    this._label();
    const sMove = (e) => {
      const b = stick.getBoundingClientRect(), R = b.width / 2 - 18;
      let x = (e.clientX - b.left - b.width / 2) / R, y = (e.clientY - b.top - b.height / 2) / R;
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      this.stick.x = x; this.stick.y = y; this.knob.style.transform = `translate(${x * R}px,${y * R}px)`;
    };
    stick.addEventListener('pointerdown', (e) => { e.preventDefault(); this.stick.id = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch { /**/ } sMove(e); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === this.stick.id) sMove(e); });
    const sEnd = (e) => { if (e.pointerId !== this.stick.id) return; this.stick = { x: 0, y: 0, id: null }; this.knob.style.transform = ''; };
    stick.addEventListener('pointerup', sEnd); stick.addEventListener('pointercancel', sEnd);
    const tMove = (e) => { const b = thr.getBoundingClientRect(); this.thr = Math.max(0, Math.min(1, 1 - (e.clientY - b.top - 10) / (b.height - 20))); };
    thr.addEventListener('pointerdown', (e) => { e.preventDefault(); this._tid = e.pointerId; try { thr.setPointerCapture(e.pointerId); } catch { /**/ } tMove(e); });
    thr.addEventListener('pointermove', (e) => { if (e.pointerId === this._tid) tMove(e); });
    thr.addEventListener('pointerup', () => { this._tid = null; });
    for (const el of r.querySelectorAll('[data-act]')) {
      const act = el.dataset.act;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (act === 'brake') { this.input.virtual.brakes = 1; this.input.injectDown('Space', true); el.classList.add('on'); return; }
        this.input.injectPress(KEY[act]); el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 140);
      });
      if (act === 'brake') { const up = () => { this.input.virtual.brakes = 0; this.input.injectDown('Space', false); el.classList.remove('on'); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
    }
  }
  _label() { if (!this.root) return; const L = LABELS[this.engine.settings.get('language')] || LABELS.en; for (const el of this.root.querySelectorAll('.tc-btn')) el.textContent = L[el.dataset.act] || ''; }
  update() {
    if (!this.enabled) return;
    const v = this.input.virtual, e = this.engine;
    if (this.root) this.root.hidden = !(this.input.flightEnabled && !e.time.paused && e.ready);
    const expo = (a) => Math.sign(a) * (0.35 * Math.abs(a) + 0.65 * a * a);
    v.roll = expo(this.stick.x); v.pitch = expo(this.stick.y); v.yaw = 0; v.throttle = this.thr;
    const shown = this.thr ?? e.aircraft?.player?.controls?.throttle ?? 0;
    if (this.fill) { this.fill.style.height = `${(shown * 100).toFixed(1)}%`; this.val.textContent = `${Math.round(shown * 100)}%`; }
  }
}
