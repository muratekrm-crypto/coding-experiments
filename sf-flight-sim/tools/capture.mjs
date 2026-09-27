// Cinematic preview capture (integrator tool): renders scripted shots of the REAL app frame by
// frame in manual mode (kinematic aircraft paths + scripted cameras), then encodes MP4 + GIF.
//
//   node tools/capture.mjs [baseUrl] [--out shots/preview] [--size 1280x720] [--fps 24]
//                          [--only gg,downtown] [--stills] [--quality high] [--seconds 3.5]
//
// --stills renders only the first/middle/last frame of each shot (fast framing check).
import { chromium } from 'playwright';
import { mkdirSync, rmSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const base = args[0] && !args[0].startsWith('--') ? args[0] : 'http://127.0.0.1:5173/';
const outDir = opt('out', 'shots/preview');
const [W, H] = opt('size', '1280x720').split('x').map(Number);
const FPS = Number(opt('fps', 24));
const only = opt('only', null)?.split(',');
const stills = args.includes('--stills');
const quality = opt('quality', 'high');
const secondsOverride = opt('seconds', null); // shorten/lengthen every shot (paths scale with speed × seconds)

// Shot list. Each shot is flown at its real speed for `seconds`:
//   line: { x, z | lat, lon, alt, heading (deg true), climb (m/s), turn (deg/s) } — integrated path
//   runwayFinal: { airport, id, fromNm } — straight down the 3° glide path
// Cameras (keyframed by u in 0..1):
//   chase { back, up, side }                     yaw-only frame behind the aircraft
//   orbit { radius, up, from, to }               degrees around the aircraft (0 = behind, 90 = right)
//   fixedRel { along, side, up }                 fixed point relative to the path start frame
//   fixed { lat, lon, alt }                      fixed world point
const SHOTS = [
  {
    name: 'gg',
    title: 'Hornet under the Golden Gate at golden hour',
    aircraft: 'fa18',
    time: 18.1,
    fog: 0.12,
    seconds: 5,
    speedKt: 200,
    throttle: 0.85,
    gear: 0,
    // perpendicular to the deck (axis ≈ 352°): starts 330 m EAST of mid-span (−8791, −22042) and flies
    // west under the deck toward a camera on the ocean side, with the low sun behind the camera
    line: { x: -8464, z: -22088, alt: 42, heading: 262, climb: 1.0, turn: 0 },
    cameras: [[0, { type: 'fixedRel', along: 600, side: 45, up: -14, fov: 46 }]],
  },
  {
    name: 'downtown',
    title: 'Cessna along the Embarcadero skyline',
    aircraft: 'c172',
    time: 11.5,
    fog: 0.2,
    seconds: 5,
    speedKt: 105,
    throttle: 0.75,
    gear: 1,
    // over the water east of the Ferry Building; the camera swings round the right (east) side so the
    // skyline stands behind the aircraft
    line: { lat: 37.7885, lon: -122.3800, alt: 250, heading: 332, climb: 0, turn: -1.2 },
    cameras: [[0, { type: 'orbit', radius: 24, up: -3, from: 70, to: 115, fov: 55 }]],
  },
  {
    name: 'night',
    title: '737 on a night ILS to SFO 28R',
    aircraft: 'b737',
    time: 20.7,
    fog: 0.1,
    seconds: 5,
    speedKt: 145,
    throttle: 0.55,
    gear: 1,
    flaps: 1,
    runwayFinal: { airport: 'SFO', id: '28R', fromNm: 1.45 },
    cameras: [[0, { type: 'chase', back: 58, up: 13, side: -26, fov: 50 }]],
  },
  {
    name: 'karl',
    title: 'Above Karl the Fog, the bridge towers poking through',
    aircraft: 'c172',
    time: 9.4,
    fog: 0.9,
    seconds: 5,
    speedKt: 110,
    throttle: 0.75,
    gear: 1,
    line: { lat: 37.8045, lon: -122.4600, alt: 470, heading: 312, climb: 0, turn: 0.6 },
    cameras: [[0, { type: 'orbit', radius: 22, up: 4, from: 25, to: -20, fov: 58 }]],
  },
]
  .filter((s) => !only || only.includes(s.name))
  .map((s) => (secondsOverride ? { ...s, seconds: Number(secondsOverride) } : s));

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.setDefaultTimeout(900000);
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('[console.error]', m.text().slice(0, 200)));
await page.goto(`${base}?autostart=1&manual=1&quality=${quality}&spawn=golden-gate&aircraft=c172`, { timeout: 900000 });
await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 900000, polling: 500 });
await page.addStyleTag({ content: '#ui-root{display:none!important}' });

// Install the shot runtime in the page.
await page.evaluate(() => {
  const s = window.__sim;
  const T = s.THREE;
  const KT = 0.514444;
  const toLocal = (lat, lon) => {
    // mirror of src/core/geo.js (ORIGIN SFO)
    const phi = (37.6213 * Math.PI) / 180;
    const mLat = 111132.954 - 559.822 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
    const mLon = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi) + 0.118 * Math.cos(5 * phi);
    return { x: (lon + 122.379) * mLon, z: -(lat - 37.6213) * mLat };
  };
  const e = new T.Euler();
  const tmp = new T.Vector3();
  window.__shot = {
    setup(shot) {
      s.settings.set('showHud', false);
      s.settings.set('fog', shot.fog);
      s.settings.set('timeOfDay', shot.time);
      s.env?.setTimeOfDay?.(shot.time, { immediate: true });
      if (s.settings.aircraftId !== shot.aircraft) s.settings.set('aircraftId', shot.aircraft);
      let pts;
      const V = shot.speedKt * KT;
      const dist = V * shot.seconds;
      if (shot.runwayFinal) {
        const rf = shot.runwayFinal;
        const rw = (s.airports?.RUNWAYS || []).find((r) => r.airport === rf.airport && r.id === rf.id);
        const hr = (rw.headingTrue * Math.PI) / 180;
        const fx = Math.sin(hr), fz = -Math.cos(hr);
        const aimX = rw.threshold.x + fx * 300, aimZ = rw.threshold.z + fz * 300;
        pts = [];
        for (let i = 0; i <= 8; i++) {
          const d = rf.fromNm * 1852 - (dist * i) / 8;
          pts.push(new T.Vector3(aimX - fx * d, rw.elevation + 2 + d * Math.tan((3 * Math.PI) / 180), aimZ - fz * d));
        }
      } else {
        const L = shot.line;
        const p0 = L.x !== undefined ? { x: L.x, z: L.z } : toLocal(L.lat, L.lon);
        let x = p0.x, z = p0.z, y = L.alt, h = (L.heading * Math.PI) / 180;
        const n = 24, dt = shot.seconds / n;
        pts = [new T.Vector3(x, y, z)];
        for (let i = 0; i < n; i++) {
          h += (((L.turn ?? 0) * Math.PI) / 180) * dt;
          x += Math.sin(h) * V * dt;
          z -= Math.cos(h) * V * dt;
          y += (L.climb ?? 0) * dt;
          pts.push(new T.Vector3(x, y, z));
        }
      }
      this.start = pts[0].clone();
      this.startHeading = Math.atan2(pts[1].x - pts[0].x, -(pts[1].z - pts[0].z));
      this.curve = new T.CatmullRomCurve3(pts, false, 'centripetal');
      this.shot = shot;
      this.length = this.curve.getLength();
      this.cams = shot.cameras.map(([u, c]) => {
        const cam = { u, ...c };
        if (c.type === 'fixed') {
          const p = toLocal(c.lat, c.lon);
          cam.pos = new T.Vector3(p.x, c.alt, p.z);
        } else if (c.type === 'fixedRel') {
          const fx = Math.sin(this.startHeading), fz = -Math.cos(this.startHeading);
          const rx = Math.cos(this.startHeading), rz = Math.sin(this.startHeading);
          cam.pos = new T.Vector3(
            this.start.x + fx * c.along + rx * c.side,
            this.start.y + c.up,
            this.start.z + fz * c.along + rz * c.side,
          );
        }
        return cam;
      });
      // let the respawned aircraft + progressive systems settle around the first point
      this.pose(0);
      return { length: Math.round(this.length) };
    },
    pose(u) {
      const st = s.aircraft.state;
      const shot = this.shot;
      const V = shot.speedKt * KT;
      const p = this.curve.getPointAt(Math.min(u, 1));
      const t = this.curve.getTangentAt(Math.min(u, 1));
      const du = 0.01;
      const t2 = this.curve.getTangentAt(Math.min(u + du, 1));
      const t1 = this.curve.getTangentAt(Math.max(u - du, 0));
      const h1 = Math.atan2(t1.x, -t1.z), h2 = Math.atan2(t2.x, -t2.z);
      let dh = h2 - h1;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const dtPath = ((2 * du) * this.length) / V;
      const turnRate = dh / Math.max(dtPath, 1e-3);
      const bank = Math.atan((V * turnRate) / 9.81);
      const heading = Math.atan2(t.x, -t.z);
      const pitch = Math.asin(Math.max(-1, Math.min(1, t.y))) + (shot.aoaDeg ?? 3) * (Math.PI / 180);
      e.set(pitch, -heading, -bank, 'YXZ');
      st.position.copy(p);
      st.quaternion.setFromEuler(e);
      st.velocity.copy(t).multiplyScalar(V);
      st.angularVelocity.set(0, 0, 0);
      st.airspeed = st.ias = st.groundSpeed = V;
      st.verticalSpeed = t.y * V;
      st.heading = ((heading * 180) / Math.PI + 360) % 360;
      st.pitch = (pitch * 180) / Math.PI;
      st.roll = (bank * 180) / Math.PI;
      st.altitudeMSL = p.y;
      st.altitudeAGL = p.y - (s.world.terrain ? Math.max(0, s.world.terrain.getHeight(p.x, p.z)) : 0);
      st.throttle = shot.throttle;
      st.engineRpm = Math.min(1, 0.55 + shot.throttle * 0.5);
      st.afterburner = shot.aircraft === 'fa18' && shot.throttle > 0.95 ? 1 : 0;
      st.gearDown = shot.gear > 0.5;
      st.gearPosition = shot.gear;
      st.flaps = shot.flaps ?? 0;
      st.onGround = false;
      st.crashed = false;
      st.crashReason = null;
      st.stall = st.stallWarning = false;
      st.lightsOn = true;
      if (st.surfaces) {
        st.surfaces.aileron = Math.max(-1, Math.min(1, turnRate * 2));
        st.surfaces.elevator = 0.05;
        st.surfaces.rudder = 0;
      }
      return { p, t, heading, bank };
    },
    camera(u, pose) {
      let cam = this.cams[0];
      for (const c of this.cams) if (u >= c.u) cam = c;
      const c3 = s.camera;
      c3.fov = cam.fov ?? 55;
      c3.near = 0.3;
      c3.updateProjectionMatrix();
      if (cam.type === 'fixed' || cam.type === 'fixedRel') {
        c3.position.copy(cam.pos);
        c3.lookAt(pose.p);
        return;
      }
      if (cam.type === 'orbit') {
        const a = ((cam.from + (cam.to - cam.from) * u) * Math.PI) / 180; // 0 = behind, 90 = right
        const hdg = pose.heading;
        // direction from the aircraft to the camera
        const bx = -Math.sin(hdg), bz = Math.cos(hdg); // behind
        const rx = Math.cos(hdg), rz = Math.sin(hdg); // right
        const dx = bx * Math.cos(a) + rx * Math.sin(a), dz = bz * Math.cos(a) + rz * Math.sin(a);
        c3.position.set(pose.p.x + dx * cam.radius, pose.p.y + (cam.up ?? 3), pose.p.z + dz * cam.radius);
        c3.lookAt(pose.p);
        return;
      }
      // chase: offset in a yaw-only frame behind the aircraft (no roll), looking slightly ahead
      const fx = Math.sin(pose.heading), fz = -Math.cos(pose.heading);
      const rx = Math.cos(pose.heading), rz = Math.sin(pose.heading);
      c3.position.set(pose.p.x - fx * cam.back + rx * (cam.side ?? 0), pose.p.y + (cam.up ?? 4), pose.p.z - fz * cam.back + rz * (cam.side ?? 0));
      tmp.copy(pose.p).addScaledVector(pose.t, 30);
      c3.lookAt(tmp);
    },
    async frame(u, dt) {
      const pose = this.pose(u);
      await s.debug.frame(1, dt, { physics: false, beforeRender: () => this.camera(u, pose) });
    },
    // advance the kinematic path without rendering (stills mode keeps motion continuous)
    async step(u, dt) {
      this.pose(u);
      await s.debug.advance(dt, dt, { physics: false });
    },
    async settle(seconds) {
      // progressive systems (city tiles, trees, LOD, fog maps) catch up around the start point
      const pose = this.pose(0);
      await s.debug.advance(seconds, 1 / 30, { physics: false });
      this.camera(0, pose);
      await s.debug.frame(2, 1 / 30, { physics: false, beforeRender: () => this.camera(0, pose) });
    },
  };
});

const framesDir = `${outDir}/frames`;
rmSync(framesDir, { recursive: true, force: true });
mkdirSync(framesDir, { recursive: true });
let n = 0;
for (const shot of SHOTS) {
  const t0 = Date.now();
  const info = await page.evaluate((shot) => window.__shot.setup(shot), shot);
  await page.evaluate(() => window.__shot.settle(6));
  const total = Math.round(shot.seconds * FPS);
  const idx = stills ? [0, Math.floor(total / 2), total - 1] : [...Array(total).keys()];
  let prev = 0;
  for (const i of idx) {
    if (stills && i > prev + 1) {
      // walk the in-between frames without rendering so smoothing/snap logic sees continuous motion
      await page.evaluate(
        async ([a, b, total, dt]) => {
          for (let k = a; k < b; k++) await window.__shot.step(k / (total - 1), dt);
        },
        [prev + 1, i, total, 1 / FPS],
      );
    }
    prev = i;
    await page.evaluate(([u, dt]) => window.__shot.frame(u, dt), [i / (total - 1), 1 / FPS]);
    const file = stills ? `${outDir}/${shot.name}-${i}.jpg` : `${framesDir}/f${String(n++).padStart(5, '0')}.jpg`;
    await page.screenshot({ path: file, type: 'jpeg', quality: 92, timeout: 900000 });
  }
  console.log(`shot ${shot.name}: ${idx.length} frames, path ${info.length} m, ${Math.round((Date.now() - t0) / 1000)} s`);
}
await browser.close();

if (!stills && n > 0) {
  const ffmpeg = execFileSync('python3', ['-c', 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())']).toString().trim();
  const mp4 = `${outDir}/preview.mp4`;
  const gif = `${outDir}/preview.gif`;
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${framesDir}/f%05d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-movflags', '+faststart', mp4]);
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', mp4, '-vf', 'fps=12,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=192[p];[b][p]paletteuse=dither=sierra2_4a', gif]);
  console.log(`encoded ${mp4} and ${gif} from ${readdirSync(framesDir).length} frames`);
}
