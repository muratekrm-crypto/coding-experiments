// UI dev harness: mounts the real UI with mock data. Screens: window.__screen(name). Perf: window.__perf().
import { UI } from '../ui/UI.js';
import { ROSTER } from '../data/roster.js';
import { Track } from '../track/Track.js';
import { LAIS } from '../data/trackdef.js';

const track = new Track(LAIS);
const ui = new UI(document.getElementById('ui-root'), { roster: ROSTER, track });
window.__ui = ui;
const log = (...a) => console.log(...a);
window.__actions = [];
ui.onAction = (type, payload) => { window.__actions.push({ type, payload }); log('[action]', type, payload && payload.id ? payload.id : payload && payload.key ? payload.key + '=' + payload.value : type === 'start-race' ? JSON.stringify(payload) : ''); };
ui.onSound = (n) => { window.__sounds = (window.__sounds || 0) + 1; };

// ---------------------------------------------------------------- fake 3D car in the preview hole (dev only)
const fake = document.getElementById('fakecar');
fake.innerHTML = `<svg viewBox="0 0 400 130"><defs><linearGradient id="fb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3112d"/><stop offset="1" stop-color="#8a0a1b"/></linearGradient></defs>
<ellipse cx="200" cy="118" rx="170" ry="9" fill="rgba(0,0,0,.35)"/>
<path d="M20 98V78c0-6 4-10 10-11l52-8 36-30c5-4 10-6 16-6h104c8 0 14 3 20 8l34 30 50 8c8 2 12 6 12 14v15c0 3-2 5-5 5H25c-3 0-5-2-5-5z" fill="url(#fb)" stroke="#2a0008" stroke-width="3"/>
<path d="M120 62l30-24c3-3 6-4 10-4h88c5 0 9 2 12 5l28 23z" fill="#bfe3ff" opacity=".85"/>
<rect x="160" y="74" width="80" height="14" rx="4" fill="#fff" opacity=".9"/><text x="200" y="86" text-anchor="middle" font-family="Impact,Arial" font-size="13" fill="#e3112d">95</text>
<circle cx="95" cy="100" r="22" fill="#111" stroke="#444" stroke-width="3"/><circle cx="305" cy="100" r="22" fill="#111" stroke="#444" stroke-width="3"/>
<circle cx="95" cy="100" r="10" fill="#c33"/><circle cx="305" cy="100" r="10" fill="#c33"/></svg>`;
function placeFake() {
  const r = ui.carPreviewRect;
  if (!r || r.width < 10) { fake.style.display = 'none'; return; }
  const w = Math.min(r.width * 1.05, r.height * 2.6), h = w * 0.325;
  Object.assign(fake.style, { display: 'block', left: r.left + (r.width - w) / 2 + 'px', top: r.top + (r.height - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
}
ui.on('preview-rect', placeFake); ui.on('screen', () => requestAnimationFrame(placeFake));

// ---------------------------------------------------------------- mock race state
const player = ROSTER.find((r) => r.id === 'lightning-mcqueen');
function mockState(opts = {}) {
  const n = opts.n || ROSTER.length;
  const pp = opts.playerPos || 14;
  const order = ROSTER.slice(0, n).filter((r) => r !== player);
  // deterministic shuffle
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  order.splice(pp - 1, 0, player);
  const standings = [], cars = [];
  let gap = 0; const L = track.length; const lead = 3 * L + 1200;
  order.forEach((r, i) => {
    if (i > 0) gap += 0.18 + rnd() * 1.4 + (i > n - 4 ? 6 : 0);
    const down = i >= n - 3 ? 1 : 0;
    const e = { id: r.id, number: r.number, name: r.driver, sponsor: r.sponsor, color: r.colors.primary, position: i + 1, gap: i === 0 ? 0 : gap, lapsDown: down,
      lastLap: 41 + rnd(), isPlayer: r === player, inPit: i === 5 || i === 21, retired: i === n - 1 };
    standings.push(e);
    cars.push({ s: (lead - gap * 78) % L, color: r.colors.primary, isPlayer: r === player });
  });
  const gAhead = standings[pp - 1].gap - standings[pp - 2].gap, gBehind = standings[pp].gap - standings[pp - 1].gap;
  return {
    player: { speedKph: opts.speed ?? 296, rpm: opts.rpm ?? 8350, maxRpm: 9000, redlineRpm: 8200, gear: 4, throttle: 0.92, brake: 0, steer: -0.18, fuelPct: opts.fuel ?? 0.62,
      tireWear: [0.82, 0.76, 0.68, 0.71], tireTemp: [96, 104, 88, 93], damage: { front: 0.05, rear: 0.32, left: 0, right: 0.78 }, drafting: true, latG: 1.8,
      lap: 12, bestLap: 40.812, lastLap: 41.236, curLap: 17.402, position: pp, total: n, gapAhead: gAhead, gapBehind: gBehind,
      inPit: !!opts.inPit, pitLimit: 88.5, pitLimiterOn: !!opts.inPit },
    race: { lap: 12, laps: 50, flag: opts.flag || 'green', elapsed: 512.4, mode: opts.mode || 'race' },
    standings, cars,
  };
}
window.__mock = mockState;

const results = () => {
  const rows = ROSTER.map((r, i) => ({ position: i + 1, id: r.id, bestLap: 40.4 + (i * 0.173) % 2.4, totalTime: i === 0 ? 2193.456 : 0, gap: i * 1.37 + (i > 30 ? 40 : 0), lapsDown: i > 32 ? 1 : 0, dnf: i === 35 })).sort(() => 0);
  const me = rows.findIndex((r) => r.id === 'lightning-mcqueen');
  // put McQueen 4th
  const mcq = rows.splice(me, 1)[0]; rows.splice(3, 0, mcq); rows.forEach((r, i) => { r.position = i + 1; r.gap = i * 1.37; r.totalTime = i === 0 ? 2193.456 : 0; r.lapsDown = i > 32 ? 1 : 0; r.dnf = i === 35; });
  rows[5].bestLap = 40.119;
  return { mode: 'race', laps: 50, playerId: 'lightning-mcqueen', rows };
};

const sizes = {};
window.__screen = (name, arg) => {
  const hudOn = name.startsWith('hud');
  ui.hideAll(); ui.showHud(false); ui.hud.reset();
  switch (name) {
    case 'main': ui.showMainMenu(); break;
    case 'carselect': ui.showCarSelect({ selectedId: 'lightning-mcqueen' }); break;
    case 'carselect-field': ui.showCarSelect({ selectedId: 'rusty-cornfuel' }); setTimeout(() => { const c = ui.screens.carselect.cards.get('rusty-cornfuel'); ui.nav.focus(c); }, 50); break;
    case 'carselect-filter': ui.showCarSelect({ selectedId: 'lightning-mcqueen' }); setTimeout(() => { const inp = ui.root.querySelector('.cs-in'); inp.value = 'ke'; inp.dispatchEvent(new Event('input')); }, 30); break;
    case 'setup': ui.showRaceSetup(null, { mode: 'race' }); break;
    case 'setup-tiebreaker': ui.setSetting('preset', 'tiebreaker'); ui.showRaceSetup(null, { mode: 'race' }); break;
    case 'setup-tt': ui.showRaceSetup(null, { mode: 'timetrial' }); break;
    case 'settings': ui.showSettings(); break;
    case 'settings-driving': ui.showSettings(); ui.screens.setup.selectTab(1); break;
    case 'settings-video': ui.showSettings(); ui.screens.setup.selectTab(2); break;
    case 'settings-audio': ui.showSettings(); ui.screens.setup.selectTab(3); break;
    case 'controls': ui.showControls(); break;
    case 'about': ui.showAbout(); break;
    case 'pause': ui.hud.update(mockState()); ui.showHud(true); ui.showPause(); break;
    case 'results': ui.showResults(results()); break;
    case 'loading': ui.showLoading(0.62, 'Building the grandstands…'); break;
    case 'hud': case 'hud-small': case 'hud-xs': ui.showHud(true); ui.hud.reset(); ui.hud.update(mockState(arg || {})); ui.hud.update(mockState(arg || {})); break;
    case 'hud-pit': ui.showHud(true); ui.hud.reset(); ui.hud.update(mockState({ inPit: true, speed: 82, rpm: 3100 })); ui.toast('Pit road speed 55 MPH', 'warn', 60000); ui.radio('Crew Chief', 'Box this lap. Four tyres and fuel.', 60000); break;
    case 'hud-flag': ui.showHud(true); ui.hud.reset(); ui.hud.update(mockState({ flag: 'yellow' })); ui.toast('Caution', 'warn', 60000); break;
    case 'hud-countdown': ui.showHud(true); ui.hud.reset(); ui.hud.update(mockState({ speed: 0, rpm: 4200 })); ui.setCountdown(arg ?? 2); break;
    case 'hud-go': ui.showHud(true); ui.hud.reset(); ui.hud.update(mockState({ speed: 12, rpm: 6200 })); ui.setCountdown('GO'); ui.toast('Green flag', 'good', 60000); break;
    default: throw new Error('unknown screen ' + name);
  }
  hudOn && 0;
  return name;
};

// ---------------------------------------------------------------- perf: hud.update with 40 standings rows
window.__perf = (rows = 40, iters = 3000) => {
  ui.showHud(true);
  const base = mockState();
  while (base.standings.length < rows) { const e = { ...base.standings[base.standings.length - 1] }; e.position = base.standings.length + 1; e.id = e.id + '-x' + e.position; base.standings.push(e); base.cars.push({ ...base.cars[0], isPlayer: false }); }
  ui.hud.reset(); ui.hud.update(base);
  const p = base.player, t0 = performance.now();
  for (let i = 0; i < iters; i++) {
    // animate telemetry like a real frame
    p.speedKph = 200 + 90 * Math.sin(i * 0.02); p.rpm = 6000 + 2800 * Math.sin(i * 0.05); p.throttle = 0.5 + 0.5 * Math.sin(i * 0.03); p.brake = Math.max(0, Math.sin(i * 0.011) - 0.8) * 5;
    p.steer = Math.sin(i * 0.04); p.latG = 2 * Math.sin(i * 0.04); p.curLap += 0.016; p.gapAhead = 0.5 + 0.1 * Math.sin(i * 0.01);
    base.race.elapsed += 0.016;
    for (let k = 0; k < base.cars.length; k++) base.cars[k].s += 1.3;
    for (let k = 0; k < base.standings.length; k += 3) base.standings[k].gap += 0.0004;
    ui.hud.update(base);
  }
  const ms = (performance.now() - t0) / iters;
  return { rows, iters, msPerUpdate: +ms.toFixed(4) };
};
window.__ready = true;
console.log('ui dev ready');
