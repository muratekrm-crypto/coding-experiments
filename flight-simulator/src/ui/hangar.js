// Hangar: choose an aircraft, see its real dimensions and performance, tune it in the workshop (internal upgrades
// only), pick a start position and time of day, then fly.
import { FLEET } from '../aircraft/fleet.js';
import { UPGRADES, getUpgrades, setUpgrade } from '../sim/upgrades.js';
import { estimate } from '../sim/flight.js';

const ui = document.getElementById('ui');
const root = document.createElement('div'); root.id = 'hangar'; root.innerHTML = `
  <aside class="hg-list"><div class="hg-head"><span class="logo">TINY<b>·</b>FLIGHT</span><span class="sub">Hangar</span></div><div id="hg-cards"></div></aside>
  <section class="hg-detail">
    <header><div class="hg-kicker" id="hg-kicker"></div><h1 id="hg-name"></h1><p id="hg-like"></p></header>
    <div class="hg-grid" id="hg-specs"></div>
    <h3>Workshop <span>internal upgrades — the airframe stays exactly as built</span></h3>
    <div id="hg-upg"></div>
    <div class="hg-reset"><button id="hg-resetupg" class="ghost">Reset upgrades</button></div>
  </section>
  <footer class="hg-bar">
    <label>Start <select id="hg-start"><option value="runway">Runway 09 threshold</option><option value="approach">Final approach, 3 km out</option><option value="cruise">In flight, 1500 m</option><option value="city">Over the city, 900 m</option></select></label>
    <label>Time <input id="hg-time" type="range" min="4" max="23.5" step="0.25"><span id="hg-timev"></span></label>
    <label>Weather <select id="hg-weather"><option value="clear">Clear</option><option value="few">Few clouds</option><option value="scattered" selected>Scattered</option><option value="broken">Broken</option><option value="overcast">Overcast</option></select></label>
    <button id="hg-fly" class="primary">Fly ▸</button>
    <span class="hint">←/→ choose aircraft · Enter to fly · H for controls</span>
  </footer>`;
ui.appendChild(root);
const $ = id => document.getElementById(id);
export const hangar = { sel: 0, onSelect: null, onFly: null, onTime: null, onWeather: null, start: 'runway', weather: 'scattered' };
const fmt = (v, d = 0) => v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });

function cards() {
  $('hg-cards').innerHTML = FLEET.map((f, i) => `<button class="hg-card${i === hangar.sel ? ' on' : ''}" data-i="${i}"><b>${f.name}</b><span>${f.role}</span><em>${fmt(f.dims.L, 1)} m · ${fmt(f.dims.span, 1)} m span</em></button>`).join('');
  for (const b of $('hg-cards').querySelectorAll('.hg-card')) b.onclick = () => select(+b.dataset.i);
}
function detail() {
  const f = FLEET[hangar.sel], u = getUpgrades(f.id), e = estimate(f, u), base = estimate(f, Object.fromEntries(UPGRADES.map(g => [g.id, 0])));
  $('hg-kicker').textContent = f.role; $('hg-name').textContent = f.name; $('hg-like').textContent = f.like + ' — built at true scale';
  const diff = (a, b, d = 0, better = 1) => { const x = a - b; return Math.abs(x) < Math.pow(10, -d) / 2 ? '' : `<i class="${x * better > 0 ? 'up' : 'dn'}">${x > 0 ? '+' : ''}${fmt(x, d)}</i>`; };
  const cells = [
    ['Length', fmt(f.dims.L, 2) + ' m'], ['Wingspan', fmt(f.dims.span, 2) + ' m'], ['Height', fmt(f.dims.H, 2) + ' m'], ['Wing area', fmt(f.perf.S, 1) + ' m²'],
    ['Mass', fmt(e.mass) + ' kg' + diff(e.mass, base.mass, 0, -1)],
    [f.perf.prop ? 'Power' : 'Thrust', f.perf.prop ? `${f.perf.engines} × ${fmt(f.perf.power / 745.7)} hp` : `${f.perf.engines} × ${fmt(f.perf.thrust / 1000, 1)} kN`],
    ['Top speed (SL)', fmt(e.vmax * 1.94384) + ' kt' + diff(e.vmax * 1.94384, base.vmax * 1.94384)], ['Stall speed', fmt(e.vs * 1.94384) + ' kt' + diff(e.vs * 1.94384, base.vs * 1.94384, 0, -1)],
    ['Climb rate', fmt(e.climb * 196.85) + ' fpm' + diff(e.climb * 196.85, base.climb * 196.85)], ['Thrust / weight', fmt(e.tw, 2) + diff(e.tw, base.tw, 2)],
    ['Roll rate', fmt(e.roll) + ' °/s' + diff(e.roll, base.roll)], ['G limit', '+' + fmt(e.gMax, 1) + ' g' + diff(e.gMax, base.gMax, 1)],
  ];
  if (e.glide) cells.push(['Glide ratio', '1 : ' + e.glide]);
  $('hg-specs').innerHTML = cells.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  $('hg-upg').innerHTML = UPGRADES.map(g => `<div class="upg"><div class="upg-t"><b>${g.name}</b><span>${g.desc}</span></div>
    <div class="upg-c"><button data-k="${g.id}" data-d="-1">−</button><span class="pips">${[1, 2, 3, 4, 5].map(l => `<i class="${l <= u[g.id] ? 'on' : ''}"></i>`).join('')}</span><button data-k="${g.id}" data-d="1">+</button><em>${g.unit}</em></div></div>`).join('');
  for (const b of $('hg-upg').querySelectorAll('button')) b.onclick = () => { const cur = getUpgrades(f.id)[b.dataset.k]; setUpgrade(f.id, b.dataset.k, cur + +b.dataset.d); detail(); };
}
export function select(i) { hangar.sel = (i + FLEET.length) % FLEET.length; cards(); detail(); hangar.onSelect && hangar.onSelect(FLEET[hangar.sel]); }
export function showHangar(v, time) { root.style.display = v ? '' : 'none'; if (v) { $('hg-time').value = time; $('hg-timev').textContent = clock(time); cards(); detail(); } }
const clock = t => `${String(Math.floor(t)).padStart(2, '0')}:${String(Math.round((t % 1) * 60)).padStart(2, '0')}`;
$('hg-time').oninput = () => { const t = +$('hg-time').value; $('hg-timev').textContent = clock(t); hangar.onTime && hangar.onTime(t); };
$('hg-start').onchange = () => { hangar.start = $('hg-start').value; };
$('hg-weather').onchange = () => { hangar.weather = $('hg-weather').value; hangar.onWeather && hangar.onWeather(hangar.weather); };
$('hg-fly').onclick = () => hangar.onFly && hangar.onFly();
$('hg-resetupg').onclick = () => { const f = FLEET[hangar.sel]; for (const g of UPGRADES) setUpgrade(f.id, g.id, 0); detail(); };

/* controls help */
const help = document.createElement('div'); help.id = 'help'; help.style.display = 'none'; help.innerHTML = `<div class="help-card"><h2>Controls</h2><table>
<tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>Pitch: nose up / nose down (<kbd>I</kbd> inverts)</td></tr>
<tr><td><kbd>←</kbd></td><td>Bank / steer <b>right</b> (swapped, as requested)</td></tr>
<tr><td><kbd>→</kbd></td><td>Bank / steer <b>left</b></td></tr>
<tr><td><kbd>Space</kbd></td><td>Throttle up (accelerate) — the lever stays where you leave it</td></tr>
<tr><td><kbd>Shift</kbd></td><td>Throttle down · wheel brakes on the ground · speed brakes in the air at idle</td></tr>
<tr><td><kbd>F</kbd> / <kbd>G</kbd></td><td>Flaps (up · half · full) / landing gear</td></tr>
<tr><td><kbd>A</kbd></td><td>Flight assist on/off (auto-level, turn coordination, stall and g protection)</td></tr>
<tr><td><kbd>C</kbd> · mouse</td><td>Camera: chase · cockpit · orbit · fly-by — drag to look, wheel to zoom</td></tr>
<tr><td><kbd>T</kbd> / <kbd>Y</kbd> · <kbd>W</kbd></td><td>Time of day +1 h / −1 h · cycle the weather</td></tr>
<tr><td><kbd>P</kbd> <kbd>M</kbd> <kbd>V</kbd> <kbd>N</kbd></td><td>Pause · mute · hide HUD · hide map</td></tr>
<tr><td><kbd>R</kbd> / <kbd>Esc</kbd></td><td>Restart / back to the hangar</td></tr></table>
<p>Take-off: full throttle (hold Space), keep straight, gently pull ↑ at rotation speed. Landing: flaps full, gear down, about 3° glide path — the PAPI lights show four whites when high, two red + two white on slope.</p><p class="close">H to close</p></div>`;
ui.appendChild(help);
export function toggleHelp(v) { help.style.display = (v ?? help.style.display === 'none') ? '' : 'none'; }
