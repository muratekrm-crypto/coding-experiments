// Integration with the core on-screen touch controls (src/core/touch.js, not edited here):
//  * restyled through styles.css (".tc-*" overrides with higher specificity),
//  * the flaps / view / menu buttons are intercepted in the capture phase and mapped to the ARCHITECTURE §7
//    actions (flaps = BracketLeft/BracketRight, view = camera cycle, menu = pause menu); gear + brake keep the
//    core behaviour. Everything else (stick, throttle) is untouched.
const ACTS = { flapsUp: 'BracketLeft', flapsDown: 'BracketRight', cam: null, menu: null };

export class TouchSkin {
  constructor(ui) { this.ui = ui; this.hooked = null; }
  update() {
    const tc = this.ui.engine.touch;
    if (!tc?.enabled) return;
    if (!this.ui.touchMode) this.ui.setTouchMode(true);
    if (tc.root && this.hooked !== tc.root) this._hook(tc.root);
  }
  _hook(root) {
    this.hooked = root;
    root.classList.add('hx-skin');
    root.addEventListener('pointerdown', (e) => {
      const el = e.target?.closest?.('[data-act]');
      if (!el || !(el.dataset.act in ACTS)) return;
      e.stopPropagation(); e.preventDefault();
      const act = el.dataset.act, ui = this.ui, eng = ui.engine;
      try {
        if (act === 'cam') eng.cameraRig?.cycle?.(1);
        else if (act === 'menu') { if (ui.state === 'flight') ui.openPause(); else ui.back(); }
        else eng.input.injectPress(ACTS[act]);
      } catch (err) { console.warn('[ui] touch action', err); }
      el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 140);
    }, true);
  }
}
