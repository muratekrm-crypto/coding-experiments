// Loading screen: full-bleed hero (procedural SVG art underneath; real screenshots src/ui/img/hero-*.jpg
// cross-fade on top with a slow Ken Burns drift), brand block, rotating tips/trivia, stage label and
// a thin progress bar. API used by main.js: show(), setProgress(p, label), hide().
import { h, icon } from './dom.js';
import { t } from './i18n.js';
import { heroSVG } from './hero.js';

/** Loading-screen photos. Replace the files (1920x1080 JPG, ~150-300 KB) to change the art; add more names here. */
export const HERO_IMAGES = ['src/ui/img/hero-1.jpg', 'src/ui/img/hero-2.jpg', 'src/ui/img/hero-3.jpg'];
const STAGES = new Set(['data', 'pipeline', 'sky', 'terrain', 'water', 'landmarks', 'airport', 'city', 'photoreal', 'clouds', 'traffic', 'aircraft', 'camera', 'audio', 'warmup', 'shaders', 'ready', 'boot']);

export class LoadingScreen {
  constructor(ui) {
    this.ui = ui; this.el = null; this.p = 0; this.shownP = 0; this._timers = [];
    this.stage = 'boot'; this.detail = ''; this.slides = []; this.slide = -1;
  }
  _build() {
    const tipIdx = Math.floor(Math.random() * 64);
    this.tipIndex = tipIdx;
    const art = h('div.hx-hero-art', { html: heroSVG('golden') });
    this.heroEl = h('div.hx-hero', art);
    this.tipLabel = h('div.hx-tip-label');
    this.tipText = h('div.hx-tip-text');
    this.stageEl = h('div.hx-stage'); this.detailEl = h('div.hx-stage-detail'); this.pctEl = h('div.hx-pct', { text: '0%' });
    this.fill = h('div.hx-progress-fill');
    this.el = h('div.hx-loading', { role: 'status', 'aria-live': 'polite' },
      this.heroEl,
      h('div.hx-loading-shade'),
      h('div.hx-brand',
        h('div.hx-logo', icon('plane')),
        h('div', h('div.hx-brand-title', { i18n: 'brand.title' }), h('div.hx-brand-sub', { i18n: 'brand.sub' }))),
      h('div.hx-loading-bottom',
        h('div.hx-tip', this.tipLabel, this.tipText),
        h('div.hx-progress-row', h('div.hx-stage-wrap', this.stageEl, this.detailEl), this.pctEl),
        h('div.hx-progress', this.fill)));
    this._tip(0);
    for (const src of HERO_IMAGES) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { this.slides.push(src); if (this.slide < 0) this._nextSlide(); };
      img.onerror = () => {};
      img.src = src;
    }
  }
  _tip(step) {
    const tips = t('tips'); if (!Array.isArray(tips) || !tips.length) return;
    this.tipIndex = (this.tipIndex + step + tips.length) % tips.length;
    const fact = this.tipIndex >= 6;              // first six are control tips, the rest SF / aviation trivia
    this.tipLabel.textContent = t(fact ? 'load.fact' : 'load.tip');
    this.tipText.textContent = tips[this.tipIndex];
  }
  _nextSlide() {
    if (!this.el || !this.slides.length) return;
    this.slide = (this.slide + 1) % this.slides.length;
    const s = h('div.hx-slide', { style: { backgroundImage: `url("${this.slides[this.slide]}")` } });
    this.heroEl.appendChild(s);
    requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('on')));
    const old = [...this.heroEl.querySelectorAll('.hx-slide')].slice(0, -1);
    setTimeout(() => old.forEach((o) => o.remove()), 1600);
  }
  show() {
    if (!this.el) this._build();
    if (!this.el.isConnected) this.ui.layers.loading.appendChild(this.el);
    this.el.classList.remove('out');
    this.ui._setState?.('loading');
    this._timers.push(setInterval(() => {
      this.tipText.classList.add('fade');
      setTimeout(() => { this._tip(1); this.tipText.classList.remove('fade'); }, 260);
    }, 6500));
    this._timers.push(setInterval(() => { if (this.slides.length > 1) this._nextSlide(); }, 8000));
  }
  setProgress(p, label) {
    if (!this.el) return;
    this.p = Math.max(this.p, Math.min(1, Number(p) || 0));
    const lab = String(label || '');
    if (STAGES.has(lab)) { this.stage = lab; this.detail = ''; }
    else if (lab) this.detail = lab;
    this.stageEl.textContent = t('stage.' + this.stage);
    this.detailEl.textContent = this.detail && this.detail !== this.stage ? this.detail : '';
    this.pctEl.textContent = `${Math.round(this.p * 100)}%`;
    this.fill.style.transform = `scaleX(${this.p.toFixed(4)})`;
  }
  hide() {
    for (const id of this._timers) clearInterval(id);
    this._timers = [];
    if (!this.el) return;
    this.setProgress(1, 'ready');
    const el = this.el;
    el.classList.add('out');
    setTimeout(() => { if (el.classList.contains('out')) el.remove(); }, 700);
  }
  relocalize() { if (this.el) { this._tip(0); this.setProgress(this.p, this.stage); } }
}
