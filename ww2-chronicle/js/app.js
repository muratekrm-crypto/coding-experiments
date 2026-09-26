/* ============================================================
   THE SECOND WORLD WAR — A MONTH-BY-MONTH CHRONICLE
   Renderer + bilingual (EN/TR) engine. No dependencies.
   Content lives in js/data/*.js and registers on window.WW2.
   ============================================================ */
(function () {
  'use strict';

  var WW2 = window.WW2 || {};
  var app = document.getElementById('app');

  /* ---------- UI strings ---------- */
  var STR = {
    top1:      { en: 'A free educational archive', tr: 'Ücretsiz bir eğitim arşivi' },
    title:     { en: 'The Second World War',       tr: 'İkinci Dünya Savaşı' },
    dateline:  { en: '1 SEPTEMBER 1939 — 2 SEPTEMBER 1945', tr: '1 EYLÜL 1939 — 2 EYLÜL 1945' },
    sub:       { en: 'A month-by-month chronicle of the deadliest war in human history, compiled from the work of its leading historians.',
                 tr: 'İnsanlık tarihinin en yıkıcı savaşının, önde gelen tarihçilerinin eserlerinden derlenmiş ay ay kroniği.' },
    stats: [
      { b: { en: '73',     tr: '73' },     s: { en: 'months of war',   tr: 'ay süren savaş' } },
      { b: { en: '60+',    tr: '60+' },    s: { en: 'nations involved', tr: 'savaşa katılan ülke' } },
      { b: { en: '70–85M', tr: '70–85M' }, s: { en: 'estimated dead',  tr: 'tahmini can kaybı' } },
      { b: { en: '≈3%',    tr: '≈3%' },    s: { en: 'of humanity lost', tr: 'insanlığın kaybı' } }
    ],
    navPrelude:   { en: '1919–39', tr: '1919–39' },
    navAftermath: { en: 'Aftermath', tr: 'Savaş Sonrası' },
    navVoices:    { en: 'Perspectives', tr: 'Bakışlar' },
    voicesKicker: { en: 'Through two scholars’ eyes', tr: 'İki bilim insanının gözünden' },
    voicesTitle:  { en: 'Voices from Türkiye', tr: 'Türkiye’den Sesler' },
    viewSrc:      { en: 'Source', tr: 'Kaynak' },
    noteO:        { en: 'A margin note — İlber Ortaylı', tr: 'Kenar notu — İlber Ortaylı' },
    noteS:        { en: 'A margin note — Celâl Şengör', tr: 'Kenar notu — Celâl Şengör' },
    noteSing:     { en: 'note', tr: 'not' },
    notePlur:     { en: 'notes', tr: 'not' },
    filmBtn:      { en: '▶ Watch this month’s film', tr: '▶ Bu ayın filmini izle' },
    filmNote:     { en: 'animated chronicle · ~1 min', tr: 'canlandırılmış kronik · ~1 dk' },
    navCost:      { en: 'The Cost', tr: 'Kayıplar' },
    navSources:   { en: 'Sources', tr: 'Kaynaklar' },
    preludeKicker:   { en: 'Prologue · 1919–1939', tr: 'Giriş · 1919–1939' },
    preludeTitle:    { en: 'The Road to War',      tr: 'Savaşa Giden Yol' },
    aftermathKicker: { en: 'Epilogue · 1945 and after', tr: 'Sonsöz · 1945 ve sonrası' },
    aftermathTitle:  { en: 'Aftermath & Legacy',   tr: 'Savaşın Ardından ve Mirası' },
    costKicker:      { en: 'The reckoning',        tr: 'Bilanço' },
    costTitle:       { en: 'The Human Cost',       tr: 'İnsani Bedel' },
    costColK:        { en: 'Country / group',      tr: 'Ülke / grup' },
    costColV:        { en: 'Estimated dead',       tr: 'Tahmini can kaybı' },
    costColN:        { en: 'Note',                 tr: 'Not' },
    sourcesKicker:   { en: 'Bibliography',         tr: 'Bibliyografya' },
    sourcesTitle:    { en: 'Sources & Historiography', tr: 'Kaynaklar ve Tarihyazımı' },
    vol:        { en: 'Volume',  tr: 'Cilt' },
    expandAll:  { en: 'Open every month',  tr: 'Tüm ayları aç' },
    collapseAll:{ en: 'Close every month', tr: 'Tüm ayları kapat' },
    entries:    { en: 'entries', tr: 'kayıt' },
    toTop:      { en: '▲ Top',   tr: '▲ Başa' },
    foot1: { en: 'Chronology and figures follow the consensus of the standard scholarly literature on the war; where serious historians disagree, this chronicle gives the range rather than a single number.',
             tr: 'Kronoloji ve rakamlar, savaş üzerine akademik literatürün ortak görüşünü izler; ciddi tarihçilerin ayrıştığı noktalarda tek bir sayı yerine aralık verilmiştir.' },
    foot2: { en: 'An educational, non-commercial project. May it serve remembrance and peace.',
             tr: 'Eğitim amaçlı, ticari olmayan bir projedir. Hatırlamaya ve barışa hizmet etsin.' },
    docTitle: { en: 'The Second World War — A Month-by-Month Chronicle',
                tr: 'İkinci Dünya Savaşı — Ay Ay Kronik' }
  };

  var MONTHS = {
    en: ['January','February','March','April','May','June','July','August','September','October','November','December'],
    tr: ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık']
  };
  var MONTHS_SHORT = {
    en: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
    tr: ['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara']
  };

  var TAGS = {
    w: { en: 'Western Front',        tr: 'Batı Cephesi' },
    e: { en: 'Eastern Front',        tr: 'Doğu Cephesi' },
    p: { en: 'Pacific & Asia',       tr: 'Pasifik ve Asya' },
    m: { en: 'Mediterranean & Africa', tr: 'Akdeniz ve Afrika' },
    s: { en: 'War at Sea',           tr: 'Deniz Savaşı' },
    r: { en: 'Air War',              tr: 'Hava Savaşı' },
    h: { en: 'The Holocaust',        tr: 'Holokost' },
    d: { en: 'Politics & Diplomacy', tr: 'Siyaset ve Diplomasi' },
    t: { en: 'Türkiye',              tr: 'Türkiye' },
    x: { en: 'Home Front & Science', tr: 'İç Cephe ve Bilim' }
  };

  /* ---------- state ---------- */
  var saved = null;
  try { saved = localStorage.getItem('ww2.lang'); } catch (e) {}
  var browserTr = (navigator.language || '').toLowerCase().indexOf('tr') === 0;
  var lang = (saved === 'en' || saved === 'tr') ? saved : (browserTr ? 'tr' : 'en');
  var openMonths = {};           // id -> true
  openMonths['m-1939-09'] = true; // the war's first month starts open
  var navObserver = null;

  function T(o) { return (o && (o[lang] != null ? o[lang] : o.en)) || ''; }

  function fmtDate(d, m) {
    if (d == null || d === '') return '—';
    if (typeof d === 'object') return T(d);
    return d + ' ' + MONTHS[lang][m - 1];
  }

  /* ---------- builders ---------- */
  function evRow(ev, m) {
    var tag = ev.tag && TAGS[ev.tag]
      ? '<span class="ev-tag tag-' + ev.tag + '">' + T(TAGS[ev.tag]) + '</span>' : '';
    return '<div class="ev">' +
      '<div class="ev-date">' + fmtDate(ev.d, m) + '</div>' +
      '<div class="ev-main"><span class="ev-title">' + T(ev.t) + '</span>' + tag +
      '<div class="ev-text">' + T(ev.x) + '</div></div></div>';
  }

  function monthCard(mo, year) {
    var key = year + '-' + String(mo.m).padStart(2, '0');
    var id = 'm-' + key;
    var open = openMonths[id] ? ' open' : '';
    var rows = mo.ev.map(function (e) { return evRow(e, mo.m); }).join('');
    var notes = (WW2.notes && WW2.notes[key]) || [];
    var noteHtml = notes.map(function (n) {
      var label = n.who === 's' ? STR.noteS : STR.noteO;
      return '<div class="m-note"><div class="m-note-head">❧ ' + T(label) + '</div>' +
        '<div class="m-note-x">' + T(n.x) + '</div>' +
        '<div class="v-src">' + T(STR.viewSrc) + ': ' + n.src + '</div></div>';
    }).join('');
    var meta = mo.ev.length + ' ' + T(STR.entries);
    if (notes.length) {
      meta += ' · ' + notes.length + ' ' + T(notes.length > 1 ? STR.notePlur : STR.noteSing);
    }
    return '<article class="month' + open + '" id="' + id + '">' +
      '<button class="month-head" type="button" aria-expanded="' + (open ? 'true' : 'false') + '" data-toggle="' + id + '">' +
        '<span class="month-name">' + MONTHS[lang][mo.m - 1] + ' ' + year + '</span>' +
        '<span></span>' +
        '<span class="month-meta">' + meta + ' <span class="chev">▶</span></span>' +
        '<span class="month-sum">' + T(mo.sum) + '</span>' +
      '</button>' +
      (window.WW2FILMS && window.WW2FILMS[key]
        ? '<div class="month-film"><button type="button" class="film-btn" data-film="' + key + '" data-mname="' + MONTHS[lang][mo.m - 1] + ' ' + year + '">' + T(STR.filmBtn) + '</button>' +
          '<span class="film-note">' + T(STR.filmNote) + '</span></div>'
        : '') +
      '<div class="month-body">' + rows + noteHtml + '</div></article>';
  }

  function yearSection(yr, idx) {
    var chips = yr.months.map(function (mo) {
      var id = 'm-' + yr.y + '-' + String(mo.m).padStart(2, '0');
      return '<a href="#' + id + '">' + MONTHS_SHORT[lang][mo.m - 1] + '</a>';
    }).join('');
    return '<section class="section-year' + (idx === 0 ? ' first-volume' : '') + '" id="y' + yr.y + '">' +
      '<div class="year-head"><div class="measure">' +
        '<div class="vol-label">' + T(STR.vol) + ' ' + yr.vol + '</div>' +
        '<div class="year-num">' + yr.y + '</div>' +
        '<p class="year-intro">' + T(yr.intro) + '</p>' +
        '<div class="year-tools">' +
          '<button type="button" data-yearopen="' + yr.y + '">' + T(STR.expandAll) + '</button>' +
          '<button type="button" data-yearclose="' + yr.y + '">' + T(STR.collapseAll) + '</button>' +
        '</div>' +
        '<nav class="month-index" aria-label="' + yr.y + '">' + chips + '</nav>' +
      '</div></div>' +
      '<div class="measure"><div class="months" data-months="' + yr.y + '">' +
        yr.months.map(function (mo) { return monthCard(mo, yr.y); }).join('') +
      '</div></div></section>';
  }

  function langSwitch() {
    return '<span class="lang-switch" role="group" aria-label="Language / Dil">' +
      '<button type="button" data-lang="en" class="' + (lang === 'en' ? 'on' : '') + '">EN</button>' +
      '<button type="button" data-lang="tr" class="' + (lang === 'tr' ? 'on' : '') + '">TR</button></span>';
  }

  function masthead() {
    var stats = STR.stats.map(function (st) {
      return '<div class="stat"><b>' + T(st.b) + '</b><span>' + T(st.s) + '</span></div>';
    }).join('');
    return '<header class="masthead">' +
      '<div class="mast-topline"><div class="measure">' +
        '<span class="brand-mark">☙ ' + T(STR.top1) + '</span>' + langSwitch() +
      '</div></div>' +
      '<h1>' + T(STR.title) + '</h1>' +
      '<div class="mast-dateline">' + T(STR.dateline) + '</div>' +
      '<p class="mast-sub">' + T(STR.sub) + '</p>' +
      '<div class="stats-strip">' + stats + '</div></header>';
  }

  function navbar() {
    var links = ['<a href="#prelude" data-nav="prelude">' + T(STR.navPrelude) + '</a>'];
    (WW2.years || []).forEach(function (yr) {
      links.push('<a href="#y' + yr.y + '" data-nav="y' + yr.y + '">' + yr.y + '</a>');
    });
    links.push('<a href="#aftermath" data-nav="aftermath">' + T(STR.navAftermath) + '</a>');
    links.push('<a href="#voices" data-nav="voices">' + T(STR.navVoices) + '</a>');
    links.push('<a href="#cost" data-nav="cost">' + T(STR.navCost) + '</a>');
    links.push('<a href="#sources" data-nav="sources">' + T(STR.navSources) + '</a>');
    return '<nav class="navbar" aria-label="Chronicle"><div class="measure">' +
      '<div class="nav-scroll">' + links.join('') + '</div>' + langSwitch() +
      '</div></nav>';
  }

  function timelineSection(id, kicker, title, data) {
    var rows = (data.events || []).map(function (e) {
      var tag = e.tag && TAGS[e.tag]
        ? '<span class="ev-tag tag-' + e.tag + '">' + T(TAGS[e.tag]) + '</span>' : '';
      return '<div class="ev"><div class="ev-date">' + T(e.y) + '</div>' +
        '<div class="ev-main"><span class="ev-title">' + T(e.t) + '</span>' + tag +
        '<div class="ev-text">' + T(e.x) + '</div></div></div>';
    }).join('');
    return '<section class="section" id="' + id + '"><div class="measure">' +
      '<div class="kicker">' + kicker + '</div>' +
      '<h2 class="section-title">' + title + '</h2>' +
      '<div class="section-rule"></div>' +
      '<p class="section-intro reading" style="margin-left:auto;margin-right:auto;">' + T(data.intro) + '</p>' +
      '<div class="panel plain-line reading" style="margin:0 auto;">' + rows + '</div>' +
      '</div></section>';
  }

  function voicesSection() {
    var v = WW2.voices;
    if (!v) return '';
    var cards = v.people.map(function (p) {
      var views = p.views.map(function (w) {
        return '<div class="v-item"><div class="v-title">' + T(w.t) + '</div>' +
          '<div class="ev-text">' + T(w.x) + '</div>' +
          '<div class="v-src">' + T(STR.viewSrc) + ': ' + w.src + '</div></div>';
      }).join('');
      return '<article class="voice"><header class="voice-head">' +
        '<h3>' + p.name + '</h3>' +
        '<div class="voice-years">' + T(p.years) + ' · ' + T(p.role) + '</div></header>' +
        '<p class="voice-bio">' + T(p.bio) + '</p>' + views + '</article>';
    }).join('');
    return '<section class="section" id="voices"><div class="measure">' +
      '<div class="kicker">' + T(STR.voicesKicker) + '</div>' +
      '<h2 class="section-title">' + T(STR.voicesTitle) + '</h2>' +
      '<div class="section-rule"></div>' +
      '<p class="section-intro reading" style="margin-left:auto;margin-right:auto;">' + T(v.intro) + '</p>' +
      '<div class="voice-grid">' + cards + '</div></div></section>';
  }

  function costSection() {
    var st = WW2.stats || { rows: [] };
    var rows = st.rows.map(function (r) {
      return '<tr><td>' + T(r.k) + '</td><td class="num">' + T(r.v) + '</td><td>' + T(r.n) + '</td></tr>';
    }).join('');
    return '<section class="section" id="cost"><div class="measure">' +
      '<div class="kicker">' + T(STR.costKicker) + '</div>' +
      '<h2 class="section-title">' + T(STR.costTitle) + '</h2>' +
      '<div class="section-rule"></div>' +
      '<p class="section-intro reading" style="margin-left:auto;margin-right:auto;">' + T(st.intro) + '</p>' +
      '<div class="reading" style="margin:0 auto;"><div class="table-wrap"><table class="cost-table">' +
      '<thead><tr><th>' + T(STR.costColK) + '</th><th>' + T(STR.costColV) + '</th><th>' + T(STR.costColN) + '</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<p class="fineprint">' + T(st.note) + '</p></div></section>';
  }

  function sourcesSection() {
    var src = WW2.sources || { groups: [] };
    var groups = src.groups.map(function (g) {
      var items = g.items.map(function (it) { return '<li>' + it + '</li>'; }).join('');
      return '<div class="src-group"><h3>' + T(g.g) + '</h3><ul>' + items + '</ul></div>';
    }).join('');
    return '<section class="section" id="sources"><div class="measure">' +
      '<div class="kicker">' + T(STR.sourcesKicker) + '</div>' +
      '<h2 class="section-title">' + T(STR.sourcesTitle) + '</h2>' +
      '<div class="section-rule"></div>' +
      '<p class="section-intro reading" style="margin-left:auto;margin-right:auto;">' + T(src.intro) + '</p>' +
      '<div class="src-cols">' + groups + '</div>' +
      '<p class="fineprint" style="text-align:center;">' + T(src.note) + '</p>' +
      '</div></section>';
  }

  function footer() {
    return '<footer class="footer"><div class="measure">' +
      '<div class="fleuron">☙ ❦ ☙</div>' +
      '<p>' + T(STR.foot1) + '</p><p>' + T(STR.foot2) + '</p>' +
      '<p class="mono">' + T(STR.docTitle) + '</p>' +
      '</div></footer>';
  }

  /* ---------- render ---------- */
  function render() {
    document.documentElement.lang = lang;
    document.title = T(STR.docTitle);
    var html = masthead() + navbar();
    html += timelineSection('prelude', T(STR.preludeKicker), T(STR.preludeTitle), WW2.prelude || { events: [] });
    (WW2.years || []).forEach(function (yr, i) { html += yearSection(yr, i); });
    html += timelineSection('aftermath', T(STR.aftermathKicker), T(STR.aftermathTitle), WW2.aftermath || { events: [] });
    html += voicesSection();
    html += costSection();
    html += sourcesSection();
    html += footer();
    html += '<button type="button" class="to-top" data-totop aria-label="Back to top">' + T(STR.toTop) + '</button>';
    app.innerHTML = html;
    watchSections();
  }

  /* keep the reader's place when switching language */
  function currentAnchor() {
    var nodes = app.querySelectorAll('section[id], article[id]');
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (r.bottom > 80) return nodes[i].id;
    }
    return null;
  }

  function setLang(next) {
    if (next === lang) return;
    var anchor = window.scrollY > 10 ? currentAnchor() : null;
    lang = next;
    try { localStorage.setItem('ww2.lang', lang); } catch (e) {}
    render();
    if (anchor) {
      var el = document.getElementById(anchor);
      if (el) el.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }

  /* ---------- month open/close ---------- */
  function setMonth(id, open) {
    var el = document.getElementById(id);
    if (!el) return;
    if (open) { openMonths[id] = true; el.classList.add('open'); }
    else { delete openMonths[id]; el.classList.remove('open'); }
    var head = el.querySelector('.month-head');
    if (head) head.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function openFromHash() {
    var id = (location.hash || '').replace('#', '');
    if (/^m-\d{4}-\d{2}$/.test(id)) setMonth(id, true);
  }

  /* ---------- nav highlighting ---------- */
  function watchSections() {
    if (navObserver) navObserver.disconnect();
    if (!('IntersectionObserver' in window)) return;
    var links = {};
    app.querySelectorAll('.navbar a[data-nav]').forEach(function (a) { links[a.getAttribute('data-nav')] = a; });
    navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id;
        Object.keys(links).forEach(function (k) { links[k].classList.toggle('active', k === id); });
      });
    }, { rootMargin: '-15% 0px -75% 0px' });
    app.querySelectorAll('#prelude, .section-year, #aftermath, #voices, #cost, #sources').forEach(function (s) {
      navObserver.observe(s);
    });
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-film],[data-lang],[data-toggle],[data-yearopen],[data-yearclose],[data-totop],.month-index a') : null;
    if (!t) return;
    if (t.hasAttribute('data-film')) {
      if (window.CINEMA) CINEMA.play(t.getAttribute('data-film'), { lang: lang, title: t.getAttribute('data-mname') || '' });
      return;
    }
    if (t.hasAttribute('data-lang')) { setLang(t.getAttribute('data-lang')); return; }
    if (t.hasAttribute('data-toggle')) {
      var id = t.getAttribute('data-toggle');
      setMonth(id, !openMonths[id]);
      return;
    }
    if (t.hasAttribute('data-yearopen') || t.hasAttribute('data-yearclose')) {
      var y = t.getAttribute('data-yearopen') || t.getAttribute('data-yearclose');
      var open = t.hasAttribute('data-yearopen');
      app.querySelectorAll('[data-months="' + y + '"] .month').forEach(function (mEl) {
        setMonth(mEl.id, open);
      });
      return;
    }
    if (t.hasAttribute('data-totop')) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (t.matches('.month-index a')) {
      var mid = (t.getAttribute('href') || '').replace('#', '');
      setMonth(mid, true);           // open it; browser then jumps to the anchor
    }
  });

  window.addEventListener('hashchange', openFromHash);

  var topBtnVisible = false;
  window.addEventListener('scroll', function () {
    var show = window.scrollY > 900;
    if (show !== topBtnVisible) {
      topBtnVisible = show;
      var b = app.querySelector('.to-top');
      if (b) b.classList.toggle('show', show);
    }
  }, { passive: true });

  /* ---------- boot ---------- */
  render();
  openFromHash();
  if (location.hash) {
    var target = document.getElementById(location.hash.replace('#', ''));
    if (target) target.scrollIntoView({ behavior: 'auto', block: 'start' });
  }
})();
