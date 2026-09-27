// Help overlay (KeyH): the full key map from ARCHITECTURE.md §10, Turkish/English, plus gamepad.
import { pick } from './i18n.js';
import { icon } from './icons.js';

const GROUP_ICON = ['gear', 'camera', 'gamepad'];

export function createHelp(engine, root, { onClose } = {}) {
  const el = document.createElement('div');
  el.className = 'help-root';
  el.style.display = 'none';
  root.appendChild(el);
  let open = false;

  function build() {
    const L = pick(engine.settings.get('language'));
    const groups = L.help.groups.map((g, i) => `
      <div class="help-group">
        <h3>${icon(GROUP_ICON[i] || 'gear', 'icon')} ${g.title}</h3>
        ${g.rows.map(([k, d]) => `<div class="help-row"><span class="help-key">${k}</span><span class="help-desc">${d}</span></div>`).join('')}
      </div>`).join('');
    el.innerHTML = `
      <div class="help-panel glass">
        <div class="help-head"><h2>${L.help.title}</h2><button class="btn" data-close>${L.help.close}</button></div>
        <div class="help-groups">${groups}</div>
      </div>`;
    el.querySelector('[data-close]')?.addEventListener('click', () => onClose?.());
  }

  const offLang = engine.events.on('settings', ({ key }) => { if (key === 'language' && open) build(); });

  return {
    get isOpen() { return open; },
    open() { open = true; build(); el.style.display = 'flex'; },
    close() { open = false; el.style.display = 'none'; },
    dispose() { offLang(); },
  };
}
