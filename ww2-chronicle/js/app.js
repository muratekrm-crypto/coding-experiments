/*
 * THE SECOND WORLD WAR, MONTH BY MONTH  ·  AY AY İKİNCİ DÜNYA SAVAŞI
 * Application shell (app.js)
 *
 * Renders the bilingual chronicle from the window.WW2 data namespace, adds a
 * film strip under every month that has a film in window.WW2FILMS and hands
 * playback to window.CINEMA. ES5, a single IIFE, no dependencies.
 *
 * Missing or malformed data never throws: the page renders whatever exists.
 * Public interface: window.WW2APP = { lang(), setLang(l), render() }
 */
(function () {
  'use strict';

  var STORE_KEY = 'ww2.lang';
  var FIN_SECONDS = 2.8;            // the engine's closing FIN / SON card

  /* ------------------------------------------------------------------ */
  /* Interface strings: [English, Turkish]                               */
  /* ------------------------------------------------------------------ */

  var UI = {
    docTitle:    ['The Second World War, Month by Month', 'Ay Ay İkinci Dünya Savaşı'],
    skip:        ['Skip to the chronicle', 'Kroniğe geç'],
    langGroup:   ['Language', 'Dil'],
    earL:        ['<span>September 1939</span> – <span>September 1945</span>', '<span>Eylül 1939</span> – <span>Eylül 1945</span>'],
    earR:        ['An educational edition', 'Eğitim amaçlı bir yayın'],
    kicker:      ['A chronicle in plain words, checked against the standard histories',
                  'Sade bir dille, temel kaynaklarla doğrulanarak yazılmış bir kronik'],
    title:       ['The Second World War', 'İkinci Dünya Savaşı'],
    sub:         ['Month by Month', 'Ay Ay'],
    deck:        ['The war that remade the world, told one month at a time: what happened, where, and why it mattered.',
                  'Dünyayı baştan aşağı değiştiren savaş, ay ay anlatılıyor: Ne oldu, nerede oldu, neden önemliydi?'],
    deckNotes:   ['Margin notes after the historian İlber Ortaylı and the geologist Celâl Şengör deepen many months.',
                  'Tarihçi İlber Ortaylı ile yerbilimci Celâl Şengör’ün eserlerinden derlenen kenar notları pek çok ayı derinleştiriyor.'],
    deckFilms:   ['Every month has a short silent film, its speech carried by subtitles.',
                  'Her ayın, konuşmaları altyazılarla aktarılan kısa ve sessiz bir filmi var.'],
    deckSome:    ['Many months come with a short silent film, its speech carried by subtitles.',
                  'Pek çok ayın, konuşmaları altyazılarla aktarılan kısa ve sessiz bir filmi var.'],

    navLabel:    ['Sections', 'Bölümler'],
    navTop:      ['Back to the top', 'Başa dön'],
    navAfter:    ['Aftermath', 'Savaş Sonrası'],
    navVoices:   ['Voices', 'Sesler'],
    navCost:     ['Cost', 'Bedel'],
    navGloss:    ['Glossary', 'Sözlük'],
    navPeople:   ['People', 'Kim kimdir'],
    navSources:  ['Sources', 'Kaynaklar'],
    navSearch:   ['Search', 'Ara'],

    contents:    ['Contents', 'İçindekiler'],
    prologue:    ['Prologue', 'Giriş'],
    prologueT:   ['The Road to War', 'Savaşa Giden Yol'],
    prologueS:   ['Twenty years from the peace of 1919 to the eve of the invasion of Poland.',
                  '1919 barışından Polonya’nın işgalinin arifesine uzanan yirmi yıl.'],
    epilogue:    ['Epilogue', 'Sonsöz'],
    aftermathT:  ['Aftermath', 'Savaşın Ardından'],
    aftermathS:  ['What the war left behind: trials, borders, new powers and a divided world.',
                  'Savaşın geride bıraktıkları: yargılamalar, yeni sınırlar, yeni güçler ve bölünmüş bir dünya.'],
    volume:      ['Volume', 'Cilt'],
    monthsOf:    ['Months of {y}', '{y} yılının ayları'],

    findKicker:  ['Finding aid', 'Arama rehberi'],
    findTitle:   ['Search the Chronicle', 'Kronikte Ara'],
    findHelp:    ['Pick a theatre of war, type a word, or both. The search runs through every event, from the prologue to the aftermath, in the language you are reading.',
                  'Bir cephe seçin, bir sözcük yazın ya da ikisini birlikte kullanın. Arama, girişten savaş sonrasına kadar bütün olaylarda ve okuduğunuz dilde yapılır.'],
    findLabel:   ['Search', 'Ara'],
    findPh:      ['e.g. Stalingrad, convoy, Ankara', 'örn. Stalingrad, konvoy, Ankara'],
    theatre:     ['Theatre', 'Cephe'],
    all:         ['All', 'Tümü'],
    found:       ['{n} found', '{n} bulundu'],
    foundIn:     ['{n} found in {m}', '{m} içinde {n} bulundu'],
    none:        ['Nothing found. Try another word or another theatre.',
                  'Sonuç bulunamadı. Başka bir sözcük ya da başka bir cephe deneyin.'],
    showAll:     ['Show all', 'Tümünü göster'],
    jump:        ['Go to the first', 'İlk sonuca git'],
    filter:      ['Filter', 'Filtre'],
    idle:        ['The chronicle holds {e}.', 'Kronikte toplam {e} var.'],

    why:         ['Why it mattered', 'Neden önemliydi'],
    events:      ['Events', 'Olaylar'],
    noteLabel:   ['A margin note', 'Kenar notu'],
    notesAria:   ['Margin notes', 'Kenar notları'],
    paraphrase:  ['Paraphrase', 'Serbest aktarım'],
    source:      ['Source', 'Kaynak'],
    sengorLife:  ['born 1955', '1955 doğumlu'],
    watch:       ['Watch this month’s film', 'Bu ayın filmini izle'],
    reel:        ['Reel', 'Makara'],
    secs:        ['sec', 'sn'],
    mins:        ['min', 'dk'],
    filmNote:    ['silent · English subtitles', 'sessiz · Türkçe altyazılı'],
    noFilm:      ['The film could not be started in this browser.', 'Film bu tarayıcıda başlatılamadı.'],

    voicesKick:  ['Voices', 'Sesler'],
    voicesTitle: ['İlber Ortaylı and Celâl Şengör', 'İlber Ortaylı ve Celâl Şengör'],
    voicesSub:   ['The war through the eyes of two Turkish scholars', 'İki Türk bilim insanının gözünden savaş'],
    discH:       ['A note on these voices', 'Bu sesler hakkında'],
    discFallback:['The views below are paraphrases, not quotations. Each is drawn from a named book, column or broadcast; the wording is ours.',
                  'Aşağıdaki görüşler alıntı değil, serbest aktarımdır. Her biri adı verilen bir kitaptan, köşe yazısından ya da yayından derlenmiştir; ifadeler bize aittir.'],

    costKick:    ['The Ledger', 'Kayıt Defteri'],
    costTitle:   ['The Human Cost', 'Savaşın Bedeli'],
    costSub:     ['Every figure here is an estimate. The dead of this war were never fully counted, so honest history gives ranges rather than false precision.',
                  'Buradaki her rakam bir tahmindir. Bu savaşın ölüleri hiçbir zaman tam olarak sayılamadı; bu yüzden dürüst bir tarih, sahte bir kesinlik yerine aralıklar verir.'],
    colK:        ['Entry', 'Kalem'],
    colV:        ['Estimate', 'Tahmin'],
    colN:        ['Note', 'Açıklama'],

    glossKick:   ['Words of the war', 'Savaşın sözcükleri'],
    glossTitle:  ['Glossary', 'Sözlük'],
    glossSub:    ['Terms used in the chronicle, explained in plain words.', 'Kronikte geçen terimler, sade bir dille.'],

    peopleKick:  ['People', 'Kişiler'],
    peopleTitle: ['Who’s Who', 'Kim Kimdir'],
    peopleSub:   ['Leaders, commanders and witnesses who appear in the chronicle, grouped by side.',
                  'Kronikte adı geçen liderler, komutanlar ve tanıklar; taraflarına göre.'],

    srcKick:     ['Sources and Method', 'Kaynaklar ve Yöntem'],
    methodTitle: ['How This Chronicle Was Made', 'Bu Kronik Nasıl Hazırlandı'],
    biblioTitle: ['The Works Relied On', 'Yararlanılan Eserler'],

    colophon:    ['Colophon', 'Künye'],
    col1:        ['Set in Georgia, with Courier New for datestamps and dispatch lines: typefaces already on your computer. The page downloads nothing and works offline.',
                  'Metin Georgia, tarih damgaları ve telgraf satırları Courier New yazı karakteriyle dizildi; ikisi de bilgisayarınızda zaten bulunan yazı tipleridir. Sayfa hiçbir şey indirmez, çevrimdışı da çalışır.'],
    col2:        ['Maps in the films are drawn from Natural Earth public-domain map data (naturalearthdata.com), projected and simplified for this chronicle.',
                  'Filmlerdeki haritalar, kamu malı Natural Earth harita verilerinden (naturalearthdata.com) çizilmiş, bu kronik için uyarlanıp sadeleştirilmiştir.'],
    col3:        ['The films are original silent animations, drawn live in your browser. Subtitles carry the speech, and every quoted line is headed by its speaker’s name. No hateful symbol is ever drawn; the Holocaust appears only in quiet, restrained images of remembrance; the atomic bombings are shown through silence and their human cost, never as spectacle.',
                  'Filmler, tarayıcınızda anlık olarak çizilen özgün ve sessiz animasyonlardır. Konuşmaları altyazılar taşır; alıntılanan her satırın başında konuşanın adı yazar. Hiçbir nefret sembolü çizilmez; Holokost yalnızca sessiz ve ölçülü anma görüntüleriyle yer alır; atom bombaları ise bir gösteri olarak değil, sessizlik ve insani bedelleriyle anlatılır.'],
    col4:        ['Margin notes and the Voices section paraphrase the published work and talks of İlber Ortaylı (1947–2026) and Celâl Şengör; every note names its source.',
                  'Kenar notları ve “Sesler” bölümü, İlber Ortaylı (1947–2026) ile Celâl Şengör’ün yayımlanmış eserlerinden ve konuşmalarından serbestçe aktarılmıştır; her notun kaynağı belirtilmiştir.'],
    col5:        ['Contested figures are given as ranges. Nothing about you is collected: only your choice of language is remembered, in this browser.',
                  'Tartışmalı rakamlar aralık olarak verilmiştir. Hakkınızda hiçbir bilgi toplanmaz; bu tarayıcıda yalnızca dil tercihiniz saklanır.'],
    credit:      ['Map data: Natural Earth (public domain).', 'Harita verisi: Natural Earth (kamu malı).'],

    noData:      ['The chronicle’s data files could not be loaded. Keep the js folder next to index.html and reload the page.',
                  'Kroniğin veri dosyaları yüklenemedi. js klasörünün index.html ile aynı yerde durduğundan emin olup sayfayı yeniden yükleyin.']
  };

  /* Counted nouns: [[EN singular, EN plural], TR] (Turkish never pluralises after a number). */
  var NOUN = {
    months:  [['month', 'months'], 'ay'],
    events:  [['event', 'events'], 'olay'],
    films:   [['film', 'films'], 'film'],
    terms:   [['term', 'terms'], 'terim'],
    people:  [['person', 'people'], 'kişi'],
    entries: [['entry', 'entries'], 'kalem'],
    works:   [['work', 'works'], 'eser']
  };

  var MONTHS = {
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
  };
  var MONTHS_UP = {
    en: ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'],
    tr: ['OCAK', 'ŞUBAT', 'MART', 'NİSAN', 'MAYIS', 'HAZİRAN', 'TEMMUZ', 'AĞUSTOS', 'EYLÜL', 'EKİM', 'KASIM', 'ARALIK']
  };
  var MONTHS_ABBR = {
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    tr: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
  };
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  /* Canonical theatre tags (SPEC 6.1), in the order the filter offers them. */
  var TAGS = [
    ['west', 'Western Front', 'Batı Cephesi'],
    ['east', 'Eastern Front', 'Doğu Cephesi'],
    ['med',  'Mediterranean & Africa', 'Akdeniz ve Afrika'],
    ['pac',  'Pacific', 'Pasifik'],
    ['asia', 'China–Burma–India', 'Çin-Burma-Hindistan'],
    ['sea',  'War at Sea', 'Deniz Savaşı'],
    ['air',  'Air War', 'Hava Savaşı'],
    ['hol',  'The Holocaust', 'Holokost'],
    ['dip',  'Politics & Diplomacy', 'Siyaset ve Diplomasi'],
    ['home', 'Home Fronts', 'Cephe Gerisi'],
    ['sci',  'Science & Production', 'Bilim ve Üretim'],
    ['tr',   'Türkiye', 'Türkiye']
  ];
  var TAGMAP = {};
  (function () { for (var i = 0; i < TAGS.length; i++) { TAGMAP[TAGS[i][0]] = TAGS[i]; } })();

  var SIDES = [
    ['allied',  'The Allies', 'Müttefikler'],
    ['axis',    'The Axis', 'Mihver'],
    ['tr',      'Türkiye', 'Türkiye'],
    ['neutral', 'Neutrals and Others', 'Tarafsızlar ve Diğerleri']
  ];

  var VOICE_DEFAULT = {
    o: { id: 'ortayli', name: 'İlber Ortaylı' },
    s: { id: 'sengor',  name: 'Celâl Şengör' }
  };

  /* ------------------------------------------------------------------ */
  /* State                                                               */
  /* ------------------------------------------------------------------ */

  var lang = 'en';
  var root = null;
  var errors = [];
  var state = { tag: '', q: '' };
  var items = [];            // filterable entries of the current render
  var itemsReady = false;
  var filmKey = null;        // film last opened, for returning focus
  var searchTimer = null;
  var spyTargets = [];
  var spyLinks = [];
  var spyCurrent = -2;
  var spyQueued = false;
  var bound = false;
  var navList = null;

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */

  var TOS = Object.prototype.toString;
  function isArr(a) { return TOS.call(a) === '[object Array]'; }
  function isObj(o) { return !!o && typeof o === 'object' && !isArr(o); }
  function arr(a) { return isArr(a) ? a : []; }
  function str(v) {
    if (typeof v === 'string') { return v; }
    if (typeof v === 'number' && isFinite(v)) { return String(v); }
    return '';
  }
  function trim(s) { return String(s).replace(/^\s+|\s+$/g, ''); }
  function toInt(v) {
    var n = typeof v === 'number' ? v : parseInt(str(v), 10);
    return isFinite(n) ? Math.floor(n) : NaN;
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function L() { return lang === 'tr' ? 1 : 0; }

  function u(key, vars) {
    var pair = UI[key];
    var s = pair ? (pair[L()] || pair[0]) : '';
    if (vars) {
      for (var k in vars) {
        if (Object.prototype.hasOwnProperty.call(vars, k)) { s = s.split('{' + k + '}').join(vars[k]); }
      }
    }
    return s;
  }

  /* Localised text from {en, tr} (or a plain string). Never throws. */
  function T(v) {
    if (typeof v === 'string') { return v; }
    if (typeof v === 'number') { return isFinite(v) ? String(v) : ''; }
    if (isObj(v)) {
      var a = v[lang], b = v.en, c = v.tr;
      if (typeof a === 'string' && trim(a)) { return a; }
      if (typeof b === 'string' && trim(b)) { return b; }
      if (typeof c === 'string' && trim(c)) { return c; }
    }
    return '';
  }

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }

  /* *Title* → <em>Title</em>, applied after escaping (asterisks survive escaping). */
  var EMPH = /\*(?=\S)([^*\n]*?\S)\*/g;
  function richS(s) { return esc(s).replace(EMPH, '<em>$1</em>'); }
  function rich(v) { return richS(T(v)); }

  function paras(v, cls) {
    var s = T(v);
    if (!s) { return ''; }
    var parts = s.split(/\n\s*\n/), out = '';
    for (var i = 0; i < parts.length; i++) {
      var p = trim(parts[i]);
      if (p) { out += '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + richS(p).replace(/\n/g, '<br>') + '</p>'; }
    }
    return out;
  }

  function num(n) {
    var s = String(Math.round(n));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'tr' ? '.' : ',');
  }
  function count(noun, n) {
    var w = NOUN[noun];
    if (!w) { return num(n); }
    return num(n) + ' ' + (lang === 'tr' ? w[1] : w[0][n === 1 ? 0 : 1]);
  }
  function tagLabel(t) { var r = TAGMAP[t]; return r ? r[1 + L()] : t; }
  function monthName(m) { return MONTHS[lang][m - 1] || ''; }

  function safe(fn, a, b, c) {
    try { return fn(a, b, c) || ''; } catch (e) { errors.push(e); return ''; }
  }

  function raf(fn) {
    return (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(fn);
  }

  /* Accent- and case-insensitive folding that keeps a 1:1 character mapping,
     so search matches can be highlighted in the original text. */
  var foldMemo = {};
  function foldChar(c) {
    var f = foldMemo[c];
    if (f === undefined) {
      f = c;
      try { if (f.normalize) { f = f.normalize('NFD'); } } catch (e) { f = c; }
      f = f.replace(/[̀-ͯ]/g, '').toLowerCase();
      if (f === 'ı') { f = 'i'; }
      else if (f === '’' || f === '‘' || f === 'ʼ') { f = '\''; }
      else if (f === '“' || f === '”') { f = '"'; }
      else if (f === '–' || f === '—') { f = '-'; }
      if (f.length !== 1) { f = f.charAt(0) || ' '; }
      foldMemo[c] = f;
    }
    return f;
  }
  function fold(s) { return String(s).replace(/[^\x00-\x7f]/g, foldChar).toLowerCase(); }

  function hasAttrUp(el, attr, stop) {
    while (el && el !== stop && el.nodeType === 1) {
      if (el.hasAttribute(attr)) { return el; }
      el = el.parentNode;
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Data snapshot: normalise window.WW2 defensively                     */
  /* ------------------------------------------------------------------ */

  function normTags(t) {
    if (typeof t === 'string') { t = t.split(/[\s,]+/); }
    var out = [], a = arr(t);
    for (var i = 0; i < a.length; i++) {
      var k = str(a[i]).toLowerCase();
      if (TAGMAP[k] && out.indexOf(k) < 0) { out.push(k); }
    }
    return out;
  }

  function normEvents(list) {
    var out = [], a = arr(list);
    for (var i = 0; i < a.length; i++) {
      var e = a[i];
      if (!isObj(e) || !(T(e.h) || T(e.x))) { continue; }
      out.push({ d: trim(str(e.d)), dTr: trim(str(e.dTr)), h: e.h, x: e.x, tags: normTags(e.tags) });
    }
    return out;
  }

  function normNotes(raw) {
    var out = {};
    if (!isObj(raw)) { return out; }
    for (var k in raw) {
      if (!Object.prototype.hasOwnProperty.call(raw, k)) { continue; }
      var m = /^\s*(\d{4})\s*-\s*(\d{1,2})\s*$/.exec(k);
      if (!m) { continue; }
      var key = m[1] + '-' + pad2(parseInt(m[2], 10));
      var list = raw[k];
      if (isObj(list)) { list = [list]; }
      list = arr(list);
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        if (!isObj(n) || !T(n.x)) { continue; }
        (out[key] = out[key] || []).push(n);
      }
    }
    return out;
  }

  function snapshot() {
    var W = isObj(window.WW2) ? window.WW2 : {};
    var D = {
      years: [], prelude: normEvents(W.prelude), aftermath: normEvents(W.aftermath),
      notes: normNotes(W.notes), voices: null, voiceBy: {}, stats: [], sources: [],
      method: T(W.method) ? W.method : null, glossary: [], people: [],
      films: isObj(window.WW2FILMS) ? window.WW2FILMS : null,
      monthCount: 0, eventCount: 0, filmCount: 0, noteCount: 0
    };

    var byYear = {}, ys = arr(W.years), i, j;
    for (i = 0; i < ys.length; i++) {
      var yr = ys[i];
      if (!isObj(yr)) { continue; }
      var y = toInt(yr.y);
      if (!(y >= 1900 && y <= 2100)) { continue; }
      var entry = byYear[y];
      if (!entry) {
        entry = byYear[y] = { y: y, title: yr.title, intro: yr.intro, months: [], seen: {} };
        D.years.push(entry);
      }
      if (!T(entry.title) && T(yr.title)) { entry.title = yr.title; }
      if (!T(entry.intro) && T(yr.intro)) { entry.intro = yr.intro; }
      var ms = arr(yr.months);
      for (j = 0; j < ms.length; j++) {
        var mo = ms[j];
        if (!isObj(mo)) { continue; }
        var m = toInt(mo.m);
        if (!(m >= 1 && m <= 12) || entry.seen[m]) { continue; }
        entry.seen[m] = true;
        entry.months.push({ m: m, y: y, key: y + '-' + pad2(m), title: mo.title, intro: mo.intro, why: mo.why, events: normEvents(mo.events) });
      }
    }
    D.years.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < D.years.length; i++) {
      D.years[i].months.sort(function (a, b) { return a.m - b.m; });
      for (j = 0; j < D.years[i].months.length; j++) {
        var mm = D.years[i].months[j];
        D.monthCount++;
        D.eventCount += mm.events.length;
        mm.film = filmFor(D.films, mm.y, mm.m);
        if (mm.film) { D.filmCount++; mm.reel = D.filmCount; }
        mm.notes = D.notes[mm.key] || [];
        D.noteCount += mm.notes.length;
      }
    }

    if (isObj(W.voices)) {
      var ppl = [], vp = arr(W.voices.people);
      for (i = 0; i < vp.length; i++) {
        var p = vp[i];
        if (!isObj(p) || !(str(p.name) || T(p.name))) { continue; }
        ppl.push(p);
        var id = str(p.id).toLowerCase(), nm = fold(T(p.name));
        if (id === 'ortayli' || nm.indexOf('ortayli') > -1) { D.voiceBy.o = p; }
        if (id === 'sengor' || nm.indexOf('sengor') > -1) { D.voiceBy.s = p; }
      }
      if (ppl.length || T(W.voices.disclaimer)) { D.voices = { disclaimer: W.voices.disclaimer, people: ppl }; }
    }

    var st = arr(W.stats);
    for (i = 0; i < st.length; i++) { if (isObj(st[i]) && (T(st[i].k) || T(st[i].v))) { D.stats.push(st[i]); } }
    var so = arr(W.sources);
    for (i = 0; i < so.length; i++) { if (isObj(so[i]) && (T(so[i].g) || arr(so[i].items).length)) { D.sources.push(so[i]); } }
    var gl = arr(W.glossary);
    for (i = 0; i < gl.length; i++) { if (isObj(gl[i]) && T(gl[i].k)) { D.glossary.push(gl[i]); } }
    var pe = arr(W.people);
    for (i = 0; i < pe.length; i++) { if (isObj(pe[i]) && T(pe[i].n)) { D.people.push(pe[i]); } }
    return D;
  }

  function filmFor(F, y, m) {
    if (!F) { return null; }
    var k1 = y + '-' + pad2(m), k2 = y + '-' + m;
    try {
      if (F[k1]) { return { key: k1, film: F[k1] }; }
      if (k2 !== k1 && F[k2]) { return { key: k2, film: F[k2] }; }
    } catch (e) { errors.push(e); }
    return null;
  }

  function filmSeconds(film) {
    var shots = isObj(film) ? arr(film.shots) : [], s = 0;
    for (var i = 0; i < shots.length; i++) {
      var d = shots[i] && typeof shots[i].d === 'number' ? shots[i].d : parseFloat(shots[i] && shots[i].d);
      if (isFinite(d) && d > 0) { s += d; }
    }
    return s > 0 ? s + FIN_SECONDS : 0;
  }

  function fmtDuration(sec) {
    var t = Math.round(sec), m = Math.floor(t / 60), s = t % 60;
    if (!m) { return s + ' ' + u('secs'); }
    return m + ' ' + u('mins') + ' ' + s + ' ' + u('secs');
  }

  function yearsOf(list, first) {
    var ys = [];
    for (var i = 0; i < list.length; i++) {
      var m = /(1[89]\d\d|20\d\d)/.exec(list[i].d || list[i].dTr || '');
      if (m) { ys.push(parseInt(m[1], 10)); }
    }
    if (!ys.length) { return first || ''; }
    var lo = Math.min.apply(Math, ys), hi = Math.max.apply(Math, ys);
    return lo === hi ? String(lo) : lo + '–' + hi;
  }

  /* ------------------------------------------------------------------ */
  /* Renderers                                                           */
  /* ------------------------------------------------------------------ */

  function langToggle(where) {
    return '<div class="lang-toggle lang-' + where + '" role="group" aria-label="' + esc(u('langGroup')) + '">' +
      '<button type="button" class="lang-btn" data-lang="en" lang="en" title="English" aria-pressed="' + (lang === 'en') + '">EN</button>' +
      '<span class="lang-sep" aria-hidden="true"></span>' +
      '<button type="button" class="lang-btn" data-lang="tr" lang="tr" title="Türkçe" aria-pressed="' + (lang === 'tr') + '">TR</button>' +
      '</div>';
  }

  function ornament() {
    return '<div class="orn" aria-hidden="true"><i></i></div>';
  }

  function secHead(kicker, title, sub, id) {
    return '<header class="sec-head">' +
      (kicker ? '<p class="kicker">' + esc(kicker) + '</p>' : '') +
      '<h2 class="sec-title" id="' + id + '-h">' + esc(title) + '</h2>' +
      (sub ? '<p class="sec-sub">' + esc(sub) + '</p>' : '') +
      ornament() + '</header>';
  }

  function tagLine(tags) {
    if (!tags.length) { return ''; }
    var h = '<p class="tags">';
    for (var i = 0; i < tags.length; i++) {
      h += '<span class="tag tag-' + tags[i] + '">' + esc(tagLabel(tags[i])) + '</span>';
    }
    return h + '</p>';
  }

  function masthead(D) {
    var line = [];
    if (D.monthCount) { line.push(count('months', D.monthCount)); }
    if (D.eventCount) { line.push(count('events', D.eventCount)); }
    if (D.filmCount) { line.push(count('films', D.filmCount)); }
    var deck = u('deck');
    if (D.noteCount) { deck += ' ' + u('deckNotes'); }
    if (D.filmCount) { deck += ' ' + u(D.filmCount >= D.monthCount ? 'deckFilms' : 'deckSome'); }
    return '<header class="masthead" id="top" data-anchor>' +
      '<div class="mast-ears">' +
        '<p class="mast-ear">' + u('earL') + '</p>' +
        '<p class="mast-ear mast-ear-r">' + esc(u('earR')) + '</p>' +
        langToggle('mast') +
      '</div>' +
      '<div class="mast-plate">' +
        '<p class="mast-kicker">' + esc(u('kicker')) + '</p>' +
        '<h1 class="mast-title">' + (lang === 'tr' ?
          '<span class="mast-sub mast-sub-pre">' + esc(u('sub')) + '</span> <span class="mast-main">' + esc(u('title')) + '</span>' :
          '<span class="mast-main">' + esc(u('title')) + '</span><span class="vh">, </span><span class="mast-sub">' + esc(u('sub')) + '</span>') +
        '</h1>' +
      '</div>' +
      (line.length ? '<p class="mast-dateline"><span>' + line.join('</span><i aria-hidden="true">·</i><span>') + '</span></p>' : '') +
      '<p class="mast-deck">' + esc(deck) + '</p>' +
      '</header>';
  }

  function navItems(D) {
    var it = [], i;
    if (D.prelude.length) { it.push(['prologue', '1919–39']); }
    for (i = 0; i < D.years.length; i++) { it.push(['y' + D.years[i].y, String(D.years[i].y)]); }
    if (D.aftermath.length) { it.push(['aftermath', u('navAfter')]); }
    if (D.voices) { it.push(['voices', u('navVoices')]); }
    if (D.stats.length) { it.push(['cost', u('navCost')]); }
    if (D.glossary.length) { it.push(['glossary', u('navGloss')]); }
    if (D.people.length) { it.push(['people', u('navPeople')]); }
    if (D.sources.length || D.method) { it.push(['sources', u('navSources')]); }
    return it;
  }

  function nav(D) {
    var it = navItems(D), list = '';
    for (var i = 0; i < it.length; i++) {
      list += '<li><a href="#' + it[i][0] + '" data-spy="' + it[i][0] + '"' +
        (/^y\d/.test(it[i][0]) || it[i][0] === 'prologue' ? ' class="nav-year"' : '') + '>' + esc(it[i][1]) + '</a></li>';
    }
    return '<nav class="nav" id="nav" aria-label="' + esc(u('navLabel')) + '">' +
      '<div class="nav-inner">' +
        '<a class="nav-brand" href="#top" title="' + esc(u('navTop')) + '">' + esc(u('title')) + '</a>' +
        '<ul class="nav-list">' + list + '</ul>' +
        (hasItems(D) ? '<a class="nav-find" href="#finder" data-action="find">' + esc(u('navSearch')) + '</a>' : '') +
        langToggle('nav') +
      '</div>' +
      '<div class="nav-status" id="nav-status" hidden></div>' +
      '</nav>';
  }

  function hasItems(D) { return !!(D.eventCount || D.prelude.length || D.aftermath.length); }

  function tocRow(num, title, right, href, cls) {
    return '<li class="toc-row' + (cls ? ' ' + cls : '') + '">' +
      '<a href="#' + href + '">' +
        '<span class="toc-num">' + esc(num) + '</span>' +
        '<span class="toc-t">' + title + '</span>' +
        '<span class="toc-lead" aria-hidden="true"></span>' +
        '<span class="toc-r">' + esc(right) + '</span>' +
      '</a>';
  }

  function contents(D) {
    var rows = '', i;
    if (D.prelude.length) {
      rows += tocRow('', '<em>' + esc(u('prologue')) + '</em> · ' + esc(u('prologueT')), yearsOf(D.prelude, '1919–1939'), 'prologue', 'toc-part') + '</li>';
    }
    for (i = 0; i < D.years.length; i++) {
      var yr = D.years[i], ms = yr.months, t = T(yr.title);
      var right = ms.length ? MONTHS_ABBR[lang][ms[0].m - 1] + (ms.length > 1 ? '–' + MONTHS_ABBR[lang][ms[ms.length - 1].m - 1] : '') : '';
      var sub = '';
      if (ms.length) {
        sub = '<p class="toc-months">';
        for (var j = 0; j < ms.length; j++) {
          sub += (j ? '<i aria-hidden="true"> · </i>' : '') + '<a href="#m-' + ms[j].key + '">' + esc(monthName(ms[j].m)) + '</a>';
        }
        sub += '</p>';
      }
      rows += tocRow(volNo(yr, i), '<b class="toc-year">' + yr.y + '</b>' + (t ? ' · ' + richS(t) : ''), right, 'y' + yr.y, 'toc-vol') + sub + '</li>';
    }
    if (D.aftermath.length) {
      rows += tocRow('', '<em>' + esc(u('epilogue')) + '</em> · ' + esc(u('aftermathT')), yearsOf(D.aftermath, '1945–1957'), 'aftermath', 'toc-part') + '</li>';
    }
    var back = '';
    if (D.voices) { back += tocRow('', esc(u('voicesKick')), 'Ortaylı · Şengör', 'voices') + '</li>'; }
    if (D.stats.length) { back += tocRow('', esc(u('costTitle')), count('entries', D.stats.length), 'cost') + '</li>'; }
    if (D.glossary.length) { back += tocRow('', esc(u('glossTitle')), count('terms', D.glossary.length), 'glossary') + '</li>'; }
    if (D.people.length) { back += tocRow('', esc(u('peopleTitle')), count('people', D.people.length), 'people') + '</li>'; }
    if (D.sources.length || D.method) {
      var works = 0;
      for (i = 0; i < D.sources.length; i++) { works += arr(D.sources[i].items).length; }
      back += tocRow('', esc(u('srcKick')), works ? count('works', works) : '', 'sources') + '</li>';
    }
    if (!rows && !back) { return ''; }
    return '<section class="contents" id="contents" data-anchor aria-labelledby="contents-h">' +
      '<h2 class="contents-h" id="contents-h">' + esc(u('contents')) + '</h2>' + ornament() +
      (rows ? '<ol class="toc">' + rows + '</ol>' : '') +
      (back ? '<ol class="toc toc-back">' + back + '</ol>' : '') +
      '</section>';
  }

  function volNo(yr, i) {
    var n = yr.y >= 1939 && yr.y <= 1950 ? yr.y - 1939 : i;
    return ROMAN[n] || String(n + 1);
  }

  function finder(D) {
    if (!hasItems(D)) { return ''; }
    var counts = {}, total = 0, i, j, k;
    function add(list) {
      for (var a = 0; a < list.length; a++) {
        total++;
        for (var b = 0; b < list[a].tags.length; b++) { counts[list[a].tags[b]] = (counts[list[a].tags[b]] || 0) + 1; }
      }
    }
    add(D.prelude);
    for (i = 0; i < D.years.length; i++) { for (j = 0; j < D.years[i].months.length; j++) { add(D.years[i].months[j].events); } }
    add(D.aftermath);
    var chips = '<button type="button" class="chip chip-all" data-tag="" aria-pressed="' + (!state.tag) + '">' +
      esc(u('all')) + '<span class="chip-n">' + num(total) + '</span></button>';
    for (k = 0; k < TAGS.length; k++) {
      var t = TAGS[k][0];
      if (!counts[t]) { continue; }
      chips += '<button type="button" class="chip tag-' + t + '" data-tag="' + t + '" aria-pressed="' + (state.tag === t) + '">' +
        '<i class="chip-mark" aria-hidden="true"></i>' + esc(tagLabel(t)) + '<span class="chip-n">' + num(counts[t]) + '</span></button>';
    }
    return '<section class="finder" id="finder" data-anchor aria-labelledby="finder-h">' +
      '<div class="finder-in">' +
        '<header class="finder-head"><p class="kicker">' + esc(u('findKicker')) + '</p>' +
        '<h2 class="finder-h" id="finder-h">' + esc(u('findTitle')) + '</h2>' +
        '<p class="finder-help">' + esc(u('findHelp')) + '</p></header>' +
        '<div class="finder-q-row"><label class="finder-label" for="finder-q">' + esc(u('findLabel')) + '</label>' +
        '<input class="finder-q" id="finder-q" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="' +
          esc(u('findPh')) + '" value="' + esc(state.q) + '"></div>' +
        '<div class="finder-chips" role="group" aria-labelledby="finder-th"><p class="finder-label" id="finder-th">' + esc(u('theatre')) + '</p>' +
          '<div class="chips">' + chips + '</div></div>' +
        '<p class="finder-status" id="finder-status" role="status" aria-live="polite">' +
          esc(u('idle', { e: count('events', total) })) + '</p>' +
      '</div></section>';
  }

  function timelineSection(D, list, id, kicker, title, sub, prefix) {
    var h = '<section class="part timeline-part" id="' + id + '" data-anchor aria-labelledby="' + id + '-h">' +
      secHead(kicker, title, sub, id) + '<ol class="timeline">';
    for (var i = 0; i < list.length; i++) {
      var it = list[i], iid = prefix + (i + 1);
      var d = lang === 'tr' ? (it.dTr || it.d) : it.d;
      items.push({ id: iid, h: T(it.h), x: T(it.x), tags: it.tags });
      h += '<li class="tl-item" id="' + iid + '" data-anchor data-tags="' + it.tags.join(' ') + '">' +
        '<p class="tl-date">' + esc(d) + '</p>' +
        '<div class="tl-body">' +
          '<h3 class="tl-head hl-h">' + rich(it.h) + '</h3>' + tagLine(it.tags) +
          (T(it.x) ? '<p class="tl-text hl-x">' + rich(it.x) + '</p>' : '') +
        '</div></li>';
    }
    return h + '</ol></section>';
  }

  function prologue(D) {
    if (!D.prelude.length) { return ''; }
    return timelineSection(D, D.prelude, 'prologue', u('prologue') + ' · ' + yearsOf(D.prelude, '1919–1939'),
      u('prologueT'), u('prologueS'), 'p-');
  }

  function aftermath(D) {
    if (!D.aftermath.length) { return ''; }
    return timelineSection(D, D.aftermath, 'aftermath', u('epilogue') + ' · ' + yearsOf(D.aftermath, '1945–1957'),
      u('aftermathT'), u('aftermathS'), 'a-');
  }

  function volume(D, yr, i) {
    var id = 'y' + yr.y, ms = yr.months, h, j;
    var links = '';
    for (j = 0; j < ms.length; j++) {
      links += '<li><a href="#m-' + ms[j].key + '" title="' + esc(monthName(ms[j].m) + ' ' + yr.y) + '" aria-label="' +
        esc(monthName(ms[j].m) + ' ' + yr.y) + '">' + esc(MONTHS_ABBR[lang][ms[j].m - 1]) + '</a></li>';
    }
    h = '<section class="volume" id="' + id + '" data-anchor aria-labelledby="' + id + '-h">' +
      '<header class="vol-head" id="' + id + '-head" data-anchor>' +
        '<div class="vol-rule" aria-hidden="true"></div>' +
        '<p class="vol-no">' + esc(u('volume')) + ' ' + volNo(yr, i) + '</p>' +
        '<h2 class="vol-h" id="' + id + '-h"><span class="vol-year">' + yr.y + '</span>' +
          (T(yr.title) ? '<span class="vol-title">' + rich(yr.title) + '</span>' : '') + '</h2>' +
        (T(yr.intro) ? '<div class="vol-intro">' + paras(yr.intro) + '</div>' : '') +
        (links ? '<nav class="vol-months" aria-label="' + esc(u('monthsOf', { y: yr.y })) + '"><ul>' + links + '</ul></nav>' : '') +
        ornament() +
      '</header>';
    for (j = 0; j < ms.length; j++) { h += safe(month, D, ms[j]); }
    return h + '</section>';
  }

  function month(D, mo) {
    var key = mo.key, id = 'm-' + key, i;
    var title = T(mo.title) ? rich(mo.title) : esc(monthName(mo.m) + ' ' + mo.y);
    var h = '<article class="month' + (mo.notes.length ? ' has-notes' : '') + '" id="' + id + '" data-key="' + key +
      '" data-anchor aria-labelledby="' + id + '-h">' +
      '<p class="stamp" id="' + id + '-d"><span class="stamp-in">' + esc(MONTHS_UP[lang][mo.m - 1] + ' ' + mo.y) + '</span></p>' +
      '<header class="month-head" id="' + id + '-head" data-anchor>' +
        '<h3 class="month-title" id="' + id + '-h">' + title + '</h3>' +
        paras(mo.intro, 'month-intro') +
      '</header>';
    if (T(mo.why)) {
      h += '<aside class="why" id="' + id + '-why" data-anchor aria-labelledby="' + id + '-wh">' +
        '<h4 class="why-h" id="' + id + '-wh">' + esc(u('why')) + '</h4>' + paras(mo.why, 'why-x') + '</aside>';
    }
    if (mo.events.length) {
      h += '<ol class="events" aria-label="' + esc(u('events')) + '">';
      for (i = 0; i < mo.events.length; i++) { h += eventItem(mo, mo.events[i], i); }
      h += '</ol>';
    }
    if (mo.notes.length) { h += safe(notes, D, mo); }
    if (mo.film) { h += safe(filmStrip, mo); }
    return h + '</article>';
  }

  function eventItem(mo, e, i) {
    var id = 'e-' + mo.key + '-' + (i + 1), d = e.d;
    var day = /^\d{1,2}$/.test(d) && +d >= 1 && +d <= 31 ?
      '<time datetime="' + mo.y + '-' + pad2(mo.m) + '-' + pad2(+d) + '">' + esc(d) + '</time>' : esc(d);
    items.push({ id: id, h: T(e.h), x: T(e.x), tags: e.tags });
    return '<li class="event" id="' + id + '" data-anchor data-tags="' + e.tags.join(' ') + '">' +
      '<p class="ev-day' + (d.length > 5 ? ' ev-day-long' : (/\D/.test(d) ? ' ev-day-range' : '')) + '">' + day +
        (d ? '<span class="vh"> ' + esc(monthName(mo.m)) + '</span>' : '') + '</p>' +
      '<div class="ev-body">' +
        '<h4 class="ev-head hl-h">' + rich(e.h) + '</h4>' + tagLine(e.tags) +
        (T(e.x) ? '<p class="ev-text hl-x">' + rich(e.x) + '</p>' : '') +
      '</div></li>';
  }

  function notes(D, mo) {
    var h = '<aside class="notes" aria-label="' + esc(u('notesAria')) + '">';
    for (var i = 0; i < mo.notes.length; i++) {
      var n = mo.notes[i], who = str(n.who).toLowerCase().charAt(0) === 's' ? 's' : 'o';
      var person = D.voiceBy[who];
      var life = who === 'o' ? '1947–2026' : (T(person && person.life) || u('sengorLife'));
      var src = T(n.src);
      h += '<div class="note note-' + who + '">' +
        '<p class="note-sig"><span class="note-label">' + esc(u('noteLabel')) + '</span> — ' +
          '<span class="note-who">' + esc(VOICE_DEFAULT[who].name) + '</span> <span class="note-life">(' + esc(life) + ')</span></p>' +
        paras(n.x, 'note-x') +
        (src ? '<p class="note-src"><span class="note-src-l">' + esc(u('paraphrase')) + ' · ' + esc(u('source')) + ':</span> ' + richS(src) + '</p>' : '') +
        '</div>';
    }
    return h + '</aside>';
  }

  function filmStrip(mo) {
    var mname = monthName(mo.m) + ' ' + mo.y, secs = filmSeconds(mo.film.film);
    var note = u('reel') + ' ' + mo.reel + (secs ? ' · ' + fmtDuration(secs) : '') + ' · ' + u('filmNote');
    return '<div class="film-strip">' +
      '<button type="button" class="film-btn" data-film="' + esc(mo.film.key) + '" data-mname="' + esc(mname) +
        '" aria-describedby="m-' + mo.key + '-d"><span class="film-play" aria-hidden="true">▶</span> ' + esc(u('watch')) + '</button>' +
      '<p class="film-note" data-note="' + esc(note) + '" aria-live="polite">' + esc(note) + '</p>' +
      '</div>';
  }

  function voices(D) {
    var V = D.voices;
    if (!V) { return ''; }
    var disc = T(V.disclaimer) ? paras(V.disclaimer) : '<p>' + esc(u('discFallback')) + '</p>';
    var h = '<section class="back voices" id="voices" data-anchor aria-labelledby="voices-h">' +
      secHead(u('voicesKick'), u('voicesTitle'), u('voicesSub'), 'voices') +
      '<div class="disclaimer" role="note" id="voices-note" data-anchor><p class="disc-h">' + esc(u('discH')) + '</p>' + disc + '</div>';
    for (var i = 0; i < V.people.length; i++) {
      var p = V.people[i], vid = 'v-' + (str(p.id).replace(/[^a-z0-9_-]/gi, '') || (i + 1));
      var views = arr(p.views), lis = '';
      for (var j = 0; j < views.length; j++) {
        var w = views[j];
        if (!isObj(w) || !(T(w.t) || T(w.x))) { continue; }
        lis += '<li class="view" id="' + vid + '-' + (j + 1) + '" data-anchor>' +
          (T(w.t) ? '<h4 class="view-t">' + rich(w.t) + '</h4>' : '') + paras(w.x, 'view-x') +
          (T(w.src) ? '<p class="view-src"><span class="note-src-l">' + esc(u('source')) + ':</span> ' + rich(w.src) + '</p>' : '') +
          '</li>';
      }
      h += '<article class="voice" id="' + vid + '" data-anchor>' +
        '<header class="voice-head">' +
          '<h3 class="voice-name">' + esc(T(p.name)) + '</h3>' +
          (T(p.life) ? '<p class="voice-life">' + esc(T(p.life)) + '</p>' : '') +
          (T(p.bio) ? '<div class="voice-bio">' + paras(p.bio) + '</div>' : '') +
        '</header>' +
        (lis ? '<ol class="views">' + lis + '</ol>' : '') +
        '</article>';
    }
    return h + '</section>';
  }

  function cost(D) {
    if (!D.stats.length) { return ''; }
    var rows = '';
    for (var i = 0; i < D.stats.length; i++) {
      var s = D.stats[i];
      rows += '<tr id="c-' + (i + 1) + '" data-anchor><th scope="row">' + rich(s.k) + '</th>' +
        '<td class="ledger-v">' + rich(s.v) + '</td><td class="ledger-n">' + rich(s.note) + '</td></tr>';
    }
    return '<section class="back cost" id="cost" data-anchor aria-labelledby="cost-h">' +
      secHead(u('costKick'), u('costTitle'), u('costSub'), 'cost') +
      '<div class="ledger-wrap"><table class="ledger">' +
        '<thead><tr><th scope="col">' + esc(u('colK')) + '</th><th scope="col">' + esc(u('colV')) + '</th><th scope="col">' + esc(u('colN')) + '</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table></div>' +
      '</section>';
  }

  function sortKey(s) { return trim(String(s).replace(/^[\s"'“”‘’(«»\[]+/, '')); }

  function compare(a, b) {
    try { return a.localeCompare(b, lang === 'tr' ? 'tr' : 'en', { sensitivity: 'base' }); } catch (e) { /* fall through */ }
    try { return a.localeCompare(b); } catch (e2) { return a < b ? -1 : (a > b ? 1 : 0); }
  }

  function initial(s) {
    var c = s.charAt(0);
    if (!c) { return '#'; }
    if (lang === 'tr') {
      try { c = c.toLocaleUpperCase('tr'); } catch (e) { c = c.toUpperCase(); }
      if (c === 'Â') { c = 'A'; } else if (c === 'Î') { c = 'İ'; } else if (c === 'Û') { c = 'U'; }
    } else {
      c = fold(c).toUpperCase();
    }
    return /[0-9]/.test(c) ? '#' : c;
  }

  function glossary(D) {
    if (!D.glossary.length) { return ''; }
    var rows = [], i;
    for (i = 0; i < D.glossary.length; i++) {
      var k = T(D.glossary[i].k);
      if (k) { rows.push({ k: k, s: sortKey(k), x: D.glossary[i].x, i: i }); }
    }
    rows.sort(function (a, b) { return compare(a.s, b.s) || a.i - b.i; });
    var h = '', cur = null;
    for (i = 0; i < rows.length; i++) {
      var letter = initial(rows[i].s);
      if (letter !== cur) {
        if (cur !== null) { h += '</dl></div>'; }
        h += '<div class="gloss-group"><h3 class="gloss-letter">' + esc(letter) + '</h3><dl class="gloss-list">';
        cur = letter;
      }
      h += '<div class="gloss-item"><dt>' + richS(rows[i].k) + '</dt><dd>' + rich(rows[i].x) + '</dd></div>';
    }
    if (cur !== null) { h += '</dl></div>'; }
    return '<section class="back glossary" id="glossary" data-anchor aria-labelledby="glossary-h">' +
      secHead(u('glossKick'), u('glossTitle'), u('glossSub'), 'glossary') +
      '<div class="gloss">' + h + '</div></section>';
  }

  function people(D) {
    if (!D.people.length) { return ''; }
    var groups = {}, i, g, h = '';
    for (i = 0; i < D.people.length; i++) {
      var side = str(D.people[i].side).toLowerCase();
      if (side !== 'allied' && side !== 'axis' && side !== 'tr') { side = 'neutral'; }
      (groups[side] = groups[side] || []).push(D.people[i]);
    }
    for (g = 0; g < SIDES.length; g++) {
      var list = groups[SIDES[g][0]];
      if (!list) { continue; }
      h += '<div class="people-group side-' + SIDES[g][0] + '" id="pg-' + SIDES[g][0] + '" data-anchor>' +
        '<h3 class="people-side">' + esc(SIDES[g][1 + L()]) + '</h3><ul class="people-list">';
      for (i = 0; i < list.length; i++) {
        var p = list[i], life = T(p.life);
        h += '<li class="person">' +
          '<p class="person-n"><span class="person-name">' + esc(T(p.n)) + '</span>' +
            (life ? ' <span class="person-life">' + esc(life) + '</span>' : '') + '</p>' +
          (T(p.role) ? '<p class="person-role">' + rich(p.role) + '</p>' : '') +
          (T(p.x) ? '<p class="person-x">' + rich(p.x) + '</p>' : '') +
          '</li>';
      }
      h += '</ul></div>';
    }
    return '<section class="back people" id="people" data-anchor aria-labelledby="people-h">' +
      secHead(u('peopleKick'), u('peopleTitle'), u('peopleSub'), 'people') + h + '</section>';
  }

  function sources(D) {
    if (!D.sources.length && !D.method) { return ''; }
    var h = '<section class="back sources" id="sources" data-anchor aria-labelledby="sources-h">' +
      secHead(u('srcKick'), u('methodTitle'), '', 'sources');
    if (D.method) { h += '<div class="method" id="method" data-anchor>' + paras(D.method) + '</div>'; }
    if (D.sources.length) {
      h += '<h3 class="biblio-h">' + esc(u('biblioTitle')) + '</h3><div class="biblio">';
      for (var i = 0; i < D.sources.length; i++) {
        var s = D.sources[i], its = arr(s.items), lis = '';
        for (var j = 0; j < its.length; j++) {
          var it = its[j];
          if (typeof it === 'string') { it = { t: it }; }
          if (!isObj(it) || !T(it.t)) { continue; }
          lis += '<li><span class="src-t">' + rich(it.t) + '</span>' +
            (T(it.n) ? '<span class="src-n">' + rich(it.n) + '</span>' : '') + '</li>';
        }
        h += '<section class="src-group" id="s-' + (i + 1) + '" data-anchor>' +
          (T(s.g) ? '<h4 class="src-g">' + rich(s.g) + '</h4>' : '') +
          (T(s.n) ? '<p class="src-gn">' + rich(s.n) + '</p>' : '') +
          (lis ? '<ul class="src-list">' + lis + '</ul>' : '') + '</section>';
      }
      h += '</div>';
    }
    return h + '</section>';
  }

  function colophon() {
    return '<footer class="colophon" id="colophon" data-anchor aria-labelledby="colophon-h">' +
      ornament() +
      '<h2 class="colophon-h" id="colophon-h">' + esc(u('colophon')) + '</h2>' +
      '<p>' + esc(u('col1')) + '</p><p>' + esc(u('col2')) + '</p><p>' + esc(u('col3')) + '</p>' +
      '<p>' + esc(u('col4')) + '</p><p>' + esc(u('col5')) + '</p>' +
      '<p class="colophon-credit">' + esc(u('credit')) + '</p>' +
      '</footer>';
  }

  function build(D) {
    var h = '<a class="skip-link" href="#chronicle">' + esc(u('skip')) + '</a>';
    h += safe(masthead, D);
    h += safe(nav, D);
    h += '<main class="chronicle" id="chronicle" tabindex="-1">';
    h += safe(contents, D);
    h += safe(finder, D);
    if (!D.years.length && !D.prelude.length) {
      h += '<section class="nodata" role="note"><p>' + esc(u('noData')) + '</p></section>';
    }
    h += safe(prologue, D);
    for (var i = 0; i < D.years.length; i++) { h += safe(volume, D, D.years[i], i); }
    h += safe(aftermath, D);
    h += safe(voices, D);
    h += safe(cost, D);
    h += safe(glossary, D);
    h += safe(people, D);
    h += safe(sources, D);
    h += '</main>';
    h += safe(colophon, D);
    return h;
  }

  /* ------------------------------------------------------------------ */
  /* Rendering, reading position, language                               */
  /* ------------------------------------------------------------------ */

  function ensureRoot() {
    root = document.getElementById('app');
    if (!root && document.body) {
      root = document.createElement('div');
      root.id = 'app';
      document.body.appendChild(root);
    }
    return root;
  }

  function doRender() {
    if (!ensureRoot()) { return; }
    var de = document.documentElement;
    de.lang = lang;
    de.setAttribute('data-lang', lang);
    try {
      document.title = lang === 'tr' ? UI.docTitle[1] + ' · ' + UI.docTitle[0] : UI.docTitle[0] + ' · ' + UI.docTitle[1];
    } catch (e) { errors.push(e); }
    items = [];
    itemsReady = false;
    var html = '';
    try { html = build(snapshot()); } catch (e2) { errors.push(e2); html = safe(colophon); }
    root.innerHTML = html;
    spyTargets = [];
    spyLinks = [];
    spyCurrent = -2;
    var links = root.querySelectorAll('.nav-list a[data-spy]');
    for (var i = 0; i < links.length; i++) {
      var t = document.getElementById(links[i].getAttribute('data-spy'));
      if (t) { spyTargets.push(t); spyLinks.push(links[i]); }
    }
    navList = root.querySelector('.nav-list');
    if (navList) { navList.addEventListener('scroll', navFades, false); }
    if (state.tag || trim(state.q)) { applyFilter(); }
    spy();
    navFades();
  }

  /* Soft fades at whichever end of the navigation still has links to scroll to. */
  function navFades() {
    if (!navList) { return; }
    var max = navList.scrollWidth - navList.clientWidth, x = navList.scrollLeft;
    var c = navList.className.replace(/\s*\bfade-[lr]\b/g, '');
    if (max > 2) {
      if (x > 2) { c += ' fade-l'; }
      if (x < max - 2) { c += ' fade-r'; }
    }
    if (c !== navList.className) { navList.className = c; }
  }

  function navBottom() {
    var n = document.getElementById('nav');
    if (!n) { return 0; }
    var r = n.getBoundingClientRect();
    return r.bottom > 0 ? r.bottom : 0;
  }

  function scrollInstant(y) {
    var de = document.documentElement, prev = de.style.scrollBehavior;
    de.style.scrollBehavior = 'auto';
    try { window.scrollTo(0, y); } catch (e) { errors.push(e); }
    de.style.scrollBehavior = prev;
  }

  /* [data-anchor] elements whose nearest [data-anchor] ancestor is the given parent. */
  function anchorKids(parent) {
    var all = parent.querySelectorAll('[data-anchor]'), out = [];
    for (var i = 0; i < all.length; i++) {
      var p = all[i].parentNode;
      while (p && p !== parent && !(p.hasAttribute && p.hasAttribute('data-anchor'))) { p = p.parentNode; }
      if (p === parent) { out.push(all[i]); }
    }
    return out;
  }

  /* The element being read: the deepest [data-anchor] crossing the reading line
     just below the sticky navigation (or the first one after it). The search
     descends level by level, so months far from the viewport are never laid out. */
  function captureAnchor() {
    if (!root) { return null; }
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var line = navBottom() + 8, parent = root, pick = null, depth = 0;
    while (parent && depth++ < 8) {
      var kids = anchorKids(parent), cross = null, below = null;
      for (var i = 0; i < kids.length; i++) {
        if (!kids[i].id) { continue; }
        var r = kids[i].getBoundingClientRect();
        if (!r.height) { continue; }
        if (r.top <= line && r.bottom > line) { cross = kids[i]; break; }
        if (r.top > line) { below = kids[i]; break; }
      }
      if (cross) { pick = cross; parent = cross; continue; }
      if (below) { pick = below; }
      break;
    }
    if (!pick) { return { id: null, y: y }; }
    var pr = pick.getBoundingClientRect();
    /* frac: how far through the element the reading line falls; the same point of
       the re-rendered (longer or shorter) text goes back onto the line */
    return { id: pick.id, top: pr.top, line: line, y: y,
      frac: pr.top <= line && pr.bottom > line && pr.height > 0 ? (line - pr.top) / pr.height : null };
  }

  function restoreAnchor(a) {
    if (!a) { return; }
    var el = a.id ? document.getElementById(a.id) : null;
    if (el && el.getClientRects().length) {
      var r = el.getBoundingClientRect(), line = navBottom() + 8;
      var want = a.frac !== null && a.frac !== undefined ? line - a.frac * r.height : line + (a.top - a.line);
      var dy = r.top - want;
      if (Math.abs(dy) >= 0.5) { scrollInstant((window.pageYOffset || 0) + dy); }
    } else if (a.y) {
      scrollInstant(a.y);
    }
  }

  function render() {
    var a = null;
    try { if ((window.pageYOffset || 0) > 0) { a = captureAnchor(); } } catch (e) { errors.push(e); }
    doRender();
    try { restoreAnchor(a); } catch (e2) { errors.push(e2); }
  }

  function setLang(l) {
    l = str(l).toLowerCase();
    if (l !== 'en' && l !== 'tr') { return lang; }
    try { window.localStorage.setItem(STORE_KEY, l); } catch (e) { /* storage unavailable */ }
    if (l === lang) { return lang; }
    var active = document.activeElement, focusLang = null, focusWhere = null;
    if (active && active.getAttribute && active.getAttribute('data-lang')) {
      focusLang = active.getAttribute('data-lang');
      focusWhere = active.parentNode && /lang-nav/.test(active.parentNode.className) ? 'nav' : 'mast';
    }
    var a = null;
    try { a = captureAnchor(); } catch (e2) { errors.push(e2); }
    lang = l;
    doRender();
    try { restoreAnchor(a); } catch (e3) { errors.push(e3); }
    if (focusLang) {
      var b = root.querySelector('.lang-' + focusWhere + ' [data-lang="' + focusLang + '"]');
      if (b) { try { b.focus({ preventScroll: true }); } catch (e4) { b.focus(); } }
    }
    return lang;
  }

  function initialLang() {
    var l = null;
    try { l = window.localStorage.getItem(STORE_KEY); } catch (e) { l = null; }
    if (l === 'en' || l === 'tr') { return l; }
    var n = '';
    try { n = navigator.language || (navigator.languages && navigator.languages[0]) || navigator.userLanguage || ''; } catch (e2) { n = ''; }
    return /^tr/i.test(n) ? 'tr' : 'en';
  }

  /* ------------------------------------------------------------------ */
  /* Theatre filter and search                                           */
  /* ------------------------------------------------------------------ */

  function prepareIndex() {
    if (itemsReady) { return; }
    for (var i = 0; i < items.length; i++) {
      var it = items[i], labels = '';
      it.el = document.getElementById(it.id);
      it.hEl = it.el ? it.el.querySelector('.hl-h') : null;
      it.xEl = it.el ? it.el.querySelector('.hl-x') : null;
      for (var j = 0; j < it.tags.length; j++) { labels += ' ' + tagLabel(it.tags[j]); }
      it.f = fold(it.h + '\n' + it.x + '\n' + labels);
      it.hl = '';
      it.shown = true;
    }
    itemsReady = true;
  }

  function markTerms(s, terms) {
    var f = fold(s), marks = [], i, at, from;
    for (i = 0; i < terms.length; i++) {
      from = 0;
      while (terms[i] && (at = f.indexOf(terms[i], from)) > -1) {
        marks.push([at, at + terms[i].length]);
        from = at + terms[i].length;
      }
    }
    if (!marks.length) { return esc(s); }
    marks.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    var merged = [marks[0]];
    for (i = 1; i < marks.length; i++) {
      var last = merged[merged.length - 1];
      if (marks[i][0] <= last[1]) { if (marks[i][1] > last[1]) { last[1] = marks[i][1]; } }
      else { merged.push(marks[i]); }
    }
    var out = '', pos = 0;
    for (i = 0; i < merged.length; i++) {
      out += esc(s.slice(pos, merged[i][0])) + '<mark>' + esc(s.slice(merged[i][0], merged[i][1])) + '</mark>';
      pos = merged[i][1];
    }
    return out + esc(s.slice(pos));
  }

  function highlight(text, terms) {
    var out = '', last = 0, m, re = new RegExp(EMPH.source, 'g');
    while ((m = re.exec(text))) {
      out += markTerms(text.slice(last, m.index), terms) + '<em>' + markTerms(m[1], terms) + '</em>';
      last = re.lastIndex;
    }
    return out + markTerms(text.slice(last), terms);
  }

  function searchTerms() {
    var q = trim(state.q);
    if (!q) { return []; }
    var parts = fold(q).split(/\s+/), out = [];
    for (var i = 0; i < parts.length; i++) { if (parts[i] && out.indexOf(parts[i]) < 0) { out.push(parts[i]); } }
    return out;
  }

  function allTerms(f, terms) {
    for (var i = 0; i < terms.length; i++) { if (f.indexOf(terms[i]) < 0) { return false; } }
    return true;
  }

  function applyFilter() {
    if (!root) { return; }
    var tag = state.tag, terms = searchTerms(), active = !!(tag || terms.length), key = terms.join('\u0001');
    prepareIndex();
    var shown = 0, first = null, i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it.el) { continue; }
      var ok = !active || ((!tag || it.tags.indexOf(tag) > -1) && allTerms(it.f, terms));
      if (ok !== it.shown) { it.el.hidden = !ok; it.shown = ok; }
      if (ok && active) { shown++; if (!first) { first = it.el; } }
      var want = ok && terms.length ? key : '';
      if (want !== it.hl) {
        if (it.hEl) { it.hEl.innerHTML = want ? highlight(it.h, terms) : richS(it.h); }
        if (it.xEl) { it.xEl.innerHTML = want ? highlight(it.x, terms) : richS(it.x); }
        it.hl = want;
      }
    }
    var months = 0, groups = root.querySelectorAll('.month'), g;
    for (i = 0; i < groups.length; i++) {
      g = groups[i];
      var any = !active || !!g.querySelector('.event:not([hidden])');
      if (g.hidden === any) { g.hidden = !any; }
      if (any && active) { months++; }
    }
    groups = root.querySelectorAll('.volume');
    for (i = 0; i < groups.length; i++) {
      g = groups[i];
      var anyM = !active || !!g.querySelector('.month:not([hidden])');
      if (g.hidden === anyM) { g.hidden = !anyM; }
    }
    groups = root.querySelectorAll('.timeline-part');
    for (i = 0; i < groups.length; i++) {
      g = groups[i];
      var anyT = !active || !!g.querySelector('.tl-item:not([hidden])');
      if (g.hidden === anyT) { g.hidden = !anyT; }
    }
    var cls = root.className.replace(/\s*\bis-filtering\b/g, '');
    root.className = active ? trim(cls + ' is-filtering') : cls;
    updateFilterUi(active, shown, months, first);
  }

  function updateFilterUi(active, shown, months, first) {
    var chips = root.querySelectorAll('.chip[data-tag]'), i;
    for (i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute('data-tag') === state.tag;
      chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var st = document.getElementById('finder-status');
    var ns = document.getElementById('nav-status');
    var q = trim(state.q);
    var summary = '';
    if (active) {
      summary = !shown ? u('none') : months ? u('foundIn', { n: count('events', shown), m: count('months', months) }) :
        u('found', { n: count('events', shown) });
    }
    if (st) {
      if (active) {
        st.innerHTML = esc(summary) + (shown ? ' <a href="#' + first.id + '" class="finder-jump">' + esc(u('jump')) + '</a>' : '') +
          ' <button type="button" class="finder-clear" data-action="clear">' + esc(u('showAll')) + '</button>';
      } else {
        st.innerHTML = esc(u('idle', { e: count('events', items.length) }));
      }
    }
    if (ns) {
      if (active) {
        ns.innerHTML = '<div class="nav-status-in"><span class="ns-l">' + esc(u('filter')) + '</span> ' +
          (state.tag ? '<b>' + esc(tagLabel(state.tag)) + '</b>' : '') +
          (state.tag && q ? ' · ' : '') + (q ? '<q>' + esc(q) + '</q>' : '') +
          ' <span class="ns-n">— ' + esc(summary) + '</span>' +
          ' <button type="button" class="ns-clear" data-action="clear">' + esc(u('showAll')) + '</button></div>';
        ns.hidden = false;
      } else {
        ns.hidden = true;
        ns.innerHTML = '';
      }
    }
  }

  function withAnchor(fn) {
    var a = null;
    try { a = captureAnchor(); } catch (e) { errors.push(e); }
    fn();
    try { restoreAnchor(a); } catch (e2) { errors.push(e2); }
  }

  function setTag(t) {
    t = str(t);
    if (t && !TAGMAP[t]) { t = ''; }
    state.tag = state.tag === t ? '' : t;
    withAnchor(applyFilter);
  }

  function clearFilter() {
    state.tag = '';
    state.q = '';
    var inp = document.getElementById('finder-q');
    if (inp) { inp.value = ''; }
    withAnchor(applyFilter);
  }

  function focusSearch() {
    var f = document.getElementById('finder'), inp = document.getElementById('finder-q');
    if (!f || !inp) { return; }
    try { f.scrollIntoView({ block: 'start' }); } catch (e) { f.scrollIntoView(true); }
    try { inp.focus({ preventScroll: true }); } catch (e2) { inp.focus(); }
  }

  function jumpFirst() {
    for (var i = 0; i < items.length; i++) {
      if (items[i].el && !items[i].el.hidden) {
        try { items[i].el.scrollIntoView({ block: 'start' }); } catch (e) { items[i].el.scrollIntoView(true); }
        return;
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Films                                                               */
  /* ------------------------------------------------------------------ */

  function playFilm(btn) {
    var key = btn.getAttribute('data-film'), ok = false;
    filmKey = key;
    try {
      var C = window.CINEMA;
      if (C && typeof C.play === 'function') {
        ok = C.play(key, { lang: lang, title: btn.getAttribute('data-mname') }) !== false;
      }
    } catch (e) { errors.push(e); ok = false; }
    var note = btn.parentNode && btn.parentNode.querySelector('.film-note');
    var text = ok ? note && note.getAttribute('data-note') || '' : u('noFilm');
    if (note && note.textContent !== text) { note.textContent = text; }
  }

  function returnFocus() {
    if (!filmKey || !root) { return; }
    var btns = root.querySelectorAll('[data-film]');
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].getAttribute('data-film') === filmKey) {
        try { btns[i].focus({ preventScroll: true }); } catch (e) { btns[i].focus(); }
        return;
      }
    }
  }

  function watchCinemaLock() {
    var de = document.documentElement;
    if (!window.MutationObserver) { return; }
    var locked = /\bcinema-lock\b/.test(de.className);
    try {
      new MutationObserver(function () {
        var now = /\bcinema-lock\b/.test(de.className);
        if (locked && !now) { returnFocus(); }
        locked = now;
      }).observe(de, { attributes: true, attributeFilter: ['class'] });
    } catch (e) { errors.push(e); }
  }

  /* ------------------------------------------------------------------ */
  /* Events: one delegated click handler, plus search input and spy       */
  /* ------------------------------------------------------------------ */

  function onClick(e) {
    if (!root || e.defaultPrevented || e.button > 0) { return; }
    var t = e.target;
    if (!t || !root.contains(t)) { return; }
    var el;
    if ((el = hasAttrUp(t, 'data-film', root))) { e.preventDefault(); playFilm(el); return; }
    if ((el = hasAttrUp(t, 'data-lang', root))) { e.preventDefault(); setLang(el.getAttribute('data-lang')); return; }
    if ((el = hasAttrUp(t, 'data-tag', root))) { e.preventDefault(); setTag(el.getAttribute('data-tag')); return; }
    if ((el = hasAttrUp(t, 'data-action', root))) {
      var act = el.getAttribute('data-action');
      if (act === 'clear') { e.preventDefault(); clearFilter(); }
      else if (act === 'find') { e.preventDefault(); focusSearch(); }
      return;
    }
    if ((el = hasAttrUp(t, 'href', root)) && el.className === 'finder-jump') { e.preventDefault(); jumpFirst(); }
  }

  function onInput(e) {
    var t = e.target;
    if (!t || t.id !== 'finder-q') { return; }
    state.q = t.value;
    if (searchTimer) { clearTimeout(searchTimer); }
    searchTimer = setTimeout(function () { searchTimer = null; withAnchor(applyFilter); }, 140);
  }

  function onKey(e) {
    var t = e.target;
    if (!t || t.id !== 'finder-q') { return; }
    var k = e.key || e.keyCode;
    if (k === 'Enter' || k === 13) {
      if (searchTimer) { clearTimeout(searchTimer); searchTimer = null; state.q = t.value; applyFilter(); }
      e.preventDefault();
      jumpFirst();
    } else if ((k === 'Escape' || k === 'Esc' || k === 27) && (t.value || state.tag)) {
      e.preventDefault();
      clearFilter();
    }
  }

  function spy() {
    spyQueued = false;
    if (!spyTargets.length) { return; }
    var line = navBottom() + 32, cur = -1;
    for (var i = 0; i < spyTargets.length; i++) {
      var t = spyTargets[i];
      if (t.hidden) { continue; }
      if (t.getBoundingClientRect().top <= line) { cur = i; } else { break; }
    }
    if (cur === spyCurrent) { return; }
    for (var j = 0; j < spyLinks.length; j++) {
      if (j === cur) { spyLinks[j].setAttribute('aria-current', 'location'); }
      else { spyLinks[j].removeAttribute('aria-current'); }
    }
    spyCurrent = cur;
    var a = spyLinks[cur], list = a && a.parentNode && a.parentNode.parentNode;
    if (list && list.scrollWidth > list.clientWidth) {
      var li = a.parentNode, want = li.offsetLeft - (list.clientWidth - li.offsetWidth) / 2;
      list.scrollLeft = Math.max(0, want);
    }
  }

  function onScroll() {
    if (!spyQueued) { spyQueued = true; raf(spy); }
  }

  function bind() {
    if (bound) { return; }
    bound = true;
    document.addEventListener('click', onClick, false);
    document.addEventListener('input', onInput, false);
    document.addEventListener('keydown', onKey, false);
    window.addEventListener('scroll', onScroll, supportsPassive() ? { passive: true } : false);
    window.addEventListener('resize', function () { onScroll(); navFades(); }, false);
    watchCinemaLock();
  }

  function supportsPassive() {
    var ok = false;
    try {
      var o = Object.defineProperty({}, 'passive', { get: function () { ok = true; return true; } });
      window.addEventListener('ww2-probe', null, o);
      window.removeEventListener('ww2-probe', null, o);
    } catch (e) { ok = false; }
    return ok;
  }

  function jumpToHash() {
    var h = '';
    try { h = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { h = ''; }
    if (!h) { return; }
    var el = document.getElementById(h), de = document.documentElement, prev = de.style.scrollBehavior;
    if (!el) { return; }
    de.style.scrollBehavior = 'auto';
    try { el.scrollIntoView(true); } catch (e2) { errors.push(e2); }
    de.style.scrollBehavior = prev;
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  window.WW2APP = {
    lang: function () { return lang; },
    setLang: function (l) { try { return setLang(l); } catch (e) { errors.push(e); return lang; } },
    render: function () { try { render(); } catch (e) { errors.push(e); } },
    _errors: errors,
    _anchor: function () { try { return captureAnchor(); } catch (e) { return null; } }
  };

  function boot() {
    try {
      lang = initialLang();
      doRender();
      bind();
      jumpToHash();
    } catch (e) { errors.push(e); }
  }

  if (document.getElementById('app') || document.readyState !== 'loading') { boot(); }
  else { document.addEventListener('DOMContentLoaded', boot, false); }
})();
