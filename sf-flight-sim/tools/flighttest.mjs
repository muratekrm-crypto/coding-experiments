// Integration flight tests in the REAL app (terrain, airports, city, landmarks all loaded).
// Physics is stepped directly (manual mode), so results don't depend on the software GPU.
//
//   node tools/flighttest.mjs [baseUrl=http://127.0.0.1:5173/]
//
// Checks: take-off of every aircraft on SFO 28R with NO rudder input (assist must keep it on the
// centreline), an ILS approach + landing on 28R flown by a simple autopilot, and collisions /
// ditching (Salesforce Tower, under/into the Golden Gate deck, into the Bay).
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:5173/';
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(600000);
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
const t0 = Date.now();
await page.goto(`${base}?autostart=1&manual=1&quality=low&traffic=0&spawn=sfo-28r&aircraft=c172`, { timeout: 600000 });
await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 600000, polling: 500 });
console.log(`boot ${Date.now() - t0} ms`, JSON.stringify(await page.evaluate(() => window.__sim.bootTimings)));

const results = await page.evaluate(async () => {
  const s = window.__sim;
  const KT = 0.514444;
  const DEG = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
  s.paused = true; // systems stay frozen; we step the flight model directly
  const out = {};

  // settings changes respawn synchronously (main.js listens to 'settings:changed')
  const respawn = (spawnId, aircraft) => {
    const before = s.aircraft;
    s.settings.set('spawnId', spawnId);
    if (aircraft) s.settings.set('aircraftId', aircraft);
    if (s.aircraft === before) s.bus.emit('sim:reset');
    return s.aircraft;
  };
  const baseControls = () => ({ ...s.input.controls, pitch: 0, roll: 0, yaw: 0, brake: 0, parkingBrake: false, speedbrake: 0, trim: 0 });

  // --- take-offs: full power, no rudder, rotate at Vr ------------------------------------
  async function takeoff(aircraft, targetPitch) {
    const a = await respawn('sfo-28r', aircraft);
    const st = a.state;
    const c = { ...baseControls(), throttle: 1, flapsDetent: st.flapsDetent, gearDown: true };
    const vr = a.config.vSpeeds.vr * KT;
    const x0 = st.position.x, z0 = st.position.z;
    const hr = (st.heading * Math.PI) / 180;
    const nx = Math.cos(hr), nz = Math.sin(hr); // unit vector to the right of the runway heading
    let liftoff = null, maxOff = 0, t = 0;
    const dt = 1 / 60;
    for (; t < 150; t += dt) {
      if (st.ias > vr) c.pitch = clamp((targetPitch - st.pitch) * 0.1 - st.angularVelocity.x * 0.4, -1, 1);
      if (!st.onGround && !liftoff) liftoff = { t: +t.toFixed(1), dist: Math.round(Math.hypot(st.position.x - x0, st.position.z - z0)), ias: Math.round(st.ias / KT) };
      if (st.onGround || st.altitudeAGL < 5) maxOff = Math.max(maxOff, Math.abs((st.position.x - x0) * nx + (st.position.z - z0) * nz));
      if (liftoff && st.altitudeAGL > 30) c.gearDown = false;
      a.sim.update(dt, c);
      if (st.crashed || st.altitudeAGL > 300) break;
    }
    return { liftoff, maxOffCenterlineM: +maxOff.toFixed(1), t: +t.toFixed(1), agl: Math.round(st.altitudeAGL), ias: Math.round(st.ias / KT), crashed: st.crashed, reason: st.crashReason };
  }
  out.takeoff_c172 = await takeoff('c172', 8);
  out.takeoff_b737 = await takeoff('b737', 12);
  out.takeoff_fa18 = await takeoff('fa18', 12);

  // --- ILS approach + landing on 28R with a simple autopilot -----------------------------
  async function land(aircraft) {
    const a = await respawn('final-28r', aircraft);
    const st = a.state;
    const rw = (s.airports?.RUNWAYS || []).find((r) => r.airport === 'SFO' && r.id === '28R');
    if (!rw) return { error: 'RUNWAYS 28R missing' };
    const hdg = rw.headingTrue;
    const hr = hdg * DEG;
    const fx = Math.sin(hr), fz = -Math.cos(hr); // runway forward
    const rx = Math.cos(hr), rz = Math.sin(hr); // runway right
    const aim = { x: rw.threshold.x + fx * 300, z: rw.threshold.z + fz * 300 }; // aiming point
    const vapp = (a.config.vSpeeds.vref + 5) * KT;
    const c = { ...baseControls(), throttle: st.throttle, flapsDetent: a.config.flapDetents.length - 1, gearDown: true };
    let touchdown = null;
    let crossNow = 0;
    const td = s.bus.once('aircraft:touchdown', (e) => (touchdown = { vsFpm: Math.round(e.verticalSpeed / 0.00508), gsKt: Math.round(e.groundSpeed / KT), offCenterlineM: +crossNow.toFixed(1) }));
    let t = 0, stopped = null, maxOff = 0;
    const dt = 1 / 60;
    for (; t < 400; t += dt) {
      const dx = st.position.x - aim.x, dz = st.position.z - aim.z;
      const along = -(dx * fx + dz * fz); // distance before the aiming point
      const cross = dx * rx + dz * rz; // + = right of centreline
      crossNow = cross;
      const gsAlt = rw.elevation + Math.max(along, 0) * Math.tan(3 * DEG) + (a.config.gearHeight ?? 2);
      if (st.onGround) {
        c.throttle = 0; c.pitch = 0; c.roll = 0; c.brake = st.groundSpeed > 3 ? 0.7 : 1; c.speedbrake = 1;
        maxOff = Math.max(maxOff, Math.abs(cross));
        if (st.groundSpeed < 0.5) { stopped = { t: +t.toFixed(1), rolloutM: Math.round(-along) }; break; }
      } else {
        const agl = st.altitudeAGL;
        // lateral: track (not heading) toward the centreline, so the wind drift is corrected
        const trk = (Math.atan2(st.velocity.x, -st.velocity.z) * 180) / Math.PI;
        const trkCmd = hdg - clamp(cross * 0.35, -25, 25);
        const bankCmd = clamp(wrap(trkCmd - trk) * 2.5, -25, 25);
        c.roll = clamp((bankCmd - st.roll) * 0.06, -1, 1);
        // vertical: follow the 3° path, flare below ~12 m
        let vsCmd = clamp((gsAlt - st.position.y) * 0.25 - Math.tan(3 * DEG) * st.groundSpeed, -8, 4);
        if (agl < 12) vsCmd = -0.6 - agl * 0.08;
        c.pitch = clamp((vsCmd - st.verticalSpeed) * 0.08 - st.angularVelocity.x * 0.3, -1, 1);
        c.throttle = agl < 8 ? 0 : clamp(c.throttle + (vapp - st.ias) * 0.02 * dt * 10, 0.05, 1);
      }
      a.sim.update(dt, c);
      if (st.crashed) break;
    }
    td();
    return { touchdown, stopped, maxOffCenterlineM: +maxOff.toFixed(1), crashed: st.crashed, reason: st.crashReason, groundType: st.groundType };
  }
  out.land_c172 = await land('c172');
  out.land_b737 = await land('b737');

  // --- straight-line collision / ditching tests (level flight, simple altitude hold) -----
  async function straight(label, x, y, z, heading, seconds, targetY = y) {
    const a = await respawn('golden-gate', 'c172');
    const st = a.state;
    a.sim.reset({ id: 'test', x, z, alt: y, heading, onGround: false, speed: 100 * KT, flaps: 0, gearDown: true, throttle: 0.7 });
    const c = { ...baseControls(), throttle: 0.7, gearDown: true, flapsDetent: 0 };
    let t = 0;
    const dt = 1 / 60;
    for (; t < seconds; t += dt) {
      c.pitch = clamp((targetY - st.position.y) * 0.02 - st.verticalSpeed * 0.05, -0.6, 0.6);
      c.roll = clamp(-st.roll * 0.05, -1, 1);
      a.sim.update(dt, c);
      if (st.crashed) break;
    }
    return { label, t: +t.toFixed(1), y: Math.round(st.position.y), crashed: st.crashed, reason: st.crashReason };
  }
  const h = (70 * Math.PI) / 180;
  const gg = { x: -8766, z: -22042 };
  out.salesforce = await straight('into Salesforce Tower @150 m (expect crash)', -1607, 150, -18691 + 1200, 0, 40);
  out.ggUnder = await straight('under Golden Gate @35 m (expect clear)', gg.x - Math.sin(h) * 1200, 35, gg.z + Math.cos(h) * 1200, 70, 30);
  out.ggDeck = await straight('into Golden Gate deck @72 m (expect crash)', gg.x - Math.sin(h) * 1200, 72, gg.z + Math.cos(h) * 1200, 70, 30);
  out.ditch = await straight('descend into the Bay (expect ditch)', 3000, 20, -12000, 90, 30, -20);
  s.paused = false;
  return out;
});
for (const [k, v] of Object.entries(results)) console.log(k.padEnd(14), JSON.stringify(v));
console.log('console errors:', errors.length ? [...new Set(errors)].slice(0, 20) : 'none');
await browser.close();
