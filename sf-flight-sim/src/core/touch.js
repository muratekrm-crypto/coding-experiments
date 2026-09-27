// On-screen touch controls for phones/tablets: a virtual stick (pitch/roll), an absolute
// throttle slider and a few buttons. Appears automatically on touch devices (coarse pointer or
// the first touch). Publishes engine.input.virtual (read by the flight controls) and injects
// ordinary key presses for discrete actions, so no other module needs touch-specific code.

const CSS = `
.tc-root{position:fixed;inset:0;pointer-events:none;z-index:40;font:600 12px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#e8eef7;-webkit-user-select:none;user-select:none}
.tc-root[hidden]{display:none!important}
.tc-stick{position:absolute;left:calc(22px + env(safe-area-inset-left,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));width:148px;height:148px;border-radius:50%;
  background:radial-gradient(circle at 50% 50%,rgba(20,28,40,.35),rgba(8,12,18,.55));border:1.5px solid rgba(220,235,255,.28);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);pointer-events:auto;touch-action:none}
.tc-stick::before,.tc-stick::after{content:"";position:absolute;background:rgba(220,235,255,.18)}
.tc-stick::before{left:50%;top:14px;bottom:14px;width:1px}
.tc-stick::after{top:50%;left:14px;right:14px;height:1px}
.tc-knob{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;background:rgba(235,242,252,.82);box-shadow:0 2px 10px rgba(0,0,0,.45);transition:transform .12s ease-out}
.tc-stick.on .tc-knob{transition:none}
.tc-right{position:absolute;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));display:flex;gap:12px;align-items:flex-end;pointer-events:none}
.tc-thr{position:relative;width:56px;height:176px;border-radius:14px;background:rgba(8,12,18,.55);border:1.5px solid rgba(220,235,255,.28);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);pointer-events:auto;touch-action:none;overflow:hidden}
.tc-thr-fill{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(to top,rgba(255,138,76,.55),rgba(255,190,120,.35))}
.tc-thr-label{position:absolute;left:0;right:0;top:8px;text-align:center;letter-spacing:.06em;font-size:11px;opacity:.9}
.tc-thr-val{position:absolute;left:0;right:0;bottom:8px;text-align:center;font-variant-numeric:tabular-nums}
.tc-btns{display:grid;grid-template-columns:repeat(2,66px);gap:8px;pointer-events:none}
.tc-btn{height:42px;border-radius:12px;background:rgba(8,12,18,.55);border:1.5px solid rgba(220,235,255,.28);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  display:flex;align-items:center;justify-content:center;letter-spacing:.05em;pointer-events:auto;touch-action:none}
.tc-btn.on{background:rgba(255,138,76,.55);border-color:rgba(255,190,140,.8)}
.tc-menu{position:absolute;left:calc(14px + env(safe-area-inset-left,0px));top:calc(14px + env(safe-area-inset-top,0px));width:44px;height:44px;border-radius:12px;background:rgba(8,12,18,.55);border:1.5px solid rgba(220,235,255,.28);
  display:flex;align-items:center;justify-content:center;pointer-events:auto;touch-action:none;font-size:16px}
`;

const LABELS = {
  tr: { thr: 'GAZ', gear: 'İNİŞ T.', flapsUp: 'FLAP −', flapsDown: 'FLAP +', brake: 'FREN', cam: 'KAMERA' },
  en: { thr: 'THR', gear: 'GEAR', flapsUp: 'FLAPS −', flapsDown: 'FLAPS +', brake: 'BRAKE', cam: 'CAMERA' },
};

export class TouchControls {
  constructor(engine) {
    this.engine = engine;
    this.input = engine.input;
    this.enabled = false;
    this.stick = { x: 0, y: 0, id: null };
    this.throttleTarget = null;
    this.input.virtual = { active: false, pitch: 0, roll: 0, yaw: 0, throttle: null, brakes: 0 };

    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    if (coarse) this.enable();
    else window.addEventListener('touchstart', () => this.enable(), { once: true, passive: true });
    engine.events.on('spawn', () => { this.throttleTarget = null; this.input.virtual.throttle = null; });
    engine.events.on('settings', ({ key }) => { if (key === 'language') this._relabel(); });
  }

  enable() {
    if (this.enabled) return;
    this.enabled = true;
    this.input.virtual.active = true;
    this._build();
  }

  _lang() { return LABELS[this.engine.settings.get('language')] || LABELS.tr; }

  _build() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const root = document.createElement('div');
    root.className = 'tc-root';
    root.innerHTML = `
      <div class="tc-menu" data-act="menu" aria-label="Menu">&#9776;</div>
      <div class="tc-stick"><div class="tc-knob"></div></div>
      <div class="tc-right">
        <div class="tc-btns">
          <div class="tc-btn" data-act="flapsUp"></div><div class="tc-btn" data-act="flapsDown"></div>
          <div class="tc-btn" data-act="gear"></div><div class="tc-btn" data-act="cam"></div>
          <div class="tc-btn" data-act="brake" style="grid-column:span 2"></div>
        </div>
        <div class="tc-thr"><div class="tc-thr-fill"></div><div class="tc-thr-label"></div><div class="tc-thr-val">0%</div></div>
      </div>`;
    document.body.appendChild(root);
    this.root = root;
    this.knob = root.querySelector('.tc-knob');
    this.stickEl = root.querySelector('.tc-stick');
    this.thrEl = root.querySelector('.tc-thr');
    this.thrFill = root.querySelector('.tc-thr-fill');
    this.thrVal = root.querySelector('.tc-thr-val');
    this._relabel();

    // Stick
    const stickMove = (e) => {
      const r = this.stickEl.getBoundingClientRect();
      const R = r.width / 2;
      let dx = (e.clientX - (r.left + R)) / (R - 18);
      let dy = (e.clientY - (r.top + R)) / (R - 18);
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      this.stick.x = dx; this.stick.y = dy;
      this.knob.style.transform = `translate(${dx * (R - 18)}px, ${dy * (R - 18)}px)`;
    };
    this.stickEl.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this.stick.id = e.pointerId; this.stickEl.classList.add('on');
      try { this.stickEl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      stickMove(e);
    });
    this.stickEl.addEventListener('pointermove', (e) => { if (e.pointerId === this.stick.id) stickMove(e); });
    const stickEnd = (e) => {
      if (e.pointerId !== this.stick.id) return;
      this.stick.id = null; this.stick.x = 0; this.stick.y = 0;
      this.stickEl.classList.remove('on');
      this.knob.style.transform = 'translate(0px, 0px)';
    };
    this.stickEl.addEventListener('pointerup', stickEnd);
    this.stickEl.addEventListener('pointercancel', stickEnd);

    // Throttle slider (absolute)
    const thrMove = (e) => {
      const r = this.thrEl.getBoundingClientRect();
      this.throttleTarget = Math.max(0, Math.min(1, 1 - (e.clientY - r.top - 10) / (r.height - 20)));
    };
    this.thrEl.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this._thrId = e.pointerId;
      try { this.thrEl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      thrMove(e);
    });
    this.thrEl.addEventListener('pointermove', (e) => { if (e.pointerId === this._thrId) thrMove(e); });
    const thrEnd = (e) => { if (e.pointerId === this._thrId) this._thrId = null; };
    this.thrEl.addEventListener('pointerup', thrEnd);
    this.thrEl.addEventListener('pointercancel', thrEnd);

    // Buttons
    const KEY = { gear: 'KeyG', flapsDown: 'KeyF', flapsUp: 'KeyV', cam: 'KeyC', menu: 'Escape' };
    for (const el of root.querySelectorAll('[data-act]')) {
      const act = el.dataset.act;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (act === 'brake') { this.input.virtual.brakes = 1; this.input.injectDown('Space', true); el.classList.add('on'); return; }
        this.input.injectPress(KEY[act]);
        el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 140);
      });
      if (act === 'brake') {
        const up = () => { this.input.virtual.brakes = 0; this.input.injectDown('Space', false); el.classList.remove('on'); };
        el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
      }
    }
  }

  _relabel() {
    if (!this.root) return;
    const L = this._lang();
    this.root.querySelector('.tc-thr-label').textContent = L.thr;
    for (const el of this.root.querySelectorAll('.tc-btn')) el.textContent = L[el.dataset.act] || '';
  }

  /** Called by the engine every frame (before systems update). */
  update() {
    if (!this.enabled) return;
    const v = this.input.virtual;
    const flying = this.input.flightEnabled && !this.engine.time.paused && this.engine.ready;
    if (this.root) this.root.hidden = !flying;
    // Expo curve for fine control near center.
    const expo = (a) => Math.sign(a) * (0.35 * Math.abs(a) + 0.65 * a * a);
    v.roll = expo(this.stick.x);
    v.pitch = expo(this.stick.y);   // drag down / pull back = nose up (+)
    v.yaw = 0;
    v.throttle = this.throttleTarget;
    const cur = this.engine.aircraft?.player?.state?.controls?.throttle;
    const shown = this.throttleTarget ?? cur ?? 0;
    if (this.thrFill) {
      this.thrFill.style.height = `${(shown * 100).toFixed(1)}%`;
      this.thrVal.textContent = `${Math.round(shown * 100)}%`;
    }
  }
}
