/* Ensemble app flow: upload → read colour → confirm piece → pick mall
   → live stock check → ranked, in-stock-only matches. */
(function () {
  'use strict';

  const { MALLS, BRANDS, CATEGORIES, STYLES, SAMPLES } = window.EnsembleData;
  const { extractPalette, hexToHsl, describe, readableOn } = window.EnsembleColor;
  const { garmentSvg, fabricTile, LABELS } = window.EnsembleIcons;
  const { checkMallStock } = window.EnsembleStock;
  const { buildMatches } = window.EnsembleMatcher;

  const $ = (sel) => document.querySelector(sel);

  const state = {
    photo: null,        // data URL of the user's piece
    palette: [],        // detected hexes
    hex: null,          // chosen colour
    category: 'top',
    style: null,        // optional occasion
    mallId: null,
    checking: false,
  };

  /* ---------- theme ---------- */

  /* Storage can throw (sandboxed iframes, blocked site data); the theme
     preference is a nicety and must never take the app down with it. */
  const prefs = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* not persisted */ } },
  };

  const themeBtn = $('#themeToggle');
  const storedTheme = prefs.get('ensemble-theme');
  if (storedTheme === 'dark' || storedTheme === 'light') document.documentElement.dataset.theme = storedTheme;
  themeBtn.addEventListener('click', () => {
    const root = document.documentElement;
    const dark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    prefs.set('ensemble-theme', root.dataset.theme);
  });

  /* ---------- step rail ---------- */

  function setStep(n) {
    document.querySelectorAll('[data-step-dot]').forEach((el) => {
      const i = Number(el.dataset.stepDot);
      el.classList.toggle('is-active', i === n);
      el.classList.toggle('is-done', i < n);
    });
  }

  function unlock(sectionId, focusTarget) {
    const el = $(sectionId);
    el.classList.remove('is-locked');
    el.inert = false;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focusTarget) $(focusTarget).focus({ preventScroll: true });
  }

  function lock(sectionId) {
    const el = $(sectionId);
    el.classList.add('is-locked');
    el.inert = true;
  }

  /* ---------- upload ---------- */

  const dropzone = $('#dropzone');
  const fileInput = $('#fileInput');

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });
  ['dragenter', 'dragover'].forEach((t) => dropzone.addEventListener(t, (e) => {
    e.preventDefault(); dropzone.classList.add('is-drag');
  }));
  ['dragleave', 'drop'].forEach((t) => dropzone.addEventListener(t, (e) => {
    e.preventDefault(); dropzone.classList.remove('is-drag');
  }));
  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) readFile(file);
  });
  fileInput.addEventListener('change', () => {
    if (fileInput.files[0]) readFile(fileInput.files[0]);
  });

  function readFile(file) {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => loadPhoto(reader.result, null);
    reader.readAsDataURL(file);
  }

  function loadPhoto(dataUrl, presetCategory) {
    const img = new Image();
    img.onload = () => {
      state.photo = dataUrl;
      state.palette = extractPalette(img);
      state.hex = state.palette[0];
      if (presetCategory) state.category = presetCategory;
      renderConfirm();
    };
    img.src = dataUrl;
  }

  /* ---------- samples (canvas-drawn stand-in photos) ---------- */

  function samplePhoto(hex) {
    const c = document.createElement('canvas');
    c.width = 400; c.height = 480;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#F7F5F0';
    ctx.fillRect(0, 0, 400, 480);
    ctx.fillStyle = hex;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(70, 70, 260, 340, 36); else ctx.rect(70, 70, 260, 340);
    ctx.fill();
    const shade = ctx.createLinearGradient(0, 70, 0, 410);
    shade.addColorStop(0, 'rgba(255,255,255,.18)');
    shade.addColorStop(1, 'rgba(0,0,0,.16)');
    ctx.fillStyle = shade;
    ctx.fill();
    return c.toDataURL('image/png');
  }

  const sampleRow = $('#sampleRow');
  for (const s of SAMPLES) {
    const btn = document.createElement('button');
    btn.className = 'sample-chip';
    btn.innerHTML = `<span class="sample-chip__dot" style="background:${s.hex}"></span>${s.label}`;
    btn.addEventListener('click', () => loadPhoto(samplePhoto(s.hex), s.category));
    sampleRow.appendChild(btn);
  }

  /* ---------- confirm panel ---------- */

  function renderConfirm() {
    $('#uploadPanel').classList.add('is-hidden');
    const panel = $('#confirmPanel');
    panel.classList.remove('is-hidden');
    $('#previewImg').src = state.photo;

    const swatchRow = $('#swatchRow');
    swatchRow.innerHTML = '';
    state.palette.forEach((hex) => {
      const b = document.createElement('button');
      b.className = 'swatch' + (hex === state.hex ? ' is-active' : '');
      b.style.background = hex;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', describe(hexToHsl(hex)));
      b.setAttribute('aria-checked', String(hex === state.hex));
      b.addEventListener('click', () => { state.hex = hex; renderConfirm(); });
      swatchRow.appendChild(b);
    });
    $('#colorNameOut').textContent = '· ' + describe(hexToHsl(state.hex));

    renderChips($('#categoryRow'), CATEGORIES.map((c) => ({ id: c, label: LABELS[c] })),
      state.category, (id) => { state.category = id; renderConfirm(); }, false);
    renderChips($('#styleRow'), STYLES, state.style,
      (id) => { state.style = state.style === id ? null : id; renderConfirm(); }, true);
  }

  function renderChips(row, options, active, onPick, toggleable) {
    row.innerHTML = '';
    for (const opt of options) {
      const b = document.createElement('button');
      b.className = 'chip' + (opt.id === active ? ' is-active' : '');
      b.textContent = opt.label;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(opt.id === active));
      b.addEventListener('click', () => onPick(opt.id));
      row.appendChild(b);
    }
    if (toggleable && !active) row.setAttribute('data-none', 'true');
  }

  $('#retakeBtn').addEventListener('click', () => {
    $('#confirmPanel').classList.add('is-hidden');
    $('#uploadPanel').classList.remove('is-hidden');
    fileInput.value = '';
  });

  $('#toMallBtn').addEventListener('click', () => {
    setStep(2);
    unlock('#stepMall', '#mallSearch');
  });

  /* ---------- malls: search + side filter over all of İstanbul ---------- */

  const mallGrid = $('#mallGrid');
  const mallSearch = $('#mallSearch');
  const mallCount = $('#mallCount');
  const sideTabs = $('#sideTabs');
  const mallFilter = { q: '', side: 'all' };

  const SIDE_LABEL = { european: 'European side', asian: 'Asian side' };

  function trLower(s) { return s.toLocaleLowerCase('tr'); }

  function renderMalls() {
    const q = trLower(mallFilter.q.trim());
    const shown = MALLS.filter((m) =>
      (mallFilter.side === 'all' || m.side === mallFilter.side) &&
      (!q || trLower(m.name).includes(q) || trLower(m.district).includes(q)));

    mallCount.textContent = shown.length === MALLS.length
      ? `${MALLS.length} malls across İstanbul`
      : `${shown.length} of ${MALLS.length} malls`;

    mallGrid.innerHTML = '';
    if (!shown.length) {
      mallGrid.innerHTML =
        `<div class="results__empty"><h3>No mall by that name</h3>
         <p>Try "Kanyon", "Akasya" — or a district like "Ataşehir".</p></div>`;
      return;
    }
    for (const mall of shown) {
      const btn = document.createElement('button');
      btn.className = 'mall' + (mall.id === state.mallId ? ' is-active' : '');
      btn.dataset.mallId = mall.id;
      btn.innerHTML =
        `<span class="mall__district">${mall.district} · ${SIDE_LABEL[mall.side]}</span>` +
        `<span class="mall__name">${mall.name}</span>` +
        `<span class="mall__meta">${mall.stores.length} partner stores</span>`;
      btn.addEventListener('click', () => selectMall(mall.id));
      mallGrid.appendChild(btn);
    }
  }

  mallSearch.addEventListener('input', () => { mallFilter.q = mallSearch.value; renderMalls(); });
  sideTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    mallFilter.side = btn.dataset.side;
    sideTabs.querySelectorAll('.seg').forEach((s) => {
      const on = s === btn;
      s.classList.toggle('is-active', on);
      s.setAttribute('aria-selected', String(on));
    });
    renderMalls();
  });
  renderMalls();

  function selectMall(mallId) {
    if (state.checking || !state.hex) return;
    state.mallId = mallId;
    document.querySelectorAll('.mall').forEach((el) =>
      el.classList.toggle('is-active', el.dataset.mallId === mallId));
    setStep(3);
    unlock('#stepLook', '#stockbar');
    runStockCheck();
  }

  /* ---------- stock check + results ---------- */

  const stockbar = $('#stockbar');
  const stockbarText = $('#stockbarText');
  const resultsGrid = $('#resultsGrid');
  const pairingCard = $('#pairingCard');
  const resultsFoot = $('#resultsFoot');
  const STOCK_TIMEOUT_MS = 10000;

  function runStockCheck() {
    state.checking = true;
    const mall = MALLS.find((m) => m.id === state.mallId);
    $('#lookSub').textContent = `Matched to your ${describe(hexToHsl(state.hex))} ${LABELS[state.category].toLowerCase()} — only pieces on the shelf at ${mall.name}.`;

    pairingCard.classList.add('is-hidden');
    resultsFoot.classList.add('is-hidden');
    stockbar.classList.remove('is-hidden');
    stockbarText.innerHTML = `Connecting to <strong>${mall.name}</strong> store systems…`;
    resultsGrid.innerHTML = '<div class="skel"></div>'.repeat(6);

    stockbar.classList.remove('is-error');
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('timeout')), STOCK_TIMEOUT_MS));

    Promise.race([
      checkMallStock(state.mallId, (store) => {
        stockbarText.innerHTML = `Checking stock — <strong>${BRANDS[store.brand].name}</strong>, floor ${store.floor}…`;
      }),
      timeout,
    ]).then(({ inventory, checkedAt }) => {
      const time = checkedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const matches = buildMatches(
        { hex: state.hex, category: state.category, style: state.style },
        inventory
      );
      stockbarText.innerHTML =
        `Live stock confirmed at <strong>${mall.name}</strong> · ${mall.stores.length} stores checked · ${time} · ` +
        `${matches.length} matching piece${matches.length === 1 ? '' : 's'} available now`;
      renderResults(matches);
    }).catch(() => {
      stockbar.classList.add('is-error');
      stockbarText.innerHTML = `Couldn’t reach the stores at <strong>${mall.name}</strong>. Tap the mall again to retry.`;
      pairingCard.classList.add('is-hidden');
      resultsGrid.innerHTML =
        `<div class="results__empty"><h3>Stock check didn’t finish</h3>
         <p>We only show pieces we can confirm are on the shelf, so nothing is listed yet.<br>Tap ${mall.name} again, or pick another mall.</p></div>`;
      resultsFoot.classList.remove('is-hidden');
    }).finally(() => {
      state.checking = false;
    });
  }

  function renderResults(matches) {
    resultsGrid.innerHTML = '';

    if (!matches.length) {
      resultsGrid.innerHTML =
        `<div class="results__empty"><h3>Nothing worthy of you here</h3>
         <p>No in-stock piece in this mall clears our pairing bar for your item.<br>Try another mall — stock differs from door to door.</p></div>`;
      resultsFoot.classList.remove('is-hidden');
      return;
    }

    const best = matches[0];
    pairingCard.classList.remove('is-hidden');
    pairingCard.innerHTML =
      `<div class="pairing__duo">
         <div class="pairing__tile" style="background:${state.hex}">${garmentSvg(state.category, readableOn(state.hex), 44)}</div>
         <span class="pairing__plus">+</span>
         <div class="pairing__tile" style="background:${best.item.hex}">${garmentSvg(best.item.category, readableOn(best.item.hex), 44)}</div>
       </div>
       <div class="pairing__body">
         <h3>Your ${describe(hexToHsl(state.hex))} ${LABELS[state.category].toLowerCase()} + the ${best.item.name}</h3>
         <p>${best.reason}. Waiting for you at <strong>${best.brand.name}</strong>, floor ${best.stock.floor} — ${best.stock.total} in stock.</p>
       </div>`;

    matches.forEach((m, i) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.style.animationDelay = `${Math.min(i * 60, 420)}ms`;
      const low = m.stock.total <= 3;
      const sizeLabels = Object.keys(m.stock.sizes);
      const sizesText = sizeLabels[0] === 'One size'
        ? 'One size'
        : 'Sizes ' + sizeLabels.join(' · ');
      card.innerHTML =
        fabricTile(m.item.hex, m.item.category) +
        `<div class="card__body">
           <div>
             <p class="card__brandline">${m.brand.name} · ${m.item.colorName}</p>
             <h3 class="card__name">${m.item.name}</h3>
           </div>
           <p class="card__reason">${m.reason}</p>
           <div class="card__stockline">
             <span class="stock-chip${low ? ' stock-chip--low' : ''}">${low ? 'Low — ' : ''}${m.stock.total} in stock</span>
             <span class="card__price">₺${m.item.price.toLocaleString('tr-TR')}</span>
           </div>
           <p class="card__sizes">${sizesText}</p>
           <div class="card__store">
             <span><strong>${m.brand.name}</strong></span>
             <span class="card__floor">Floor ${m.stock.floor}</span>
           </div>
         </div>`;
      const visual = card.querySelector('.card__visual');
      const match = document.createElement('span');
      match.className = 'card__match';
      match.textContent = m.matchPct + '% match';
      visual.appendChild(match);
      if (low) {
        const badge = document.createElement('span');
        badge.className = 'card__lowstock';
        badge.textContent = 'Almost gone';
        visual.appendChild(badge);
      }
      resultsGrid.appendChild(card);
    });

    resultsFoot.classList.remove('is-hidden');
  }

  /* ---------- restart ---------- */

  $('#restartBtn').addEventListener('click', () => {
    Object.assign(state, { photo: null, palette: [], hex: null, category: 'top', style: null, mallId: null, checking: false });
    $('#confirmPanel').classList.add('is-hidden');
    $('#uploadPanel').classList.remove('is-hidden');
    fileInput.value = '';
    lock('#stepMall');
    lock('#stepLook');
    stockbar.classList.add('is-hidden');
    stockbar.classList.remove('is-error');
    pairingCard.classList.add('is-hidden');
    resultsFoot.classList.add('is-hidden');
    resultsGrid.innerHTML = '';
    mallFilter.q = '';
    mallSearch.value = '';
    renderMalls();
    $('#lookSub').textContent = 'Pick a mall and we’ll do the legwork.';
    setStep(1);
    $('#stepPiece').scrollIntoView({ behavior: 'smooth' });
    $('#dropzone').focus({ preventScroll: true });
  });
})();
