import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { AudioSystem, trafficPower, crashIsWater, trafficKey } from './index.js';
import { EventBus } from '../core/bus.js';

function fakeCtx() {
  return {
    THREE, bus: new EventBus(), settings: { volume: 0.7, callouts: true, traffic: true, wind: { speedKt: 8, fromDeg: 280 }, spawnId: 'sfo-28r' },
    camera: new THREE.PerspectiveCamera(), time: { elapsed: 0, dt: 0, frame: 0 }, cameraMode: 'chase', paused: false, manual: true,
    aircraft: { id: 'c172', config: { id: 'c172', engine: 'piston' }, state: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), engineRpm: 0.25, onGround: true } },
  };
}

describe('audio system (no AudioContext yet)', () => {
  it('is inert and safe before the first user gesture', () => {
    const ctx = fakeCtx();
    const sys = new AudioSystem(ctx, { listen: false });
    expect(sys.api.unlocked).toBe(false);
    expect(sys.api.play('ring')).toBe(false);
    expect(sys.api.say('hello')).toBe(false);
    for (let i = 0; i < 10; i++) expect(() => sys.update(1 / 60)).not.toThrow();
    expect(sys.api.stats().unlocked).toBe(false);
    expect(sys.api.stats().context).toBe(null);
    // bus events are handled even without an engine
    expect(() => ctx.bus.emit('aircraft:touchdown', { verticalSpeed: -1 })).not.toThrow();
    expect(() => ctx.bus.emit('aircraft:crash', { reason: 'Ditched in the Bay' })).not.toThrow();
    expect(() => ctx.bus.emit('settings:changed', { key: 'volume', value: 0.2 })).not.toThrow();
  });
  it('switching aircraft re-targets the GPWS profile', () => {
    const ctx = fakeCtx();
    const sys = new AudioSystem(ctx, { listen: false });
    sys.update(1 / 60);
    expect(sys.gpws.profile).toBe('none');
    ctx.aircraft = { id: 'b737', config: { id: 'b737', engine: 'jet' }, state: { ...ctx.aircraft.state } };
    sys.update(1 / 60);
    expect(sys.gpws.profile).toBe('airliner');
    ctx.aircraft = { id: 'fa18', config: { id: 'fa18', engine: 'jet', engineSpec: { afterburner: true } }, state: { ...ctx.aircraft.state } };
    sys.update(1 / 60);
    expect(sys.gpws.profile).toBe('fighter');
  });
});

describe('AI fly-by power from the ambient phase', () => {
  it('take-off/climb loud, taxi quiet, approach in between', () => {
    expect(trafficPower({ phase: 'takeoff' })).toBe(1);
    expect(trafficPower({ phase: 'climb' })).toBe(1);
    expect(trafficPower({ phase: 'taxi' })).toBeLessThan(0.3);
    expect(trafficPower({ phase: 'final' })).toBeGreaterThan(trafficPower({ phase: 'taxi' }));
    expect(trafficPower({ phase: 'rollout', speed: 60 })).toBeGreaterThan(trafficPower({ phase: 'rollout', speed: 10 }));
    expect(trafficPower({ y: 500 }, 5)).toBe(1); // unknown phase, climbing
  });
});

describe('crash sound: splash only for a ditching', () => {
  const waterWorld = { groundAt: (x, z, out) => Object.assign(out, { height: 0, type: 'water' }) };
  const landWorld = { groundAt: (x, z, out) => Object.assign(out, { height: 40, type: 'ground' }) };
  it('collisions are impacts even over the Bay (Bay Bridge deck, Bay ferries)', () => {
    const deck = { x: 2500, y: 60, z: -21000 };
    expect(crashIsWater('Collided with Bay Bridge', deck, waterWorld)).toBe(false);
    expect(crashIsWater('Collided with Bay Ferry — Tiburon', { x: 0, y: 4, z: -25000 }, waterWorld)).toBe(false);
    expect(crashIsWater('Collided with Golden Gate Bridge', deck, waterWorld)).toBe(false);
    expect(crashIsWater('Collided with Salesforce Tower', deck, landWorld)).toBe(false);
  });
  it('the flight model\'s ditch reasons are water', () => {
    expect(crashIsWater('Ditched in the Bay', { x: 0, y: 1, z: 0 }, landWorld)).toBe(true);
    expect(crashIsWater('Ditched in the Pacific', null, null)).toBe(true);
  });
  it('other reasons are decided by what is under the wreck', () => {
    expect(crashIsWater('Crashed into terrain', { x: 0, y: 41, z: 0 }, landWorld)).toBe(false);
    expect(crashIsWater('Hard landing', { x: 0, y: 2, z: 0 }, waterWorld)).toBe(true);
    expect(crashIsWater('Crashed into terrain', { x: 0, y: 200, z: 0 }, waterWorld)).toBe(false); // e.g. a pier/hill edge high above
    expect(crashIsWater('Prop strike', null, null)).toBe(false);
  });
  it('AudioSystem plays a boom for the Bay Bridge (crash event data)', async () => {
    const ctx = fakeCtx();
    ctx.world = waterWorld;
    const sys = new AudioSystem(ctx, { listen: false });
    const events = [];
    sys.engine = { event: (n, d) => events.push([n, d]) }; // stand-in engine: record the event
    sys._crash('Collided with Bay Bridge', { position: { x: 2500, y: 60, z: -21000 }, airspeed: 90 });
    expect(events).toEqual([['crash', expect.objectContaining({ water: false })]]);
  });
});

describe('AI fly-by slots', () => {
  it('follow aircraft by callsign (ambient list entries are pooled objects)', () => {
    expect(trafficKey({ callsign: 'GGA417' })).toBe('GGA417');
    const anon = {};
    expect(trafficKey(anon)).toBe(anon);
  });
});

describe('callouts off: ATC keeps its state silently', () => {
  it('turning callouts back on later never speaks the stale spawn clearance', () => {
    const ctx = fakeCtx();
    ctx.settings.callouts = false;
    const sys = new AudioSystem(ctx, { listen: false });
    const said = [];
    sys.speech = { available: true, busy: false, enqueue: (x) => said.push(x), update() {}, cancelAll() {}, setEnabled() {}, setVolume() {}, stats: () => ({}) };
    sys.engine = { play() {}, event() {}, setPaused() {}, update() {}, updateTraffic() {}, trafficIdle: () => true, stats: () => ({}) };
    // spawn on 28R; 10 s with callouts off: the take-off clearance is due (and dropped)
    for (let i = 0; i < 600; i++) {
      ctx.time.elapsed += 1 / 60;
      sys.update(1 / 60);
    }
    expect(said.length).toBe(0);
    expect(sys.atc.state.initDue).toBe(null); // the state machine ran
    ctx.settings.callouts = true;
    for (let i = 0; i < 60; i++) {
      ctx.time.elapsed += 1 / 60;
      sys.update(1 / 60);
    }
    expect(said.flatMap((e) => e.lines.map((l) => l.text)).join(' ')).not.toMatch(/cleared for takeoff/i);
  });
});

describe('AI fly-by doppler is analytic (camera cuts, slot changes, traffic toggles)', () => {
  const C = 343;
  /** Real AudioSystem traffic code with a stand-in engine that records the targets it is given. */
  function trafficRig() {
    const ctx = fakeCtx();
    ctx.settings.callouts = false;
    ctx.aircraft.state.position.set(1930, 4, 862);
    const sys = new AudioSystem(ctx, { listen: false });
    const log = [];
    sys.engine = {
      play() {}, event() {}, setPaused() {}, update() {}, stats: () => ({}), trafficIdle: () => true,
      updateTraffic(targets, dt, cut) {
        log.push({ cut, t: targets.map((x) => ({ ...x })) });
      },
    };
    const fwd = new THREE.Vector3(0, 0, -1);
    const step = (dt = 1 / 60, move = () => {}) => {
      move(dt);
      ctx.time.dt = dt;
      sys._computeView(ctx.aircraft.state.position, fwd, ctx.cameraMode, dt);
      const cut = sys._trackCamera(dt, sys.view.jump);
      sys.view.jump = false;
      sys._updateTraffic(dt, false, cut);
    };
    return { ctx, sys, log, step };
  }
  /** Exact doppler factor for source/listener velocities (world m/s) and positions. */
  function truth(src, vs, cam, vc) {
    const d = Math.hypot(src.x - cam.x, src.y - cam.y, src.z - cam.z);
    const u = { x: (src.x - cam.x) / d, y: (src.y - cam.y) / d, z: (src.z - cam.z) / d };
    const away = vs.x * u.x + vs.y * u.y + vs.z * u.z;
    const toward = vc.x * u.x + vc.y * u.y + vc.z * u.z;
    return (C + toward) / (C + away);
  }

  it('a camera cut never fakes a radial speed: the doppler is right on the first frame after it', () => {
    const { ctx, log, step } = trafficRig();
    // an airliner taxiing east at 8 m/s ~600 m from the player, publishing speed/heading like ambient
    const A = { callsign: 'GGA101', type: 'airliner', x: 1530, y: 4, z: 412, alpha: 1, phase: 'taxi', speed: 8, heading: 90, vs: 0 };
    ctx.ambient = { aircraft: [A] };
    const move = (dt) => (A.x += 8 * dt);
    const chase = { x: 1942, y: 8, z: 872 };
    const tower = { x: -300, y: 60, z: 200 };
    ctx.camera.position.set(chase.x, chase.y, chase.z);
    for (let i = 0; i < 120; i++) step(1 / 60, move);
    const check = (cam, label) => {
      const got = log.at(-1).t[0];
      const want = truth(A, { x: 8, y: 0, z: 0 }, cam, { x: 0, y: 0, z: 0 });
      expect(got.active, label).toBe(true);
      expect(Math.abs(got.doppler / want - 1), `${label}: ${got.doppler} vs ${want}`).toBeLessThan(0.002);
    };
    check(chase, 'chase steady');
    // cut to the tower and back: every frame after the cut is within 0.2 % of the true value
    ctx.cameraMode = 'tower';
    ctx.camera.position.set(tower.x, tower.y, tower.z);
    step(1 / 60, move);
    expect(log.at(-1).cut).toBe(true);
    for (let i = 0; i < 12; i++) {
      step(1 / 60, move);
      check(tower, `tower +${i + 1} frames`);
    }
    ctx.cameraMode = 'chase';
    ctx.camera.position.set(chase.x, chase.y, chase.z);
    step(1 / 60, move);
    expect(log.at(-1).cut).toBe(true);
    for (let i = 0; i < 12; i++) {
      step(1 / 60, move);
      check(chase, `chase again +${i + 1} frames`);
    }
  });

  it('a moving camera counts (listener velocity), measured after a cut within a frame', () => {
    const { ctx, log, step } = trafficRig();
    // the camera flies north at 70 m/s towards an aircraft holding still 1 km ahead
    const A = { callsign: 'PCR88', type: 'airliner', x: 0, y: 300, z: -1000, alpha: 1, phase: 'hold', speed: 0, heading: 0, vs: 0 };
    ctx.ambient = { aircraft: [A] };
    ctx.camera.position.set(0, 300, 0);
    ctx.aircraft.state.position.set(0, 300, 30);
    ctx.aircraft.state.velocity.set(0, 0, -70);
    const fly = (dt) => {
      ctx.camera.position.z -= 70 * dt;
      ctx.aircraft.state.position.z -= 70 * dt;
    };
    for (let i = 0; i < 60; i++) step(1 / 60, fly);
    const want = (C + 70) / C; // listener approaching a still source
    expect(log.at(-1).t[0].doppler).toBeCloseTo(want, 3);
  });

  it('turning traffic off and on again starts the voices at the true doppler (no history needed)', () => {
    const { ctx, log, step } = trafficRig();
    const A = { callsign: 'FGL180', type: 'airliner', x: 1930 - 1500, y: 400, z: 862, alpha: 1, phase: 'approach', speed: 75, heading: 90, vs: -3.9 };
    ctx.ambient = { aircraft: [A] };
    const move = (dt) => {
      A.x += Math.sqrt(75 * 75 - 3.9 * 3.9) * dt;
      A.y -= 3.9 * dt;
    };
    ctx.camera.position.set(1942, 8, 872);
    for (let i = 0; i < 30; i++) step(1 / 60, move);
    ctx.settings.traffic = false;
    for (let i = 0; i < 600; i++) step(1 / 60, move);
    expect(log.at(-1).t.every((x) => !x.active)).toBe(true);
    ctx.settings.traffic = true;
    step(1 / 60, move);
    const got = log.at(-1).t.find((x) => x.active);
    const vx = Math.sqrt(75 * 75 - 3.9 * 3.9);
    const want = truth(A, { x: vx, y: -3.9, z: 0 }, ctx.camera.position, { x: 0, y: 0, z: 0 });
    expect(want).toBeGreaterThan(1.1); // approaching the camera: clearly shifted up
    expect(got.doppler).toBeCloseTo(want, 3);
    expect(log.at(-1).t.find((x) => x.active).fresh).toBe(true); // the voice jumps to it (no glide)
  });

  it('entries without speed/heading: their own motion is differentiated (camera-independent)', () => {
    const { ctx, log, step } = trafficRig();
    const A = { callsign: 'GGA101', type: 'airliner', x: 1530, y: 4, z: 412, alpha: 1, phase: 'taxi' };
    ctx.ambient = { aircraft: [A] };
    const move = (dt) => (A.x += 8 * dt);
    ctx.camera.position.set(1942, 8, 872);
    for (let i = 0; i < 60; i++) step(1 / 60, move);
    ctx.cameraMode = 'tower';
    ctx.camera.position.set(-300, 60, 200);
    step(1 / 60, move);
    step(1 / 60, move);
    const want = truth(A, { x: 8, y: 0, z: 0 }, ctx.camera.position, { x: 0, y: 0, z: 0 });
    expect(Math.abs(log.at(-1).t[0].doppler / want - 1)).toBeLessThan(0.002);
  });

  it('frozen traffic (replay: the sim is paused) has no doppler of its own', () => {
    const { ctx, sys, log } = trafficRig();
    const A = { callsign: 'GGA101', type: 'airliner', x: 1530, y: 300, z: 412, alpha: 1, phase: 'climb', speed: 80, heading: 90, vs: 8 };
    ctx.ambient = { aircraft: [A] };
    ctx.camera.position.set(1942, 8, 872);
    const fwd = new THREE.Vector3(0, 0, -1);
    for (let i = 0; i < 10; i++) {
      ctx.time.dt = 1 / 60;
      sys._computeView(ctx.aircraft.state.position, fwd, 'replay', 1 / 60);
      sys._trackCamera(1 / 60, false);
      sys._updateTraffic(1 / 60, true, false);
    }
    expect(log.at(-1).t[0].doppler).toBeCloseTo(1, 6);
  });

  it('released slots forget their motion state; nothing grows without bound', () => {
    const { ctx, sys, step } = trafficRig();
    ctx.camera.position.set(1942, 8, 872);
    for (let k = 0; k < 40; k++) {
      // a new anonymous-motion aircraft every 0.5 s, the previous one gone
      ctx.ambient = { aircraft: [{ callsign: `N${k}`, type: 'ga', x: 1900 + k, y: 100, z: 800, alpha: 1 }] };
      for (let i = 0; i < 30; i++) step(1 / 60);
    }
    expect(sys.trafficPrev.size).toBeLessThanOrEqual(3);
  });
});

describe('stats before the first gesture', () => {
  it('report the aircraft\'s engine type and the listener distance without an AudioContext', () => {
    const ctx = fakeCtx();
    ctx.aircraft = { id: 'b737', config: { id: 'b737', engine: 'jet', length: 39.5 }, state: { position: new THREE.Vector3(0, 10, 0), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), engineRpm: 0.25, onGround: true } };
    ctx.camera.position.set(0, 20, 58);
    const sys = new AudioSystem(ctx, { listen: false });
    sys.update(1 / 60);
    const s = sys.stats();
    expect(s.context).toBe(null);
    expect(s.type).toBe('turbofan');
    expect(s.view.distance).toBeCloseTo(Math.hypot(10, 58), 0);
  });
});
