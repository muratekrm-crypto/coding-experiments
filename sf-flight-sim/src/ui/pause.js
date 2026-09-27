// Pause menu: resume / restart / change flight / graphics / volume / time flow / invert pitch /
// language / controls help. Opening it pauses the sim and disables flight+camera input (handled
// by the orchestrator in index.js, which owns the shared modal state).
import { pick } from './i18n.js';
import { icon } from './icons.js';
import { AIRCRAFT_DEFS, AIRCRAFT_LIST } from '../aircraft/defs/index.js';
import { SPAWN_LIST } from '../core/spawns.js';
import { WEATHER_PRESETS } from '../core/env.js';

const QUALITIES = ['low', 'medium', 'high', 'ultra'];
const TIME_FLOWS = [0, 1, 4];

export function createPause(engine, root, { onResume, onRequestHelp } = {}) {
  const el = document.createElement('div');
  el.className = 'pause-root';
  el.style.display = 'none';
  root.appendChild(el);

  let open = false;
  let showFlight = false;
  const ASSIST_KEYS = ['autoTrim', 'bankHold', 'autoRudder'];
  const SETTING_KEY = { autoTrim: 'assistAutoTrim', bankHold: 'assistBankHold', autoRudder: 'assistAutoRudder' };
  const assists = {};
  for (const k of ASSIST_KEYS) assists[k] = engine.settings.get(SETTING_KEY[k]) !== false; // default on
  const flight = { aircraft: 'c172', spawn: 'sfo-01r', time: 17.25, weather: 'fewClouds' };

  function lang() { return engine.settings.get('language') || 'tr'; }

  function build() {
    const L = pick(lang());
    const S = engine.settings;
    const acChips = AIRCRAFT_LIST.map((id) => `<button class="chip${id === flight.aircraft ? ' on' : ''}" data-fac="${id}">${AIRCRAFT_DEFS[id].short}</button>`).join('');
    const spawnOpts = SPAWN_LIST.map((s) => `<option value="${s.id}" ${s.id === flight.spawn ? 'selected' : ''}>${s.label[lang()] || s.label.en}</option>`).join('');
    const wxChips = Object.entries(WEATHER_PRESETS).map(([id, w]) => `<button class="chip${id === flight.weather ? ' on' : ''}" data-fwx="${id}">${w.label[lang()] || w.label.en}</button>`).join('');
    const qualityChips = QUALITIES.map((q) => `<button class="chip${q === S.get('quality') ? ' on' : ''}" data-q="${q}">${L.menu.quality[q]}</button>`).join('');
    const tfChips = TIME_FLOWS.map((v) => `<button class="chip${v === S.get('timeFlow') ? ' on' : ''}" data-tf="${v}">${L.pause.timeFlowNames[v]}</button>`).join('');
    const invertOn = !!S.get('invertPitch');

    el.innerHTML = `
      <div class="pause-panel glass">
        <h1>${L.pause.title}</h1>
        <div class="pause-actions">
          <button class="btn accent" data-resume>${L.pause.resume}</button>
          <button class="btn" data-restart>${L.pause.restart}</button>
        </div>
        <div class="pause-sep"></div>
        <div class="pause-row" data-flight-toggle style="cursor:pointer">
          <span>${L.pause.changeFlight}</span><span class="icon">${icon('gear')}</span>
        </div>
        <div data-flight-panel style="display:${showFlight ? 'flex' : 'none'};flex-direction:column;gap:8px;">
          <div class="chip-row">${acChips}</div>
          <select data-fspawn class="btn" style="width:100%;">${spawnOpts}</select>
          <div class="time-row"><input type="range" min="0" max="24" step="0.25" value="${flight.time}" data-ftime><span class="time-label" data-ftime-label>${String(Math.floor(flight.time)).padStart(2, '0')}:${String(Math.round((flight.time % 1) * 60)).padStart(2, '0')}</span></div>
          <div class="chip-row">${wxChips}</div>
          <button class="btn accent" data-apply-flight>${L.pause.apply}</button>
        </div>
        <div class="pause-sep"></div>
        <div class="pause-row"><span>${L.pause.graphics}</span><div class="chip-row">${qualityChips}</div></div>
        <div class="pause-row vol-row"><span>${icon('speaker', 'icon')} ${L.pause.volume}</span><input type="range" min="0" max="1" step="0.05" value="${S.get('volume')}" data-volume></div>
        <div class="pause-row"><span>${L.pause.timeFlow}</span><div class="chip-row">${tfChips}</div></div>
        <div class="pause-row"><span>${L.pause.invertPitch}</span><button class="chip${invertOn ? ' on' : ''}" data-invert>${invertOn ? 'ON' : 'OFF'}</button></div>
        <div class="pause-row"><span>${L.pause.assists}</span><div class="chip-row">${ASSIST_KEYS.map((k) => `<button class="chip${assists[k] ? ' on' : ''}" data-assist="${k}">${L.pause.assistNames[k]}</button>`).join('')}</div></div>
        <div class="pause-row"><span>${L.pause.language}</span><div class="chip-row">
          <button class="chip${lang() === 'tr' ? ' on' : ''}" data-lang="tr">TR</button>
          <button class="chip${lang() === 'en' ? ' on' : ''}" data-lang="en">EN</button>
        </div></div>
        <div class="pause-sep"></div>
        <div class="pause-actions">
          <button class="btn" data-help>${icon('gamepad', 'icon')} ${L.pause.help}</button>
          <button class="btn" data-close>${L.pause.close}</button>
        </div>
      </div>`;
    bind();
  }

  function bind() {
    el.querySelector('[data-resume]')?.addEventListener('click', () => onResume?.());
    el.querySelector('[data-close]')?.addEventListener('click', () => onResume?.());
    el.querySelector('[data-restart]')?.addEventListener('click', () => {
      if (engine.currentFlight) engine.startFlight?.(engine.currentFlight);
      onResume?.();
    });
    el.querySelector('[data-flight-toggle]')?.addEventListener('click', () => { showFlight = !showFlight; build(); });
    el.querySelectorAll('[data-fac]').forEach((b) => b.addEventListener('click', () => { flight.aircraft = b.dataset.fac; build(); showFlight = true; }));
    el.querySelector('[data-fspawn]')?.addEventListener('change', (e) => { flight.spawn = e.target.value; });
    el.querySelectorAll('[data-fwx]').forEach((b) => b.addEventListener('click', () => { flight.weather = b.dataset.fwx; build(); showFlight = true; }));
    el.querySelector('[data-ftime]')?.addEventListener('input', (e) => {
      flight.time = Number(e.target.value);
      const h = Math.floor(flight.time), m = Math.round((flight.time - h) * 60);
      el.querySelector('[data-ftime-label]').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    });
    el.querySelector('[data-apply-flight]')?.addEventListener('click', () => {
      engine.startFlight?.({ ...flight, camera: engine.cameraRig?.mode || 'chase' });
      onResume?.();
    });
    el.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { engine.settings.set('quality', b.dataset.q); build(); }));
    el.querySelector('[data-volume]')?.addEventListener('input', (e) => engine.settings.set('volume', Number(e.target.value)));
    el.querySelectorAll('[data-tf]').forEach((b) => b.addEventListener('click', () => { engine.settings.set('timeFlow', Number(b.dataset.tf)); build(); }));
    el.querySelector('[data-invert]')?.addEventListener('click', () => { engine.settings.set('invertPitch', !engine.settings.get('invertPitch')); build(); });
    el.querySelectorAll('[data-assist]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.assist;
      assists[k] = !assists[k];
      engine.settings.set(SETTING_KEY[k], assists[k]);
      engine.aircraft?.setAssist?.(k, assists[k]);
      build();
    }));
    el.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => { engine.settings.set('language', b.dataset.lang); build(); }));
    el.querySelector('[data-help]')?.addEventListener('click', () => onRequestHelp?.());
  }

  return {
    get isOpen() { return open; },
    open() {
      open = true;
      if (engine.currentFlight) {
        flight.aircraft = engine.currentFlight.aircraft || flight.aircraft;
        flight.spawn = engine.currentFlight.spawn?.id || flight.spawn;
        flight.time = engine.env.timeOfDay ?? flight.time;
        flight.weather = engine.env.weatherPreset || flight.weather;
      }
      showFlight = false;
      build();
      el.style.display = 'flex';
    },
    close() { open = false; el.style.display = 'none'; },
  };
}
