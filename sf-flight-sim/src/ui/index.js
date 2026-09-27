// UI orchestrator: loading screen, main menu, pause menu, HUD, minimap/big map, help overlay,
// crash screen, toasts. Owns the single shared "modal" state (only one of menu/pause/help/map is
// open at a time) and centrally drives engine.input.flightEnabled / cameraEnabled while one is —
// see docs/agents/H.md for why this is centralized here instead of scattered per component.
import { ORDER } from '../core/engine.js';
import { createLoading } from './loading.js';
import { createMenu } from './menu.js';
import { createPause } from './pause.js';
import { createHud } from './hud.js';
import { createMapOverlay } from './map.js';
import { createHelp } from './help.js';
import { createCrash } from './crash.js';
import { createToaster } from './toast.js';
import { pick } from './i18n.js';

export async function create(engine, { onProgress } = {}) {
  const root = document.createElement('div');
  root.className = 'ui-layer';
  engine.uiRoot.appendChild(root);

  // Apply the persisted time-flow setting (frozen / real-time / accelerated) to the sim clock.
  engine.time.timeScale = engine.settings.get('timeFlow') ?? 1;
  engine.events.on('settings', ({ key, value }) => { if (key === 'timeFlow') engine.time.timeScale = value; });

  const toaster = createToaster(engine, root);
  const loading = createLoading(engine, root);
  const hud = createHud(engine, root);
  const map = createMapOverlay(engine, root, { onClose: () => closeModal() });

  let modal = null; // null | 'menu' | 'pause' | 'help' | 'map'
  let savedFlight = true;
  function openModal(name) {
    if (modal) return;
    modal = name;
    savedFlight = engine.input.flightEnabled;
    engine.input.flightEnabled = false;
    engine.input.cameraEnabled = false;
  }
  function closeModal() {
    modal = null;
    engine.input.flightEnabled = savedFlight;
    engine.input.cameraEnabled = true;
  }

  const closeHelp = () => { help.close(); closeModal(); };
  const closePause = () => { pause.close(); closeModal(); };
  const help = createHelp(engine, root, { onClose: closeHelp });
  const pause = createPause(engine, root, {
    onResume: closePause,
    onRequestHelp: () => { pause.close(); help.open(); modal = 'help'; },
  });
  const crash = createCrash(engine, root, {
    onBackToMenu: () => {
      const cf = engine.currentFlight;
      const base = cf ? { aircraft: cf.aircraft, spawn: cf.spawn?.id || cf.spawn, time: engine.env.timeOfDay, weather: engine.env.weatherPreset, camera: engine.cameraRig?.mode }
        : { aircraft: 'c172', spawn: 'sfo-01r', time: 17.25, weather: 'fewClouds', camera: 'chase' };
      showMainMenu(base).then((choice) => engine.startFlight?.(choice));
    },
  });

  function showMainMenu(defaults) {
    openModal('menu');
    return new Promise((resolve) => {
      const m = createMenu(engine, root, defaults, (result) => {
        m.destroy();
        closeModal();
        resolve(result);
      });
    });
  }

  onProgress?.(1);

  return {
    name: 'ui',
    order: ORDER.UI,
    onResize(w, h, pr) { hud.onResize(w, h, pr); map.onResize(w, h, pr); },
    update(dt, t) {
      const input = engine.input;
      const gp = input.gamepad;
      if (modal === 'help') {
        if (input.pressed('KeyH') || input.pressed('Escape')) closeHelp();
      } else if (modal === 'map') {
        if (input.pressed('KeyM') || input.pressed('Escape')) map.closeBig();
      } else if (modal === 'pause') {
        if (input.pressed('Escape') || input.pressed('KeyP') || gp?.pressed(9)) closePause();
      } else if (modal === null) {
        if (input.pressed('KeyU') || gp?.pressed(10)) hud.toggle();
        if (input.pressed('KeyH')) { openModal('help'); help.open(); }
        if (input.pressed('KeyM')) { openModal('map'); map.openBig(); }
        if (input.pressed('KeyO') && engine.sky?.setTimeOfDay) {
          // Time of day +/- 30 min (help overlay: "O / Shift+O")
          const h = ((engine.sky.getTimeOfDay?.() ?? engine.env.timeOfDay) + (input.shift ? -0.5 : 0.5) + 24) % 24;
          engine.sky.setTimeOfDay(h);
          const hh = Math.floor(h), mm = Math.round((h - hh) * 60) % 60;
          toaster.toast(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, { ms: 1200 });
        }
        if (engine.ready && (input.pressed('Escape') || input.pressed('KeyP') || gp?.pressed(9))) { openModal('pause'); pause.open(); }
      }
      // While the main menu is open the flight HUD and minimap stay hidden (clean title screen).
      const inMenu = modal === 'menu';
      root.classList.toggle('menu-open', inMenu);
      if (!inMenu) {
        hud.update(dt, t, pick(engine.settings.get('language')));
        map.update(dt);
      }
    },
    dispose() { help.dispose?.(); },
    loading,
    showMainMenu,
    toast: toaster.toast,
    hud, pause, help, map, crash,
  };
}
