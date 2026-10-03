// Keyboard + gamepad input manager -> raw control state (shaping/smoothing is done by physics/InputShaper).
// raw = { throttle 0..1, brake 0..1, steer -1..1 (+ = LEFT), handbrake 0..1, shiftUp, shiftDown (edge), device }
// plus one-shot action flags consumed with `consume(name)`: camera, reset, pause, lookBackHeld, horn, mute, pit, fullscreen
export class Input {
  constructor() {
    this.keys = new Set();
    this.raw = { throttle: 0, brake: 0, steer: 0, handbrake: 0, shiftUp: false, shiftDown: false, device: 'keyboard' };
    this.actions = {};
    this.lookBack = false;
    this.gamepadIndex = -1;
    this.prevButtons = [];
    this.enabled = true;
    this._onKeyDown = (e) => {
      if (!this.enabled) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      switch (e.code) {
        case 'KeyC': this.actions.camera = true; break;
        case 'KeyR': this.actions.reset = true; break;
        case 'KeyP': case 'Escape': this.actions.pause = true; break;
        case 'KeyH': this.actions.horn = true; break;
        case 'KeyM': this.actions.mute = true; break;
        case 'KeyB': this.actions.pit = true; break;
        case 'KeyF': this.actions.fullscreen = true; break;
        case 'KeyE': case 'ShiftLeft': case 'ShiftRight': this.actions.shiftUp = true; break;
        case 'KeyQ': case 'ControlLeft': case 'ControlRight': this.actions.shiftDown = true; break;
        case 'KeyV': this.actions.hud = true; break;
        default: break;
      }
    };
    this._onKeyUp = (e) => { this.keys.delete(e.code); };
    this._onBlur = () => { this.keys.clear(); };
    addEventListener('keydown', this._onKeyDown); addEventListener('keyup', this._onKeyUp); addEventListener('blur', this._onBlur);
    addEventListener('gamepadconnected', (e) => { this.gamepadIndex = e.gamepad.index; });
    addEventListener('gamepaddisconnected', (e) => { if (e.gamepad.index === this.gamepadIndex) this.gamepadIndex = -1; });
  }

  consume(name) { const v = !!this.actions[name]; this.actions[name] = false; return v; }

  // Poll devices; returns the raw state object (reused).
  poll() {
    const r = this.raw, k = this.keys;
    r.shiftUp = false; r.shiftDown = false;
    if (this.consume('shiftUp')) r.shiftUp = true;
    if (this.consume('shiftDown')) r.shiftDown = true;
    const up = k.has('KeyW') || k.has('ArrowUp'), dn = k.has('KeyS') || k.has('ArrowDown');
    const lt = k.has('KeyA') || k.has('ArrowLeft'), rt = k.has('KeyD') || k.has('ArrowRight');
    let thr = up ? 1 : 0, brk = dn ? 1 : 0, str = (lt ? 1 : 0) - (rt ? 1 : 0), hb = k.has('Space') ? 1 : 0;
    let device = 'keyboard';
    this.lookBack = k.has('KeyX');
    // gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad = null;
    for (const p of pads) { if (p && p.connected) { pad = p; break; } }
    if (pad) {
      const dz = (v, d = 0.08) => (Math.abs(v) < d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d));
      const ax = dz(pad.axes[0] || 0);
      const rtv = pad.buttons[7] ? pad.buttons[7].value : 0, ltv = pad.buttons[6] ? pad.buttons[6].value : 0;
      const stickY = dz(-(pad.axes[1] || 0));
      if (Math.abs(ax) > 0.02 || rtv > 0.02 || ltv > 0.02 || Math.abs(stickY) > 0.5) {
        device = 'gamepad';
        str = -ax; thr = Math.max(thr, rtv); brk = Math.max(brk, ltv); // keep keyboard additive for mixed use
        if (this.gamepadActive !== true) this.gamepadActive = true;
      }
      const b = (i) => !!(pad.buttons[i] && pad.buttons[i].pressed);
      const edge = (i) => b(i) && !this.prevButtons[i];
      if (edge(3)) this.actions.camera = true;
      if (edge(2)) this.actions.reset = true;
      if (edge(9)) this.actions.pause = true;
      if (edge(8)) this.actions.pit = true;
      if (edge(10)) this.actions.horn = true;
      if (edge(0) || edge(5)) r.shiftUp = true;
      if (edge(1) || edge(4)) r.shiftDown = true;
      if (b(12)) this.lookBack = true;       // d-pad up
      hb = Math.max(hb, b(13) ? 1 : 0);      // d-pad down
      this.prevButtons = pad.buttons.map((x) => x.pressed);
    }
    r.throttle = thr; r.brake = brk; r.steer = str; r.handbrake = hb; r.device = device;
    return r;
  }

  dispose() { removeEventListener('keydown', this._onKeyDown); removeEventListener('keyup', this._onKeyUp); removeEventListener('blur', this._onBlur); }
}
