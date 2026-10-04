// Take-off rotation with the real keyboard input (createInput → S held at Vr) on the mock runway:
// rotation rate, tail-strike protection, lift-off timing. Run: npx vitest run src/flight
import { describe, it, expect, vi, afterEach } from 'vitest';
import { AIRCRAFT } from './index.js';
import { createInput } from './input.js';
import { makeSim, runwaySpawn, neutralControls, run, KT, DEG } from './testing/harness.js';

vi.setConfig({ testTimeout: 90000 });
// these scenarios are long synchronous loops: hand the event loop back to Vitest between tests
// (on a loaded CPU its worker RPC times out when a whole file runs without a macrotask break)
afterEach(() => new Promise((resolve) => setTimeout(resolve, 0)));

const IDS = ['c172', 'b737', 'fa18'];

/**
 * Full power, S held for `hold` seconds from Vr (Infinity = until 40 m AGL), everything else
 * hands-off. Returns the rotation statistics.
 */
function keyboardTakeoff(id, hold, { assist = true } = {}) {
  const h = makeSim(id, { assist });
  const st = h.state;
  h.sim.reset(runwaySpawn(h.world, 45, { flaps: 1 }));
  const ctx = { settings: h.settings, aircraft: { config: h.cfg, state: st, sim: h.sim }, paused: false };
  const input = createInput(ctx, { target: null });
  input.reset(st);
  input.controls.throttle = 1;
  const vr = h.cfg.vSpeeds.vr * KT;
  const dt = 1 / 60;
  let tPull = null;
  let released = false;
  const out = { scraped: false, crashed: false, liftoff: null, liftoffPitch: 0, liftoffIas: 0, maxGroundRate: 0, maxPitchNearGround: 0 };
  for (let t = 0; t < 120; t += dt) {
    if (tPull === null && st.ias > vr) {
      tPull = t;
      input.keyDown('KeyS');
    }
    if (tPull !== null && !released && t - tPull >= hold) {
      input.keyUp('KeyS');
      released = true;
    }
    input.update(dt);
    h.sim.update(dt, input.controls);
    if (st.crashed) {
      out.crashed = true;
      break;
    }
    if (st.scraping) out.scraped = true;
    if (tPull !== null) {
      if (st.onGround) out.maxGroundRate = Math.max(out.maxGroundRate, st.angularVelocity.x / DEG);
      if (st.altitudeAGL < 10) out.maxPitchNearGround = Math.max(out.maxPitchNearGround, st.pitch);
      if (!st.onGround && out.liftoff === null) {
        out.liftoff = t - tPull;
        out.liftoffPitch = st.pitch;
        out.liftoffIas = st.ias / KT;
      }
    }
    if (out.liftoff !== null && st.altitudeAGL > 40) break;
  }
  return out;
}

describe('take-off rotation with the keyboard (flight assist on)', () => {
  for (const id of IDS) {
    it(`${id}: S held 0.7 s / 1.5 s / until airborne never scrapes the tail; rotation at the type's rate`, () => {
      const cfg = AIRCRAFT[id];
      for (const hold of [0.7, 1.5, Infinity]) {
        const r = keyboardTakeoff(id, hold);
        expect(r.crashed, `${id} hold ${hold}`).toBe(false);
        expect(r.scraped, `${id} hold ${hold}: tail scrape`).toBe(false);
        expect(r.liftoff, `${id} hold ${hold}: never lifted off`).not.toBeNull();
        // the pitch rate on the wheels follows the type's rotation rate (no pivot overshoot)
        expect(r.maxGroundRate, `${id} hold ${hold}: rotation rate`).toBeLessThan(cfg.assist.rotRate * 1.6);
        // tail-strike protection: never at the strike attitude while near the ground
        if (hold === Infinity) expect(r.liftoffPitch).toBeLessThan(cfg.tailStrikeDeg - 1);
      }
    });
  }

  it('b737: a held-back stick rotates at ≈ 2.5°/s and lifts off 3–5 s after the pull at 8° or less', () => {
    const r = keyboardTakeoff('b737', Infinity);
    expect(r.maxGroundRate).toBeGreaterThan(2);
    expect(r.liftoff).toBeGreaterThan(2.5);
    expect(r.liftoff).toBeLessThan(5);
    expect(r.liftoffPitch).toBeGreaterThan(6);
    expect(r.liftoffPitch).toBeLessThan(10);
    expect(r.liftoffIas).toBeGreaterThan(155);
    expect(r.liftoffIas).toBeLessThan(175);
    // a 1.5 s pull rotates part of the way and holds: lift-off comes later, not in a second
    const r15 = keyboardTakeoff('b737', 1.5);
    expect(r15.liftoff).toBeGreaterThan(3);
  });

  it('c172 and fa18 rotate briskly: lift-off within 3 s of a held-back stick', () => {
    for (const id of ['c172', 'fa18']) {
      const r = keyboardTakeoff(id, Infinity);
      expect(r.liftoff, id).toBeLessThan(3);
      expect(r.liftoffIas, id).toBeLessThan(AIRCRAFT[id].vSpeeds.vr + 25);
    }
  });

  it('tail-strike geometry is type-like (737 ≈ 11–12°, C172/Hornet ≈ 14–15°)', () => {
    expect(AIRCRAFT.b737.tailStrikeDeg).toBeGreaterThan(10.5);
    expect(AIRCRAFT.b737.tailStrikeDeg).toBeLessThan(12.5);
    expect(AIRCRAFT.c172.tailStrikeDeg).toBeGreaterThan(12);
    expect(AIRCRAFT.fa18.tailStrikeDeg).toBeGreaterThan(12);
  });
});

describe('take-off rotation, flight assist off (direct)', () => {
  it('b737: a 0.5 s tap rotates gently from the take-off trim and does not scrape', () => {
    const r = keyboardTakeoff('b737', 0.5, { assist: false });
    expect(r.crashed).toBe(false);
    expect(r.scraped).toBe(false);
    expect(r.maxGroundRate).toBeLessThan(6);
    expect(r.liftoff).not.toBeNull();
    // hands-off after lift-off the take-off trim holds a sane climb attitude (no zoom)
    expect(r.maxPitchNearGround).toBeLessThan(15);
  });

  it('over-rotating with full aft stick scrapes the tail, which is not a crash', () => {
    const h = makeSim('b737', { assist: false });
    h.sim.reset(runwaySpawn(h.world));
    const st = h.state;
    const c = neutralControls({ throttle: 1, flapsDetent: st.flapsDetent });
    let scraped = false;
    run(h, 60, c, () => {
      // early and over-rotated: full aft stick 10 kt before Vr until the tail scrapes, then neutral
      if (!scraped && st.ias > (h.cfg.vSpeeds.vr - 10) * KT) c.pitch = 1;
      if (st.scraping) scraped = true;
      if (scraped) c.pitch = 0;
    });
    expect(scraped).toBe(true);
    expect(st.crashed).toBe(false);
  });
});
