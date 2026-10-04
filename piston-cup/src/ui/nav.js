// Menu navigation: keyboard (arrows / WASD / Enter / Esc / Q,E tabs) + gamepad (d-pad, left stick, A, B, LB/RB) + mouse hover.
// Focusable things are elements with class `nv`. An element may define `el._adjust(dir)` (return true if handled) so that
// left/right changes its value (setup rows, sliders) instead of moving focus. Spatial navigation picks the nearest `.nv`
// in the pressed direction, so grids, columns and tab bars all work without per-screen wiring.

const L = 0, R = 1, U = 2, D = 3;

export class Nav {
  constructor(ui) {
    this.ui = ui;
    this.base = null;     // current screen scope
    this.modals = [];     // stack of modal scopes on top
    this.focused = null;
    this._raf = 0;
    this._gp = null;      // previous gamepad state
    this._rep = { dir: -1, t: 0, n: 0 };
    this._onKey = this._onKey.bind(this);
    this._tick = this._tick.bind(this);
    addEventListener('keydown', this._onKey, true);
  }
  dispose() { removeEventListener('keydown', this._onKey, true); cancelAnimationFrame(this._raf); }

  get scope() { return this.modals.length ? this.modals[this.modals.length - 1] : this.base; }

  /** scope = { root, onBack?, onTab?(dir), onStart?, onAlt?(), focus?: el|()=>el } */
  setBase(scope) {
    this._remember();
    this.base = scope; this.modals.length = 0;
    this._enter(scope);
  }
  pushModal(scope) { this._remember(); this.modals.push(scope); this._enter(scope); }
  popModal() { this.modals.pop(); const sc = this.scope; if (sc) { const f = sc.last; this.focus(f && f.isConnected && this._visible(f) ? f : this._first(sc), { silent: true }); } }
  clear() { this._remember(); this.base = null; this.modals.length = 0; this._unfocus(); this._stopPad(); }

  _remember() { const sc = this.scope; if (sc && this.focused && sc.root.contains(this.focused)) sc.last = this.focused; }
  _enter(scope) {
    this._unfocus();
    let f = scope.focus; if (typeof f === 'function') f = f();
    if (!f || !f.isConnected || !this._visible(f)) f = scope.last && scope.last.isConnected && this._visible(scope.last) ? scope.last : this._first(scope);
    this.focus(f, { silent: true });
    this._startPad();
  }

  list(scope = this.scope) {
    if (!scope) return [];
    const out = [];
    const all = scope.root.querySelectorAll('.nv');
    for (let i = 0; i < all.length; i++) if (this._visible(all[i])) out.push(all[i]);
    return out;
  }
  _visible(el) { return !el.disabled && el.getAttribute('aria-disabled') !== 'true' && el.offsetParent !== null && el.getClientRects().length > 0; }
  _first(scope) { const l = this.list(scope); return l[0] || null; }

  _unfocus() { if (this.focused) { this.focused.classList.remove('is-focus'); this.focused = null; } }

  focus(el, o) {
    if (!el) return;
    if (this.focused === el) { if (!(o && o.scroll === false)) this.ensureVisible(el); return; }
    if (this.focused) this.focused.classList.remove('is-focus');
    this.focused = el;
    el.classList.add('is-focus');
    if (!(o && o.scroll === false)) this.ensureVisible(el);
    if (el.tagName !== 'INPUT' || (o && o.dom)) { try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    if (!(o && o.silent)) this.ui._sound('hover');
    const sc = this.scope; if (sc && sc.onFocus) sc.onFocus(el, o || {});
  }

  ensureVisible(el) {
    const sc = el.closest('.scroll');
    if (!sc) return;
    const r = el.getBoundingClientRect(), s = sc.getBoundingClientRect(), m = Math.min(24, s.height * 0.15);
    if (r.top < s.top + m) sc.scrollTop -= s.top + m - r.top;
    else if (r.bottom > s.bottom - m) sc.scrollTop += r.bottom - (s.bottom - m);
  }

  move(dir) {
    const sc = this.scope; if (!sc) return false;
    const cur = this.focused;
    const list = this.list(sc);
    if (!list.length) return false;
    if (!cur || !sc.root.contains(cur) || list.indexOf(cur) < 0) { this.focus(list[0]); return true; }
    if ((dir === L || dir === R) && cur._adjust && cur._adjust(dir === R ? 1 : -1)) { this.ui._sound('hover'); return true; }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    for (let i = 0; i < list.length; i++) {
      const c = list[i]; if (c === cur) continue;
      const b = c.getBoundingClientRect();
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const dx = bx - ax, dy = by - ay;
      let prim, sec;
      if (dir === R || dir === L) {
        prim = dir === R ? dx : -dx;
        if (prim < Math.min(a.width, b.width) * 0.3 + 1) continue;
        sec = Math.abs(dy);
        if (sec > Math.max(a.height, b.height) * 0.9) continue; // must be roughly on the same row
      } else {
        prim = dir === D ? dy : -dy;
        if (prim < Math.min(a.height, b.height) * 0.5) continue;
        sec = Math.abs(dx);
      }
      const score = prim + sec * 2.4;
      if (score < bs) { bs = score; best = c; }
    }
    if (best) { this.focus(best); return true; }
    return false;
  }

  activate() {
    const el = this.focused; if (!el) return;
    if (el._activate) { el._activate(); return; }
    el.click();
  }
  back() { const sc = this.scope; if (sc && sc.onBack) { this.ui._sound('back'); sc.onBack(); } }
  tab(dir) { const sc = this.scope; if (sc && sc.onTab) sc.onTab(dir); }

  // ------------------------------------------------------------------ keyboard
  _onKey(e) {
    if (!this.ui.menuOpen || !this.scope) return;
    this.ui._inputMode('kb');
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
    const k = e.code;
    const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (typing) {
      const w = t.closest('.nv') || t;
      if (k === 'Escape') {
        eat();
        if (t.value && this.scope.onClearSearch) { this.scope.onClearSearch(t); return; }
        t.blur(); this.focus(this._exitInput(w)); return;
      }
      if (k === 'ArrowDown' || k === 'Enter' || k === 'NumpadEnter') { eat(); t.blur(); this.focus(this._exitInput(w)); return; }
      e.stopImmediatePropagation(); // keep typed letters away from game hot-keys
      return;
    }
    switch (k) {
      case 'ArrowLeft': case 'KeyA': eat(); this.move(L); break;
      case 'ArrowRight': case 'KeyD': eat(); this.move(R); break;
      case 'ArrowUp': case 'KeyW': eat(); this.move(U); break;
      case 'ArrowDown': case 'KeyS': eat(); this.move(D); break;
      case 'Enter': case 'NumpadEnter': case 'Space': eat(); if (!e.repeat) this.activate(); break;
      case 'Escape': case 'Backspace': eat(); if (!e.repeat) this.back(); break;
      case 'KeyQ': case 'PageUp': eat(); this.tab(-1); break;
      case 'KeyE': case 'PageDown': eat(); this.tab(1); break;
      case 'Tab': eat(); if (this.scope.onTab) this.tab(e.shiftKey ? -1 : 1); else this.move(e.shiftKey ? U : D); break;
      case 'Slash': if (this.scope.onSlash) { eat(); this.scope.onSlash(); } break;
      default:
        if (this.scope.onKey && this.scope.onKey(e)) eat();
    }
  }
  _exitInput(w) { const sc = this.scope; return (sc && sc.searchExit && sc.searchExit()) || this._after(w); }
  _after(el) {
    const l = this.list(); const i = l.indexOf(el);
    return l[i + 1] || l[0];
  }

  // ------------------------------------------------------------------ gamepad
  _startPad() { if (!this._raf && typeof navigator !== 'undefined' && navigator.getGamepads) { this._gp = null; this._raf = requestAnimationFrame(this._tick); } }
  _stopPad() { cancelAnimationFrame(this._raf); this._raf = 0; this._gp = null; }
  _tick(now) {
    this._raf = 0;
    if (!this.ui.menuOpen || !this.scope) { this._gp = null; return; }
    this._raf = requestAnimationFrame(this._tick);
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    let p = null;
    if (pads) for (let i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { p = pads[i]; break; }
    if (!p) { this._gp = null; return; }
    const b = p.buttons, ax = p.axes;
    const pr = (i) => !!(b[i] && b[i].pressed);
    const st = {
      l: pr(14) || ax[0] < -0.55, r: pr(15) || ax[0] > 0.55, u: pr(12) || ax[1] < -0.55, d: pr(13) || ax[1] > 0.55,
      a: pr(0), b: pr(1), x: pr(2), y: pr(3), lb: pr(4), rb: pr(5), start: pr(9),
    };
    const prev = this._gp; this._gp = st;
    if (!prev) return; // first frame: swallow held buttons
    if (st.l || st.r || st.u || st.d || st.a || st.b || st.x || st.y || st.lb || st.rb || st.start) this.ui._inputMode('pad');
    // directional repeat
    const dir = st.l ? L : st.r ? R : st.u ? U : st.d ? D : -1;
    const rep = this._rep;
    if (dir < 0) rep.dir = -1;
    else if (dir !== rep.dir) { rep.dir = dir; rep.t = now + 380; this.move(dir); }
    else if (now >= rep.t) { rep.t = now + 105; this.move(dir); }
    if (st.a && !prev.a) this.activate();
    if (st.b && !prev.b) this.back();
    if (st.lb && !prev.lb) this.tab(-1);
    if (st.rb && !prev.rb) this.tab(1);
    if (st.start && !prev.start) { const sc = this.scope; if (sc.onStart) sc.onStart(); else this.back(); }
    if (st.y && !prev.y && this.scope.onSlash) this.scope.onSlash();
  }
}
