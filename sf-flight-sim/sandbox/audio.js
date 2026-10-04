// Audio sandbox (owner: audio). Audition every part of the synthesized audio system:
//   • scripted flights (audio.scripts.js) played live through the real AudioSystem, with GPWS/ATC speech
//   • a live engine bench (throttle/airspeed/AoA/camera/ground type + toggles)
//   • one-shots, UI chimes, GPWS phrases, ATC clearance + chatter generator
//   • offline checks: OfflineAudioContext renders + measurements + spectrograms (audio.checks.js)
// URL: ?manual=1 (deterministic frames for screenshots), ?script=<id>&t=<s> (pre-roll a script view).
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { AudioSystem } from '../src/audio/index.js';
import { createAtc } from '../src/audio/atc.js';
import { engineType } from '../src/audio/frame.js';
import { SCRIPTS, createRun, createRig, placeCamera, loadConfigs, loadRunways } from './audio.scripts.js';
import { runChecks } from './audio.checks.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const view = $('view');
const canvas = document.createElement('canvas');
view.prepend(canvas);
const ctx = createContext({ canvas, container: view });
window.__ctx = ctx;
const { scene, camera, renderer } = ctx;
ctx.settings.volume = Number($('vol').value);

// --- tiny 3D scene: water, SFO/OAK runways, the aircraft and AI traffic markers --------------
scene.background = new THREE.Color(0x9cc3e4);
scene.fog = new THREE.Fog(0x9cc3e4, 4000, 40000);
scene.add(new THREE.HemisphereLight(0xdfefff, 0x334455, 1.6));
const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
sun.position.set(-1, 2, 1);
scene.add(sun);
const water = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000), new THREE.MeshStandardMaterial({ color: 0x24506b, roughness: 0.6 }));
water.rotation.x = -Math.PI / 2;
scene.add(water);
const grid = new THREE.GridHelper(60000, 300, 0x5b7f99, 0x3b6580);
grid.position.y = 0.3;
scene.add(grid);
const runwayMat = new THREE.MeshStandardMaterial({ color: 0x2f3236, roughness: 0.9 });
const fieldMat = new THREE.MeshStandardMaterial({ color: 0x5e7048, roughness: 1 });

function aircraftMarker(len = 12, color = 0xf2f5f8) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1 });
  const r = len * 0.06;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.7, len, 10), m);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(len * 1.05, r * 0.25, len * 0.16), m);
  wing.position.z = -len * 0.02;
  g.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(len * 0.36, r * 0.2, len * 0.1), m);
  tail.position.z = len * 0.44;
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(r * 0.2, len * 0.17, len * 0.12), m);
  fin.position.set(0, len * 0.09, len * 0.44);
  g.add(fin);
  return g;
}
let player = aircraftMarker();
scene.add(player);
const trafficMarkers = [];

// --- audio system ---------------------------------------------------------------------------
const sys = new AudioSystem(ctx);
ctx.audio = sys.api;
let configs = null;
let runways = null;
let spawns = [];
const ready = (async () => {
  configs = await loadConfigs();
  runways = await loadRunways();
  for (const rw of runways) {
    if (!rw.start || !rw.end) continue;
    const len = Math.hypot(rw.end.x - rw.start.x, rw.end.z - rw.start.z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(rw.widthM ?? 45, 0.4, len), runwayMat);
    m.position.set((rw.start.x + rw.end.x) / 2, (rw.elevation ?? 4) - 0.1, (rw.start.z + rw.end.z) / 2);
    m.rotation.y = -Math.atan2(rw.end.x - rw.start.x, -(rw.end.z - rw.start.z));
    scene.add(m);
    const f = new THREE.Mesh(new THREE.BoxGeometry((rw.widthM ?? 45) * 6, 0.3, len + 400), fieldMat);
    f.position.copy(m.position).y -= 0.3;
    f.rotation.y = m.rotation.y;
    scene.add(f);
  }
  try {
    spawns = (await import('../src/world/airports/spawns.js')).SPAWNS ?? [];
  } catch {
    spawns = [];
  }
  ctx.airports = { RUNWAYS: runways, SPAWNS: spawns };
  const sel = $('atc-spawn');
  for (const s of spawns) sel.append(new Option(s.name?.en ?? s.id, s.id));
})();

// --- runs -----------------------------------------------------------------------------------
let run = null;
let runT = 0;

function setPlayerMarker(config) {
  scene.remove(player);
  player = aircraftMarker(config?.length ?? 12, config?.id === 'fa18' ? 0x2a3f6e : 0xf2f5f8);
  scene.add(player);
}

async function startScript(id) {
  await ready;
  const script = SCRIPTS.find((s) => s.id === id);
  if (!script) return;
  stopRun();
  ctx.settings.wind = { speedKt: 8, fromDeg: 280 };
  run = createRun(script, ctx, configs, runways);
  const over = $('camover').value;
  if (over) run.cam.mode = over;
  if (run.cam.mode === 'flyby' && !run.cam.point) {
    const p = run.rig.ahead(500, 60);
    run.cam.point = { x: p.x, y: run.rig.y + 5, z: p.z };
  }
  runT = 0;
  setPlayerMarker(run.rig.config);
  for (const b of document.querySelectorAll('#scripts button')) b.classList.toggle('on', b.dataset.id === id);
}

function stopRun() {
  run = null;
  ctx.ambient = { aircraft: [] };
  sys.speech?.cancelAll();
  for (const b of document.querySelectorAll('#scripts button, #live-go')) b.classList.remove('on');
}

/** Live bench: a rig whose throttle/speed/… follow the panel controls. */
const live = { gear: 1, flaps: 0, speedbrake: 0, stallWarning: false, overspeed: false, scraping: false };
async function startLive() {
  await ready;
  stopRun();
  const id = $('live-ac').value;
  const config = configs[id];
  const rig = createRig(config);
  const rw = runways.find((r) => r.airport === 'SFO' && r.id === '28R') ?? runways[0];
  const s = rw.start ?? rw.threshold;
  rig.place(s.x + rw.dir.x * 60, s.z + rw.dir.z * 60, rw.headingTrue, { groundY: rw.elevation ?? 4 });
  rig.eng.s.rpm = 0.3;
  live.gear = 1;
  ctx.ambient = { aircraft: [] };
  ctx.aircraft = { id, config, sim: null, state: rig.st };
  const cam = { mode: $('live-cam').value, dist: Number($('live-dist').value) };
  run = {
    live: true, rig, cam, script: { id: 'live', label: `Live ${config.name}` },
    step(t, dt) {
      const st = rig.st;
      rig.throttle = Number($('live-thr').value);
      const target = Number($('live-spd').value) * 0.514444;
      rig.speed += Math.max(-8 * dt, Math.min(8 * dt, target - rig.speed));
      const ground = $('live-ground').value;
      const air = ground === 'air';
      if (air && rig.onGround) rig.y = rig.groundY + 300;
      rig.onGround = !air;
      rig.wheelsOn = air ? [false, false, false] : null;
      st.groundType = air ? 'water' : ground;
      st.aoa = Number($('live-aoa').value);
      st.stallWarning = live.stallWarning;
      st.scraping = live.scraping;
      const ret = !!config.retractableGear;
      st.gearDown = ret ? live.gear > 0.5 : true;
      st.gearPosition += Math.max(-dt / 6, Math.min(dt / 6, (ret ? live.gear : 1) - st.gearPosition));
      st.flaps += Math.max(-dt / 5, Math.min(dt / 5, live.flaps - st.flaps));
      st.speedbrake += Math.max(-dt, Math.min(dt, live.speedbrake - st.speedbrake));
      if (live.overspeed) rig.speed = Math.max(rig.speed, ((config.vSpeeds?.vne ?? 300) + 12) * 0.514444);
      rig.step(dt);
      cam.mode = $('live-cam').value;
      cam.dist = Number($('live-dist').value);
      if (cam.mode === 'flyby') {
        // a fresh fly-by point ahead of the aircraft whenever it has passed the last one
        const p = cam.point;
        const rel = p ? (p.x - rig.x) * Math.sin(rig.heading * Math.PI / 180) - (p.z - rig.z) * Math.cos(rig.heading * Math.PI / 180) : -1e9;
        if (!p || rel < -Math.max(600, rig.speed * 6)) {
          const q = rig.ahead(Math.max(300, rig.speed * 7), cam.dist);
          cam.point = { x: q.x, y: Math.max(rig.y, rig.groundY + 2) + 2, z: q.z };
        }
      } else cam.point = null;
      ctx.time.elapsed = t;
      placeCamera(ctx, rig, cam);
    },
  };
  setPlayerMarker(config);
  $('live-go').classList.add('on');
}

// --- per-frame ------------------------------------------------------------------------------
const tmp = new THREE.Vector3();
let analyser = null;
const ana = $('anacv');
const anaG = ana.getContext('2d');
let anaData = null;

function frame(dt) {
  if (run) {
    runT += dt;
    run.step(runT, dt);
    if (!run.live && runT >= run.script.seconds) stopRun();
  }
  sys.update(ctx.paused ? 0 : dt);
  // visuals
  const st = ctx.aircraft?.state;
  if (st) {
    player.position.copy(st.position);
    player.quaternion.copy(st.quaternion);
    player.visible = ctx.cameraMode !== 'cockpit';
  }
  const list = ctx.ambient?.aircraft ?? [];
  while (trafficMarkers.length < list.length) {
    const m = aircraftMarker(28, 0xd94a3d);
    scene.add(m);
    trafficMarkers.push(m);
  }
  trafficMarkers.forEach((m, i) => {
    const a = list[i];
    m.visible = !!a;
    if (a) {
      m.position.set(a.x, a.y, a.z);
      m.rotation.set(0, (-a.heading * Math.PI) / 180, 0);
    }
  });
  overlay();
  drawAnalyser();
}

function overlay() {
  const st = ctx.aircraft?.state;
  const s = sys.stats();
  const lines = [];
  lines.push(run ? `${run.script.label}${run.live ? '' : `  t=${runT.toFixed(1)} / ${run.script.seconds} s`}` : 'idle — pick a scripted flight or the live bench');
  if (st) {
    lines.push(`rpm/N1 ${(st.engineRpm * 100).toFixed(0)} %  thrust ${(st.thrust / 1000).toFixed(1)} kN  AB ${(st.afterburner * 100).toFixed(0)} %`);
    lines.push(`IAS ${(st.ias / 0.514444).toFixed(0)} kt  AGL ${(st.altitudeAGL / 0.3048).toFixed(0)} ft  ${st.onGround ? `on ${st.groundType}` : 'airborne'}  gear ${(st.gearPosition * 100).toFixed(0)} %  flaps ${(st.flaps * 100).toFixed(0)} %`);
  }
  lines.push(`camera ${ctx.cameraMode}  listener ${s.view.interior ? 'inside' : `${s.view.distance} m`}  engine sound: ${s.engine ? s.type : engineType(ctx.aircraft?.config)}`);
  lines.push(`awake: ${(s.engine?.awake ?? []).join(', ') || '—'}  one-shots ${s.engine?.oneShots ?? 0}  update ${s.updateMs} ms`);
  $('overlay').textContent = lines.join('\n');
  $('ctxstate').textContent = s.context ? `AudioContext: ${s.context.state}, ${s.context.sampleRate} Hz` : 'AudioContext: not created (click anywhere)';
}

function ensureAnalyser() {
  if (analyser || !sys.engine) return;
  analyser = sys.ac.createAnalyser();
  analyser.fftSize = 4096;
  analyser.smoothingTimeConstant = 0.6;
  sys.engine.limiter.connect(analyser);
  anaData = new Float32Array(analyser.frequencyBinCount);
}

function drawAnalyser() {
  const w = ana.clientWidth | 0;
  const h = ana.clientHeight | 0;
  if (!w || !h) return;
  if (ana.width !== w || ana.height !== h) {
    ana.width = w;
    ana.height = h;
    anaG.fillStyle = '#070b10';
    anaG.fillRect(0, 0, w, h);
  }
  ensureAnalyser();
  if (!analyser) {
    anaG.fillStyle = '#070b10';
    anaG.fillRect(0, 0, w, h);
    anaG.fillStyle = '#8fa3b8';
    anaG.font = '12px system-ui';
    anaG.fillText('Live spectrogram (30 Hz – 16 kHz, log) appears here once audio is enabled.', 12, 20);
    return;
  }
  analyser.getFloatFrequencyData(anaData);
  // scroll left by 2 px and draw the new column on the right; spectrum curve on top
  anaG.drawImage(ana, -2, 0);
  const binHz = sys.ac.sampleRate / analyser.fftSize;
  for (let y = 0; y < h; y++) {
    const f = 30 * Math.pow(16000 / 30, 1 - y / (h - 1));
    const v = anaData[Math.min(anaData.length - 1, Math.round(f / binHz))];
    const t = Math.max(0, Math.min(1, (v + 110) / 90));
    anaG.fillStyle = `rgb(${Math.round(255 * Math.min(1, t * 1.6))},${Math.round(200 * t * t)},${Math.round(120 * Math.sqrt(t) * (1 - t) + 30 * t)})`;
    anaG.fillRect(w - 2, y, 2, 1);
  }
}

// --- panel wiring ---------------------------------------------------------------------------
$('unlock').onclick = () => sys.unlock();
$('vol').oninput = (e) => {
  const v = Number(e.target.value);
  $('volv').textContent = v.toFixed(2);
  ctx.settings.volume = v;
  ctx.bus.emit('settings:changed', { key: 'volume', value: v });
};
$('volv').textContent = Number($('vol').value).toFixed(2);
$('callouts').onchange = (e) => {
  ctx.settings.callouts = e.target.checked;
  ctx.bus.emit('settings:changed', { key: 'callouts', value: e.target.checked });
};
$('traffic').onchange = (e) => {
  ctx.settings.traffic = e.target.checked;
  ctx.bus.emit('settings:changed', { key: 'traffic', value: e.target.checked });
};
for (const s of SCRIPTS) {
  const b = document.createElement('button');
  b.textContent = `▶ ${s.label}  (${s.seconds} s)`;
  b.dataset.id = s.id;
  b.onclick = () => startScript(s.id);
  $('scripts').append(b);
}
$('stop').onclick = stopRun;
$('live-go').onclick = startLive;
for (const id of ['live-thr', 'live-spd', 'live-aoa']) {
  const upd = () => ($(`${id}v`).textContent = $(id).value);
  $(id).addEventListener('input', upd);
  upd();
}
for (const b of document.querySelectorAll('[data-live]')) {
  b.onclick = () => {
    const k = b.dataset.live;
    if (k === 'gear') live.gear = live.gear > 0.5 ? 0 : 1;
    else if (k === 'flaps') live.flaps = live.flaps >= 0.99 ? 0 : Math.round((live.flaps + 1 / 3) * 3) / 3;
    else if (k === 'speedbrake') live.speedbrake = live.speedbrake > 0.5 ? 0 : 1;
    else live[k] = !live[k];
    b.classList.toggle('on', k === 'gear' ? live.gear < 0.5 : k === 'flaps' ? live.flaps > 0 : !!live[k] && live[k] !== 0);
  };
}
for (const b of document.querySelectorAll('[data-ev]')) {
  b.onclick = async () => {
    await sys.unlock();
    const e = sys.engine;
    if (!e) return;
    const k = b.dataset.ev;
    if (k.startsWith('td-')) e.event('touchdown', { sink: { 'td-soft': 0.5, 'td-firm': 1.8, 'td-hard': 4 }[k], groundSpeed: 65, scale: 1 });
    else if (k === 'crash') e.event('crash', { water: false, size: 1 });
    else if (k === 'splash') e.event('crash', { water: true, size: 1 });
    else if (k === 'gear') e.event('gear', { down: true, type: engineType(ctx.aircraft?.config ?? { engine: 'jet' }) === 'piston' ? 'turbofan' : engineType(ctx.aircraft.config) });
  };
}
for (const b of document.querySelectorAll('[data-ui]')) b.onclick = async () => (await sys.unlock(), sys.play(b.dataset.ui));
const GPWS = ['One thousand', 'Five hundred', 'Minimums', 'One hundred', 'Fifty', 'Forty', 'Thirty', 'Twenty', 'Ten', 'Sink rate. Sink rate.', 'Pull up', 'Terrain. Terrain.', 'Too low. Gear.', 'Bank angle. Bank angle.'];
for (const t of GPWS) {
  const b = document.createElement('button');
  b.textContent = t.replace(/\..*$/, '');
  b.onclick = async () => {
    await sys.unlock();
    if (/pull up/i.test(t)) sys.play('whoop');
    sys.say(t, { role: 'gpws', priority: 50, interrupt: true });
  };
  $('gpws').append(b);
}

function speakExchange(e) {
  $('atc-text').innerHTML = e.lines.map((l) => `<div><b>${l.role}</b>: ${l.text}</div>`).join('');
  sys.speech?.enqueue({ ...e, priority: 20 });
}
$('atc-clear').onclick = async () => {
  await ready;
  await sys.unlock();
  const spawn = spawns.find((s) => s.id === $('atc-spawn').value) ?? spawns[0];
  const id = $('live-ac').value;
  const atc = createAtc({ seed: (Math.random() * 1e6) | 0 });
  const wind = { speedKt: Number($('atc-wspd').value), fromDeg: Number($('atc-wdir').value) };
  atc.reset({ aircraftId: id, type: engineType(configs[id]), spawn, runways, wind });
  const p = { x: spawn?.x ?? 0, z: spawn?.z ?? 0, altFt: (spawn?.alt ?? 0) / 0.3048, aglFt: spawn?.onGround ? 0 : (spawn?.alt ?? 300) / 0.3048, vsFpm: 0, iasKt: 0, gsKt: 0, heading: spawn?.heading ?? 0, track: spawn?.heading ?? 0, onGround: !!spawn?.onGround, crashed: false, gearDown: true };
  for (let i = 0; i < 40; i++) {
    const out = atc.update(p, [], 0.1);
    if (out.length) return speakExchange(out[0]);
  }
};
$('atc-chatter').onclick = async () => {
  await ready;
  await sys.unlock();
  const atc = createAtc({ seed: (Math.random() * 1e6) | 0 });
  const codes = ['GGA', 'PCR', 'BYL', 'SRA', 'FGL', 'CSD', 'TPA', 'RWX'];
  const phases = ['approach', 'final', 'rollout', 'taxi', 'lineup', 'takeoff', 'climb', 'departure', 'goaround'];
  const rws = ['SFO-28R', 'SFO-28L', 'SFO-01R', 'SFO-01L'];
  for (let i = 0; i < 20; i++) {
    const phase = phases[(Math.random() * phases.length) | 0];
    const a = { x: 2000, y: phase === 'approach' ? 1500 : 300, z: 2000, heading: 298, type: 'airliner', callsign: `${codes[(Math.random() * codes.length) | 0]}${100 + ((Math.random() * 1800) | 0)}`, phase, runway: rws[(Math.random() * rws.length) | 0] };
    const freq = { approach: 'norcal', departure: 'norcal', taxi: 'ground' }[phase] ?? 'tower';
    const e = atc.chatterFor(a, atc.trafficPhase(a), freq);
    if (e) return speakExchange(e);
  }
};
ctx.bus.on('audio:say', (x) => {
  $('say').innerHTML = `<span class="role">${x.role}</span>${x.text}`;
});

// --- offline checks -------------------------------------------------------------------------
function renderResults(results) {
  const el = $('results');
  el.classList.add('show');
  el.innerHTML = results
    .map((r) => {
      const rows = r.checks.map((c) => `<tr><td class="${c.pass ? 'pass' : 'fail'}">${c.pass ? '✓' : '✗'}</td><td>${c.name}</td><td>${c.value}</td><td class="muted">${c.expect}</td></tr>`).join('');
      const say = r.speech.length ? `<div class="muted">spoken: ${r.speech.map((s) => `[${s.t}s] ${s.text}`).join(' · ')}</div>` : '';
      return `<div class="result-card"><b class="${r.pass ? 'pass' : 'fail'}">${r.pass ? 'PASS' : 'FAIL'}</b> <b>${r.label}</b> <span class="muted">${r.perf.realtimeX}× realtime, update ${r.perf.tickMsPerFrame} ms/frame</span>
        ${r.spectrogram ? `<img src="${r.spectrogram}" alt="spectrogram ${r.id}">` : ''}<table>${rows}</table>${say}</div>`;
    })
    .join('');
}

/** Runs the offline checks (all scripts or `ids`), shows them, returns a JSON-able summary. */
async function checks(ids, { images = false } = {}) {
  await ready;
  $('status').textContent = 'rendering…';
  const results = await runChecks(ids, { onProgress: (s) => ($('status').textContent = `rendering ${s.id}…`) });
  renderResults(results);
  const failed = results.filter((r) => !r.pass).length;
  $('status').textContent = `${results.length - failed}/${results.length} scripts pass`;
  return results.map((r) => ({ ...r, spectrogram: images ? r.spectrogram : undefined }));
}
$('checks').onclick = () => checks();

// --- loop -----------------------------------------------------------------------------------
function resize() {
  const w = view.clientWidth;
  const h = view.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}
ctx.bus.on('viewport:resize', resize);
resize();
startLoop(ctx, [{ update: (dt) => frame(dt) }]);

window.__audio = { sys, ctx, scripts: SCRIPTS, startScript, startLive, stopRun, checks, ready };

// pre-roll a script view (screenshots): ?script=b737-approach&t=30
if (params.has('script')) {
  ready.then(async () => {
    await startScript(params.get('script'));
    const t = Number(params.get('t') ?? 0);
    for (let k = 0; k < Math.round(t * 30); k++) {
      runT += 1 / 30;
      run?.step(runT, 1 / 30);
      sys.update(1 / 30);
    }
    window.__prerolled = true;
  });
}
void tmp;
