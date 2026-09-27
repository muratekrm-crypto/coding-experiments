// Crash overlay: listens to the 'crash' event itself, offers Restart / Back to Menu.
import { pick } from './i18n.js';
import { KT } from '../core/geo.js';

export function createCrash(engine, root, { onBackToMenu } = {}) {
  const el = document.createElement('div');
  el.className = 'crash-root';
  el.style.display = 'none';
  root.appendChild(el);
  let open = false;

  function build(info) {
    const L = pick(engine.settings.get('language'));
    const speed = info?.speed !== undefined ? `${Math.round(info.speed / KT)} kt` : '';
    const reason = info?.reason ? String(info.reason) : '';
    el.innerHTML = `
      <div class="crash-panel">
        <h1>${L.crash.title}</h1>
        <div class="crash-reason">${[reason, speed].filter(Boolean).join(' · ')}</div>
        <div class="crash-actions">
          <button class="btn accent" data-restart>${L.crash.restart}</button>
          <button class="btn" data-menu>${L.crash.menu}</button>
        </div>
      </div>`;
    el.querySelector('[data-restart]')?.addEventListener('click', () => {
      hide();
      if (engine.aircraft?.reset) engine.aircraft.reset();
      else if (engine.currentFlight) engine.startFlight?.(engine.currentFlight);
    });
    el.querySelector('[data-menu]')?.addEventListener('click', () => { hide(); onBackToMenu?.(); });
  }

  function show(info) { open = true; build(info); el.style.display = 'flex'; }
  function hide() { open = false; el.style.display = 'none'; }

  engine.events.on('crash', (info) => show(info));
  engine.events.on('spawn', () => hide());

  return { get isOpen() { return open; }, show, hide };
}
