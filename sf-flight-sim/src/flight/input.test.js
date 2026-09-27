import { describe, it, expect } from 'vitest';
import { createInput, BINDINGS } from './input.js';
import { AIRCRAFT } from './aircraft-configs.js';

function fakeTarget() {
  const handlers = {};
  return {
    handlers,
    addEventListener(type, fn) {
      handlers[type] = fn;
    },
    removeEventListener(type) {
      delete handlers[type];
    },
  };
}

function setup({ aircraft = 'b737', state = {}, settings = {}, pads = [] } = {}) {
  const target = fakeTarget();
  const ctx = {
    settings: { invertPitch: false, ...settings },
    aircraft: { config: AIRCRAFT[aircraft], state: { gearDown: true, ...state } },
  };
  const input = createInput(ctx, { target, getGamepads: () => pads });
  let prevented = 0;
  const ev = (code, extra = {}) => ({
    code,
    target: { tagName: 'CANVAS' },
    shiftKey: false,
    repeat: false,
    preventDefault: () => prevented++,
    ...extra,
  });
  const down = (code, extra) => target.handlers.keydown(ev(code, extra));
  const up = (code) => target.handlers.keyup(ev(code));
  const tick = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) input.update(dt);
  };
  return { input, c: input.controls, ctx, target, down, up, tick, prevented: () => prevented };
}

describe('flight input', () => {
  it('exposes bindings for the help screen', () => {
    expect(BINDINGS.length).toBeGreaterThan(10);
    for (const b of BINDINGS) {
      expect(Array.isArray(b.keys)).toBe(true);
      expect(typeof b.label).toBe('string');
      expect(typeof b.group).toBe('string');
    }
    const codes = BINDINGS.flatMap((b) => b.keys);
    for (const k of ['KeyW', 'ArrowUp', 'KeyQ', 'KeyE', 'Shift+KeyR', 'KeyG', 'Space', 'Period', 'PageUp']) {
      expect(codes).toContain(k);
    }
  });

  it('ramps pitch smoothly (Up/W = nose down, Down/S = nose up) and auto-centres', () => {
    const { c, down, up, tick } = setup();
    down('ArrowUp');
    tick(0.2);
    expect(c.pitch).toBeLessThan(-0.1);
    expect(c.pitch).toBeGreaterThan(-0.6);
    tick(1);
    expect(c.pitch).toBe(-1);
    up('ArrowUp');
    tick(0.5);
    expect(c.pitch).toBe(0);
    down('KeyS');
    tick(2);
    expect(c.pitch).toBe(1);
  });

  it('roll and rudder keys', () => {
    const { c, down, up, tick } = setup();
    down('KeyD');
    down('KeyQ');
    tick(1);
    expect(c.roll).toBe(1);
    expect(c.yaw).toBe(-1);
    up('KeyD');
    down('ArrowLeft');
    tick(1);
    expect(c.roll).toBe(-1);
  });

  it('honours settings.invertPitch', () => {
    const { c, down, tick } = setup({ settings: { invertPitch: true } });
    down('KeyW');
    tick(1);
    expect(c.pitch).toBe(1);
  });

  it('throttle: R/F held at the aircraft rate, Shift+R full, Shift+F idle', () => {
    const { c, down, up, tick } = setup({ aircraft: 'b737' });
    down('KeyR');
    tick(1);
    expect(c.throttle).toBeCloseTo(AIRCRAFT.b737.maxThrottleRate, 1);
    up('KeyR');
    tick(1);
    expect(c.throttle).toBeCloseTo(AIRCRAFT.b737.maxThrottleRate, 1);
    down('KeyR', { shiftKey: true });
    tick(0.1);
    expect(c.throttle).toBe(1);
    up('KeyR');
    down('KeyF', { shiftKey: true });
    tick(0.1);
    expect(c.throttle).toBe(0);
  });

  it('flaps step one notch per press, clamped to the aircraft detents', () => {
    const { c, down, up } = setup({ aircraft: 'c172' });
    for (let i = 0; i < 6; i++) {
      down('BracketRight');
      up('BracketRight');
    }
    expect(c.flapsDetent).toBe(3);
    down('KeyZ');
    up('KeyZ');
    expect(c.flapsDetent).toBe(2);
    down('KeyX', { repeat: true }); // key repeat does not step
    expect(c.flapsDetent).toBe(2);
  });

  it('gear toggles relative to the aircraft state; fixed gear ignores it', () => {
    const r = setup({ aircraft: 'b737', state: { gearDown: true } });
    r.down('KeyG');
    expect(r.c.gearDown).toBe(false);
    r.ctx.aircraft.state.gearDown = false;
    r.up('KeyG');
    r.down('KeyG');
    expect(r.c.gearDown).toBe(true);
    const f = setup({ aircraft: 'c172' });
    f.down('KeyG');
    expect(f.c.gearDown).toBe(true);
  });

  it('brakes, parking brake, lights, trim', () => {
    const { c, down, up, tick } = setup();
    down('Space');
    tick(0.05);
    expect(c.brake).toBe(1);
    up('Space');
    tick(0.05);
    expect(c.brake).toBe(0);
    down('Period');
    expect(c.parkingBrake).toBe(true);
    down('KeyL');
    expect(c.lightsOn).toBe(false);
    down('PageDown');
    tick(1);
    expect(c.trim).toBeGreaterThan(0.05);
    up('PageDown');
    down('PageUp');
    tick(3);
    expect(c.trim).toBeLessThan(0);
  });

  it('prevents page scrolling for arrows/space but not for other keys', () => {
    const r = setup();
    r.down('ArrowUp');
    r.down('Space');
    expect(r.prevented()).toBe(2);
    r.down('KeyC'); // camera key, not ours
    r.down('Backspace');
    expect(r.prevented()).toBe(2);
  });

  it('ignores keys typed into form fields and ctrl/meta shortcuts', () => {
    const { c, target, down, tick } = setup();
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      target.handlers.keydown({ code: 'KeyW', target: { tagName }, preventDefault() {} });
    }
    target.handlers.keydown({ code: 'KeyS', target: { tagName: 'DIV', isContentEditable: true }, preventDefault() {} });
    down('KeyG', { ctrlKey: true });
    tick(1);
    expect(c.pitch).toBe(0);
    expect(c.gearDown).toBe(true);
  });

  it('clears held keys on window blur', () => {
    const { c, target, down, tick } = setup();
    down('KeyA');
    down('KeyR');
    tick(0.5);
    target.handlers.blur();
    tick(1);
    expect(c.roll).toBe(0);
    const thr = c.throttle;
    tick(1);
    expect(c.throttle).toBe(thr);
  });

  it('axis overrides (touch controls) win and hand back with null', () => {
    const { input, c, down, tick } = setup();
    down('KeyD');
    input.setAxisOverride('roll', -0.4);
    input.setAxisOverride('throttle', 0.7);
    input.setAxisOverride('brake', 2);
    tick(0.5);
    expect(c.roll).toBe(-0.4);
    expect(c.throttle).toBe(0.7);
    expect(c.brake).toBe(1);
    input.setAxisOverride('roll', null);
    input.setAxisOverride('throttle', null);
    input.setAxisOverride('brake', null);
    tick(1);
    expect(c.roll).toBe(1);
    expect(c.throttle).toBe(0.7); // lever stays where the slider left it
    expect(c.brake).toBe(0);
    input.setAxisOverride('bogus', 1); // ignored
  });

  it('trigger() actions', () => {
    const { input, c } = setup({ aircraft: 'b737', state: { gearDown: true } });
    input.trigger('flapsDown');
    input.trigger('flapsDown');
    input.trigger('flapsUp');
    expect(c.flapsDetent).toBe(1);
    input.trigger('gearToggle');
    expect(c.gearDown).toBe(false);
    input.trigger('parkingBrake');
    expect(c.parkingBrake).toBe(true);
    input.trigger('lights');
    expect(c.lightsOn).toBe(false);
    input.trigger('nope');
  });

  it('reset(state) syncs levers to the spawned aircraft', () => {
    const { input, c, down, tick } = setup();
    down('KeyS');
    tick(1);
    input.reset({ throttle: 0.45, flapsDetent: 2, gearDown: false, parkingBrake: true, trim: 0.2, lightsOn: true });
    expect(c.throttle).toBe(0.45);
    expect(c.flapsDetent).toBe(2);
    expect(c.gearDown).toBe(false);
    expect(c.parkingBrake).toBe(true);
    expect(c.trim).toBe(0.2);
    expect(c.pitch).toBe(0);
    tick(1 / 60);
    expect(c.throttle).toBe(0.45);
  });

  it('gamepad (standard mapping) with deadzones', () => {
    const pad = {
      connected: true,
      axes: [0.05, 1, -0.5, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    const { c, tick } = setup({ pads: [null, pad] });
    tick(0.1);
    expect(c.roll).toBe(0); // inside the deadzone
    expect(c.pitch).toBe(1); // stick back = nose up
    expect(c.yaw).toBeLessThan(-0.3);
    pad.buttons[7] = { pressed: true, value: 1 }; // RT: throttle up
    pad.buttons[0] = { pressed: true, value: 1 }; // A: gear
    tick(1);
    expect(c.throttle).toBeGreaterThan(0.2);
    expect(c.gearDown).toBe(false);
    pad.buttons[6] = { pressed: true, value: 0.8 }; // LT: brakes
    tick(0.1);
    expect(c.brake).toBeCloseTo(0.8);
  });

  it('dispose removes the listeners', () => {
    const { input, target } = setup();
    input.dispose();
    expect(target.handlers.keydown).toBeUndefined();
  });
});
