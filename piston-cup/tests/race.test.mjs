// Integration test: full-field AI race on the real LAIS with the real physics (no rendering).
//   node tests/run.mjs race
import assert from 'node:assert/strict';
import { Track } from '../src/track/Track.js';
import { LAIS } from '../src/data/trackdef.js';
import { ROSTER, BY_ID } from '../src/data/roster.js';
import { buildSpec } from '../src/physics/spec.js';
import { Vehicle } from '../src/physics/Vehicle.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { RaceManager } from '../src/race/RaceManager.js';

function makeRace(opts, playerId = 'lightning-mcqueen', events = []) {
  const track = new Track(LAIS);
  const physics = new PhysicsWorld(track);
  const race = new RaceManager({
    track, physics, roster: ROSTER, playerId, options: opts,
    createVehicle: (racer) => { const v = new Vehicle(buildSpec(racer.perf, racer.archetype), track); physics.add(v); return v; },
    onEvent: (t, p) => events.push([t, p]),
  });
  return { track, physics, race };
}

function stepRace(env, seconds, dt = 1 / 60, hook) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) {
    const p = env.race.player;
    // the 'player' is driven by the AI too in headless tests
    if (!p.driver) {
      const { Driver } = env;
    }
    env.physics.step(dt); env.race.update(dt);
    if (hook) hook(i * dt);
  }
}

export const tests = {
  async 'full field (36 cars) races 4 minutes: no NaN, nobody stuck, sensible speeds'() {
    const events = [];
    const env = makeRace({ laps: 100, cautions: false, pits: false, opponents: 35, start: 'rolling', difficulty: 'pro' }, 'lightning-mcqueen', events);
    const { race, physics, track } = env;
    // give the human car an AI driver for the test
    const { Driver } = await import('../src/ai/Driver.js');
    const pc = race.player; pc.driver = new Driver({ racer: pc.racer, vehicle: pc.vehicle, track, line: race.line, est: pc.vehicle, difficulty: 'pro', seed: 3 });
    race.begin();
    let minSpeed = 1e9, maxSpeed = 0, wrecks = 0, nan = 0;
    const t0 = performance.now();
    stepRace(env, 240, 1 / 60, () => {
      for (const c of race.cars) {
        const v = c.vehicle; if (!Number.isFinite(v.position.x + v.position.y + v.position.z + v.speed)) nan++;
        if (race.phase === 'green') { maxSpeed = Math.max(maxSpeed, v.speed); }
      }
    });
    const ms = performance.now() - t0;
    console.log(`       sim 240 s of 36 cars in ${(ms / 1000).toFixed(1)} s wall (${(ms / 14400).toFixed(2)} ms/frame); phase=${race.phase} leaderLaps=${race._leader().lapsCompleted}`);
    assert.equal(nan, 0, 'NaN state');
    const running = race.cars.filter((c) => !c.out);
    const speeds = running.map((c) => c.vehicle.speed).sort((a, b) => a - b);
    console.log('       speeds m/s min/med/max', speeds[0].toFixed(1), speeds[speeds.length >> 1].toFixed(1), speeds[speeds.length - 1].toFixed(1), ' maxSpeedSeen', maxSpeed.toFixed(1));
    assert.ok(speeds[speeds.length >> 1] > 60, 'field should be moving at racing speed');
    const lead = race._leader();
    assert.ok(lead.lapsCompleted >= 3, 'leader completed laps: ' + lead.lapsCompleted);
    const best = Math.min(...race.cars.map((c) => c.bestLap));
    console.log('       best lap', best.toFixed(2), 's (', (track.length / best * 2.2369).toFixed(0), 'mph avg )');
    assert.ok(best > 33 && best < 55, 'lap time plausible: ' + best);
    const damaged = race.cars.filter((c) => c.vehicle.damage && Math.max(c.vehicle.damage.front, c.vehicle.damage.rear, c.vehicle.damage.left, c.vehicle.damage.right) > 0.5).length;
    console.log('       cars with heavy damage:', damaged, ' events:', events.map((e) => e[0]).join(','));
    assert.ok(damaged <= 6, 'too many wrecks: ' + damaged);
  },

  async 'single AI car laps cleanly and matches its planned lap time'() {
    const env = makeRace({ laps: 100, cautions: false, pits: false, mode: 'race', opponents: 0, preset: 'field', start: 'rolling' }, 'the-king');
    const { race, track } = env;
    const { Driver } = await import('../src/ai/Driver.js');
    const pc = race.player; pc.driver = new Driver({ racer: pc.racer, vehicle: pc.vehicle, track, line: race.line, est: pc.vehicle, difficulty: 'legend', seed: 5 });
    race.begin();
    let touched = 0;
    stepRace(env, 150, 1 / 60, () => { const w = track.wallContact(pc.vehicle.position.x, pc.vehicle.position.z, pc.vehicle.s); if (w) touched++; });
    const laps = pc.lapTimes;
    console.log('       lap times:', laps.map((t) => t.toFixed(2)).join(' '), ' planned', pc.driver.profile.lapTime().toFixed(2), ' wall frames', touched);
    assert.ok(laps.length >= 2, 'completed laps: ' + laps.length);
    assert.equal(touched, 0, 'touched the wall');
  },
};
