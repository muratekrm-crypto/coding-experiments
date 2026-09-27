// Flight input: keyboard shaping (ramps, auto-centre, invert), throttle lever, discrete actions,
// weight-on-wheels gear sync, touch overrides and the binding table.
import { describe, it, expect } from 'vitest';
import { createInput, BINDINGS, BINDING_GROUPS } from './input.js';
import { AIRCRAFT } from './aircraft-configs.js';

function makeCtx(id = 'b737', state = {}) {
  return {
    settings: { invertPitch: false },
    aircraft: { id, config: AIRCRAFT[id], state: { gearDown: true, ...state } },
  };
}

const step = (input, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds - 1e-9; t += dt) input.update(dt);
  return input.controls;
};

describe('keyboard', () => {
  it('ramps the pitch axis smoothly and auto-centres faster', () => {
    const input = createInput(makeCtx());
    input._key('ArrowDown', true);
    input.update(1 / 60);
    expect(input.controls.pitch).toBeGreaterThan(0);
    expect(input.controls.pitch).toBeLessThan(0.1);
    step(input, 0.5);
    expect(input.controls.pitch).toBe(1); // S / ↓ = nose up
    input._key('ArrowDown', false);
    step(input, 0.1);
    expect(input.controls.pitch).toBeGreaterThan(0);
    step(input, 0.2);
    expect(input.controls.pitch).toBe(0);
    input._key('KeyW', true);
    step(input, 1);
    expect(input.controls.pitch).toBe(-1); // W / ↑ = nose down
  });

  it('invertPitch flips the pitch keys', () => {
    const ctx = makeCtx();
    ctx.settings.invertPitch = true;
    const input = createInput(ctx);
    input._key('KeyS', true);
    step(input, 1);
    expect(input.controls.pitch).toBe(-1);
  });

  it('roll and rudder keys', () => {
    const input = createInput(makeCtx());
    input._key('KeyD', true);
    input._key('KeyQ', true);
    step(input, 1);
    expect(input.controls.roll).toBe(1);
    expect(input.controls.yaw).toBe(-1);
  });

  it('throttle lever: R/F ramp, Shift+R full, Shift+F idle', () => {
    const input = createInput(makeCtx());
    input._key('KeyR', true);
    step(input, 1);
    expect(input.controls.throttle).toBeCloseTo(0.5, 1);
    input._key('KeyR', false);
    step(input, 1);
    expect(input.controls.throttle).toBeCloseTo(0.5, 1);
    input._key('KeyF', true, { shiftKey: true });
    expect(input.controls.throttle).toBe(0);
    input._key('KeyF', false);
    input._key('KeyR', true, { shiftKey: true });
    expect(input.controls.throttle).toBe(1);
  });

  it('flaps step one notch and clamp to the aircraft detents', () => {
    const input = createInput(makeCtx('c172'));
    for (let i = 0; i < 6; i++) {
      input._key('BracketRight', true);
      input._key('BracketRight', false);
    }
    input.update(1 / 60);
    expect(input.controls.flapsDetent).toBe(AIRCRAFT.c172.flapDetents.length - 1);
    input._key('KeyZ', true);
    input._key('KeyZ', false);
    expect(input.controls.flapsDetent).toBe(AIRCRAFT.c172.flapDetents.length - 2);
  });

  it('gear toggle is based on the aircraft state and re-syncs if the sim refused it', () => {
    const ctx = makeCtx('b737');
    const input = createInput(ctx);
    input._key('KeyG', true);
    input._key('KeyG', false);
    input.update(1 / 60);
    expect(input.controls.gearDown).toBe(false); // requested up for this frame
    input.update(1 / 60); // sim kept it down (weight on wheels) → controls follow the state
    expect(input.controls.gearDown).toBe(true);
    ctx.aircraft.state.gearDown = false; // airborne and retracted
    input.update(1 / 60);
    expect(input.controls.gearDown).toBe(false);
    input.trigger('gearToggle');
    input.update(1 / 60);
    expect(input.controls.gearDown).toBe(true);
  });

  it('toggles: parking brake, lights, speedbrake; Space holds the brakes; PageUp/Down trim', () => {
    const input = createInput(makeCtx());
    input._key('Period', true);
    input._key('KeyL', true);
    input._key('KeyB', true);
    input._key('Space', true);
    input._key('PageDown', true);
    step(input, 0.5);
    expect(input.controls.parkingBrake).toBe(true);
    expect(input.controls.lightsOn).toBe(false);
    expect(input.controls.speedbrake).toBe(1);
    expect(input.controls.brake).toBe(1);
    expect(input.controls.trim).toBe(1);
    input._key('PageDown', false);
    input._key('PageUp', true);
    input.update(1 / 60);
    expect(input.controls.trim).toBe(-1);
    input._key('Period', false);
    input._key('Period', true, { repeat: true }); // auto-repeat does not toggle again
    expect(input.controls.parkingBrake).toBe(true);
  });
});

describe('touch / API', () => {
  it('setAxisOverride forces an axis until released with null', () => {
    const input = createInput(makeCtx());
    input.setAxisOverride('roll', -0.4);
    input.setAxisOverride('throttle', 0.7);
    input.update(1 / 60);
    expect(input.controls.roll).toBe(-0.4);
    expect(input.controls.throttle).toBe(0.7);
    input.setAxisOverride('roll', null);
    input.setAxisOverride('throttle', null);
    input.update(1 / 60);
    expect(input.controls.roll).toBe(0);
    expect(input.controls.throttle).toBe(0.7); // the lever stays where it was
  });

  it('trigger() actions and reset(state)', () => {
    const input = createInput(makeCtx());
    input.trigger('throttleFull');
    input.trigger('flapsDown');
    input.trigger('speedbrake');
    expect(input.controls.throttle).toBe(1);
    expect(input.controls.flapsDetent).toBe(1);
    expect(input.controls.speedbrake).toBe(1);
    input.reset({ throttle: 0.3, flapsDetent: 2, gearDown: false, parkingBrake: true, speedbrake: 0, lightsOn: true });
    expect(input.controls).toMatchObject({ throttle: 0.3, flapsDetent: 2, gearDown: false, parkingBrake: true, speedbrake: 0, pitch: 0 });
  });

  it('bindings: keyboard codes with tr/en labels grouped for the help screen', () => {
    const input = createInput(makeCtx());
    expect(input.bindings).toBe(BINDINGS);
    for (const b of BINDINGS) {
      expect(Array.isArray(b.keys)).toBe(true);
      expect(typeof b.label.tr).toBe('string');
      expect(typeof b.label.en).toBe('string');
      expect(BINDING_GROUPS[b.group]).toBeTruthy();
    }
    const keys = BINDINGS.flatMap((b) => b.keys);
    for (const k of ['KeyW', 'ArrowUp', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyG', 'Space', 'Period', 'KeyB', 'KeyL', 'PageUp', 'PageDown', 'BracketRight', 'KeyX', 'BracketLeft', 'KeyZ']) {
      expect(keys).toContain(k);
    }
  });
});

describe('gamepad (standard mapping)', () => {
  function withPad(pad, fn) {
    const prev = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
    try {
      fn();
    } finally {
      if (prev) Object.defineProperty(globalThis, 'navigator', prev);
      else delete globalThis.navigator;
    }
  }
  const makePad = () => ({
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  });

  it('sticks with deadzone + expo, triggers drive the throttle, LT at idle brakes, buttons are edge-triggered', () => {
    const pad = makePad();
    withPad(pad, () => {
      const ctx = makeCtx('b737');
      const input = createInput(ctx);
      pad.axes[0] = 0.08; // inside the deadzone
      pad.axes[1] = 1; // stick pulled back = nose up
      input.update(1 / 60);
      expect(input.controls.roll).toBe(0);
      expect(input.controls.pitch).toBeCloseTo(1, 6);
      pad.axes[1] = 0.5;
      input.update(1 / 60);
      expect(input.controls.pitch).toBeGreaterThan(0.1);
      expect(input.controls.pitch).toBeLessThan(0.5); // expo: finer control near centre
      pad.axes[1] = 0;
      pad.buttons[7] = { pressed: true, value: 1 }; // RT
      step(input, 1);
      expect(input.controls.throttle).toBeGreaterThan(0.5);
      pad.buttons[7] = { pressed: false, value: 0 };
      pad.buttons[6] = { pressed: true, value: 1 }; // LT: throttle down, then brakes at idle
      step(input, 2);
      expect(input.controls.throttle).toBe(0);
      input.update(1 / 60);
      expect(input.controls.brake).toBeGreaterThan(0.9);
      pad.buttons[6] = { pressed: false, value: 0 };
      pad.buttons[13] = { pressed: true, value: 1 }; // D-pad down: flaps down once per press
      step(input, 0.5);
      expect(input.controls.flapsDetent).toBe(1);
      pad.buttons[13] = { pressed: false, value: 0 };
      input.update(1 / 60);
      pad.buttons[1] = { pressed: true, value: 1 }; // B: gear toggle
      input.update(1 / 60);
      expect(input.controls.gearDown).toBe(false);
    });
  });
});
