// Main menu: aircraft / start location / time & weather / graphics / camera / language, over the
// live cinematic camera. Resolves with { aircraft, spawn, time, weather, camera }.
import { pick } from './i18n.js';
import { icon, ggBridgeArt } from './icons.js';
import { AIRCRAFT_DEFS, AIRCRAFT_LIST } from '../aircraft/defs/index.js';
import { SPAWN_LIST } from '../core/spawns.js';
import { WEATHER_PRESETS } from '../core/env.js';

const QUALITIES = ['low', 'medium', 'high', 'ultra'];
const VIEWS = ['chase', 'cockpit', 'free'];
const AC_ICON = { c172: 'planePiston', a320: 'planeJet', f18: 'planeFighter' };
const WX_ICON = { clear: 'sun', fewClouds: 'cloudFew', scattered: 'cloudFew', overcast: 'cloudOvercast', karlFog: 'fog' };

function acSpecLine(id, L) {
  const d = AIRCRAFT_DEFS[id];
  if (id === 'c172') return `${L.menu.acSpecs.c172} · ${d.perf.cruiseKt} kt cruise`;
  if (id === 'a320') return `${L.menu.acSpecs.a320} · M${d.perf.cruiseMach}`;
  return `${L.menu.acSpecs.f18} · Mach ${d.perf.maxMach}`;
}

function hToHHMM(h) {
  h = ((h % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60) % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
const SUNRISE = 7.05, SUNSET = 19.03;
function timeIconName(h) { return (h > SUNRISE - 0.4 && h < SUNSET + 0.4) ? 'sun' : 'moon'; }

export function createMenu(engine, root, defaults, onDone) {
  const state = {
    aircraft: defaults.aircraft || 'c172',
    spawn: defaults.spawn || 'sfo-01r',
    time: defaults.time ?? 17.25,
    weather: defaults.weather || 'fewClouds',
    camera: VIEWS.includes(defaults.camera) ? defaults.camera : 'chase',
    quality: engine.settings.get('quality') || 'high',
  };

  const el = document.createElement('div');
  el.className = 'menu-root';
  root.appendChild(el);

  engine.cameraRig?.setMode?.('cinematic', { instant: true });

  function lang() { return engine.settings.get('language') || 'tr'; }

  function build() {
    const L = pick(lang());
    const acCards = AIRCRAFT_LIST.map((id) => {
      const d = AIRCRAFT_DEFS[id];
      return `<button class="ac-card${id === state.aircraft ? ' on' : ''}" data-ac="${id}">
        <span class="ac-icon">${icon(AC_ICON[id])}</span>
        <span class="ac-short">${d.short}</span>
        <span class="ac-name">${d.name}</span>
        <span class="ac-spec">${acSpecLine(id, L)}</span>
      </button>`;
    }).join('');

    const spawnItems = SPAWN_LIST.map((s) => `<button class="spawn-item${s.id === state.spawn ? ' on' : ''}" data-spawn="${s.id}">${s.label[lang()] || s.label.en}</button>`).join('');

    const wxChips = Object.entries(WEATHER_PRESETS).map(([id, w]) => `<button class="chip${id === state.weather ? ' on' : ''}" data-wx="${id}">${icon(WX_ICON[id] || 'sun', 'icon')} ${w.label[lang()] || w.label.en}</button>`).join('');

    const qualityChips = QUALITIES.map((q) => `<button class="chip${q === state.quality ? ' on' : ''}" data-q="${q}">${L.menu.quality[q]}</button>`).join('');
    const viewChips = VIEWS.map((v) => `<button class="chip${v === state.camera ? ' on' : ''}" data-view="${v}">${L.menu.viewNames[v]}</button>`).join('');

    el.innerHTML = `
      <div class="menu-scrim"></div>
      <div class="menu-panel glass">
        <header class="menu-header">
          <span class="menu-logo">${ggBridgeArt()}</span>
          <div>
            <h1>${L.appTitle}</h1>
            <p class="menu-tagline">${L.tagline}</p>
          </div>
          <div class="menu-lang">
            <button data-lang="tr" class="${lang() === 'tr' ? 'on' : ''}">TR</button>
            <button data-lang="en" class="${lang() === 'en' ? 'on' : ''}">EN</button>
          </div>
        </header>

        <section class="menu-section">
          <h2>${L.menu.aircraft}</h2>
          <div class="ac-cards">${acCards}</div>
        </section>

        <div class="menu-columns">
          <section class="menu-section">
            <h2>${L.menu.startLocation}</h2>
            <div class="spawn-list">${spawnItems}</div>
          </section>
          <section class="menu-section">
            <h2>${L.menu.timeWeather}</h2>
            <div class="time-row">
              <span class="ti" data-time-icon>${icon(timeIconName(state.time))}</span>
              <input type="range" min="0" max="24" step="0.25" value="${state.time}" data-time>
              <span class="time-label" data-time-label>${hToHHMM(state.time)}</span>
            </div>
            <div class="chip-row">${wxChips}</div>
          </section>
        </div>

        <footer class="menu-footer">
          <div class="foot-group"><span>${L.menu.graphics}</span><div class="chip-row">${qualityChips}</div></div>
          <div class="foot-group"><span>${L.menu.view}</span><div class="chip-row">${viewChips}</div></div>
          <button class="fly-btn" data-fly><span class="tri"></span>${L.menu.fly}</button>
        </footer>
        <div class="menu-credits">${L.menu.credits}</div>
      </div>`;

    bind();
  }

  function bind() {
    el.querySelectorAll('[data-ac]').forEach((b) => b.addEventListener('click', () => {
      state.aircraft = b.dataset.ac;
      el.querySelectorAll('[data-ac]').forEach((x) => x.classList.toggle('on', x === b));
    }));
    el.querySelectorAll('[data-spawn]').forEach((b) => b.addEventListener('click', () => {
      state.spawn = b.dataset.spawn;
      el.querySelectorAll('[data-spawn]').forEach((x) => x.classList.toggle('on', x === b));
    }));
    el.querySelectorAll('[data-wx]').forEach((b) => b.addEventListener('click', () => {
      state.weather = b.dataset.wx;
      el.querySelectorAll('[data-wx]').forEach((x) => x.classList.toggle('on', x === b));
      engine.clouds?.setWeather?.(state.weather);
    }));
    el.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
      state.quality = b.dataset.q;
      el.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('on', x === b));
      engine.settings.set('quality', state.quality);
    }));
    el.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
      state.camera = b.dataset.view;
      el.querySelectorAll('[data-view]').forEach((x) => x.classList.toggle('on', x === b));
    }));
    el.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
      engine.settings.set('language', b.dataset.lang);
      build();
    }));
    const timeInput = el.querySelector('[data-time]');
    timeInput?.addEventListener('input', () => {
      state.time = Number(timeInput.value);
      el.querySelector('[data-time-label]').textContent = hToHHMM(state.time);
      el.querySelector('[data-time-icon]').innerHTML = icon(timeIconName(state.time));
      engine.sky?.setTimeOfDay?.(state.time);
    });
    el.querySelector('[data-fly]')?.addEventListener('click', () => {
      onDone({ aircraft: state.aircraft, spawn: state.spawn, time: state.time, weather: state.weather, camera: state.camera });
    });
  }

  build();
  const offLang = engine.events.on('settings', ({ key }) => { if (key === 'language') build(); });

  return {
    destroy() {
      offLang();
      el.remove();
    },
  };
}
