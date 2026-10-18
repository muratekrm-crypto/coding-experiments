// Flight input: key bindings, ramps, discrete actions, overrides, gamepad, form-field filtering.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createInput, BINDINGS } from './input.js';
import { AIRCRAFT } from './aircraft-configs.js';

/** Minimal EventTarget stand-in for window. */
function fakeTarget() {
  const handlers = {};
  return {
    handlers,
    addEventListener(t, fn) {
      (handlers[t] ??= []).push(fn);
    },
    removeEventListener(t, fn) {
      handlers[t] = (handlers[t] ?? []).filter((f) => f !== fn);
    },
    fire(t, e = {}) {
      for (const fn of handlers[t] ?? []) fn({ preventDefault() {}, target: null, shiftKey: false, repeat: false, ...e });
    },
  };
}

function setup(over = {}) {
  const target = fakeTarget();
  const state = { gearDown: true, throttle: 0, flapsDetent: 0, parkingBrake: false, lightsOn: true };
  const ctx = { settings: { invertPitch: false }, aircraft: { config: AIRCRAFT.b737, state }, paused: false, ...over };
  const input = createInput(ctx, { target });
  const key = (code, opts = {}) => target.fire('keydown', { code, ...opts });
  const up = (code) => target.fire('keyup', { code });
  return { target, ctx, state, input, key, up, c: input.controls };
}

describe('flight input', () => {
  it('publishes the contract controls and bindings with tr/en labels', () => {
    const { input, c } = setup();
    for (const k of ['pitch', 'roll', 'yaw', 'throttle', 'brake', 'flapsDetent', 'gearDown', 'parkingBrake', 'speedbrake', 'lightsOn', 'trim']) expect(k in c).toBe(true);
    expect(input.bindings).toBe(BINDINGS);
    for (const b of BINDINGS) {
      expect(b.keys.length).toBeGreaterThan(0);
      expect(b.label.tr && b.label.en).toBeTruthy();
      expect(typeof b.group).toBe('string');
    }
    const codes = BINDINGS.flatMap((b) => b.keys);
    for (const k of ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'Shift+KeyR', 'Shift+KeyF', 'BracketRight', 'KeyX', 'BracketLeft', 'KeyZ', 'KeyG', 'Space', 'Period', 'KeyB', 'KeyL', 'PageUp', 'PageDown']) expect(codes).toContain(k);
    // keys owned by other systems are not bound here
    for (const k of ['KeyC', 'KeyV', 'KeyH', 'KeyM', 'KeyI', 'KeyN', 'KeyP', 'Escape', 'Backspace']) expect(codes).not.toContain(k);
  });

  it('pitch keys: ArrowUp/W = nose down, ArrowDown/S = nose up, smooth ramp, invertPitch honoured live', () => {
    const { input, key, up, c, ctx, state } = setup();
    state.onGround = true; // full keyboard throw on the wheels (rotation)
    key('ArrowUp');
    input.update(0.05);
    expect(c.pitch).toBeLessThan(0);
    expect(c.pitch).toBeGreaterThan(-0.5); // ramps, no jump
    for (let i = 0; i < 30; i++) input.update(1 / 60);
    expect(c.pitch).toBe(-1);
    up('ArrowUp');
    for (let i = 0; i < 30; i++) input.update(1 / 60);
    expect(c.pitch).toBe(0);
    key('KeyS');
    for (let i = 0; i < 60; i++) input.update(1 / 60);
    expect(c.pitch).toBe(1);
    up('KeyS');
    ctx.settings.invertPitch = true;
    key('KeyS');
    for (let i = 0; i < 90; i++) input.update(1 / 60);
    expect(c.pitch).toBe(-1);
    up('KeyS');
    // in the air a key gives the aircraft's keyboard authority (737: 70 % of the pitch rate)
    ctx.settings.invertPitch = false;
    state.onGround = false;
    key('KeyS');
    for (let i = 0; i < 90; i++) input.update(1 / 60);
    expect(c.pitch).toBeCloseTo(AIRCRAFT.b737.keyboard.pitch, 6);
  });

  it('roll/yaw keys and two keys holding the same action', () => {
    const { input, key, up, c } = setup();
    key('KeyD');
    key('ArrowRight');
    for (let i = 0; i < 30; i++) input.update(1 / 60);
    expect(c.roll).toBe(1);
    up('KeyD');
    input.update(1 / 60);
    expect(c.roll).toBe(1); // ArrowRight still held
    up('ArrowRight');
    key('KeyQ');
    for (let i = 0; i < 30; i++) input.update(1 / 60);
    expect(c.roll).toBe(0);
    expect(c.yaw).toBe(-1);
  });

  it('throttle: R/F move the lever while held; Shift+R full, Shift+F idle', () => {
    const { input, key, up, c } = setup();
    key('KeyR');
    for (let i = 0; i < 60; i++) input.update(1 / 60);
    expect(c.throttle).toBeGreaterThan(0.3);
    expect(c.throttle).toBeLessThan(0.6);
    up('KeyR');
    const t = c.throttle;
    input.update(1);
    expect(c.throttle).toBe(t);
    key('KeyR', { shiftKey: true });
    input.update(1 / 60);
    expect(c.throttle).toBe(1);
    key('KeyF', { shiftKey: true });
    input.update(1 / 60);
    expect(c.throttle).toBe(0);
  });

  it('flaps step through the detents of the current aircraft; gear toggles relative to the actual gear', () => {
    const { input, key, c, state, ctx } = setup();
    for (let i = 0; i < 10; i++) {
      key('BracketRight');
      input.update(1 / 60);
    }
    expect(c.flapsDetent).toBe(AIRCRAFT.b737.flapDetents.length - 1);
    key('KeyZ');
    input.update(1 / 60);
    expect(c.flapsDetent).toBe(AIRCRAFT.b737.flapDetents.length - 2);
    key('KeyG');
    input.update(1 / 60);
    expect(c.gearDown).toBe(false);
    // the sim refused (weight on wheels): next frame re-syncs to the real gear, no lingering command
    input.update(1 / 60);
    expect(c.gearDown).toBe(true);
    state.gearDown = false;
    key('KeyG');
    input.update(1 / 60);
    expect(c.gearDown).toBe(true);
    // fixed gear: never up
    ctx.aircraft = { config: AIRCRAFT.c172, state: { ...state, gearDown: true } };
    key('KeyG');
    input.update(1 / 60);
    expect(c.gearDown).toBe(true);
  });

  it('brakes (hold), parking brake, speedbrake (jets only), lights, trim rate', () => {
    const { input, key, up, c, ctx } = setup();
    key('Space');
    for (let i = 0; i < 20; i++) input.update(1 / 60);
    expect(c.brake).toBe(1);
    up('Space');
    for (let i = 0; i < 20; i++) input.update(1 / 60);
    expect(c.brake).toBe(0);
    key('Period');
    input.update(1 / 60);
    expect(c.parkingBrake).toBe(true);
    key('KeyB');
    input.update(1 / 60);
    expect(c.speedbrake).toBe(1);
    key('KeyB');
    input.update(1 / 60);
    expect(c.speedbrake).toBe(0);
    key('KeyL');
    input.update(1 / 60);
    expect(c.lightsOn).toBe(false);
    key('PageDown');
    input.update(1 / 60);
    expect(c.trim).toBe(1); // nose-up trim RATE
    up('PageDown');
    key('PageUp');
    input.update(1 / 60);
    expect(c.trim).toBe(-1);
    up('PageUp');
    input.update(1 / 60);
    expect(c.trim).toBe(0);
    ctx.aircraft = { config: AIRCRAFT.c172, state: { gearDown: true } };
    key('KeyB');
    input.update(1 / 60);
    expect(c.speedbrake).toBe(0);
  });

  it('ignores keys typed into form fields, browser shortcuts and key repeats of toggles; clears on blur', () => {
    const { input, key, target, c } = setup();
    key('KeyW', { target: { tagName: 'INPUT' } });
    key('KeyG', { target: { tagName: 'TEXTAREA' } });
    key('KeyL', { target: { tagName: 'DIV', isContentEditable: true } });
    key('KeyR', { ctrlKey: true });
    for (let i = 0; i < 30; i++) input.update(1 / 60);
    expect(c.pitch).toBe(0);
    expect(c.gearDown).toBe(true);
    expect(c.lightsOn).toBe(true);
    expect(c.throttle).toBe(0);
    key('KeyL');
    key('KeyL', { repeat: true });
    input.update(1 / 60);
    expect(c.lightsOn).toBe(false);
    key('KeyA');
    for (let i = 0; i < 30; i++) input.update(1 / 60);
    expect(c.roll).toBe(-1);
    target.fire('blur');
    for (let i = 0; i < 30; i++) input.update(1 / 60);
    expect(c.roll).toBe(0);
  });

  it('discrete keys pressed while paused do nothing', () => {
    const { input, key, c, ctx } = setup();
    ctx.paused = true;
    key('KeyL');
    key('KeyG');
    ctx.paused = false;
    input.update(1 / 60);
    expect(c.lightsOn).toBe(true);
    expect(c.gearDown).toBe(true);
  });

  it('menus get their keys: no preventDefault while paused or on a control in an open dialog', () => {
    const { input, key, c, ctx } = setup();
    const prevented = [];
    const fire = (code, target = null) => key(code, { target, preventDefault: () => prevented.push(code) });
    // paused: Space (activates the focused button) and the scroll keys pass through untouched
    ctx.paused = true;
    for (const k of ['Space', 'ArrowDown', 'PageDown', 'KeyS']) fire(k);
    ctx.paused = false;
    input.update(0.2);
    expect(prevented).toEqual([]);
    expect(c.brake).toBe(0);
    expect(c.pitch).toBe(0);
    // flying, focus on a radio button in an open (visible) dialog: the UI keeps the key
    const dialog = { tagName: 'DIV' };
    const radio = {
      tagName: 'BUTTON',
      getAttribute: (a) => (a === 'role' ? 'radio' : null),
      closest: (sel) => (sel.includes('role="dialog"') ? dialog : null),
      getClientRects: () => [{}],
    };
    fire('Space', radio);
    expect(prevented).toEqual([]);
    // the same control left focused in a hidden panel: Space brakes again
    const hidden = { ...radio, getClientRects: () => [] };
    fire('Space', hidden);
    expect(prevented).toEqual(['Space']);
    // flying with focus on the page: arrows are swallowed (no scrolling) and fly the aircraft
    fire('ArrowDown');
    expect(prevented).toEqual(['Space', 'ArrowDown']);
    input.update(0.1);
    expect(c.pitch).toBeGreaterThan(0);
  });

  it('per-aircraft keyboard authority: the Hornet rolls at 40 % on the keys (full on a gamepad)', () => {
    const { input, key, c, ctx } = setup();
    ctx.aircraft = { config: AIRCRAFT.fa18, state: { gearDown: true, onGround: false } };
    key('KeyD');
    for (let i = 0; i < 60; i++) input.update(1 / 60);
    expect(c.roll).toBeCloseTo(AIRCRAFT.fa18.keyboard.roll, 5);
    key('KeyS');
    for (let i = 0; i < 60; i++) input.update(1 / 60);
    expect(c.pitch).toBeCloseTo(AIRCRAFT.fa18.keyboard.pitch, 5);
    // on the runway the rotation keeps its full authority
    ctx.aircraft.state.onGround = true;
    for (let i = 0; i < 60; i++) input.update(1 / 60);
    expect(c.pitch).toBe(1);
  });

  it('touch overrides and triggers', () => {
    const { input, c, key } = setup();
    input.setAxisOverride('roll', 0.4);
    input.setAxisOverride('throttle', 0.7);
    input.setAxisOverride('brake', 2);
    key('KeyA'); // override wins over the keyboard
    for (let i = 0; i < 30; i++) input.update(1 / 60);
    expect(c.roll).toBeCloseTo(0.4);
    expect(c.throttle).toBeCloseTo(0.7);
    expect(c.brake).toBe(1);
    input.setAxisOverride('roll', null);
    input.update(1 / 60);
    expect(c.roll).toBeLessThan(0); // keyboard again
    input.setAxisOverride('throttle', null);
    input.update(1 / 60);
    expect(c.throttle).toBeCloseTo(0.7); // the lever stays where it was
    input.trigger('throttleFull');
    input.trigger('flapsDown');
    input.trigger('lights');
    input.trigger('bogus');
    input.update(1 / 60);
    expect(c.throttle).toBe(1);
    expect(c.flapsDetent).toBe(1);
    expect(c.lightsOn).toBe(false);
  });

  it('reset() syncs the levers with a new aircraft state', () => {
    const { input, c, key } = setup();
    key('KeyD');
    input.update(0.5);
    input.reset({ throttle: 0.45, flapsDetent: 2, gearDown: false, parkingBrake: true, lightsOn: false });
    expect(c).toMatchObject({ throttle: 0.45, flapsDetent: 2, gearDown: false, parkingBrake: true, lightsOn: false, roll: 0, speedbrake: 0 });
    input.update(1 / 60);
    expect(c.roll).toBe(0); // held keys were released
  });

  describe('gamepad (standard mapping)', () => {
    let pad;
    beforeEach(() => {
      pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      vi.stubGlobal('navigator', { getGamepads: () => [null, pad] });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('sticks, triggers and buttons', () => {
      const { input, c, state } = setup();
      pad.axes = [0.5, -1, 0.05, 0];
      pad.buttons[7] = { pressed: true, value: 1 };
      for (let i = 0; i < 5; i++) input.update(0.1);
      expect(input.gamepadConnected).toBe(true);
      expect(c.roll).toBeGreaterThan(0.3);
      expect(c.pitch).toBe(-1); // stick forward = nose down
      expect(c.yaw).toBe(0); // dead zone
      expect(c.throttle).toBeCloseTo(0.3, 2);
      pad.buttons[3] = { pressed: true, value: 1 }; // Y: gear
      pad.buttons[13] = { pressed: true, value: 1 }; // D-pad down: flaps
      input.update(1 / 60);
      expect(c.gearDown).toBe(false);
      expect(c.flapsDetent).toBe(1);
      state.gearDown = false;
      input.update(1 / 60); // still held: no repeat
      expect(c.gearDown).toBe(false);
      expect(c.flapsDetent).toBe(1);
      pad.buttons[0] = { pressed: true, value: 1 };
      input.update(1 / 60);
      expect(c.brake).toBe(1);
    });
  });

  it('dispose removes the listeners', () => {
    const { input, target } = setup();
    input.dispose();
    expect((target.handlers.keydown ?? []).length).toBe(0);
  });
});
