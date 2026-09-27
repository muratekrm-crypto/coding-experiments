// Elegant SF-themed loading screen: dusk gradient, stylised Golden Gate line art, progress bar
// with a translated stage label, and rotating Turkish/English tips.
import { pick } from './i18n.js';
import { ggBridgeArt } from './icons.js';

const TIP_INTERVAL = 4600;

export function createLoading(engine, root) {
  const el = document.createElement('div');
  el.className = 'ldg';
  el.style.display = 'none';
  el.innerHTML = `
    <div class="ldg-bg"></div>
    <div class="ldg-bridge">${ggBridgeArt({ big: true })}</div>
    <div class="ldg-title">${pick(engine.settings.get('language')).appTitle}</div>
    <div class="ldg-sub" data-sub></div>
    <div class="ldg-bar-wrap">
      <div class="ldg-bar"><div class="ldg-bar-fill" data-fill></div></div>
      <div class="ldg-stage" data-stage></div>
    </div>
    <div class="ldg-tip" data-tip></div>
  `;
  root.appendChild(el);
  const fill = el.querySelector('[data-fill]');
  const stageEl = el.querySelector('[data-stage]');
  const tipEl = el.querySelector('[data-tip]');
  const subEl = el.querySelector('[data-sub]');

  let tipIdx = 0, tipTimer = null;

  function lang() { return pick(engine.settings.get('language')); }

  function nextTip(instant) {
    const tips = lang().tips;
    if (!tips?.length) return;
    const apply = () => {
      tipIdx = (tipIdx + 1) % tips.length;
      tipEl.textContent = tips[tipIdx];
      tipEl.removeAttribute('data-fade');
    };
    if (instant) { apply(); return; }
    tipEl.setAttribute('data-fade', '');
    setTimeout(apply, 280);
  }

  return {
    show() {
      el.style.display = 'flex';
      el.removeAttribute('data-hide');
      fill.style.width = '0%';
      const L = lang();
      subEl.textContent = L.tagline;
      tipIdx = Math.floor(Math.random() * (L.tips.length || 1));
      tipEl.textContent = L.tips[tipIdx] || '';
      clearInterval(tipTimer);
      tipTimer = setInterval(() => nextTip(false), TIP_INTERVAL);
    },
    setProgress(fraction, label) {
      fill.style.width = `${Math.max(0, Math.min(1, fraction ?? 0)) * 100}%`;
      if (label) stageEl.textContent = lang().stage[label] || label;
    },
    hide() {
      el.setAttribute('data-hide', '');
      clearInterval(tipTimer);
      setTimeout(() => { el.style.display = 'none'; }, 650);
    },
  };
}
