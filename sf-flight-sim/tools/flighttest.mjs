// Integration flight test in the real app (integrator tool). Physics is stepped manually while the
// render loop is paused, so results don't depend on the (software) GPU speed.
//
//   node tools/flighttest.mjs [baseUrl]
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:5173/';
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
const t0 = Date.now();
await page.goto(`${base}?autostart=1&spawn=sfo-28r&aircraft=c172&quality=low`, { timeout: 300000 });
await page.waitForFunction(() => window.__sim?.time?.frame > 2, null, { timeout: 600000 });
console.log(`boot ${Date.now() - t0} ms`, JSON.stringify(await page.evaluate(() => window.__sim.bootTimings)));

const results = await page.evaluate(async () => {
  const s = window.__sim;
  const KT = 0.514444;
  s.paused = true;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const out = {};
  const waitSpawn = (id, aircraft) =>
    new Promise((res) => {
      const off = s.bus.on('aircraft:changed', () => {
        off();
        res();
      });
      if (aircraft && s.settings.aircraftId !== aircraft) s.settings.set('aircraftId', aircraft);
      if (s.settings.spawnId !== id) s.settings.set('spawnId', id);
      else s.bus.emit('sim:reset');
    });

  const wrap = (d) => ((d + 540) % 360) - 180;
  async function takeoff(aircraft, targetPitch, steer = true) {
    await waitSpawn('sfo-28r', aircraft);
    s.paused = true;
    const a = s.aircraft;
    const st = a.state;
    const c = { ...s.input.controls, throttle: 1, pitch: 0, roll: 0, yaw: 0, brake: 0, parkingBrake: false };
    const vr = a.config.vSpeeds.vr * KT;
    const x0 = st.position.x, z0 = st.position.z;
    const rwyHdg = st.heading;
    let liftoff = null, t = 0, maxOff = 0, groundType = '';
    const hr = (rwyHdg * Math.PI) / 180;
    const dt = 1 / 60;
    for (; t < 150; t += dt) {
      if (st.ias > vr) c.pitch = clamp((targetPitch - st.pitch) * 0.12 - st.angularVelocity.x * 0.5, -1, 1);
      c.roll = clamp(-st.roll * 0.05, -1, 1);
      c.yaw = steer && st.onGround ? clamp(wrap(rwyHdg - st.heading) * 0.2, -1, 1) : 0;
      const off = (st.position.x - x0) * Math.cos(hr) + (st.position.z - z0) * Math.sin(hr);
      maxOff = Math.max(maxOff, Math.abs(off));
      groundType = st.groundType;
      if (!st.onGround && liftoff === null) liftoff = { t: +t.toFixed(1), dist: Math.round(Math.hypot(st.position.x - x0, st.position.z - z0)), ias: Math.round(st.ias / KT) };
      if (liftoff && st.altitudeAGL > 30) c.gearDown = false;
      a.sim.update(dt, c);
      if (st.crashed || st.altitudeAGL > 300) break;
    }
    return { aircraft, steer, maxOffCenterline: Math.round(maxOff), groundType, liftoff, t: +t.toFixed(1), agl: Math.round(st.altitudeAGL), ias: Math.round(st.ias / KT), hdg: Math.round(st.heading), crashed: st.crashed, reason: st.crashReason };
  }

  out.c172 = await takeoff('c172', 9);
  out.b737 = await takeoff('b737', 12);
  out.fa18 = await takeoff('fa18', 14);
  out.b737free = await takeoff('b737', 12, false);
  out.c172free = await takeoff('c172', 9, false);

  // Collision + fly-under tests: place a trimmed aircraft and fly straight.
  async function straight(label, x, y, z, headingDeg, seconds) {
    await waitSpawn('golden-gate', 'c172');
    s.paused = true;
    const a = s.aircraft;
    const st = a.state;
    const spawn = { id: 'test', x, z, alt: y, heading: headingDeg, onGround: false, speed: 100 * KT, flaps: 0, gearDown: true, throttle: 0.7 };
    a.sim.reset(spawn);
    const c = { ...s.input.controls, throttle: 0.7, pitch: 0, roll: 0, yaw: 0 };
    const target = label.includes('bay') ? -20 : y;
    let t = 0;
    const dt = 1 / 60;
    let minY = y;
    for (; t < seconds; t += dt) {
      c.pitch = clamp((target - st.position.y) * 0.02 - st.verticalSpeed * 0.05, -0.6, 0.6);
      c.roll = clamp(-st.roll * 0.05, -1, 1);
      a.sim.update(dt, c);
      minY = Math.min(minY, st.position.y);
      if (st.crashed) break;
    }
    return { label, t: +t.toFixed(1), y: Math.round(st.position.y), crashed: st.crashed, reason: st.crashReason };
  }
  // Salesforce Tower (-1607, -18691): approach from 1.2 km south at 150 m.
  out.salesforce = await straight('into Salesforce Tower @150m', -1607, 150, -18691 + 1200, 0, 40);
  // Golden Gate mid-span (-8766, -22042), bridge axis ~NNW; fly under the deck heading 070 at 35 m from 1.2 km WSW.
  const h = 70 * Math.PI / 180;
  out.ggUnder = await straight('under Golden Gate @35m', -8766 - Math.sin(h) * 1200, 35, -22042 + Math.cos(h) * 1200, 70, 30);
  out.ggDeck = await straight('into Golden Gate deck @74m', -8766 - Math.sin(h) * 1200, 74, -22042 + Math.cos(h) * 1200, 70, 30);
  out.water = await straight('into the bay (target 0 m)', 3000, 20, -12000, 90, 30);
  s.paused = false;
  return out;
});
for (const [k, v] of Object.entries(results)) console.log(k.padEnd(11), JSON.stringify(v));
await page.screenshot({ path: 'shots/flighttest.png', timeout: 240000 });
console.log('console errors:', errors.length ? errors : 'none');
await browser.close();
