import { h, html, numberBadge, setBadge, badgeVars, Txt, RATING_KEYS, RATING_LABELS, BODY_BASIS, overall } from '../util.js';
import { ICON } from '../icons.js';

const nm = (r) => r.driver.replace(/["“”]/g, '"');
/** Trim long research notes to ~max chars at a clause/word boundary. */
function brief(text, max = 150) {
  if (!text) return '';
  text = String(text).replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const k = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(', '));
  return (k > max * 0.5 ? cut.slice(0, k) : cut.slice(0, cut.lastIndexOf(' '))).replace(/[.;,]$/, '') + '…';
}

export function createCarSelect(ui) {
  const roster = ui.roster;
  const CHIPS = [{ id: 'all', label: 'All' }, { id: 'featured', label: 'Featured' }, { id: 'cameo', label: 'Cameos' }];
  if (roster.some((r) => r.confidence !== 'sourced')) CHIPS.push({ id: 'inferred', label: 'Inferred livery' });
  const st = { q: '', chip: 'all' };
  const cards = new Map();

  // ---------------------------------------------------------------- cards
  function makeCard(r, feat) {
    const bars = h('span', { class: 'c-bars' }, ...RATING_KEYS.map(() => h('i')));
    const b = h('button', { class: 'card nv' + (feat ? ' feat' : ''), type: 'button', dataset: { id: r.id, snd: 'confirm' }, title: `#${r.number} ${r.driver} – ${r.sponsor}` },
      numberBadge(r, feat ? 'lg' : 'sm'),
      h('span', { class: 'c-t' },
        h('span', { class: 'c-n' }, nm(r)),
        h('span', { class: 'c-s' }, r.sponsor)),
      bars,
      feat ? h('span', { class: 'c-star' }, html(ICON.star)) : null);
    b._bars = bars.children;
    b._r = r;
    b.addEventListener('click', () => {
      if (ui.selectedId === r.id) ui._confirmCar(); else ui.selectCar(r.id);
    });
    b.addEventListener('dblclick', () => ui._confirmCar());
    cards.set(r.id, b);
    return b;
  }
  const featured = roster.filter((r) => r.featured);
  const field = roster.filter((r) => !r.featured).sort((a, b) => a.number - b.number);
  const featBox = h('div', { class: 'cs-feat' }, ...featured.map((r) => makeCard(r, true)));
  const fieldBox = h('div', { class: 'cs-grid' }, ...field.map((r) => makeCard(r, false)));
  const featHead = h('div', { class: 'cs-lbl' }, html(ICON.star), 'Featured');
  const fieldLabel = h('span');
  const fieldHead = h('div', { class: 'cs-lbl' }, fieldLabel);
  const fieldTxt = new Txt(fieldLabel, 'The field');
  const empty = h('div', { class: 'cs-empty', hidden: true },
    h('div', { class: 'e1' }, 'No racers found'),
    h('div', { class: 'e2' }),
    h('button', { class: 'btn sm nv', type: 'button', onclick: () => clearSearch() }, 'Clear filters'));
  const emptyTxt = new Txt(empty.querySelector('.e2'), '');
  const scroll = h('div', { class: 'cs-scroll scroll' }, featHead, featBox, fieldHead, fieldBox, empty);

  // ---------------------------------------------------------------- tools (search + chips)
  const input = h('input', { type: 'text', class: 'cs-in', placeholder: 'Search racers', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search racers', maxlength: '32' });
  const sbox = h('label', { class: 'cs-search nv' }, html(ICON.search), input, h('button', { class: 'cs-x', type: 'button', tabindex: '-1', 'aria-label': 'Clear search', onclick: (e) => { e.preventDefault(); clearSearch(); } }, '×'));
  sbox._activate = () => input.focus();
  input.addEventListener('focus', () => ui.nav.focus(sbox, { silent: true, dom: false }));
  input.addEventListener('input', () => { st.q = input.value; applyFilter(true); });
  const count = h('span', { class: 'cs-count' });
  const countTxt = new Txt(count, '');
  const chips = h('div', { class: 'cs-chips' });
  const chipEls = {};
  for (const c of CHIPS) {
    const b = h('button', { class: 'chip nv' + (c.id === 'all' ? ' on' : ''), type: 'button', dataset: { chip: c.id } }, c.label);
    b.addEventListener('click', () => { st.chip = c.id; for (const k in chipEls) chipEls[k].classList.toggle('on', k === c.id); applyFilter(true); });
    chipEls[c.id] = b; chips.append(b);
  }
  chips.append(count);
  function clearSearch() {
    input.value = ''; st.q = ''; st.chip = 'all';
    for (const k in chipEls) chipEls[k].classList.toggle('on', k === 'all');
    applyFilter(true);
  }

  function matches(r) {
    if (st.chip === 'featured' && !r.featured) return false;
    if (st.chip === 'cameo' && !r.cameo) return false;
    if (st.chip === 'inferred' && r.confidence === 'sourced') return false;
    const q = st.q.trim().toLowerCase().replace(/^#/, '');
    if (!q) return true;
    const hay = (r.driver + ' ' + r.sponsor + ' ' + r.short).toLowerCase().replace(/["“”']/g, '');
    if (/^\d+$/.test(q)) return String(r.number).startsWith(q) || hay.includes(q);
    return q.split(/\s+/).every((w) => hay.includes(w.replace(/["“”']/g, '')) || String(r.number) === w);
  }

  const order = [...featured, ...field];
  let visible = order.slice();
  function applyFilter(reselect) {
    let nf = 0, nr = 0;
    for (const [, el] of cards) {
      const ok = matches(el._r);
      el.hidden = !ok;
      if (ok) { if (el._r.featured) nf++; else nr++; }
    }
    visible = order.filter((r) => !cards.get(r.id).hidden);
    featHead.hidden = featBox.hidden = nf === 0;
    fieldHead.hidden = fieldBox.hidden = nr === 0;
    fieldTxt.set(st.q || st.chip !== 'all' ? `Matches · ${nr}` : `The field · ${nr}`);
    countTxt.set(`${visible.length} / ${roster.length}`);
    empty.hidden = visible.length > 0;
    if (!visible.length) emptyTxt.set(st.q ? `Nothing matches “${st.q}”.` : 'Nothing in this filter.');
    scroll.scrollTop = reselect ? 0 : scroll.scrollTop;
    if (reselect && visible.length && !visible.some((r) => r.id === ui.selectedId)) ui.selectCar(visible[0].id, { silent: false });
  }

  // ---------------------------------------------------------------- info panel
  const info = {
    badge: h('div', { class: 'ci-badge' }),
    name: h('div', { class: 'ci-name' }),
    spons: h('div', { class: 'ci-spons' }),
    tags: h('div', { class: 'ci-tags' }),
    stats: h('div', { class: 'ci-stats' }),
    basisT: h('div', { class: 'ci-bt' }),
    bio: h('div', { class: 'ci-bio' }),
    sw: h('div', { class: 'ci-sw' }),
    ovr: h('div', { class: 'ci-ovr' }),
  };
  const statRows = RATING_KEYS.map((k) => {
    const v = h('span', { class: 'sv' }, '0'), bar = h('i');
    info.stats.append(h('div', { class: 'stat' }, h('span', { class: 'sl' }, RATING_LABELS[k]), h('span', { class: 'sb' }, bar), v));
    return { bar, v, vt: new Txt(v, '0') };
  });
  const selBtn = h('button', { class: 'btn primary nv ci-go', type: 'button', dataset: { snd: 'confirm' }, onclick: () => ui._confirmCar() }, 'Select this car', html(ICON.chevron));
  const infoPanel = h('aside', { class: 'cs-info panel', 'aria-label': 'Racer profile' },
    h('div', { class: 'ph' }, 'Racer profile'),
    h('div', { class: 'ci-body' },
      h('div', { class: 'ci-head' }, info.badge, h('div', { class: 'ci-id' }, info.name, info.spons)),
      info.tags,
      h('div', { class: 'ci-sec' }, h('span', null, 'Performance'), info.ovr),
      info.stats,
      h('div', { class: 'ci-sec' }, h('span', null, 'Body basis')),
      h('div', { class: 'ci-basis' }, info.basisT),
      info.bio, info.sw),
    h('div', { class: 'ci-foot' }, selBtn));

  function showInfo(r) {
    const rt = ui.ratingFor(r);
    info.badge.textContent = ''; info.badge.append(numberBadge(r, 'xl'));
    info.name.textContent = nm(r); info.spons.textContent = r.sponsor;
    info.tags.textContent = '';
    if (r.featured) info.tags.append(h('span', { class: 'tag yel' }, 'Featured'));
    if (r.inTieBreaker) info.tags.append(h('span', { class: 'tag red', title: 'One of the three cars that raced the film\'s tie-breaker at Los Angeles.' }, 'Tie-breaker'));
    if (r.cameo) info.tags.append(h('span', { class: 'tag blue' }, 'Cameo'));
    const src = r.confidence === 'sourced';
    info.tags.append(h('span', { class: 'tag ' + (src ? 'ok' : 'warn'), title: src ? 'Livery colours are named in a public description of the car.' : 'Livery is our best reading of the sponsor / brand look; no source names the exact colours.' }, src ? '✔ Sourced livery' : '≈ Inferred livery'));
    for (let i = 0; i < RATING_KEYS.length; i++) {
      const v = Math.round(rt[RATING_KEYS[i]]);
      statRows[i].bar.style.setProperty('--v', (v / 100).toFixed(3));
      statRows[i].vt.set(String(v));
    }
    info.ovr.textContent = 'OVR ' + overall(rt);
    const b = BODY_BASIS[r.archetype] || BODY_BASIS.stock;
    info.basisT.textContent = brief(r.bodyBasis, 130) || `${b.name}. ${b.note}`;
    info.basisT.title = r.bodyBasis || b.note;
    const bio = r.bio || r.personality || `${nm(r)} drives the #${r.number} ${r.sponsor} ${b.name.toLowerCase()}.`;
    info.bio.textContent = brief(bio, 150);
    info.bio.title = [r.personality, r.tieBreakerRole ? 'Tie-breaker: ' + r.tieBreakerRole : '', r.livery ? 'Livery: ' + r.livery : ''].filter(Boolean).join('\n\n');
    info.sw.textContent = '';
    for (const k of ['primary', 'secondary', 'accent']) info.sw.append(h('i', { style: `background:${r.colors[k]}`, title: r.colors[k] }));
    info.sw.prepend(h('span', null, 'Livery'));
  }

  // ---------------------------------------------------------------- bottom plate with prev / next
  const plate = {
    badge: h('div', { class: 'pl-b' }), name: h('div', { class: 'pl-n' }), spons: h('div', { class: 'pl-s' }), idx: h('div', { class: 'pl-i' }),
  };
  const prev = h('button', { class: 'pl-arrow nv', type: 'button', 'aria-label': 'Previous racer', onclick: () => step(-1) }, html(ICON.back));
  const next = h('button', { class: 'pl-arrow nv r', type: 'button', 'aria-label': 'Next racer', onclick: () => step(1) }, html(ICON.back));
  const platePanel = h('div', { class: 'cs-plate' }, prev, h('div', { class: 'pl-mid' }, plate.badge, h('div', { class: 'pl-t' }, plate.name, plate.spons), plate.idx), next);
  function showPlate(r) {
    plate.badge.textContent = ''; plate.badge.append(numberBadge(r, 'lg'));
    plate.name.textContent = nm(r); plate.spons.textContent = r.sponsor;
    plate.spons.textContent = `${r.sponsor} · ${roster.indexOf(r) + 1}/${roster.length}`;
  }
  function step(d) {
    if (!visible.length) return;
    let i = visible.findIndex((r) => r.id === ui.selectedId);
    i = (i + d + visible.length) % visible.length;
    ui.selectCar(visible[i].id);
    const el = cards.get(visible[i].id); if (el) ui.nav.ensureVisible(el);
  }

  // ---------------------------------------------------------------- screen
  const root = h('section', { class: 'pc-screen s-car', 'aria-label': 'Car select' },
    h('div', { class: 'scrim scrim-bot' }),
    h('header', { class: 'page-h' }, h('div', null, h('div', { class: 'kick' }, 'Garage'), h('h2', null, 'Select your racer')), h('div', { class: 'stripes' }),
      h('button', { class: 'btn sm nv hb', type: 'button', onclick: () => ui._back(), 'aria-label': 'Back' }, html(ICON.back), 'Back')),
    h('aside', { class: 'cs-list panel', 'aria-label': 'Racers' },
      h('div', { class: 'cs-tools' }, sbox, chips), scroll),
    platePanel, infoPanel,
    h('div', { class: 'hints' },
      h('span', { class: 'hg hint-kb' }, h('span', { class: 'key' }, '← ↑ ↓ →'), 'Browse', h('span', { class: 'key' }, 'Q'), h('span', { class: 'key' }, 'E'), 'Prev / next', h('span', { class: 'key' }, '/'), 'Search', h('span', { class: 'key' }, 'Enter'), 'Select', h('span', { class: 'key' }, 'Esc'), 'Back'),
      h('span', { class: 'hg hint-pad' }, h('span', { class: 'pad' }, '✥'), 'Browse', h('span', { class: 'pad sh' }, 'LB'), h('span', { class: 'pad sh' }, 'RB'), 'Prev / next', h('span', { class: 'pad y' }, 'Y'), 'Search', h('span', { class: 'pad a' }, 'A'), 'Select', h('span', { class: 'pad b' }, 'B'), 'Back')));

  const scope = {
    root,
    focus: () => cards.get(ui.selectedId) || [...cards.values()][0],
    onBack: () => ui._back(),
    onTab: (d) => step(d),
    onSlash: () => { input.focus(); },
    searchExit: () => { const r = visible.find((v) => v.id === ui.selectedId) || visible[0]; return r ? cards.get(r.id) : null; },
    onClearSearch: () => clearSearch(),
    onFocus: (el, o) => { if (!o.mouse && el._r && el._r.id !== ui.selectedId) ui.selectCar(el._r.id); },
    onKey: (e) => { // typing a letter/number jumps into search? keep it explicit ('/') to avoid clashing with WASD
      return false;
    },
  };

  function setSelected(id) {
    const r = ui.byId[id]; if (!r) return;
    for (const [cid, el] of cards) el.classList.toggle('is-sel', cid === id);
    showInfo(r); showPlate(r);
  }
  function refreshRatings() {
    for (const [, el] of cards) {
      const rt = ui.ratingFor(el._r);
      for (let i = 0; i < RATING_KEYS.length; i++) el._bars[i].style.height = Math.max(8, Math.round(rt[RATING_KEYS[i]])) + '%';
    }
    const r = ui.byId[ui.selectedId]; if (r) showInfo(r);
  }
  function onShow() { refreshRatings(); applyFilter(false); setSelected(ui.selectedId); }
  refreshRatings(); applyFilter(false);
  return { root, scope, setSelected, refreshRatings, onShow, cards };
}
