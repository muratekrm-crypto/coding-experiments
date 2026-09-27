/*
 * The Second World War, Month by Month · İkinci Dünya Savaşı, Ay Ay
 * js/app.js — the bilingual (EN/TR) renderer.
 *
 * Reads the data namespace filled by js/data/*.js (window.WW2) and the film
 * registry filled by js/films/*.js (window.WW2FILMS), and hands a month's film
 * to the engine in js/cinema.js (window.CINEMA). Every input is optional: any
 * file may be missing or malformed and the page still renders what it has.
 *
 * ES5, a single IIFE, no dependencies.
 */
(function (window, document) {
  'use strict';

  /* ------------------------------------------------------------------ *
   * 1. Constants and bilingual strings
   * ------------------------------------------------------------------ */

  var STORE_KEY = 'ww2.lang';
  var LANGS = ['en', 'tr'];
  var LANG_NAMES = { en: 'English', tr: 'Türkçe' };

  var MONTHS = {
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July',
      'August', 'September', 'October', 'November', 'December'],
    tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz',
      'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
  };
  var MONTHS_UPPER = {
    en: ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY',
      'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'],
    tr: ['OCAK', 'ŞUBAT', 'MART', 'NİSAN', 'MAYIS', 'HAZİRAN', 'TEMMUZ',
      'AĞUSTOS', 'EYLÜL', 'EKİM', 'KASIM', 'ARALIK']
  };
  var MONTHS_SHORT = {
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    tr: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
  };

  /* The canonical theatre tags (SPEC §Data schemas). */
  var TAGS = {
    west: { en: 'Western Front', tr: 'Batı Cephesi' },
    east: { en: 'Eastern Front', tr: 'Doğu Cephesi' },
    pac: { en: 'Pacific', tr: 'Pasifik' },
    med: { en: 'Mediterranean & Africa', tr: 'Akdeniz ve Afrika' },
    sea: { en: 'War at Sea', tr: 'Deniz Savaşı' },
    air: { en: 'Air War', tr: 'Hava Savaşı' },
    hol: { en: 'The Holocaust', tr: 'Holokost' },
    tr: { en: 'Türkiye', tr: 'Türkiye' },
    dip: { en: 'Politics & Diplomacy', tr: 'Siyaset ve Diplomasi' },
    home: { en: 'Home Fronts', tr: 'Cephe Gerisi' },
    sci: { en: 'Science & Production', tr: 'Bilim ve Üretim' },
    asia: { en: 'China–Burma–India', tr: 'Çin-Burma-Hindistan' }
  };

  /* Authors of the margin notes (WW2.notes[key][i].who). */
  var PEOPLE = {
    o: { id: 'ortayli', name: 'İlber Ortaylı', life: { en: '1947–2026', tr: '1947–2026' } },
    s: { id: 'sengor', name: 'Celâl Şengör', life: { en: 'b. 1955', tr: 'd. 1955' } }
  };

  var UI = {
    en: {
      docTitle: 'The Second World War, Month by Month',
      skip: 'Skip to the chronicle',
      edition: 'Archive edition',
      tally: function (months, vols, entries) {
        var s = months + ' months · ' + vols + (vols === 1 ? ' volume' : ' volumes');
        return entries ? s + ' · ' + fmtNum(entries) + ' entries' : s;
      },
      title: 'The Second World War',
      subtitle: 'Month by Month, 1939–1945',
      earL: { k: 'First day', d: '1 September 1939', c: 'Germany invades Poland' },
      earR: { k: 'Last day', d: '2 September 1945', c: 'Japan signs the surrender' },
      lede: 'From the invasion of Poland to the surrender in Tokyo Bay, the war told one month at a time. ' +
        'Each month is a dispatch: an overview, the key events day by day, and a short silent film. ' +
        'Where İlber Ortaylı or Celâl Şengör wrote or spoke about a month, their views appear in its margin, paraphrased and sourced.',
      contents: 'Contents',
      prologue: 'Prologue',
      epilogue: 'Epilogue',
      volume: 'Volume',
      volShort: 'Vol.',
      works: function (n) { return fmtNum(n) + (n === 1 ? ' work' : ' works'); },
      preludeTitle: 'The Road to War',
      preludeDek: '1919 – August 1939',
      preludeRange: '1919–1939',
      preludeIntro: 'Twenty years lie between the peace treaties of 1919 and the invasion of Poland. ' +
        'In them the settlement of the First World War came apart, dictatorships rose, and aggression in Asia, Africa and Europe went unchecked.',
      afterTitle: 'Aftermath',
      afterDek: '1945–1957',
      afterRange: '1945–1957',
      afterIntro: 'Peace did not end the war’s consequences: the trials, the division of Europe, the retreat of empire and the first frost of the Cold War.',
      voicesK: 'Commentary',
      voicesTitle: 'Voices',
      voicesDekPair: 'The war, its causes and Türkiye’s place in it, as seen by a historian and a geologist.',
      voicesDek: 'Views on the war, paraphrased, with every source named.',
      methodK: 'A note on method',
      costK: 'The reckoning',
      costTitle: 'The Human Cost',
      costDek: 'Contested figures are given as scholarly ranges, never as false precision.',
      costRange: '1939–1945',
      costCols: ['Category', 'Estimate', 'Note'],
      costCaption: 'Ranges reflect the spread of estimates in the scholarly literature; for many theatres an exact count will never be possible.',
      sourcesK: 'Bibliography',
      sourcesTitle: 'Sources',
      sourcesDek: 'The chronicle was written and checked against the standard scholarly literature. The works are grouped by kind, each with a short note.',
      nav: { prelude: '1919–39', aftermath: 'Aftermath', voices: 'Voices', cost: 'Cost', sources: 'Sources' },
      navLabel: 'Sections',
      monthsLabel: 'Months',
      volMeta: function (months, entries) {
        return months + (months === 1 ? ' month' : ' months') + ' · ' + fmtNum(entries) + (entries === 1 ? ' entry' : ' entries');
      },
      no: 'No.',
      film: '▶ Watch this month\'s film',
      filmNote: 'Silent film · speech in subtitles',
      filmOff: 'The film player could not be loaded',
      noteLabel: 'A margin note',
      notesLabel: 'Margin notes',
      source: 'Source',
      paraphrased: 'paraphrased',
      tagsLabel: 'Themes',
      missing: 'The chronicle’s volumes could not be loaded. Check that the files in js/data/ are present.',
      colophonK: 'Colophon',
      colophon: [
        'Set in Georgia and Courier New. No images, web fonts or outside scripts: the chronicle works offline, straight from its files.',
        'The films are silent, stylised reconstructions. Subtitles carry the speech and name each speaker. ' +
          'Third Reich insignia are never drawn; the Holocaust and the atomic bombings are treated with restraint.',
        'İlber Ortaylı (1947–2026) and Celâl Şengör (b. 1955) appear in paraphrase, never inside quotation marks, and every note names its source.',
        'Contested figures are given as scholarly ranges. Quotations are limited to documented, attested wording.'
      ],
      top: 'Back to top',
      langGroup: 'Language · Dil'
    },
    tr: {
      docTitle: 'İkinci Dünya Savaşı, Ay Ay',
      skip: 'İçeriğe geç',
      edition: 'Arşiv baskısı',
      tally: function (months, vols, entries) {
        var s = months + ' ay · ' + vols + ' cilt';
        return entries ? s + ' · ' + fmtNum(entries) + ' kayıt' : s;
      },
      title: 'İkinci Dünya Savaşı',
      subtitle: 'Ay Ay, 1939–1945',
      earL: { k: 'İlk gün', d: '1 Eylül 1939', c: 'Almanya Polonya’yı işgal ediyor' },
      earR: { k: 'Son gün', d: '2 Eylül 1945', c: 'Japonya teslim belgesini imzalıyor' },
      lede: 'Polonya’nın işgalinden Tokyo Körfezi’ndeki teslime, savaşın ay ay hikâyesi. ' +
        'Her ay bir dosya: genel bir bakış, gün gün başlıca olaylar ve kısa, sessiz bir film. ' +
        'İlber Ortaylı ya da Celâl Şengör’ün üzerine yazıp konuştuğu aylarda, görüşleri özetlenerek ve kaynağıyla birlikte kenar notu olarak yer alır.',
      contents: 'İçindekiler',
      prologue: 'Giriş',
      epilogue: 'Sonsöz',
      volume: 'Cilt',
      volShort: 'Cilt',
      works: function (n) { return fmtNum(n) + ' eser'; },
      preludeTitle: 'Savaşa Giden Yol',
      preludeDek: '1919 – Ağustos 1939',
      preludeRange: '1919–1939',
      preludeIntro: '1919 barış antlaşmalarıyla Polonya’nın işgali arasında yirmi yıl var. ' +
        'Bu yıllarda Birinci Dünya Savaşı’nın kurduğu düzen çözüldü, diktatörlükler yükseldi; Asya’da, Afrika’da ve Avrupa’da saldırganlığın önü alınamadı.',
      afterTitle: 'Savaşın Ardından',
      afterDek: '1945–1957',
      afterRange: '1945–1957',
      afterIntro: 'Barış, savaşın sonuçlarını ortadan kaldırmadı: yargılamalar, Avrupa’nın bölünmesi, imparatorlukların çekilişi ve Soğuk Savaş’ın ilk ayazı.',
      voicesK: 'Yorum',
      voicesTitle: 'Sesler',
      voicesDekPair: 'Bir tarihçi ile bir yerbilimcinin gözünden savaş, nedenleri ve Türkiye’nin bu savaştaki yeri.',
      voicesDek: 'Savaş üzerine görüşler; özetlenerek ve her birinin kaynağı belirtilerek.',
      methodK: 'Yöntem notu',
      costK: 'Bilanço',
      costTitle: 'Savaşın İnsani Bedeli',
      costDek: 'Tartışmalı rakamlar sahte bir kesinlikle değil, akademik tahmin aralıklarıyla verilmiştir.',
      costRange: '1939–1945',
      costCols: ['Kalem', 'Tahmin', 'Not'],
      costCaption: 'Aralıklar, akademik literatürdeki tahminlerin dağılımını yansıtır; birçok cephe için kesin bir sayıya hiçbir zaman ulaşılamayacak.',
      sourcesK: 'Kaynakça',
      sourcesTitle: 'Kaynaklar',
      sourcesDek: 'Kronoloji, savaş üzerine temel akademik literatür esas alınarak yazıldı ve denetlendi. Eserler türlerine göre gruplandı, her birine kısa bir not eklendi.',
      nav: { prelude: '1919–39', aftermath: 'Sonrası', voices: 'Sesler', cost: 'Bedel', sources: 'Kaynaklar' },
      navLabel: 'Bölümler',
      monthsLabel: 'Aylar',
      volMeta: function (months, entries) {
        return months + ' ay · ' + fmtNum(entries) + ' kayıt';
      },
      no: 'Sayı',
      film: '▶ Bu ayın filmini izle',
      filmNote: 'Sessiz film · konuşmalar altyazıda',
      filmOff: 'Film oynatıcısı yüklenemedi',
      noteLabel: 'Kenar notu',
      notesLabel: 'Kenar notları',
      source: 'Kaynak',
      paraphrased: 'özetlenmiştir',
      tagsLabel: 'Konular',
      missing: 'Kronolojinin ciltleri yüklenemedi. js/data/ klasöründeki dosyaların yerinde olduğundan emin olun.',
      colophonK: 'Künye',
      colophon: [
        'Georgia ve Courier New yazı tipleriyle dizildi. Görsel, web yazı tipi ya da dış betik kullanılmadı: kronoloji, internet bağlantısı olmadan doğrudan kendi dosyalarından çalışır.',
        'Filmler sessiz, stilize canlandırmalardır. Konuşmalar, konuşanın adıyla birlikte altyazıda verilir. ' +
          'Üçüncü Reich amblemleri hiçbir zaman çizilmez; Holokost ve atom bombaları ölçülü bir dille işlenir.',
        'İlber Ortaylı (1947–2026) ve Celâl Şengör’ün (d. 1955) görüşleri tırnak içinde alıntılanmaz, özetlenerek aktarılır; her notun kaynağı belirtilir.',
        'Tartışmalı rakamlar akademik aralıklarla verilmiştir. Alıntılar yalnızca belgelenmiş, doğrulanmış ifadelerle sınırlıdır.'
      ],
      top: 'Başa dön',
      langGroup: 'Language · Dil'
    }
  };

  /* ------------------------------------------------------------------ *
   * 2. State
   * ------------------------------------------------------------------ */

  var state = { lang: 'en' };
  var S = UI.en;          // strings of the current language (set by render)
  var app = null;         // the #app element
  var usedIds = {};       // ids handed out during the current render
  var spyIds = [];        // section ids followed by the year navigation
  var currentSpy = null;
  var lastFilm = null;    // key of the film last opened (focus returns to its button)
  var ticking = false;

  var raf = window.requestAnimationFrame ||
    function (fn) { return window.setTimeout(fn, 16); };

  /* ------------------------------------------------------------------ *
   * 3. Small helpers
   * ------------------------------------------------------------------ */

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }

  /* Escaped text in which *Title* becomes <em>Title</em> (bibliographic italics). */
  function rich(s) {
    return esc(s).replace(/\*([^*\n]+?)\*/g, '<em>$1</em>');
  }

  function isArr(x) { return Object.prototype.toString.call(x) === '[object Array]'; }
  function arr(x) { return isArr(x) ? x : []; }
  function isObj(x) { return x !== null && typeof x === 'object' && !isArr(x); }

  /* Pick the current language from an {en, tr} pair; fall back to the other
   * language, and accept plain strings. */
  function tx(o) {
    if (o == null) return '';
    if (typeof o !== 'object') return String(o);
    var v = o[state.lang];
    if (v != null && String(v) !== '') return String(v);
    var alt = o[state.lang === 'tr' ? 'en' : 'tr'];
    return alt == null ? '' : String(alt);
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* EN 127,000 · TR 127.000 */
  function fmtNum(n) {
    var s = String(Math.round(+n || 0));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, state.lang === 'tr' ? '.' : ',');
  }

  function fmtDur(sec) {
    sec = Math.round(sec);
    return Math.floor(sec / 60) + ':' + pad2(sec % 60);
  }

  function roman(n) {
    var map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
      [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    var out = '';
    for (var i = 0; i < map.length; i++) {
      while (n >= map[i][0]) { out += map[i][1]; n -= map[i][0]; }
    }
    return out;
  }

  function slug(s) {
    return String(s == null ? '' : s).replace(/[^A-Za-z0-9_-]/g, '');
  }

  /* A document-unique id (duplicate data never produces duplicate ids). */
  function uid(base) {
    var id = base;
    var n = 2;
    while (usedIds[id]) { id = base + '-' + n; n += 1; }
    usedIds[id] = true;
    return id;
  }

  function closest(el, sel) {
    if (el && el.nodeType !== 1) el = el.parentNode;
    if (!el || el.nodeType !== 1) return null;
    if (el.closest) return el.closest(sel);
    var matches = el.matches || el.msMatchesSelector || el.webkitMatchesSelector;
    while (el && el.nodeType === 1) {
      if (matches.call(el, sel)) return el;
      el = el.parentNode;
    }
    return null;
  }

  function hasClass(el, c) {
    return (' ' + (el.className || '') + ' ').indexOf(' ' + c + ' ') > -1;
  }

  function focusNoScroll(el) {
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
  }

  function readStored() {
    try {
      var v = window.localStorage.getItem(STORE_KEY);
      return v === 'en' || v === 'tr' ? v : null;
    } catch (e) { return null; }
  }

  function store(v) {
    try { window.localStorage.setItem(STORE_KEY, v); } catch (e) { /* private mode */ }
  }

  function browserLang() {
    var n = window.navigator || {};
    var l = String(n.language || n.userLanguage || '').toLowerCase();
    return l.indexOf('tr') === 0 ? 'tr' : 'en';
  }

  /* An entry's date label: prelude/aftermath carry d (EN) and dTr (TR). */
  function dateOf(e) {
    if (isObj(e.d)) return tx(e.d);
    if (state.lang === 'tr' && e.dTr != null && String(e.dTr) !== '') return String(e.dTr);
    return e.d == null ? '' : String(e.d);
  }

  /* 'b. 1955' reads 'd. 1955' (doğumu) in Turkish. */
  function lifeText(life) {
    var s = tx(life);
    if (state.lang === 'tr') s = s.replace(/^b\.\s*/, 'd. ');
    return s;
  }

  function initials(name) {
    var parts = String(name || '').replace(/^\s+|\s+$/g, '').split(/\s+/);
    if (!parts[0]) return '';
    var a = parts[0].charAt(0);
    var b = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return a + b;
  }

  function filmSeconds(film) {
    var shots = film && arr(film.shots);
    var total = 0;
    for (var i = 0; shots && i < shots.length; i++) {
      var d = shots[i] ? +shots[i].d : 0;
      if (d > 0 && d < 600) total += d;
    }
    return total;
  }

  function playerReady() {
    return !!(window.CINEMA && typeof window.CINEMA.play === 'function');
  }

  /* Render one section; a malformed data file must never blank the page. */
  function safe(label, fn) {
    try {
      return fn() || '';
    } catch (err) {
      if (window.console && window.console.error) {
        window.console.error('[chronicle] could not render ' + label, err);
      }
      return '';
    }
  }

  /* ------------------------------------------------------------------ *
   * 4. Data collection (defensive; load order never matters)
   * ------------------------------------------------------------------ */

  function notesFor(all, key) {
    if (!isObj(all)) return [];
    var v = all[key];
    var list = isArr(v) ? v : (isObj(v) ? [v] : []);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (isObj(list[i]) && list[i].x) out.push(list[i]);
    }
    return out;
  }

  function collect() {
    var W = isObj(window.WW2) ? window.WW2 : {};
    var D = {
      years: [],
      prelude: [],
      aftermath: [],
      voices: null,
      people: [],
      personIds: {},
      stats: [],
      sources: [],
      notes: isObj(W.notes) ? W.notes : {},
      films: isObj(window.WW2FILMS) ? window.WW2FILMS : null,
      player: playerReady(),
      monthCount: 0,
      eventCount: 0
    };
    var i, j;

    var srcYears = arr(W.years);
    for (i = 0; i < srcYears.length; i++) {
      var yr = srcYears[i];
      if (!isObj(yr)) continue;
      var y = parseInt(yr.y, 10);
      if (!isFinite(y)) continue;
      var months = [];
      var srcMonths = arr(yr.months);
      for (j = 0; j < srcMonths.length; j++) {
        var mo = srcMonths[j];
        if (!isObj(mo)) continue;
        var m = parseInt(mo.m, 10);
        if (!(m >= 1 && m <= 12)) continue;
        months.push({ m: m, src: mo, order: j, events: arr(mo.events) });
      }
      months.sort(function (a, b) { return (a.m - b.m) || (a.order - b.order); });
      D.years.push({ y: y, src: yr, months: months, order: i });
    }
    D.years.sort(function (a, b) { return (a.y - b.y) || (a.order - b.order); });

    for (i = 0; i < D.years.length; i++) {
      var Y = D.years[i];
      Y.id = uid('y' + Y.y);
      Y.eventCount = 0;
      for (j = 0; j < Y.months.length; j++) {
        D.monthCount += 1;
        Y.months[j].no = D.monthCount;
        Y.eventCount += Y.months[j].events.length;
      }
      D.eventCount += Y.eventCount;
    }

    D.prelude = filterObjs(W.prelude);
    D.aftermath = filterObjs(W.aftermath);
    D.stats = filterObjs(W.stats);
    D.sources = filterObjs(W.sources);

    if (isObj(W.voices)) {
      D.voices = W.voices;
      D.people = filterObjs(W.voices.people);
      for (i = 0; i < D.people.length; i++) {
        var pid = slug(D.people[i].id) || 'person';
        D.people[i] = { src: D.people[i], id: uid('v-' + pid), key: pid };
        if (!D.personIds[pid]) D.personIds[pid] = D.people[i].id;
      }
      if (!D.people.length && !D.voices.disclaimer) D.voices = null;
    }
    return D;
  }

  function filterObjs(x) {
    var list = arr(x);
    var out = [];
    for (var i = 0; i < list.length; i++) if (isObj(list[i])) out.push(list[i]);
    return out;
  }

  /* ------------------------------------------------------------------ *
   * 5. Renderers
   * ------------------------------------------------------------------ */

  function langToggle(where) {
    var h = ['<div class="lang" role="group" aria-label="', esc(S.langGroup), '">'];
    for (var i = 0; i < LANGS.length; i++) {
      var code = LANGS[i];
      var on = code === state.lang;
      if (i > 0) h.push('<span class="lang-sep" aria-hidden="true">|</span>');
      h.push('<button type="button" class="lang-btn" data-lang="', code, '" data-where="', where,
        '" lang="', code, '" title="', LANG_NAMES[code], '" aria-pressed="', on ? 'true' : 'false', '">',
        code.toUpperCase(), '</button>');
    }
    h.push('</div>');
    return h.join('');
  }

  function ear(side, e) {
    return '<p class="ear ear-' + side + '"><span class="ear-k">' + esc(e.k) + '</span>' +
      '<span class="ear-d">' + esc(e.d) + '</span>' +
      '<span class="ear-c">' + esc(e.c) + '</span></p>';
  }

  function renderMasthead(D) {
    var tally = D.monthCount ? S.tally(D.monthCount, D.years.length, D.eventCount) : '';
    return [
      '<header class="masthead" id="top">',
      '<div class="rule-dbl" aria-hidden="true"></div>',
      '<div class="mast-strip">',
      '<span class="mast-edition">', esc(S.edition), '</span>',
      '<span class="mast-tally">', esc(tally), '</span>',
      langToggle('mast'),
      '</div>',
      '<div class="nameplate">',
      '<h1 class="site-title">', esc(S.title), '</h1>',
      '<div class="mast-sub">',
      ear('l', S.earL),
      '<p class="site-sub">', esc(S.subtitle), '</p>',
      ear('r', S.earR),
      '</div>',
      '</div>',
      '<div class="rule-dbl" aria-hidden="true"></div>',
      '<p class="lede">', esc(S.lede), '</p>',
      '</header>'
    ].join('');
  }

  function navItems(D) {
    var items = [];
    var i;
    if (D.prelude.length) items.push({ id: 'prelude', label: S.nav.prelude, cls: 'nav-pre' });
    for (i = 0; i < D.years.length; i++) {
      items.push({ id: D.years[i].id, label: String(D.years[i].y), cls: 'nav-y' + (i === 0 ? ' nav-group' : '') });
    }
    var first = true;
    function back(id, label) {
      items.push({ id: id, label: label, cls: 'nav-back' + (first ? ' nav-group' : '') });
      first = false;
    }
    if (D.aftermath.length) back('aftermath', S.nav.aftermath);
    if (D.voices) back('voices', S.nav.voices);
    if (D.stats.length) back('cost', S.nav.cost);
    if (D.sources.length) back('sources', S.nav.sources);
    return items;
  }

  function renderNav(D) {
    var items = navItems(D);
    var h = ['<nav class="yearnav" aria-label="', esc(S.navLabel), '"><div class="yearnav-inner">',
      '<ol class="yearnav-list">'];
    for (var i = 0; i < items.length; i++) {
      h.push('<li class="', items[i].cls, '"><a href="#', items[i].id, '">', esc(items[i].label), '</a></li>');
    }
    h.push('</ol>', langToggle('nav'), '</div></nav>');
    return h.join('');
  }

  function tocRow(href, k, titleHtml, right) {
    return '<li><a href="#' + href + '"><span class="toc-k">' + esc(k) + '</span>' +
      '<span class="toc-t">' + titleHtml + '</span>' +
      '<span class="toc-lead" aria-hidden="true"></span>' +
      '<span class="toc-r">' + esc(right || '') + '</span></a></li>';
  }

  function monthRange(Y) {
    if (!Y.months.length) return '';
    var a = MONTHS_SHORT[state.lang][Y.months[0].m - 1];
    var b = MONTHS_SHORT[state.lang][Y.months[Y.months.length - 1].m - 1];
    return a === b ? a : a + '–' + b;
  }

  function renderContents(D) {
    var rows = [];
    var i;
    if (D.prelude.length) {
      rows.push(tocRow('prelude', S.prologue, '<i>' + esc(S.preludeTitle) + '</i>', S.preludeRange));
    }
    for (i = 0; i < D.years.length; i++) {
      var Y = D.years[i];
      var t = tx(Y.src.title);
      rows.push(tocRow(Y.id, S.volShort + ' ' + roman(i + 1),
        '<span class="toc-y">' + Y.y + '</span>' + (t ? ' <i>' + esc(t) + '</i>' : ''), monthRange(Y)));
    }
    if (D.aftermath.length) {
      rows.push(tocRow('aftermath', S.epilogue, '<i>' + esc(S.afterTitle) + '</i>', S.afterRange));
    }
    var back = [];
    if (D.voices) {
      var names = [];
      for (i = 0; i < D.people.length; i++) {
        var nm = String(D.people[i].src.name || '').split(/\s+/);
        if (nm.length && nm[nm.length - 1]) names.push(nm[nm.length - 1]);
      }
      back.push(tocRow('voices', S.voicesK, '<i>' + esc(S.voicesTitle) + '</i>', names.join(' · ')));
    }
    if (D.stats.length) {
      back.push(tocRow('cost', S.costK, '<i>' + esc(S.costTitle) + '</i>', S.costRange));
    }
    if (D.sources.length) {
      var works = 0;
      for (i = 0; i < D.sources.length; i++) works += arr(D.sources[i].items).length;
      back.push(tocRow('sources', S.sourcesK, '<i>' + esc(S.sourcesTitle) + '</i>', works ? S.works(works) : ''));
    }
    if (!rows.length && !back.length) return '';
    var h = ['<section class="contents" aria-labelledby="contents-h">',
      '<h2 class="kicker contents-h" id="contents-h"><span>', esc(S.contents), '</span></h2>'];
    if (rows.length) h.push('<ol class="toc">', rows.join(''), '</ol>');
    if (back.length) h.push('<ol class="toc toc-back">', back.join(''), '</ol>');
    h.push('</section>');
    return h.join('');
  }

  function chapterHead(kicker, title, hid, dek, intro) {
    var h = ['<header class="chapter-head">'];
    if (kicker) h.push('<p class="kicker"><span>', esc(kicker), '</span></p>');
    h.push('<h2 class="chapter-title" id="', hid, '">', esc(title), '</h2>');
    if (dek) h.push('<p class="chapter-dek">', esc(dek), '</p>');
    h.push('<div class="orn" aria-hidden="true"><i></i></div>');
    if (intro) h.push('<p class="chapter-intro">', esc(intro), '</p>');
    h.push('</header>');
    return h.join('');
  }

  function renderTags(tags) {
    var list = isArr(tags) ? tags : (typeof tags === 'string' && tags ? [tags] : []);
    var h = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] == null || list[i] === '') continue;
      var k = String(list[i]);
      var label = TAGS[k] ? TAGS[k][state.lang] : k;
      h.push('<li class="tag tag-', slug(k), '">', esc(label), '</li>');
    }
    if (!h.length) return '';
    return '<ul class="tags" aria-label="' + esc(S.tagsLabel) + '">' + h.join('') + '</ul>';
  }

  function renderTimeline(list, prefix) {
    var h = ['<ol class="timeline">'];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      var id = uid(prefix + '-' + (i + 1));
      var head = tx(e.h);
      var body = tx(e.x);
      h.push('<li class="tl-item" id="', id, '" data-anchor>',
        '<div class="tl-date">', esc(dateOf(e)), '</div>',
        '<div class="tl-body">');
      if (head) h.push('<h3 class="tl-h">', esc(head), '</h3>');
      if (body) h.push('<p class="tl-x">', esc(body), '</p>');
      h.push(renderTags(e.tags), '</div></li>');
    }
    h.push('</ol>');
    return h.join('');
  }

  function renderPrelude(D) {
    return '<section class="chapter prelude" id="prelude" data-anchor aria-labelledby="prelude-h">' +
      chapterHead(S.prologue, S.preludeTitle, 'prelude-h', S.preludeDek, S.preludeIntro) +
      renderTimeline(D.prelude, 'p') +
      '</section>';
  }

  function renderAftermath(D) {
    return '<section class="chapter aftermath" id="aftermath" data-anchor aria-labelledby="aftermath-h">' +
      chapterHead(S.epilogue, S.afterTitle, 'aftermath-h', S.afterDek, S.afterIntro) +
      renderTimeline(D.aftermath, 'a') +
      '</section>';
  }

  function renderEvent(ev, id) {
    var d = isObj(ev.d) ? tx(ev.d) : (ev.d == null ? '' : String(ev.d));
    var head = tx(ev.h);
    var body = tx(ev.x);
    var h = ['<li class="event" id="', id, '" data-anchor>',
      '<div class="ev-d">', d ? esc(d) : '&middot;', '</div>',
      '<div class="ev-main">'];
    if (head) h.push('<h4 class="ev-h">', esc(head), '</h4>');
    if (body) h.push('<p class="ev-x">', esc(body), '</p>');
    h.push(renderTags(ev.tags), '</div></li>');
    return h.join('');
  }

  function renderNotes(list, D) {
    var h = ['<aside class="month-notes" aria-label="', esc(S.notesLabel), '">'];
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      var who = PEOPLE[n.who] || null;
      var name = who ? who.name : (n.name ? String(n.name) : '');
      var target = who && D.personIds[who.id];
      var src = tx(n.src);
      h.push('<div class="note', who ? ' note-' + n.who : '', '">',
        '<p class="note-x">', esc(tx(n.x)), '</p>',
        '<p class="note-sign"><span class="note-sig">', esc(S.noteLabel));
      if (name) {
        h.push(' — ', target ? '<a href="#' + target + '">' + esc(name) + '</a>' : esc(name));
      }
      h.push('</span>');
      if (who) h.push(' <span class="note-life">(', esc(who.life[state.lang]), ')</span>');
      h.push('</p>');
      if (src) {
        h.push('<p class="note-src"><span class="src-k">', esc(S.source), ':</span> ', rich(src),
          ' <span class="src-p">· ', esc(S.paraphrased), '</span></p>');
      }
      h.push('</div>');
    }
    h.push('</aside>');
    return h.join('');
  }

  function renderMonth(Y, M, D) {
    var L = state.lang;
    var y = Y.y;
    var m = M.m;
    var mo = M.src;
    var key = y + '-' + pad2(m);
    var id = uid('m-' + key);
    var mname = MONTHS[L][m - 1] + ' ' + y;
    var title = tx(mo.title);
    var intro = tx(mo.intro);
    var h = [];

    h.push('<article class="month" id="', id, '" data-anchor data-key="', key, '" aria-labelledby="', id, '-t">');

    // The datestamp column.
    h.push('<div class="month-stamp"><div class="stamp" aria-hidden="true">',
      '<span class="stamp-m">', esc(MONTHS_UPPER[L][m - 1]), '</span> ',
      '<span class="stamp-y">', y, '</span> ',
      '<span class="stamp-n">', esc(S.no), '&nbsp;', M.no, '/', D.monthCount, '</span>',
      '</div></div>');

    // Headline, standfirst, events.
    h.push('<div class="month-body"><header class="month-head">',
      '<h3 class="month-title" id="', id, '-t"><span class="vh">', esc(mname), ': </span>',
      esc(title || mname), '</h3>');
    if (intro) h.push('<p class="month-intro">', esc(intro), '</p>');
    h.push('</header>');
    if (M.events.length) {
      h.push('<ol class="events">');
      for (var i = 0; i < M.events.length; i++) {
        if (isObj(M.events[i])) h.push(renderEvent(M.events[i], uid('e-' + key + '-' + (i + 1))));
      }
      h.push('</ol>');
    }
    h.push('</div>');

    // Marginalia (Ortaylı / Şengör) inside the card.
    var notes = notesFor(D.notes, key);
    if (notes.length) h.push(renderNotes(notes, D));

    // The film strip, only when this month has a film.
    var film = D.films && D.films[key];
    if (film) {
      var secs = D.player ? filmSeconds(film) : 0;
      h.push('<div class="month-film">',
        '<button type="button" class="film-btn" data-film="', key, '" data-mname="', esc(mname), '"',
        ' aria-label="', esc(S.film.replace(/^▶\s*/, '') + ' — ' + mname), '"',
        D.player ? '' : ' disabled', '>', esc(S.film), '</button>',
        '<span class="film-note">', esc(D.player ? S.filmNote : S.filmOff),
        secs ? ' · ≈&nbsp;' + fmtDur(secs) : '', '</span>',
        '</div>');
    }

    h.push('</article>');
    return h.join('');
  }

  function renderVolume(Y, index, D) {
    var title = tx(Y.src.title);
    var intro = tx(Y.src.intro);
    var h = ['<section class="volume" id="', Y.id, '" data-anchor data-year="', Y.y, '" aria-labelledby="', Y.id, '-h">',
      '<header class="volume-head">',
      '<p class="kicker"><span>', esc(S.volume + ' ' + roman(index + 1)), '</span></p>',
      '<h2 class="volume-title" id="', Y.id, '-h"><span class="volume-year">', Y.y, '</span>'];
    if (title) h.push(' <span class="volume-name">', esc(title), '</span>');
    h.push('</h2>');
    if (Y.months.length) h.push('<p class="volume-meta">', esc(S.volMeta(Y.months.length, Y.eventCount)), '</p>');
    if (intro) h.push('<p class="volume-intro">', esc(intro), '</p>');
    if (Y.months.length > 1) {
      h.push('<ul class="month-index" aria-label="', esc(S.monthsLabel + ' — ' + Y.y), '">');
      for (var i = 0; i < Y.months.length; i++) {
        var mm = Y.months[i].m;
        h.push('<li><a href="#m-', Y.y, '-', pad2(mm), '" title="', esc(MONTHS[state.lang][mm - 1] + ' ' + Y.y), '">',
          esc(MONTHS_SHORT[state.lang][mm - 1]), '</a></li>');
      }
      h.push('</ul>');
    }
    h.push('</header><div class="months">');
    for (var j = 0; j < Y.months.length; j++) {
      h.push(safe('month ' + Y.y + '-' + pad2(Y.months[j].m), bindMonth(Y, Y.months[j], D)));
    }
    h.push('</div></section>');
    return h.join('');
  }

  function bindMonth(Y, M, D) {
    return function () { return renderMonth(Y, M, D); };
  }

  function renderVoices(D) {
    var V = D.voices;
    var ids = {};
    for (var k = 0; k < D.people.length; k++) ids[D.people[k].key] = true;
    var dek = ids.ortayli && ids.sengor ? S.voicesDekPair : S.voicesDek;
    var h = ['<section class="chapter voices" id="voices" data-anchor aria-labelledby="voices-h">',
      chapterHead(S.voicesK, S.voicesTitle, 'voices-h', dek, '')];
    var disclaimer = tx(V.disclaimer);
    if (disclaimer) {
      h.push('<div class="disclaimer" role="note"><p class="disclaimer-k">', esc(S.methodK), '</p>',
        '<p class="disclaimer-x">', esc(disclaimer), '</p></div>');
    }
    if (D.people.length) {
      h.push('<div class="people', D.people.length === 1 ? ' people-one' : '', '">');
      for (var i = 0; i < D.people.length; i++) h.push(renderPerson(D.people[i]));
      h.push('</div>');
    }
    h.push('</section>');
    return h.join('');
  }

  function renderPerson(P) {
    var p = P.src;
    var name = String(p.name || '');
    var bio = tx(p.bio);
    var views = filterObjs(p.views);
    var h = ['<article class="person" id="', P.id, '" data-anchor aria-labelledby="', P.id, '-n">',
      '<header class="person-head">',
      '<span class="monogram" aria-hidden="true">', esc(initials(name)), '</span>',
      '<h3 class="person-name" id="', P.id, '-n">', esc(name), '</h3>'];
    if (p.life) h.push('<p class="person-life">', esc(lifeText(p.life)), '</p>');
    h.push('</header>');
    if (bio) h.push('<p class="person-bio">', esc(bio), '</p>');
    if (views.length) {
      h.push('<ol class="views">');
      for (var i = 0; i < views.length; i++) {
        var v = views[i];
        var t = tx(v.t);
        var src = tx(v.src);
        h.push('<li class="view">');
        if (t) h.push('<h4 class="view-t">', esc(t), '</h4>');
        h.push('<p class="view-x">', esc(tx(v.x)), '</p>');
        if (src) h.push('<p class="view-src"><span class="src-k">', esc(S.source), ':</span> ', rich(src), '</p>');
        h.push('</li>');
      }
      h.push('</ol>');
    }
    h.push('</article>');
    return h.join('');
  }

  function renderCost(D) {
    var c = S.costCols;
    var h = ['<section class="chapter cost" id="cost" data-anchor aria-labelledby="cost-h">',
      chapterHead(S.costK, S.costTitle, 'cost-h', S.costDek, ''),
      '<div class="ledger-wrap"><table class="ledger">',
      '<caption>', esc(S.costCaption), '</caption>',
      '<thead><tr><th scope="col">', esc(c[0]), '</th><th scope="col">', esc(c[1]),
      '</th><th scope="col">', esc(c[2]), '</th></tr></thead><tbody>'];
    for (var i = 0; i < D.stats.length; i++) {
      var r = D.stats[i];
      h.push('<tr><th scope="row">', esc(tx(r.k)), '</th>',
        '<td class="ledger-v">', esc(tx(r.v)), '</td>',
        '<td class="ledger-n">', esc(tx(r.note)), '</td></tr>');
    }
    h.push('</tbody></table></div></section>');
    return h.join('');
  }

  function renderSources(D) {
    var h = ['<section class="chapter sources" id="sources" data-anchor aria-labelledby="sources-h">',
      chapterHead(S.sourcesK, S.sourcesTitle, 'sources-h', S.sourcesDek, ''),
      '<div class="biblio">'];
    for (var i = 0; i < D.sources.length; i++) {
      var g = D.sources[i];
      var items = filterObjs(g.items);
      var gid = uid('src-' + (i + 1));
      h.push('<section class="bib-group" id="', gid, '" data-anchor aria-labelledby="', gid, '-h">',
        '<h3 class="bib-h" id="', gid, '-h">', esc(tx(g.g)), '</h3><ul class="bib-list">');
      for (var j = 0; j < items.length; j++) {
        var note = tx(items[j].n);
        h.push('<li class="bib-item"><span class="bib-t">', rich(tx(items[j].t)), '</span>');
        if (note) h.push(' <span class="bib-n">', esc(note), '</span>');
        h.push('</li>');
      }
      h.push('</ul></section>');
    }
    h.push('</div></section>');
    return h.join('');
  }

  function renderColophon() {
    var h = ['<footer class="colophon">',
      '<div class="rule-dbl" aria-hidden="true"></div>',
      '<p class="kicker"><span>', esc(S.colophonK), '</span></p>'];
    for (var i = 0; i < S.colophon.length; i++) h.push('<p>', esc(S.colophon[i]), '</p>');
    h.push('<p class="colophon-top"><a href="#top">↑ ', esc(S.top), '</a></p></footer>');
    return h.join('');
  }

  function renderAll() {
    var D = collect();
    var h = [];
    var i;

    h.push('<a class="skip-link" href="#main">', esc(S.skip), '</a>');
    h.push(safe('masthead', function () { return renderMasthead(D); }));
    h.push(safe('navigation', function () { return renderNav(D); }));
    h.push('<main id="main" class="main" tabindex="-1">');
    h.push(safe('contents', function () { return renderContents(D); }));
    if (D.prelude.length) h.push(safe('prelude', function () { return renderPrelude(D); }));

    if (D.years.length) {
      for (i = 0; i < D.years.length; i++) {
        h.push(safe('volume ' + D.years[i].y, bindVolume(D.years[i], i, D)));
      }
    } else {
      h.push('<p class="notice" role="status">', esc(S.missing), '</p>');
    }

    if (D.aftermath.length) h.push(safe('aftermath', function () { return renderAftermath(D); }));
    if (D.voices) h.push(safe('voices', function () { return renderVoices(D); }));
    if (D.stats.length) h.push(safe('the human cost', function () { return renderCost(D); }));
    if (D.sources.length) h.push(safe('sources', function () { return renderSources(D); }));
    h.push('</main>');
    h.push(renderColophon());
    return h.join('');
  }

  function bindVolume(Y, i, D) {
    return function () { return renderVolume(Y, i, D); };
  }

  function render() {
    S = UI[state.lang];
    usedIds = {};
    var html = renderAll();
    var root = document.documentElement;
    root.lang = state.lang;
    document.title = S.docTitle + ' · ' + UI[state.lang === 'tr' ? 'en' : 'tr'].docTitle;
    // Should the engine ever mount its overlay inside #app, keep it alive.
    var overlay = app.querySelector('.cinema-overlay');
    if (overlay) overlay.parentNode.removeChild(overlay);
    app.innerHTML = html;
    if (overlay) app.appendChild(overlay);
    buildSpy();
  }

  /* ------------------------------------------------------------------ *
   * 6. Reading position (kept across a language switch)
   * ------------------------------------------------------------------ */

  /* The line just under the sticky navigation: what sits there is "being read". */
  function readingLine() {
    var nav = app && app.querySelector('.yearnav');
    if (!nav) return 0;
    return Math.max(0, nav.getBoundingClientRect().bottom);
  }

  function captureAnchor() {
    if ((window.pageYOffset || document.documentElement.scrollTop || 0) < 2) return null;
    var line = readingLine() + 1;
    var nodes = app.querySelectorAll('[data-anchor]');
    var best = null;
    var bestRect = null;
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (!r.height || r.top > line) continue;
      if (!bestRect || r.top >= bestRect.top) { best = nodes[i]; bestRect = r; }
    }
    if (!best || !best.id) return null;
    var into = line - bestRect.top;
    return {
      id: best.id,
      frac: Math.min(1, into / bestRect.height),
      beyond: Math.max(0, into - bestRect.height)
    };
  }

  function restoreAnchor(a) {
    if (!a) return;
    var el = document.getElementById(a.id);
    if (!el) return;
    var r = el.getBoundingClientRect();
    var y = r.top + a.frac * r.height + a.beyond;
    var delta = y - (readingLine() + 1);
    if (Math.abs(delta) >= 1) window.scrollBy(0, Math.round(delta));
  }

  /* ------------------------------------------------------------------ *
   * 7. Year navigation: current section + keep it visible in the strip
   * ------------------------------------------------------------------ */

  function buildSpy() {
    spyIds = [];
    currentSpy = null;
    var links = app.querySelectorAll('.yearnav-list a');
    for (var i = 0; i < links.length; i++) spyIds.push(links[i].getAttribute('href').slice(1));
    var list = app.querySelector('.yearnav-list');
    if (list) list.addEventListener('scroll', function () { edges(list); }, { passive: true });
    spy();
    edges(list);
  }

  /* Fade whichever edge of an overflowing strip hides further links. */
  function edges(list) {
    if (!list || !list.classList) return;
    var max = list.scrollWidth - list.clientWidth;
    list.classList.toggle('fade-l', max > 1 && list.scrollLeft > 1);
    list.classList.toggle('fade-r', max > 1 && list.scrollLeft < max - 1);
  }

  function spy() {
    if (!spyIds.length) return;
    var line = readingLine() + 2;
    var cur = null;
    for (var i = 0; i < spyIds.length; i++) {
      var el = document.getElementById(spyIds[i]);
      if (el && el.getBoundingClientRect().top <= line) cur = spyIds[i];
    }
    if (cur === currentSpy) return;
    currentSpy = cur;
    var links = app.querySelectorAll('.yearnav-list a');
    for (var j = 0; j < links.length; j++) {
      if (cur && links[j].getAttribute('href') === '#' + cur) {
        links[j].setAttribute('aria-current', 'true');
        reveal(links[j]);
      } else {
        links[j].removeAttribute('aria-current');
      }
    }
  }

  /* Scroll the (horizontally scrolling) strip, never the page. */
  function reveal(link) {
    var list = closest(link, '.yearnav-list');
    if (!list || list.scrollWidth <= list.clientWidth) return;
    var lr = list.getBoundingClientRect();
    var ar = link.getBoundingClientRect();
    var pad = 24;
    if (ar.left < lr.left + pad) list.scrollLeft -= (lr.left + pad - ar.left);
    else if (ar.right > lr.right - pad) list.scrollLeft += (ar.right - (lr.right - pad));
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    raf(function () {
      ticking = false;
      spy();
    });
  }

  function onResize() {
    onScroll();
    edges(app.querySelector('.yearnav-list'));
  }

  /* ------------------------------------------------------------------ *
   * 8. Language switch and the single delegated click handler
   * ------------------------------------------------------------------ */

  function setLang(lang, where) {
    if (LANGS.indexOf(lang) < 0) return false;
    store(lang);
    if (lang === state.lang) return true;
    var anchor = captureAnchor();
    state.lang = lang;
    render();
    restoreAnchor(anchor);
    spy();
    if (where) {
      var btn = app.querySelector('.lang-btn[data-lang="' + lang + '"][data-where="' + where + '"]');
      if (btn) focusNoScroll(btn);
    }
    return true;
  }

  function onClick(e) {
    var el = closest(e.target, '[data-film], [data-lang]');
    if (!el || !app.contains(el)) return;

    if (el.hasAttribute('data-film')) {
      var C = window.CINEMA;
      if (el.disabled || !C || typeof C.play !== 'function') return;
      e.preventDefault();
      lastFilm = el.getAttribute('data-film');
      C.play(lastFilm, {
        lang: state.lang,
        title: el.dataset ? el.dataset.mname : el.getAttribute('data-mname')
      });
      return;
    }

    e.preventDefault();
    setLang(el.getAttribute('data-lang'), el.getAttribute('data-where'));
  }

  /* When the cinema closes (html.cinema-lock goes away), give focus back to
   * the ▶ button that opened it. */
  function watchCinema() {
    if (!window.MutationObserver) return;
    var root = document.documentElement;
    var locked = hasClass(root, 'cinema-lock');
    new window.MutationObserver(function () {
      var now = hasClass(root, 'cinema-lock');
      if (locked && !now && lastFilm) {
        var btn = app.querySelector('[data-film="' + lastFilm + '"]');
        var active = document.activeElement;
        if (btn && (!active || active === document.body || closest(active, '.cinema-overlay'))) {
          focusNoScroll(btn);
        }
        lastFilm = null;
      }
      locked = now;
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  /* ------------------------------------------------------------------ *
   * 9. Boot
   * ------------------------------------------------------------------ */

  function init() {
    if (app) return;
    app = document.getElementById('app');
    if (!app) {
      app = document.createElement('div');
      app.id = 'app';
      document.body.appendChild(app);
    }
    state.lang = readStored() || browserLang();
    render();
    app.addEventListener('click', onClick, false);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, false);
    watchCinema();
  }

  /* A small public handle (handy for tests and the console). */
  window.WW2APP = {
    lang: function () { return state.lang; },
    setLang: function (lang) { return app ? setLang(lang, null) : false; },
    render: function () {
      if (!app) return;
      var a = captureAnchor();
      render();
      restoreAnchor(a);
      spy();
    }
  };

  // #app sits above this script, so render at once: the chronicle exists
  // before parsing ends and a #fragment in the URL still lands on its target.
  if (document.getElementById('app') || document.readyState !== 'loading') {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init, false);
  }
}(window, document));
