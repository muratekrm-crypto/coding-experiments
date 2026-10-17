/*
 * WWII Chronicle - js/app.js
 * The bilingual page renderer and its behaviour ("The Picture Palace").
 *
 * ES5 in a single IIFE, no dependencies, no build step. Loaded last.
 * Reads   window.WW2       the chronicle data (years, prelude, aftermath, stats,
 *                          sources, method, voices, notes, glossary, people)
 *         window.WW2FILMS  the month films (only to know which exist, and how long)
 *         window.CINEMA    the player: play(key, opts) and poster(key, canvas, opts)
 *         window.WW2.narration  the spoken month introductions (audio/<lang>/<yyyy-mm>.mp3)
 * Writes  #app, document.documentElement.lang, localStorage "ww2.lang".
 * Exposes window.WW2APP = { lang(), setLang(l), render() }.
 *
 * Missing or malformed data never throws: every section is optional and is
 * rendered from whatever can be read.
 */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var STORE_KEY = 'ww2.lang';
  var WIDE_QUERY = '(min-width: 1100px)';   // keep in step with css/style.css
  var POSTER_MAX_W = 1280;   // the films' own logical width
  var POSTER_DPR = 1.25;     // a still needs no more, and each draw is a main-thread task

  var lang = 'en';
  var appEl = null;
  var M = null;                             // the normalised model of the last render
  var searchIndex = null;                   // built lazily, per render
  var find = { open: false, q: '', tags: {}, limit: 40, fid: null, timer: 0 };
  var lastFilm = null;
  var narr = { el: null, key: null, lang: null, timer: 0 };   // the one narration player
  var wasLocked = false;
  var posterIO = null;
  var spyIO = null;
  var posterQueue = [];
  var posterPending = false;
  var reduceMotion = false;
  var curMonth = null;
  var curSection = null;

  /* ------------------------------------------------------------------ strings */

  var T = {
    skip: ['Skip to the chronicle', 'Kronolojiye geç'],
    kicker: ['1939–1945 · A chronicle for study and remembrance', '1939–1945 · Öğrenmek ve anmak için bir kronoloji'],
    title: ['THE SECOND WORLD WAR', 'İKİNCİ DÜNYA SAVAŞI'],
    sub: ['Month by Month', 'Ay Ay'],
    thesis: ['Seventy-three months that remade the world: what happened, who lived through it, and why it mattered.',
      'Dünyayı yeniden biçimlendiren yetmiş üç ay: neler oldu, kimler yaşadı, neden önemliydi?'],
    nMonths: ['{n} months', '{n} ay'],
    oneMonth: ['1 month', '1 ay'],
    nEvents: ['{n} events', '{n} olay'],
    oneEvent: ['1 event', '1 olay'],
    nFilms: ['{n} films', '{n} film'],
    oneFilm: ['1 film', '1 film'],
    nowShowing: ['Now showing · the opening reel', 'Gösterimde · açılış filmi'],
    beginWith: ['Begin with {m}', '{m} ile başlayın'],
    allMonths: ['All months', 'Bütün aylar'],
    navLabel: ['Sections', 'Bölümler'],
    toTop: ['Back to the top', 'Başa dön'],
    search: ['Search', 'Ara'],
    langLabel: ['Language · Dil', 'Dil · Language'],
    navAfter: ['Aftermath', 'Sonrası'],
    navVoices: ['Voices', 'Sesler'],
    navCost: ['The Cost', 'Bedel'],
    navGloss: ['Glossary', 'Sözlük'],
    navPeople: ['People', 'Kişiler'],
    navSources: ['Sources', 'Kaynaklar'],
    volume: ['Volume {n}', 'Cilt {n}'],
    monthsOf: ['Months of {y}', '{y} ayları'],
    why: ['Why it mattered', 'Neden önemliydi'],
    eventsOf: ['Events of {m}', '{m} olayları'],
    theatres: ['Theatres and themes', 'Cepheler ve konular'],
    marginNotes: ['Margin notes', 'Kenar notları'],
    marginNote: ['A margin note', 'Kenar notu'],
    paraphrase: ['Paraphrase', 'Serbest aktarım'],
    source: ['Source', 'Kaynak'],
    watch: ['Watch this month’s film', 'Bu ayın filmini izle'],
    reel: ['Reel {n}', '{n}. film'],
    runtime: ['Running time', 'Süre'],
    secs: ['{n} sec', '{n} sn'],
    silent: ['silent, with subtitles', 'sessiz, altyazılı'],
    listen: ['Listen to this month', 'Bu ayı dinle'],
    listenOf: ['the narration for {m}', '{m} anlatımı'],
    listenFail: ['The narration could not be played.', 'Anlatım oynatılamadı.'],
    phNote: ['A silent film with subtitles', 'Altyazılı sessiz film'],
    filmFail: ['The film could not be started.', 'Film başlatılamadı.'],
    preKicker: ['Prologue · 1919–1939', 'Giriş · 1919–1939'],
    preTitle: ['The Road to War', 'Savaşa Giden Yol'],
    preIntro: ['Twenty years of an uneasy peace: the treaties, crises and choices that led from Versailles to the invasion of Poland.',
      'Tedirgin bir barışın yirmi yılı: Versay’dan Polonya’nın işgaline uzanan antlaşmalar, bunalımlar ve tercihler.'],
    aftKicker: ['Epilogue · 1945–1957', 'Sonsöz · 1945–1957'],
    aftTitle: ['Aftermath', 'Savaşın Ardından'],
    aftIntro: ['The fighting stopped; its consequences did not. Trials, partitions, new institutions and a new, colder conflict.',
      'Çatışmalar durdu, sonuçları durmadı: yargılamalar, bölünmeler, yeni kurumlar ve yeni, daha soğuk bir çatışma.'],
    voiKicker: ['Two Turkish scholars', 'İki Türk bilim insanı'],
    voiTitle: ['Voices', 'Sesler'],
    voiIntro: ['The historian İlber Ortaylı (1947–2026) and the geologist and historian of science Celâl Şengör on the war. Their views also appear month by month, as margin notes.',
      'Tarihçi İlber Ortaylı (1947–2026) ile yerbilimci ve bilim tarihçisi Celâl Şengör’ün savaşa bakışı. Görüşleri, kenar notları olarak ayların içinde de yer alıyor.'],
    discK: ['A note on these notes', 'Bu notlar hakkında'],
    discFallback: ['The notes paraphrase views these scholars expressed in books, lectures and interviews. They are not quotations.',
      'Notlar, bu bilim insanlarının kitaplarda, derslerde ve söyleşilerde dile getirdiği görüşlerin serbest aktarımıdır; doğrudan alıntı değildir.'],
    views: ['Views', 'Görüşler'],
    notesIn: ['Margin notes in', 'Kenar notlarının yer aldığı aylar'],
    costKicker: ['The human cost', 'İnsan bedeli'],
    costTitle: ['The Cost', 'Bedel'],
    costIntro: ['Numbers cannot hold the war, but they show its scale. Where historians disagree, a range is given rather than a false precision.',
      'Rakamlar savaşı anlatmaya yetmez ama boyutunu gösterir. Tarihçilerin uzlaşmadığı yerlerde sahte bir kesinlik yerine bir aralık verilmiştir.'],
    chartTitle: ['The dead, drawn to scale', 'Ölüler, ölçekli olarak'],
    chartNote: ['Each row is measured from zero along a fine line. The gilt bar runs from the lowest to the highest estimate; an upright mark stands for a single figure. Each panel has its own scale.',
      'Her satır ince bir çizgiyle sıfırdan ölçülür. Yaldızlı çubuk en düşük tahminden en yükseğe uzanır; dik bir çizgi tek bir rakamı gösterir. Her panelin ölçeği kendine aittir.'],
    legendRange: ['Range of estimates, lowest to highest', 'Tahmin aralığı, en düşükten en yükseğe'],
    legendTick: ['A single figure', 'Tek bir rakam'],
    notesH: ['Notes on the figures', 'Rakamlar üzerine notlar'],
    apartH: ['Other measures of the war', 'Savaşın başka ölçüleri'],
    apartX: ['These figures measure the war in other ways, so they are kept apart from the death tolls above.',
      'Bu rakamlar savaşı başka biçimlerde ölçtüğü için yukarıdaki ölü sayılarından ayrı tutuldu.'],
    scale: ['Scale: 0 to {max}', 'Ölçek: 0 – {max}'],
    scalePct: ['Scale: 0 to {max}', 'Ölçek: 0 – {max}'],
    tableShow: ['Show the figures as a table', 'Rakamları tablo olarak göster'],
    colK: ['Measure', 'Ölçüt'],
    colV: ['Estimate', 'Tahmin'],
    colLo: ['Low', 'Alt'],
    colHi: ['High', 'Üst'],
    colNote: ['Note', 'Not'],
    tipLo: ['Lower estimate', 'En düşük tahmin'],
    tipHi: ['Higher estimate', 'En yüksek tahmin'],
    million: ['million', 'milyon'],
    glKicker: ['Words of the war', 'Savaşın sözcükleri'],
    glTitle: ['Glossary', 'Sözlük'],
    glIntro: ['Terms used in the chronicle, explained in plain language.', 'Kronolojide geçen terimler, sade bir dille.'],
    ppKicker: ['Who was who', 'Kim kimdi'],
    ppTitle: ['People', 'Kişiler'],
    ppIntro: ['Leaders, commanders, witnesses and victims: the people who appear most often in these pages.',
      'Liderler, komutanlar, tanıklar ve kurbanlar: bu sayfalarda adı en sık geçen insanlar.'],
    ppNote: ['Grouped by the state each person served or lived under.', 'Kişiler, hizmet ettikleri ya da yaşadıkları devlete göre gruplanmıştır.'],
    sideAllied: ['Allied states', 'Müttefik devletler'],
    sideAxis: ['Axis states', 'Mihver devletleri'],
    sideNeutral: ['Neutral states', 'Tarafsız devletler'],
    sideTr: ['Türkiye', 'Türkiye'],
    sideOther: ['Others', 'Diğerleri'],
    srcKicker: ['How we know', 'Nereden biliyoruz'],
    srcTitle: ['Sources', 'Kaynaklar'],
    srcIntro: ['The chronicle rests on the standard scholarly literature. These are the works it leans on most.',
      'Kronoloji, alanın temel akademik literatürüne dayanır. En çok yararlanılan eserler şunlardır.'],
    method: ['How this chronicle was made', 'Bu kronoloji nasıl hazırlandı'],
    reading: ['Reading list', 'Okuma listesi'],
    colMaps: ['Maps in the films are drawn from Natural Earth data (public domain).',
      'Filmlerdeki haritalar Natural Earth verilerinden çizildi (kamu malı).'],
    colType: ['Type: Limelight (Eben Sorkin), Josefin Sans (Santiago Orozco), Crimson Pro (Jacques Le Bailly) and Courier Prime (Alan Dague-Greene), all under the SIL Open Font License 1.1.',
      'Yazı karakterleri: Limelight (Eben Sorkin), Josefin Sans (Santiago Orozco), Crimson Pro (Jacques Le Bailly) ve Courier Prime (Alan Dague-Greene); hepsi SIL Open Font License 1.1 lisansıyla.'],
    colFilms: ['The films are silent: subtitles carry every spoken line, with the speaker’s name above it.',
      'Filmler sessizdir: bütün konuşmalar altyazıyla verilir, konuşanın adı satırın üstünde yazar.'],
    colNotes: ['Margin notes are paraphrases, not quotations.', 'Kenar notları doğrudan alıntı değil, serbest aktarımdır.'],
    colVoice: ['Each month’s introduction can also be heard. The narration was generated with ElevenLabs (Eleven v3) in the voice “{v}”.',
      'Her ayın girişi sesli olarak da dinlenebilir. Anlatım ElevenLabs (Eleven v3) ile “{v}” sesiyle üretildi.'],
    colMade: ['Made for study and remembrance.', 'Öğrenmek ve anmak için hazırlandı.'],
    findTitle: ['Find in the chronicle', 'Kronolojide ara'],
    findKicker: ['Search every event', 'Bütün olaylarda ara'],
    findLabel: ['Search the events', 'Olaylarda ara'],
    findPh: ['A name, a place, a word…', 'Bir ad, bir yer, bir sözcük…'],
    findFilter: ['Filter by ribbon', 'Kurdeleye göre filtrele'],
    findClear: ['Clear', 'Temizle'],
    findLegend: ['The medals behind the ribbons', 'Kurdelelerin ardındaki madalyalar'],
    findLegendIntro: ['Each theatre wears the ribbon of a campaign medal of the war. Most are British and Commonwealth stars; the Eastern Front wears the Soviet victory medal’s ribbon of St George.',
      'Her cephe, savaşın bir kampanya madalyasının kurdelesini taşır. Çoğu İngiliz Milletler Topluluğu yıldızlarıdır; Doğu Cephesi ise Sovyet zafer madalyasının Aziz Georgi kurdelesini taşır.'],
    findNone: ['Nothing matches. Try another spelling or another ribbon.', 'Eşleşen olay yok. Başka bir yazım ya da başka bir kurdele deneyin.'],
    findHint: ['Type a word, or choose one or more ribbons.', 'Bir sözcük yazın ya da bir veya daha fazla kurdele seçin.'],
    findMore: ['Show more', 'Daha fazla göster'],
    findEmpty: ['No events are loaded.', 'Yüklenmiş olay yok.'],
    close: ['Close', 'Kapat'],
    noData: ['The chronicle’s data could not be loaded. Please make sure the files in js/data are present.',
      'Kronolojinin verileri yüklenemedi. Lütfen js/data klasöründeki dosyaların yerinde olduğundan emin olun.'],
    noDataK: ['The house lights are up', 'Salon ışıkları yanık']
  };

  function t(k) {
    var v = T[k];
    return v ? (lang === 'tr' ? v[1] : v[0]) : '';
  }

  function fmt(s, o) {
    return String(s).replace(/\{(\w+)\}/g, function (all, k) {
      return (o && o[k] != null) ? String(o[k]) : all;
    });
  }

  var MONTHS = {
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
  };
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  /* The theatre tags, their labels and the medal behind each ribbon (SPEC 6.1, 7.4). */
  var TAG_ORDER = ['west', 'east', 'med', 'sea', 'air', 'pac', 'asia', 'hol', 'dip', 'home', 'sci', 'tr'];
  var TAGS = {
    west: { l: ['Western Front', 'Batı Cephesi'], m: ['France and Germany Star', 'Fransa ve Almanya Yıldızı'] },
    east: { l: ['Eastern Front', 'Doğu Cephesi'], m: ['Soviet medal “For the Victory over Germany”, ribbon of St George', 'Sovyet “Almanya’ya Karşı Zafer” madalyası, Aziz Georgi kurdelesi'] },
    pac: { l: ['Pacific', 'Pasifik'], m: ['Pacific Star', 'Pasifik Yıldızı'] },
    med: { l: ['Mediterranean & Africa', 'Akdeniz ve Afrika'], m: ['Africa Star', 'Afrika Yıldızı'] },
    sea: { l: ['War at Sea', 'Deniz Savaşı'], m: ['Atlantic Star', 'Atlantik Yıldızı'] },
    air: { l: ['Air War', 'Hava Savaşı'], m: ['Air Crew Europe Star', 'Avrupa Hava Mürettebatı Yıldızı'] },
    hol: { l: ['The Holocaust', 'Holokost'], m: ['No medal: a black mourning ribbon with a thin ivory line', 'Madalya yok: ince fildişi çizgili siyah yas kurdelesi'] },
    tr: { l: ['Türkiye', 'Türkiye'], m: ['No medal: red and white, the colours of the Turkish flag', 'Madalya yok: Türk bayrağının kırmızısı ve beyazı'] },
    dip: { l: ['Politics & Diplomacy', 'Siyaset ve Diplomasi'], m: ['1939–1945 Star', '1939–1945 Yıldızı'] },
    home: { l: ['Home Fronts', 'Cephe Gerisi'], m: ['Defence Medal', 'Savunma Madalyası'] },
    sci: { l: ['Science & Production', 'Bilim ve Üretim'], m: ['War Medal 1939–1945', 'Savaş Madalyası 1939–1945'] },
    asia: { l: ['China–Burma–India', 'Çin-Burma-Hindistan'], m: ['Burma Star', 'Burma Yıldızı'] }
  };

  function tagLabel(k) { var o = TAGS[k]; return o ? (lang === 'tr' ? o.l[1] : o.l[0]) : ''; }
  function tagMedal(k) { var o = TAGS[k]; return o ? (lang === 'tr' ? o.m[1] : o.m[0]) : ''; }

  var ICON_SEARCH = '<svg class="icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false">' +
    '<circle cx="8.5" cy="8.5" r="5.75" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
    '<path d="M12.8 12.8 L18 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/></svg>';

  /* ------------------------------------------------------------------ utils */

  var toStr = Object.prototype.toString;
  var hasOwn = Object.prototype.hasOwnProperty;

  function isArr(a) { return toStr.call(a) === '[object Array]'; }
  function isObj(o) { return o !== null && typeof o === 'object' && !isArr(o); }
  function arr(a) { return isArr(a) ? a : []; }
  function str(s) {
    if (typeof s === 'string') return s;
    if (typeof s === 'number' && isFinite(s)) return String(s);
    return '';
  }
  function num(n) {
    if (typeof n === 'number') return isFinite(n) ? n : NaN;
    if (typeof n === 'string' && /^\s*-?[\d_,\s]*\.?\d+\s*$/.test(n)) {
      var v = Number(n.replace(/[\s,_]/g, ''));
      return isFinite(v) ? v : NaN;
    }
    return NaN;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clock(s) { s = Math.max(0, Math.round(num(s) || 0)); return Math.floor(s / 60) + ':' + pad2(s % 60); }
  function now() { return (window.performance && performance.now) ? performance.now() : new Date().getTime(); }

  /* The string for the current language, falling back to the other one. */
  function L(o) {
    if (typeof o === 'string') return o;
    if (typeof o === 'number' && isFinite(o)) return String(o);
    if (!isObj(o)) return '';
    var v = o[lang];
    if (typeof v === 'string' && /\S/.test(v)) return v;
    v = o.en;
    if (typeof v === 'string' && /\S/.test(v)) return v;
    v = o.tr;
    if (typeof v === 'string' && /\S/.test(v)) return v;
    return '';
  }
  function hasText(o) {
    if (typeof o === 'string') return /\S/.test(o);
    if (!isObj(o)) return false;
    return (typeof o.en === 'string' && /\S/.test(o.en)) || (typeof o.tr === 'string' && /\S/.test(o.tr));
  }

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }
  /* Escaped text in which *asterisks* mark emphasis (titles, ship names). */
  function rich(s) {
    return esc(String(s == null ? '' : s).replace(/\s*\n+\s*/g, ' '))
      .replace(/\*([^*\s](?:[^*]*?[^*\s])?)\*/g, '<em>$1</em>');
  }
  function plain(s) {
    return String(s == null ? '' : s).replace(/\*([^*]+)\*/g, '$1').replace(/\s*\n+\s*/g, ' ');
  }
  function paras(s) {
    var parts = String(s == null ? '' : s).split(/\n\s*\n/);
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      if (/\S/.test(parts[i])) out += '<p>' + rich(parts[i]) + '</p>';
    }
    return out;
  }
  function upper(s) {
    s = String(s || '');
    try { return lang === 'tr' ? s.toLocaleUpperCase('tr-TR') : s.toUpperCase(); } catch (e) { return s.toUpperCase(); }
  }
  function monthName(m) { return (MONTHS[lang] || MONTHS.en)[m - 1] || ''; }
  function monthYear(m, y) { return monthName(m) + ' ' + y; }

  function groupInt(n) {
    var neg = n < 0;
    var s = String(Math.round(Math.abs(n)));
    var sep = lang === 'tr' ? '.' : ',';
    var out = '';
    while (s.length > 3) {
      out = sep + s.slice(s.length - 3) + out;
      s = s.slice(0, s.length - 3);
    }
    return (neg ? '-' : '') + s + out;
  }
  function fmtN(n) { return groupInt(n); }
  function fmtDec(x) {
    var r = Math.round(x * 10) / 10;
    var s = (r % 1 === 0) ? groupInt(r) : r.toFixed(1);
    return lang === 'tr' ? s.replace('.', ',') : s;
  }
  function countLabel(n, one, many) {
    return n === 1 ? t(one) : fmt(t(many), { n: fmtN(n) });
  }

  function hasClass(el, c) { return !!(el && el.classList && el.classList.contains(c)); }
  function addClass(el, c) { if (el && el.classList) el.classList.add(c); }
  function removeClass(el, c) { if (el && el.classList) el.classList.remove(c); }

  function closest(el, sel) {
    while (el && el.nodeType === 1) {
      if (matches(el, sel)) return el;
      el = el.parentNode;
    }
    return null;
  }
  function matches(el, sel) {
    var f = el.matches || el.msMatchesSelector || el.webkitMatchesSelector;
    try { return f ? f.call(el, sel) : false; } catch (e) { return false; }
  }
  function focusEl(el) {
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { /* ignore */ } }
  }

  /* ------------------------------------------------------------------ folding (accent-insensitive search) */

  /* Folding for search: case, diacritics, dotless i and apostrophes all fall away,
     so "polonyayi" finds "Polonya’yı" and "inonu" finds "İnönü". */
  var FOLD_SPECIAL = { 'ı': 'i', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ð': 'd', 'þ': 'th',
    '’': '', '‘': '', 'ʼ': '', "'": '', '`': '', '´': '', '“': '"', '”': '"', '–': '-', '—': '-', '‒': '-' };
  var foldMemo = {};
  function foldChar(c) {
    var r = foldMemo[c];
    if (r !== undefined) return r;
    r = c.toLowerCase();
    if (r.normalize) { try { r = r.normalize('NFD'); } catch (e) { /* ignore */ } }
    r = r.replace(/[\u0300-\u036f]/g, '');
    if (hasOwn.call(FOLD_SPECIAL, r)) r = FOLD_SPECIAL[r];
    foldMemo[c] = r;
    return r;
  }
  function fold(s) {
    s = String(s == null ? '' : s);
    var out = '';
    for (var i = 0; i < s.length; i++) out += foldChar(s.charAt(i));
    return out;
  }
  function foldMap(s) {
    var f = '';
    var map = [];
    for (var i = 0; i < s.length; i++) {
      var c = foldChar(s.charAt(i));
      for (var j = 0; j < c.length; j++) { f += c.charAt(j); map.push(i); }
    }
    return { f: f, map: map };
  }

  /* ------------------------------------------------------------------ the model */

  function whoOf(s) {
    s = fold(str(s)).replace(/^\s+|\s+$/g, '');
    if (!s) return null;
    if (s === 'o' || s.indexOf('ortayli') >= 0 || s.indexOf('ilber') >= 0) return 'o';
    if (s === 's' || s.indexOf('sengor') >= 0 || s.indexOf('celal') >= 0) return 's';
    return null;
  }

  function normTags(a) {
    if (typeof a === 'string') a = a.split(/[\s,;|]+/);
    a = arr(a);
    var out = [];
    var seen = {};
    for (var i = 0; i < a.length; i++) {
      var k = str(a[i]).toLowerCase().replace(/^\s+|\s+$/g, '');
      if (hasOwn.call(TAGS, k) && !seen[k]) { seen[k] = 1; out.push(k); }
    }
    return out;
  }

  function parseDay(d) {
    var mt = /^(\d{1,2})(?:\D+(\d{1,2}))?/.exec(d);
    if (!mt) return [99, 99];
    var a = +mt[1];
    return [a, mt[2] ? +mt[2] : a];
  }

  function normEvent(o, i) {
    if (!isObj(o) || !(hasText(o.h) || hasText(o.x))) return null;
    var d = str(o.d).replace(/^\s+|\s+$/g, '').replace(/\s*[-‒–—]\s*/g, '–');
    var p = parseDay(d);
    return { d: d, day: p[0], day2: p[1], h: o.h, x: o.x, tags: normTags(o.tags), i: i };
  }

  function normMonth(o, y) {
    if (!isObj(o)) return null;
    var mm = Math.round(num(o.m));
    if (!(mm >= 1 && mm <= 12)) return null;
    var src = arr(o.events);
    var evs = [];
    for (var i = 0; i < src.length; i++) {
      var e = normEvent(src[i], i);
      if (e) evs.push(e);
    }
    evs.sort(function (a, b) { return (a.day - b.day) || (a.day2 - b.day2) || (a.i - b.i); });
    return { y: y, m: mm, key: y + '-' + pad2(mm), title: o.title, intro: o.intro, why: o.why, events: evs };
  }

  function normYear(o) {
    if (!isObj(o)) return null;
    var y = Math.round(num(o.y));
    if (!(y >= 1900 && y <= 2100)) return null;
    var src = arr(o.months);
    var months = [];
    var seen = {};
    for (var i = 0; i < src.length; i++) {
      var mo = normMonth(src[i], y);
      if (mo && !seen[mo.m]) { seen[mo.m] = 1; months.push(mo); }
    }
    return { y: y, title: o.title, intro: o.intro, months: months };
  }

  function normTimeline(list, prefix) {
    var out = [];
    var src = arr(list);
    for (var i = 0; i < src.length; i++) {
      var it = src[i];
      if (!isObj(it) || !(hasText(it.h) || hasText(it.x))) continue;
      out.push({ id: prefix + '-' + (i + 1), d: it.d, dTr: it.dTr, h: it.h, x: it.x, tags: normTags(it.tags) });
    }
    return out;
  }

  function normNotes(N) {
    var out = {};
    if (!isObj(N)) return out;
    for (var k in N) {
      if (!hasOwn.call(N, k)) continue;
      var mt = /^\s*(\d{4})\D(\d{1,2})\s*$/.exec(k);
      if (!mt) continue;
      var key = mt[1] + '-' + pad2(+mt[2]);
      var list = isArr(N[k]) ? N[k] : (isObj(N[k]) ? [N[k]] : []);
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        if (!isObj(n) || !hasText(n.x)) continue;
        var who = whoOf(n.who);
        if (!who) continue;
        (out[key] = out[key] || []).push({ who: who, x: n.x, src: n.src });
      }
    }
    return out;
  }

  function normVoices(V) {
    if (!isObj(V)) return null;
    var people = [];
    var byWho = {};
    var src = arr(V.people);
    for (var i = 0; i < src.length; i++) {
      var p = src[i];
      if (!isObj(p) || !(str(p.name) || str(p.id))) continue;
      var who = whoOf(p.id) || whoOf(p.name);
      var rec = { id: str(p.id) || ('voice-' + (i + 1)), name: str(p.name), life: p.life, bio: p.bio,
        views: arr(p.views).filter(function (v) { return isObj(v) && (hasText(v.t) || hasText(v.x)); }), who: who };
      people.push(rec);
      if (who && !byWho[who]) byWho[who] = rec;
    }
    if (!people.length && !hasText(V.disclaimer)) return null;
    return { disclaimer: V.disclaimer, people: people, byWho: byWho };
  }

  function isPct(v, hi) {
    var s = isObj(v) ? (str(v.en) + ' ' + str(v.tr)) : str(v);
    return s.indexOf('%') >= 0 && hi <= 100;
  }

  /* Rows that count something other than the war dead (people uprooted, soldiers lost
     without a battle) stay off the death-toll axis. Judged from the label in both languages. */
  var NOT_A_TOLL = /uproot|displac|refugee|evacuee|expellee|mobilis|mobiliz|no combat|without combat|non-combat|noncombat|under arms|yurdundan|yerinden|multeci|seferber|catismasiz|silah altinda/;
  function isToll(k) {
    var txt = isObj(k) ? (str(k.en) + ' ' + str(k.tr)) : str(k);
    return !NOT_A_TOLL.test(fold(txt));
  }

  function normStats(S) {
    var out = [];
    var src = arr(S);
    for (var i = 0; i < src.length; i++) {
      var r = src[i];
      if (!isObj(r) || !hasText(r.k)) continue;
      var lo = num(r.lo);
      var hi = num(r.hi);
      if (!isFinite(lo) && isFinite(hi)) lo = hi;
      if (!isFinite(hi) && isFinite(lo)) hi = lo;
      if (isFinite(lo) && isFinite(hi) && lo > hi) { var tmp = lo; lo = hi; hi = tmp; }
      out.push({ k: r.k, lo: lo, hi: hi, v: r.v, note: r.note, i: i, pct: isFinite(hi) && isPct(r.v, hi), toll: isToll(r.k) });
    }
    return out;
  }

  function normSources(S) {
    var out = [];
    var src = arr(S);
    for (var i = 0; i < src.length; i++) {
      var g = src[i];
      if (!isObj(g)) continue;
      var items = [];
      var list = arr(g.items);
      for (var j = 0; j < list.length; j++) {
        var it = list[j];
        if (typeof it === 'string' && /\S/.test(it)) items.push({ t: it, n: null });
        else if (isObj(it) && hasText(it.t)) items.push({ t: it.t, n: it.n });
      }
      if (items.length || hasText(g.g)) out.push({ g: g.g, n: g.n, items: items });
    }
    return out;
  }

  function normGlossary(G) {
    var out = [];
    var src = arr(G);
    for (var i = 0; i < src.length; i++) {
      var g = src[i];
      if (isObj(g) && hasText(g.k)) out.push({ k: g.k, x: g.x, i: i });
    }
    return out;
  }

  function normSide(s) {
    s = fold(str(s));
    if (/^all/.test(s)) return 'allied';
    if (/^axis|^mihver/.test(s)) return 'axis';
    if (s === 'tr' || /^turk/.test(s)) return 'tr';
    if (/^neut|^taraf/.test(s)) return 'neutral';
    return 'other';
  }

  function normPeople(P) {
    var out = [];
    var src = arr(P);
    for (var i = 0; i < src.length; i++) {
      var p = src[i];
      if (isObj(p) && str(p.n)) out.push({ n: str(p.n), life: p.life, role: p.role, x: p.x, side: normSide(p.side), i: i });
    }
    return out;
  }

  function filmInfo(key) {
    var F = window.WW2FILMS;
    if (!F || typeof F !== 'object') return null;
    var f = null;
    try { f = F[key]; } catch (e) { return null; }
    if (!f) return null;
    var shots = isObj(f) ? arr(f.shots) : [];
    var total = 0;
    for (var i = 0; i < shots.length; i++) {
      var d = shots[i] ? num(shots[i].d) : NaN;
      if (d > 0) total += d;
    }
    return { secs: total > 0 ? Math.round(total + 3) : 0 };
  }

  // The narration clip lengths for a month, in seconds, per language; null when none exists.
  function narrInfo(key) {
    var W = window.WW2;
    var N = isObj(W) && isObj(W.narration) ? W.narration : null;
    var c = N && isObj(N.clips) ? N.clips[key] : null;
    if (!isObj(c)) return null;
    var out = null;
    for (var i = 0; i < 2; i++) {
      var l = i ? 'tr' : 'en';
      var s = num(c[l]);
      if (s > 0) { out = out || {}; out[l] = s; }
    }
    return out;
  }

  function buildModel() {
    var W = window.WW2;
    if (!isObj(W)) W = {};
    var m = { years: [], months: [], byKey: {}, total: 0, eventCount: 0, films: 0 };
    var byYear = {};
    var ys = arr(W.years);
    for (var i = 0; i < ys.length; i++) {
      var y = normYear(ys[i]);
      if (!y) continue;
      if (byYear[y.y]) {                       // the same year pushed twice: merge its months
        var have = {};
        var prev = byYear[y.y];
        for (var a = 0; a < prev.months.length; a++) have[prev.months[a].m] = 1;
        for (var b = 0; b < y.months.length; b++) if (!have[y.months[b].m]) prev.months.push(y.months[b]);
        if (!hasText(prev.title)) prev.title = y.title;
        if (!hasText(prev.intro)) prev.intro = y.intro;
        continue;
      }
      byYear[y.y] = y;
      m.years.push(y);
    }
    m.years.sort(function (p, q) { return p.y - q.y; });
    for (var k = 0; k < m.years.length; k++) {
      var yr = m.years[k];
      yr.months.sort(function (p, q) { return p.m - q.m; });
      yr.vol = k;
      for (var j = 0; j < yr.months.length; j++) {
        var mo = yr.months[j];
        m.months.push(mo);
        m.byKey[mo.key] = mo;
        mo.no = m.months.length;
        m.eventCount += mo.events.length;
        mo.film = filmInfo(mo.key);
        if (mo.film) m.films++;
        mo.narr = narrInfo(mo.key);
      }
    }
    m.total = m.months.length;
    m.prelude = normTimeline(W.prelude, 'pr');
    m.aftermath = normTimeline(W.aftermath, 'af');
    m.notes = normNotes(W.notes);
    m.voices = normVoices(W.voices);
    m.stats = normStats(W.stats);
    m.sources = normSources(W.sources);
    m.method = hasText(W.method) ? W.method : null;
    m.glossary = normGlossary(W.glossary);
    m.people = normPeople(W.people);
    return m;
  }

  function emptyModel() {
    return { years: [], months: [], byKey: {}, total: 0, eventCount: 0, films: 0, prelude: [], aftermath: [],
      notes: {}, voices: null, stats: [], sources: [], method: null, glossary: [], people: [] };
  }

  /* ------------------------------------------------------------------ rendering: shared pieces */

  function langToggle(where) {
    function b(l, label) {
      return '<button type="button" class="lang-b" data-lang="' + l + '" data-fid="' + where + '-' + l + '" lang="' + l +
        '" aria-label="' + label + '" aria-pressed="' + (lang === l ? 'true' : 'false') + '">' + l.toUpperCase() + '</button>';
    }
    return '<div class="lang" role="group" aria-label="' + esc(t('langLabel')) + '">' +
      b('en', 'English') + '<span class="lang-sep" aria-hidden="true"></span>' + b('tr', 'Türkçe') + '</div>';
  }

  function ribbons(tags, cls) {
    if (!tags || !tags.length) return '';
    var s = '<ul class="ribbons' + (cls ? ' ' + cls : '') + '" aria-label="' + esc(t('theatres')) + '">';
    for (var i = 0; i < tags.length; i++) {
      s += '<li class="rib rib--' + tags[i] + '"><i class="ribbon ribbon--' + tags[i] + '" aria-hidden="true"></i>' +
        esc(tagLabel(tags[i])) + '</li>';
    }
    return s + '</ul>';
  }

  function hallHead(id, kicker, title, intro, note) {
    return '<header class="hall-head" data-a="' + id + '-head">' +
      '<span class="fan" aria-hidden="true"></span>' +
      '<p class="kicker">' + esc(kicker) + '</p>' +
      '<h2 class="hall-title" id="' + id + '-h">' + esc(title) + '</h2>' +
      '<span class="rule" aria-hidden="true"></span>' +
      (intro ? '<p class="hall-intro">' + esc(intro) + '</p>' : '') +
      (note ? '<p class="hall-note">' + esc(note) + '</p>' : '') +
      '</header>';
  }

  function monogram(name) {
    var parts = String(name || '').replace(/^\s+|\s+$/g, '').split(/\s+/);
    if (!parts[0]) return '';
    var a = parts[0].charAt(0);
    var b = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    /* a middle dot keeps the capital İ from reading as a lower-case "io" */
    return b ? a + '\u00B7' + b : a;
  }

  function voiceName(who) {
    var P = M && M.voices ? M.voices.byWho[who] : null;
    if (P && P.name) return P.name;
    return who === 'o' ? 'İlber Ortaylı' : 'Celâl Şengör';
  }
  function voiceLife(who) {
    if (who === 'o') return '1947–2026';      // fixed by SPEC, Appendix B
    var P = M && M.voices ? M.voices.byWho[who] : null;
    var life = P ? L(P.life) : '';
    return life || (lang === 'tr' ? '1955 doğumlu' : 'born 1955');
  }

  /* ------------------------------------------------------------------ rendering: proscenium, marquee, nav */

  function renderProscenium(m) {
    var meta = [];
    if (m.total) meta.push(countLabel(m.total, 'oneMonth', 'nMonths'));
    if (m.films) meta.push(countLabel(m.films, 'oneFilm', 'nFilms'));
    if (m.eventCount) meta.push(countLabel(m.eventCount, 'oneEvent', 'nEvents'));

    var screen = '';
    var first = null;
    for (var i = 0; i < m.months.length; i++) { if (m.months[i].film) { first = m.months[i]; break; } }
    if (first) {
      var mname = monthYear(first.m, first.y);
      screen = '<figure class="pros-screen">' +
        '<a class="screen screen--hero" href="#m-' + first.key + '" tabindex="-1" aria-hidden="true">' +
        '<span class="screen-ph" aria-hidden="true"><span class="ph-reel">' + esc(fmt(t('reel'), { n: first.no })) + '</span>' +
        '<span class="ph-title">' + esc(mname) + '</span><span class="ph-note">' + esc(t('phNote')) + '</span></span>' +
        '<canvas class="screen-cv" data-poster="' + first.key + '" width="470" height="200" aria-hidden="true"></canvas>' +
        '</a>' +
        '<figcaption class="pros-cap"><span class="pros-cap-k">' + esc(t('nowShowing')) + '</span>' +
        '<a class="pros-cap-a" href="#m-' + first.key + '">' + esc(fmt(t('beginWith'), { m: mname })) + ' <span aria-hidden="true">↓</span></a>' +
        '</figcaption></figure>';
    }

    return '<header class="proscenium" id="top" data-a="top">' +
      '<div class="pros-bar"><p class="pros-kicker">' + esc(t('kicker')) + '</p>' + langToggle('pros') + '</div>' +
      '<div class="pros-stage">' +
      '<span class="pros-burst" aria-hidden="true"></span>' +
      '<span class="fan fan--lg" aria-hidden="true"></span>' +
      '<h1 class="pros-title">' + esc(t('title')) + '</h1>' +
      '<p class="pros-sub"><span>' + esc(t('sub')) + '</span></p>' +
      '<p class="pros-thesis">' + esc(t('thesis')) + '</p>' +
      '</div>' +
      screen +
      (meta.length ? '<p class="pros-meta">' + esc(meta.join(' · ')) + '</p>' : '') +
      '</header>';
  }

  function renderMarquee(m) {
    if (!m.months.length) return '';
    var s = '<nav class="marquee" aria-label="' + esc(t('allMonths')) + '"><div class="marquee-board">' +
      '<ol class="marquee-track">';
    var lastY = null;
    for (var i = 0; i < m.months.length; i++) {
      var mo = m.months[i];
      if (mo.y !== lastY) {
        s += '<li class="mq-year" aria-hidden="true"><span>' + mo.y + '</span></li>';
        lastY = mo.y;
      }
      var full = monthYear(mo.m, mo.y);
      s += '<li><a class="mq" href="#m-' + mo.key + '" data-mq="' + mo.key + '" title="' + esc(full) + '">' +
        '<span class="mq-t" aria-hidden="true"><b>' + ROMAN[mo.m - 1] + '</b><i> · </i>' + String(mo.y).slice(2) + '</span>' +
        '<span class="vh">' + esc(full) + '</span></a></li>';
    }
    return s + '</ol></div></nav>';
  }

  function navItems(m) {
    var items = [];
    if (m.prelude.length) items.push(['prelude', '1919–39']);
    for (var i = 0; i < m.years.length; i++) items.push(['y-' + m.years[i].y, String(m.years[i].y)]);
    if (m.aftermath.length) items.push(['aftermath', t('navAfter')]);
    if (m.voices) items.push(['voices', t('navVoices')]);
    if (m.stats.length) items.push(['cost', t('navCost')]);
    if (m.glossary.length) items.push(['glossary', t('navGloss')]);
    if (m.people.length) items.push(['people', t('navPeople')]);
    if (m.sources.length || m.method) items.push(['sources', t('navSources')]);
    return items;
  }

  function renderNav(m) {
    var items = navItems(m);
    var s = '<nav class="topnav" aria-label="' + esc(t('navLabel')) + '"><div class="topnav-in">' +
      '<a class="topnav-mark" href="#top" aria-label="' + esc(t('toTop')) + '"><span aria-hidden="true">WWII</span></a>' +
      '<ul class="topnav-list">';
    for (var i = 0; i < items.length; i++) {
      s += '<li><a href="#' + items[i][0] + '" data-nav="' + items[i][0] + '"' +
        (/^y-/.test(items[i][0]) ? ' class="is-year"' : '') + '>' + esc(items[i][1]) + '</a></li>';
    }
    s += '</ul>' +
      '<button type="button" class="find-btn" data-action="find" data-fid="find-btn" aria-haspopup="dialog" aria-controls="find" aria-expanded="false">' +
      ICON_SEARCH + '<span class="find-btn-l">' + esc(t('search')) + '</span></button>' +
      langToggle('nav') +
      '</div></nav>';
    return s;
  }

  /* ------------------------------------------------------------------ rendering: the chronicle */

  function renderYears(m) {
    if (!m.years.length) {
      return '<section class="nodata" data-a="nodata"><span class="fan" aria-hidden="true"></span>' +
        '<p class="kicker">' + esc(t('noDataK')) + '</p><p class="nodata-x">' + esc(t('noData')) + '</p></section>';
    }
    var out = [];
    for (var i = 0; i < m.years.length; i++) out.push(renderChapter(m.years[i]));
    return out.join('');
  }

  function renderChapter(y) {
    var id = 'y-' + y.y;
    var ne = 0;
    for (var i = 0; i < y.months.length; i++) ne += y.months[i].events.length;
    var kick = [fmt(t('volume'), { n: ROMAN[y.vol] || String(y.vol + 1) })];
    if (y.months.length) kick.push(countLabel(y.months.length, 'oneMonth', 'nMonths'));
    if (ne) kick.push(countLabel(ne, 'oneEvent', 'nEvents'));
    var title = L(y.title);
    var intro = L(y.intro);
    var s = '<section class="chapter" id="' + id + '" data-spy="' + id + '" aria-labelledby="' + id + '-h">' +
      '<header class="chapter-head" data-a="' + id + '">' +
      '<p class="kicker chapter-kicker">' + esc(kick.join(' · ')) + '</p>' +
      '<h2 class="chapter-h" id="' + id + '-h"><span class="chapter-num">' + y.y + '</span>' +
      (title ? '<span class="chapter-title">' + rich(title) + '</span>' : '') + '</h2>' +
      '<span class="rule" aria-hidden="true"></span>' +
      (intro ? '<p class="chapter-intro">' + rich(intro) + '</p>' : '') +
      chapterMonths(y) +
      '</header><div class="exhibits">';
    for (var j = 0; j < y.months.length; j++) s += renderExhibit(y.months[j]);
    return s + '</div></section>';
  }

  function chapterMonths(y) {
    if (y.months.length < 2) return '';
    var s = '<ol class="chapter-months" aria-label="' + esc(fmt(t('monthsOf'), { y: y.y })) + '">';
    for (var i = 0; i < y.months.length; i++) {
      s += (i ? ' ' : '') + '<li><a href="#m-' + y.months[i].key + '">' + esc(monthName(y.months[i].m)) + '</a></li>';
    }
    return s + '</ol>';
  }

  function renderExhibit(mo) {
    var id = 'm-' + mo.key;
    var mname = monthYear(mo.m, mo.y);
    var title = L(mo.title);
    var intro = L(mo.intro);
    var why = L(mo.why);
    var notes = (M.notes && M.notes[mo.key]) || [];
    var s = '<article class="exhibit" id="' + id + '" data-month="' + mo.key + '" aria-labelledby="' + id + '-t">' +
      '<header class="ex-head" data-a="' + id + '">' +
      '<p class="ex-stamp"><span>' + esc(upper(mname)) + '</span><span class="ex-stamp-sep" aria-hidden="true"> · </span>' +
      '<span class="ex-no">No. ' + mo.no + '/' + M.total + '</span></p>' +
      '<h3 class="ex-title" id="' + id + '-t"><span class="ex-mn">' + esc(monthName(mo.m)) + '</span> <span class="ex-yr">' + mo.y + '</span></h3>' +
      (title ? '<p class="ex-headline">' + rich(title) + '</p>' : '') +
      renderListen(mo, mname) +
      '<span class="rule rule--panel" aria-hidden="true"></span>' +
      '</header>' +
      '<div class="ex-body' + (notes.length ? ' has-notes' : '') + (why ? ' has-why' : '') + '">';
    if (intro) s += '<p class="ex-intro" data-a="' + id + '-i">' + rich(intro) + '</p>';
    if (why || notes.length) {
      s += '<div class="ex-side">';
      if (why) {
        s += '<section class="why" data-a="' + id + '-w" data-side="1" aria-labelledby="' + id + '-wk">' +
          '<h4 class="why-k" id="' + id + '-wk">' + esc(t('why')) + '</h4><p class="why-x">' + rich(why) + '</p></section>';
      }
      if (notes.length) {
        s += '<div class="notes" data-a="' + id + '-n" data-side="1" role="group" aria-label="' + esc(t('marginNotes')) + '">';
        for (var i = 0; i < notes.length; i++) s += renderNote(notes[i]);
        s += '</div>';
      }
      s += '</div>';
    }
    s += renderEvents(mo, mname);
    s += '</div>';
    s += renderFilm(mo, mname);
    return s + '</article>';
  }

  function evDate(ev, m, y) {
    return (ev.d ? ev.d + ' ' : '') + monthYear(m, y);
  }

  function renderEvents(mo, mname) {
    if (!mo.events.length) return '';
    var s = '<ol class="events" aria-label="' + esc(fmt(t('eventsOf'), { m: mname })) + '">';
    for (var i = 0; i < mo.events.length; i++) {
      var ev = mo.events[i];
      var eid = 'ev-' + mo.key + '-' + (ev.i + 1);
      var h = L(ev.h);
      var x = L(ev.x);
      var hol = ev.tags.indexOf('hol') >= 0;
      s += '<li class="ev' + (hol ? ' ev--hol' : '') + '" id="' + eid + '" data-a="' + eid + '">' +
        '<p class="ev-day"><span class="vh">' + esc(evDate(ev, mo.m, mo.y)) + '</span>' +
        '<span aria-hidden="true">' + esc(ev.d || '·') + '</span></p>' +
        '<div class="ev-body">' +
        (h ? '<h4 class="ev-h">' + rich(h) + '</h4>' : '') +
        ribbons(ev.tags) +
        (x ? '<p class="ev-x">' + rich(x) + '</p>' : '') +
        '</div></li>';
    }
    return s + '</ol>';
  }

  function renderNote(n) {
    var name = voiceName(n.who);
    var src = L(n.src);
    return '<figure class="note note--' + n.who + '">' +
      '<figcaption class="note-cap"><span class="medallion" aria-hidden="true"><span>' + esc(monogram(name)) + '</span></span>' +
      '<span class="note-sig"><span class="note-k">' + esc(t('marginNote')) + '</span> — <span class="note-name">' + esc(name) +
      '</span> <span class="note-life">(' + esc(voiceLife(n.who)) + ')</span></span></figcaption>' +
      '<p class="note-x">' + rich(L(n.x)) + '</p>' +
      '<p class="note-src">' + esc(t('paraphrase')) + (src ? ' · ' + esc(t('source')) + ': ' + rich(src) : '') + '</p>' +
      '</figure>';
  }

  function renderListen(mo, mname) {
    var secs = mo.narr ? mo.narr[lang] : 0;
    if (!(secs > 0)) return '';
    return '<div class="listen">' +
      '<button type="button" class="listen-btn" data-listen="' + mo.key + '" data-secs="' + secs + '" aria-pressed="false">' +
      '<span class="listen-g" aria-hidden="true">▶</span>' +
      '<span class="listen-l">' + esc(t('listen')) + '<span class="vh">, ' + esc(fmt(t('listenOf'), { m: mname })) + '</span></span>' +
      '<span class="listen-t">' + clock(secs) + '</span></button>' +
      '<p class="listen-msg" role="status" hidden></p>' +
      '</div>';
  }

  function renderFilm(mo, mname) {
    if (!mo.film) return '';
    var dur = mo.film.secs ? esc(t('runtime')) + ' <span class="film-dur">' + esc(fmt(t('secs'), { n: mo.film.secs })) + '</span> · ' : '';
    return '<div class="film" data-a="m-' + mo.key + '-f">' +
      '<div class="screen" data-screen="' + mo.key + '">' +
      '<span class="screen-ph" aria-hidden="true"><span class="ph-reel">' + esc(fmt(t('reel'), { n: mo.no })) + '</span>' +
      '<span class="ph-title">' + esc(mname) + '</span><span class="ph-note">' + esc(t('phNote')) + '</span></span>' +
      '<canvas class="screen-cv" data-poster="' + mo.key + '" width="470" height="200" aria-hidden="true"></canvas>' +
      '<span class="screen-play" aria-hidden="true"></span>' +
      '</div>' +
      '<div class="film-under">' +
      '<button type="button" class="film-btn" data-film="' + mo.key + '" data-mname="' + esc(mname) + '">' +
      '<span class="film-btn-g" aria-hidden="true">▶</span> ' + esc(t('watch')) + '</button>' +
      '<p class="film-meta">' + dur + esc(t('silent')) + '</p>' +
      '<p class="film-msg" role="status" hidden></p>' +
      '</div></div>';
  }

  /* ------------------------------------------------------------------ rendering: prologue and epilogue */

  function tlDate(it) {
    if (isObj(it.d)) return L(it.d);
    if (lang === 'tr' && hasText(it.dTr)) return L(it.dTr);
    return str(it.d) || L(it.dTr);
  }

  function renderAnnals(id, items, kicker, title, intro) {
    if (!items.length) return '';
    var s = '<section class="hall hall--annals" id="' + id + '" data-spy="' + id + '" aria-labelledby="' + id + '-h">' +
      hallHead(id, kicker, title, intro) + '<ol class="annals">';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var h = L(it.h);
      var x = L(it.x);
      s += '<li class="annal' + (it.tags.indexOf('hol') >= 0 ? ' annal--hol' : '') + '" id="' + it.id + '" data-a="' + it.id + '">' +
        '<p class="annal-d">' + esc(tlDate(it)) + '</p>' +
        '<div class="annal-b">' +
        (h ? '<h3 class="annal-h">' + rich(h) + '</h3>' : '') +
        ribbons(it.tags) +
        (x ? '<p class="annal-x">' + rich(x) + '</p>' : '') +
        '</div></li>';
    }
    return s + '</ol></section>';
  }

  /* ------------------------------------------------------------------ rendering: voices */

  function renderVoices(m) {
    var V = m.voices;
    if (!V) return '';
    var disc = L(V.disclaimer) || t('discFallback');
    var s = '<section class="hall hall--voices" id="voices" data-spy="voices" aria-labelledby="voices-h">' +
      hallHead('voices', t('voiKicker'), t('voiTitle'), t('voiIntro')) +
      '<aside class="disclaimer" data-a="voices-disc"><p class="disclaimer-k">' + esc(t('discK')) + '</p>' +
      '<p class="disclaimer-x">' + rich(disc) + '</p></aside>' +
      '<div class="voices">';
    // which months carry each voice's notes
    var where = { o: [], s: [] };
    for (var i = 0; i < m.months.length; i++) {
      var list = m.notes[m.months[i].key];
      if (!list) continue;
      var seen = {};
      for (var j = 0; j < list.length; j++) {
        if (!seen[list[j].who] && where[list[j].who]) { where[list[j].who].push(m.months[i]); seen[list[j].who] = 1; }
      }
    }
    for (var p = 0; p < V.people.length; p++) {
      var P = V.people[p];
      var life = P.who === 'o' ? '1947–2026' : L(P.life);
      s += '<article class="voice" id="voice-' + esc(P.who || p) + '" data-a="voice-' + p + '">' +
        '<header class="voice-head"><span class="medallion medallion--lg" aria-hidden="true"><span>' + esc(monogram(P.name)) + '</span></span>' +
        '<div class="voice-id"><h3 class="voice-name">' + esc(P.name) + '</h3>' +
        (life ? '<p class="voice-life">' + esc(life) + '</p>' : '') + '</div></header>' +
        (hasText(P.bio) ? '<p class="voice-bio">' + rich(L(P.bio)) + '</p>' : '');
      if (P.views.length) {
        s += '<h4 class="voice-views-k">' + esc(t('views')) + '</h4><ol class="views">';
        for (var v = 0; v < P.views.length; v++) {
          var vw = P.views[v];
          var vsrc = L(vw.src);
          s += '<li class="view">' + (hasText(vw.t) ? '<h5 class="view-t">' + rich(L(vw.t)) + '</h5>' : '') +
            (hasText(vw.x) ? '<p class="view-x">' + rich(L(vw.x)) + '</p>' : '') +
            '<p class="view-src">' + esc(t('paraphrase')) + (vsrc ? ' · ' + esc(t('source')) + ': ' + rich(vsrc) : '') + '</p></li>';
        }
        s += '</ol>';
      }
      var ms = P.who ? where[P.who] : null;
      if (ms && ms.length) {
        s += '<p class="voice-notes-k">' + esc(t('notesIn')) + '</p><ul class="chips">';
        for (var q = 0; q < ms.length; q++) {
          s += '<li><a class="chip" href="#m-' + ms[q].key + '" title="' + esc(monthYear(ms[q].m, ms[q].y)) + '">' +
            '<span aria-hidden="true">' + ROMAN[ms[q].m - 1] + ' · ' + String(ms[q].y).slice(2) + '</span>' +
            '<span class="vh">' + esc(monthYear(ms[q].m, ms[q].y)) + '</span></a></li>';
        }
        s += '</ul>';
      }
      s += '</article>';
    }
    return s + '</div></section>';
  }

  /* ------------------------------------------------------------------ rendering: the cost (range bars) */

  function niceStep(max, count) {
    var raw = max / count;
    var p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var r = raw / p;
    var mult = r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10;
    return mult * p;
  }

  function tickLabel(v, big, pct) {
    if (pct) return lang === 'tr' ? '%' + fmtDec(v) : fmtDec(v) + '%';
    if (big) {
      if (v === 0) return '0';
      return fmtDec(v / 1e6) + (lang === 'tr' ? '\u00a0mn' : 'M');
    }
    return groupInt(v);
  }

  function humanMax(v, pct) {
    if (pct) return lang === 'tr' ? '%' + fmtDec(v) : fmtDec(v) + '%';
    if (v >= 1e6) return fmtDec(v / 1e6) + ' ' + t('million');
    return groupInt(v);
  }

  function statValue(r) {
    var v = L(r.v);
    if (v) return v;
    if (!isFinite(r.lo)) return '';
    if (r.pct) return lang === 'tr' ? '%' + fmtDec(r.lo) + (r.hi !== r.lo ? '–' + fmtDec(r.hi) : '') : fmtDec(r.lo) + (r.hi !== r.lo ? '–' + fmtDec(r.hi) : '') + '%';
    if (r.hi >= 1e6) return fmtDec(r.lo / 1e6) + (r.hi !== r.lo ? '–' + fmtDec(r.hi / 1e6) : '') + ' ' + t('million');
    return groupInt(r.lo) + (r.hi !== r.lo ? '–' + groupInt(r.hi) : '');
  }

  function costPanels(rows) {
    var counts = rows.filter(function (r) { return r.toll && !r.pct && isFinite(r.hi) && r.hi > 0; });
    var pcts = rows.filter(function (r) { return r.toll && r.pct && isFinite(r.hi) && r.hi > 0; });
    counts.sort(function (a, b) { return (b.hi - a.hi) || (b.lo - a.lo) || (a.i - b.i); });
    pcts.sort(function (a, b) { return (b.hi - a.hi) || (a.i - b.i); });
    var panels = [];
    var cur = null;
    for (var i = 0; i < counts.length; i++) {
      if (!cur || counts[i].hi < cur.top / 8) { cur = { top: counts[i].hi, rows: [], pct: false }; panels.push(cur); }
      cur.rows.push(counts[i]);
    }
    if (pcts.length) panels.push({ top: pcts[0].hi, rows: pcts, pct: true });
    for (var p = 0; p < panels.length; p++) {
      var P = panels[p];
      var step = niceStep(P.top, 4);
      P.max = Math.ceil(P.top / step - 1e-9) * step;
      if (P.pct && P.max > 100) P.max = 100;
      P.n = Math.max(1, Math.round(P.max / step));
      P.step = step;
    }
    return panels;
  }

  function pctOf(v, max) {
    var p = max > 0 ? (v / max) * 100 : 0;
    return Math.max(0, Math.min(100, p));
  }

  function costRow(R, P, n) {
    var lo = pctOf(R.lo, P.max);
    var hi = pctOf(R.hi, P.max);
    var val = statValue(R);
    var single = R.lo === R.hi;
    return '<li class="cost-row' + (single ? ' is-single' : '') + '" tabindex="0" data-stat="' + R.i + '" aria-label="' +
      esc(n + '. ' + plain(L(R.k)) + (val ? ': ' + val : '')) + '">' +
      '<span class="cost-k"><span class="cost-n" aria-hidden="true">' + n + '</span>' + rich(L(R.k)) +
      (val ? '<span class="cost-kv" aria-hidden="true">' + esc(val) + '</span>' : '') + '</span>' +
      '<span class="cost-track"><span class="cost-lead" style="width:' + lo.toFixed(3) + '%"></span>' +
      (single ? '<span class="cost-tick" style="left:' + lo.toFixed(3) + '%"></span>'
        : '<span class="cost-range" style="left:' + lo.toFixed(3) + '%;width:' + (hi - lo).toFixed(3) + '%"></span>') +
      '<span class="cost-v" style="left:' + hi.toFixed(3) + '%">' + esc(val) + '</span></span>' +
      '<span class="cost-pad" aria-hidden="true"></span></li>';
  }

  function renderCost(m) {
    var rows = m.stats;
    if (!rows.length) return '';
    var panels = costPanels(rows);
    var apart = rows.filter(function (r) { return !r.toll; });
    var s = '<section class="hall hall--cost" id="cost" data-spy="cost" aria-labelledby="cost-h">' +
      hallHead('cost', t('costKicker'), t('costTitle'), t('costIntro'));
    if (panels.length) {
      var charted = [];
      s += '<figure class="cost-fig" data-a="cost-fig">' +
        '<figcaption class="cost-cap"><span class="cost-cap-t">' + esc(t('chartTitle')) + '</span>' +
        '<span class="cost-cap-x">' + esc(t('chartNote')) + '</span></figcaption>' +
        '<ul class="cost-legend" aria-hidden="true"><li><i class="sw sw--range"></i>' + esc(t('legendRange')) + '</li>' +
        '<li><i class="sw sw--tick"></i>' + esc(t('legendTick')) + '</li></ul>';
      for (var p = 0; p < panels.length; p++) {
        var P = panels[p];
        var big = !P.pct && P.max >= 1e6;
        s += '<div class="cost-panel" style="--ticks:' + P.n + '">' +
          '<p class="cost-scale">' + esc(fmt(t(P.pct ? 'scalePct' : 'scale'), { max: humanMax(P.max, P.pct) })) + '</p>' +
          '<div class="cost-axis" aria-hidden="true"><span></span><span class="cost-ticks">';
        for (var k = 0; k <= P.n; k++) {
          var tv = P.step * k;
          var minor = (k % 2 === 1 && k !== P.n) || (P.n % 2 === 1 && k === P.n - 1);
          s += '<span class="tick' + (k === 0 ? ' tick--first' : k === P.n ? ' tick--last' : '') + (minor ? ' tick--minor' : '') + '" style="left:' +
            pctOf(tv, P.max).toFixed(3) + '%">' + esc(tickLabel(tv, big, P.pct)) + '</span>';
        }
        s += '</span><span></span></div><ul class="cost-rows">';
        for (var r = 0; r < P.rows.length; r++) {
          charted.push(P.rows[r]);
          s += costRow(P.rows[r], P, charted.length);
        }
        s += '</ul></div>';
      }
      s += '<div class="cost-tip" id="cost-tip" role="tooltip" hidden></div>';
      // every charted row's note stays visible, numbered like the rows
      var notes = '';
      for (var c = 0; c < charted.length; c++) {
        var C = charted[c];
        if (!hasText(C.note)) continue;
        notes += '<li class="cn" value="' + (c + 1) + '"><span class="cn-n" aria-hidden="true">' + (c + 1) + '</span>' +
          '<p><span class="cn-k">' + rich(L(C.k)) + '</span> <span class="cn-v">' + esc(statValue(C)) + '</span>' +
          '<span class="cn-x">' + rich(L(C.note)) + '</span></p></li>';
      }
      if (notes) s += '<div class="cost-notes" data-a="cost-notes"><h3 class="cost-notes-h">' + esc(t('notesH')) + '</h3><ol class="cn-list">' + notes + '</ol></div>';
      s += '</figure>';
    }
    if (apart.length) {
      s += '<section class="cost-apart" data-a="cost-apart" aria-labelledby="cost-apart-h"><h3 class="cost-apart-h" id="cost-apart-h">' + esc(t('apartH')) + '</h3>' +
        '<p class="cost-apart-x">' + esc(t('apartX')) + '</p><ul class="tiles">';
      for (var a = 0; a < apart.length; a++) {
        var A = apart[a];
        s += '<li class="tile"><p class="tile-k">' + rich(L(A.k)) + '</p><p class="tile-v">' + esc(statValue(A)) + '</p>' +
          (hasText(A.note) ? '<p class="tile-n">' + rich(L(A.note)) + '</p>' : '') + '</li>';
      }
      s += '</ul></section>';
    }
    s += '<details class="cost-table" data-a="cost-table"><summary>' + esc(t('tableShow')) + '</summary>' +
      '<div class="table-scroll"><table><thead><tr><th scope="col">' + esc(t('colK')) + '</th><th scope="col">' + esc(t('colV')) +
      '</th><th scope="col" class="num">' + esc(t('colLo')) + '</th><th scope="col" class="num">' + esc(t('colHi')) +
      '</th><th scope="col">' + esc(t('colNote')) + '</th></tr></thead><tbody>';
    for (var i = 0; i < rows.length; i++) {
      var Q = rows[i];
      s += '<tr><th scope="row">' + rich(L(Q.k)) + '</th><td>' + esc(statValue(Q)) + '</td>' +
        '<td class="num">' + (isFinite(Q.lo) ? esc(Q.pct ? tickLabel(Q.lo, false, true) : groupInt(Q.lo)) : '–') + '</td>' +
        '<td class="num">' + (isFinite(Q.hi) ? esc(Q.pct ? tickLabel(Q.hi, false, true) : groupInt(Q.hi)) : '–') + '</td>' +
        '<td>' + rich(L(Q.note)) + '</td></tr>';
    }
    s += '</tbody></table></div></details></section>';
    return s;
  }

  /* ------------------------------------------------------------------ rendering: glossary, people, sources */

  function cmp(a, b) {
    try { return a.localeCompare(b, lang === 'tr' ? 'tr' : 'en', { sensitivity: 'base', numeric: true }); } catch (e) {
      return a < b ? -1 : a > b ? 1 : 0;
    }
  }

  /* A headword as it sorts: without *emphasis* marks and without leading quotes, brackets or dashes. */
  function sortKey(s) {
    return plain(s).replace(/^[^0-9A-Za-z\u00c0-\u024f]+/, '');
  }

  var TR_INITIALS = 'ÇĞİÖŞÜ';
  var INITIAL_FOLD = { 'Ł': 'L', 'Ø': 'O', 'Æ': 'A', 'Œ': 'O', 'Đ': 'D', 'Þ': 'T' };

  /* The index letter of a sort key: "0–9" for digit-led words, "#" for anything else unusual. */
  function initialOf(key) {
    var c = String(key || '').charAt(0);
    if (!c) return '#';
    if (/[0-9]/.test(c)) return '0–9';
    c = upper(c);
    if (lang !== 'tr' || TR_INITIALS.indexOf(c) < 0) {
      if (c.normalize) { try { c = c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* ignore */ } }
      if (c === 'İ') c = 'I';
      if (hasOwn.call(INITIAL_FOLD, c)) c = INITIAL_FOLD[c];
    }
    return /^[A-ZÇĞİÖŞÜ]$/.test(c) ? c : '#';
  }

  function cmpInitial(a, b) {
    if (a === b) return 0;
    if (a === '0–9') return -1;
    if (b === '0–9') return 1;
    if (a === '#') return 1;
    if (b === '#') return -1;
    return cmp(a, b) || (a < b ? -1 : 1);
  }

  function renderGlossary(m) {
    if (!m.glossary.length) return '';
    var list = m.glossary.map(function (g) {
      var raw = L(g.k);
      var key = sortKey(raw);
      return { key: key, ini: initialOf(key), raw: raw, x: L(g.x), i: g.i };
    }).filter(function (g) { return /\S/.test(g.raw); });
    list.sort(function (a, b) { return cmpInitial(a.ini, b.ini) || cmp(a.key, b.key) || (a.i - b.i); });
    var s = '<section class="hall hall--glossary" id="glossary" data-spy="glossary" aria-labelledby="glossary-h">' +
      hallHead('glossary', t('glKicker'), t('glTitle'), t('glIntro')) + '<div class="gloss">';
    var cur = null;
    for (var i = 0; i < list.length; i++) {
      var ini = list[i].ini;
      if (ini !== cur) {
        if (cur !== null) s += '</dl></div>';
        s += '<div class="gloss-group"><h3 class="gloss-l">' + esc(ini) + '</h3><dl class="gloss-dl">';
        cur = ini;
      }
      s += '<div class="gloss-item" data-a="gl-' + list[i].i + '"><dt>' + rich(list[i].raw) + '</dt><dd>' + rich(list[i].x) + '</dd></div>';
    }
    if (cur !== null) s += '</dl></div>';
    return s + '</div></section>';
  }

  var SIDES = [['allied', 'sideAllied'], ['axis', 'sideAxis'], ['neutral', 'sideNeutral'], ['tr', 'sideTr'], ['other', 'sideOther']];

  function renderPeople(m) {
    if (!m.people.length) return '';
    var s = '<section class="hall hall--people" id="people" data-spy="people" aria-labelledby="people-h">' +
      hallHead('people', t('ppKicker'), t('ppTitle'), t('ppIntro'), t('ppNote'));
    for (var g = 0; g < SIDES.length; g++) {
      var side = SIDES[g][0];
      var group = m.people.filter(function (p) { return p.side === side; });
      if (!group.length) continue;
      s += '<div class="people-group people-group--' + side + '"><h3 class="group-h"><span>' + esc(t(SIDES[g][1])) + '</span></h3><ul class="people">';
      for (var i = 0; i < group.length; i++) {
        var p = group[i];
        var life = L(p.life);
        s += '<li class="person" data-a="pp-' + p.i + '"><h4 class="person-n">' + esc(p.n) + '</h4>' +
          (life ? '<p class="person-life">' + esc(life) + '</p>' : '') +
          (hasText(p.role) ? '<p class="person-role">' + rich(L(p.role)) + '</p>' : '') +
          (hasText(p.x) ? '<p class="person-x">' + rich(L(p.x)) + '</p>' : '') + '</li>';
      }
      s += '</ul></div>';
    }
    return s + '</section>';
  }

  function renderSources(m) {
    if (!m.sources.length && !m.method) return '';
    var s = '<section class="hall hall--sources" id="sources" data-spy="sources" aria-labelledby="sources-h">' +
      hallHead('sources', t('srcKicker'), t('srcTitle'), t('srcIntro'));
    if (m.method) {
      s += '<div class="method" data-a="method"><h3 class="method-h">' + esc(t('method')) + '</h3>' + paras(L(m.method)) + '</div>';
    }
    if (m.sources.length) {
      s += '<div class="sgroups">';
      for (var i = 0; i < m.sources.length; i++) {
        var g = m.sources[i];
        s += '<section class="sgroup" data-a="sg-' + i + '">' +
          (hasText(g.g) ? '<h3 class="sgroup-h">' + rich(L(g.g)) + '</h3>' : '') +
          (hasText(g.n) ? '<p class="sgroup-n">' + rich(L(g.n)) + '</p>' : '') + '<ul class="srcs">';
        for (var j = 0; j < g.items.length; j++) {
          var it = g.items[j];
          s += '<li class="src"><span class="src-t">' + rich(L(it.t)) + '</span>' +
            (hasText(it.n) ? '<span class="src-n">' + rich(L(it.n)) + '</span>' : '') + '</li>';
        }
        s += '</ul></section>';
      }
      s += '</div>';
    }
    return s + '</section>';
  }

  function renderColophon() {
    return '<footer class="colophon" data-a="colophon">' +
      '<span class="fan" aria-hidden="true"></span>' +
      '<p class="colophon-mark">WWII Chronicle</p>' +
      '<p class="colophon-made">' + esc(t('colMade')) + '</p>' +
      '<span class="rule" aria-hidden="true"></span>' +
      '<ul class="colophon-list">' +
      '<li>' + esc(t('colFilms')) + '</li>' +
      '<li>' + esc(t('colNotes')) + '</li>' +
      (narrVoice() ? '<li>' + esc(fmt(t('colVoice'), { v: narrVoice() })) + '</li>' : '') +
      '<li>' + esc(t('colMaps')) + '</li>' +
      '<li>' + esc(t('colType')) + '</li>' +
      '</ul>' +
      '<p class="colophon-top"><a href="#top">' + esc(t('toTop')) + ' <span aria-hidden="true">↑</span></a></p>' +
      '</footer>';
  }

  /* ------------------------------------------------------------------ rendering: find panel */

  function renderFind() {
    var chips = '';
    var legend = '';
    for (var i = 0; i < TAG_ORDER.length; i++) {
      var k = TAG_ORDER[i];
      chips += '<li><button type="button" class="tagchip" data-tag="' + k + '" aria-pressed="' + (find.tags[k] ? 'true' : 'false') + '">' +
        '<i class="ribbon ribbon--' + k + '" aria-hidden="true"></i><span>' + esc(tagLabel(k)) + '</span></button></li>';
      legend += '<li><i class="ribbon ribbon--' + k + '" aria-hidden="true"></i><span class="lg-l">' + esc(tagLabel(k)) +
        '</span><span class="lg-m">' + esc(tagMedal(k)) + '</span></li>';
    }
    return '<div class="find" id="find" hidden>' +
      '<div class="find-scrim" data-action="find-close"></div>' +
      '<section class="find-panel" role="dialog" aria-modal="true" aria-labelledby="find-title">' +
      '<header class="find-head"><div><p class="kicker">' + esc(t('findKicker')) + '</p>' +
      '<h2 class="find-title" id="find-title">' + esc(t('findTitle')) + '</h2></div>' +
      '<button type="button" class="find-close" data-action="find-close" aria-label="' + esc(t('close')) + '"><span aria-hidden="true">✕</span></button></header>' +
      '<div class="find-body">' +
      '<div class="find-field"><label class="vh" for="find-q">' + esc(t('findLabel')) + '</label>' + ICON_SEARCH +
      '<input id="find-q" class="find-q" type="search" autocomplete="off" spellcheck="false" placeholder="' + esc(t('findPh')) + '"></div>' +
      '<div class="find-filter" role="group" aria-labelledby="find-filter-k"><div class="find-filter-head"><p class="kicker" id="find-filter-k">' + esc(t('findFilter')) + '</p>' +
      '<button type="button" class="find-clear" data-action="find-clear">' + esc(t('findClear')) + '</button></div>' +
      '<ul class="tagchips">' + chips + '</ul></div>' +
      '<details class="find-legend"><summary>' + esc(t('findLegend')) + '</summary><p class="find-legend-x">' + esc(t('findLegendIntro')) + '</p>' +
      '<ul class="legend">' + legend + '</ul></details>' +
      '<p class="find-count" id="find-count" aria-live="polite"></p>' +
      '<ol class="find-results" id="find-results"></ol>' +
      '<button type="button" class="find-more" data-action="find-more" hidden>' + esc(t('findMore')) + '</button>' +
      '</div></section></div>';
  }

  /* ------------------------------------------------------------------ the page */

  function safe(fn, m) {
    try { return fn(m) || ''; } catch (e) { return ''; }
  }

  function renderPage(m) {
    return '<a class="skip" href="#main">' + esc(t('skip')) + '</a>' +
      safe(renderProscenium, m) +
      safe(renderMarquee, m) +
      safe(renderNav, m) +
      '<main id="main" class="main" tabindex="-1">' +
      safe(function (x) { return renderAnnals('prelude', x.prelude, t('preKicker'), t('preTitle'), t('preIntro')); }, m) +
      safe(renderYears, m) +
      safe(function (x) { return renderAnnals('aftermath', x.aftermath, t('aftKicker'), t('aftTitle'), t('aftIntro')); }, m) +
      safe(renderVoices, m) +
      safe(renderCost, m) +
      safe(renderGlossary, m) +
      safe(renderPeople, m) +
      safe(renderSources, m) +
      '</main>' +
      safe(renderColophon, m) +
      safe(renderFind, m);
  }

  function render() {
    if (!appEl) appEl = doc.getElementById('app');
    if (!appEl) {
      if (!doc.body) return;
      appEl = doc.createElement('div');
      appEl.id = 'app';
      doc.body.appendChild(appEl);
    }
    root.lang = lang;
    try { M = buildModel(); } catch (e) { M = emptyModel(); }
    searchIndex = null;
    teardown();
    var html;
    try { html = renderPage(M); } catch (e) { html = ''; }
    appEl.innerHTML = html;
    curMonth = null;
    curSection = null;
    afterRender();
  }

  /* Layout-dependent touches: the nav fades its edges only when it really scrolls,
     and a chart value that would run past its row moves above its bar. */
  function layoutPass() {
    if (!appEl) return;
    var list = appEl.querySelector('.topnav-list');
    if (list) {
      if (list.scrollWidth > list.clientWidth + 2) addClass(list, 'is-scroll'); else removeClass(list, 'is-scroll');
    }
    // On wide screens a month's side column (why it mattered, margin notes) travels with
    // the reader beside the timeline, but only when it fits in the window.
    var wide = false;
    try { wide = !!(window.matchMedia && window.matchMedia(WIDE_QUERY).matches); } catch (e) { wide = false; }
    var room = (window.innerHeight || root.clientHeight || 0) - navBottomStatic() - 48;
    var sides = appEl.querySelectorAll('.ex-side');
    for (var k = 0; k < sides.length; k++) {
      if (wide && sides[k].offsetHeight && sides[k].offsetHeight < room) addClass(sides[k], 'is-sticky');
      else removeClass(sides[k], 'is-sticky');
    }
    var vals = appEl.querySelectorAll('.cost-v');
    for (var i = 0; i < vals.length; i++) {
      var v = vals[i];
      removeClass(v, 'is-flip');
      var row = closest(v, '.cost-row');
      if (row && v.getBoundingClientRect().right > row.getBoundingClientRect().right + 1) addClass(v, 'is-flip');
    }
  }

  var layoutQueued = false;
  function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = true;
    var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
    raf(function () { layoutQueued = false; try { layoutPass(); } catch (e) { /* cosmetic only */ } });
  }

  function afterRender() {
    try { layoutPass(); } catch (e) { /* cosmetic only */ }
    try { setupPosters(); } catch (e) { /* posters are optional */ }
    try { setupSpy(); } catch (e) { /* the scroll spy is optional */ }
    try { syncListen(); } catch (e) { /* narration is optional */ }
    if (find.open) {
      var box = doc.getElementById('find');
      if (box) {
        box.hidden = false;
        addClass(root, 'find-lock');
        setFindExpanded(true);
        var q = doc.getElementById('find-q');
        if (q) q.value = find.q;
        renderResults();
      } else {
        find.open = false;
        removeClass(root, 'find-lock');
      }
    }
  }

  /* ------------------------------------------------------------------ language and reading position */

  function readLang() {
    try {
      var v = window.localStorage.getItem(STORE_KEY);
      if (v === 'en' || v === 'tr') return v;
    } catch (e) { /* storage may be blocked */ }
    var n = '';
    try { n = String(navigator.language || navigator.userLanguage || ''); } catch (e) { n = ''; }
    return /^tr/i.test(n) ? 'tr' : 'en';
  }

  function saveLang(l) {
    try { window.localStorage.setItem(STORE_KEY, l); } catch (e) { /* ignore */ }
  }

  function navBottomStatic() {
    var n = appEl ? appEl.querySelector('.topnav') : null;
    return n ? n.offsetHeight : 0;
  }

  function navBottom() {
    var n = appEl ? appEl.querySelector('.topnav') : null;
    if (!n) return 0;
    var r = n.getBoundingClientRect();
    return r.bottom > 0 ? r.bottom : 0;
  }

  function scrollY() {
    return window.pageYOffset || root.scrollTop || 0;
  }

  function captureAnchor() {
    if (!appEl) return null;
    if (scrollY() < 2) return { atTop: true };
    var line = navBottom() + 8;
    var wide = false;
    try { wide = !!(window.matchMedia && window.matchMedia(WIDE_QUERY).matches); } catch (e) { wide = false; }
    // Walk the top-level blocks and look inside only the month at the reading line.
    var list;
    try { list = appEl.querySelectorAll('.exhibit, [data-a]:not(.exhibit [data-a])'); } catch (e) { list = appEl.querySelectorAll('[data-a]'); }
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (wide && el.getAttribute('data-side')) continue;
      var r = el.getBoundingClientRect();
      if ((!r.height && !r.width) || r.bottom <= line) continue;
      if (!hasClass(el, 'exhibit')) return { id: el.getAttribute('data-a'), top: r.top, h: r.height, line: line };
      var inner = el.querySelectorAll('[data-a]');
      for (var j = 0; j < inner.length; j++) {
        if (wide && inner[j].getAttribute('data-side')) continue;
        var q = inner[j].getBoundingClientRect();
        if ((q.height || q.width) && q.bottom > line) return { id: inner[j].getAttribute('data-a'), top: q.top, h: q.height, line: line };
      }
    }
    return null;
  }

  function withInstantScroll(fn) {
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    try { fn(); } finally { root.style.scrollBehavior = prev; }
  }

  function restoreAnchor(a) {
    if (!a) return;
    withInstantScroll(function () {
      if (a.atTop) { window.scrollTo(0, 0); return; }
      var el = appEl.querySelector('[data-a="' + a.id + '"]');
      if (!el) return;
      var r = el.getBoundingClientRect();
      var frac = a.h > 0 ? (a.line - a.top) / a.h : 0;
      var want = (frac > 0 && frac < 1) ? a.line - frac * r.height : a.top;
      window.scrollBy(0, r.top - want);
    });
  }

  function captureFocus() {
    var el = doc.activeElement;
    if (!el || !appEl || !appEl.contains(el)) return null;
    var fid = el.getAttribute('data-fid');
    if (fid) return { fid: fid };
    if (el.id) return { id: el.id };
    return null;
  }

  function restoreFocus(f) {
    if (!f) return;
    var el = f.fid ? appEl.querySelector('[data-fid="' + f.fid + '"]') : doc.getElementById(f.id);
    if (el) focusEl(el);
  }

  function setLang(l) {
    l = (l === 'tr' || l === 'en') ? l : (String(l || '').toLowerCase().indexOf('tr') === 0 ? 'tr' : 'en');
    saveLang(l);
    if (l === lang && appEl && appEl.firstChild) { root.lang = l; return lang; }
    var anchor = captureAnchor();
    var focus = captureFocus();
    if (focus && focus.fid && /-(en|tr)$/.test(focus.fid)) focus.fid = focus.fid.replace(/-(en|tr)$/, '-' + l);
    lang = l;
    render();
    restoreAnchor(anchor);
    restoreFocus(focus);
    return lang;
  }

  function renderKeep() {
    var anchor = captureAnchor();
    var focus = captureFocus();
    render();
    restoreAnchor(anchor);
    restoreFocus(focus);
  }

  /* ------------------------------------------------------------------ films and posters */

  function playFilm(btn) {
    var key = btn.getAttribute('data-film');
    var C = window.CINEMA;
    var ok = false;
    lastFilm = key;
    if (narr.el && !narr.el.paused) { try { narr.el.pause(); } catch (e) { /* ignore */ } }
    if (C && typeof C.play === 'function') {
      try { ok = C.play(key, { lang: lang, title: btn.getAttribute('data-mname') }); } catch (e) { ok = false; }
    }
    if (ok === false || ok === null) {
      lastFilm = null;
      var box = closest(btn, '.film-under');
      var msg = box ? box.querySelector('.film-msg') : null;
      if (msg) {
        msg.textContent = t('filmFail');
        msg.hidden = false;
        setTimeout(function () { msg.hidden = true; }, 4000);
      }
    }
  }

  function returnFocus() {
    if (!lastFilm || !appEl) return;
    var b = appEl.querySelector('.film-btn[data-film="' + lastFilm + '"]');
    lastFilm = null;
    if (!b) return;
    focusEl(b);
    var r = b.getBoundingClientRect();
    var vh = window.innerHeight || root.clientHeight;
    if (r.top < navBottom() || r.bottom > vh) {
      try { b.scrollIntoView({ block: 'center' }); } catch (e) { b.scrollIntoView(); }
    }
  }

  /* ------------------------------------------------------------------ narration */

  // The narrator's name in the current language, from W.narration.voices.
  function narrVoice() {
    var W = window.WW2;
    var v = isObj(W) && isObj(W.narration) && isObj(W.narration.voices) ? W.narration.voices[lang] : '';
    return str(v);
  }

  function narrSrc(key, l) {
    var W = window.WW2;
    var base = isObj(W) && isObj(W.narration) && str(W.narration.path) ? str(W.narration.path) : 'audio/';
    return base + l + '/' + key + '.mp3';
  }

  function listenBtn() {
    return narr.key && appEl ? appEl.querySelector('.listen-btn[data-listen="' + narr.key + '"]') : null;
  }

  // Bring the playing month's button in line with the player: glyph, pressed state and clock.
  function paintListen() {
    var b = listenBtn();
    var a = narr.el;
    if (!b || !a) return;
    var on = !a.paused && !a.ended;
    var total = (a.duration > 0 && isFinite(a.duration)) ? a.duration : num(b.getAttribute('data-secs'));
    var at = a.ended ? 0 : a.currentTime;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) addClass(b, 'is-on'); else removeClass(b, 'is-on');
    var g = b.querySelector('.listen-g');
    if (g) g.textContent = on ? '❚❚' : '▶';
    var c = b.querySelector('.listen-t');
    if (c) c.textContent = (at > 0.5 ? clock(at) + ' / ' : '') + clock(total);
    b.style.setProperty('--listen-p', total > 0 ? Math.min(1, at / total).toFixed(4) : '0');
  }

  function resetListen(b) {
    if (!b) return;
    b.setAttribute('aria-pressed', 'false');
    removeClass(b, 'is-on');
    var g = b.querySelector('.listen-g');
    if (g) g.textContent = '▶';
    var c = b.querySelector('.listen-t');
    if (c) c.textContent = clock(b.getAttribute('data-secs'));
    b.style.removeProperty('--listen-p');
  }

  function failListen(b) {
    var box = b ? closest(b, '.listen') : null;
    var msg = box ? box.querySelector('.listen-msg') : null;
    resetListen(b);
    narr.key = null;
    if (!msg) return;
    msg.textContent = t('listenFail');
    msg.hidden = false;
    if (narr.timer) clearTimeout(narr.timer);
    narr.timer = setTimeout(function () { narr.timer = 0; msg.hidden = true; }, 4000);
  }

  function makeAudio() {
    var a;
    try { a = new window.Audio(); } catch (e) { return null; }
    a.preload = 'none';
    var paint = function () { paintListen(); };
    a.addEventListener('play', paint, false);
    a.addEventListener('pause', paint, false);
    a.addEventListener('ended', paint, false);
    a.addEventListener('timeupdate', paint, false);
    a.addEventListener('durationchange', paint, false);
    a.addEventListener('error', function () { if (narr.key) failListen(listenBtn()); }, false);
    return a;
  }

  function startAudio(a, b) {
    var p;
    try { p = a.play(); } catch (e) { failListen(b); return; }
    if (p && typeof p.then === 'function') {
      p.then(null, function (err) {
        if (err && err.name === 'AbortError') return;   // another month was chosen meanwhile
        failListen(listenBtn() || b);
      });
    }
  }

  function stopListen() {
    var b = listenBtn();
    if (narr.el) { try { narr.el.pause(); } catch (e) { /* ignore */ } }
    narr.key = null;
    narr.lang = null;
    resetListen(b);
  }

  // One narration plays at a time: the same button pauses and resumes, another month starts afresh.
  function toggleListen(b) {
    var key = b.getAttribute('data-listen');
    var a = narr.el;
    if (a && narr.key === key && narr.lang === lang) {
      if (a.paused || a.ended) startAudio(a, b); else a.pause();
      return;
    }
    stopListen();
    if (!a) a = narr.el = makeAudio();
    if (!a) { failListen(b); return; }
    narr.key = key;
    narr.lang = lang;
    a.src = narrSrc(key, lang);
    startAudio(a, b);
  }

  // After a render: a narration in the other language stops; otherwise its button is repainted.
  function syncListen() {
    if (!narr.key) return;
    if (narr.lang !== lang || !listenBtn()) { stopListen(); return; }
    paintListen();
  }

  function watchLock() {
    wasLocked = hasClass(root, 'cinema-lock');
    if (!window.MutationObserver) return;
    var mo = new MutationObserver(function () {
      var locked = hasClass(root, 'cinema-lock');
      if (wasLocked && !locked) returnFocus();
      wasLocked = locked;
    });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  function teardown() {
    if (posterIO) { try { posterIO.disconnect(); } catch (e) { /* ignore */ } posterIO = null; }
    if (spyIO) { try { spyIO.disconnect(); } catch (e) { /* ignore */ } spyIO = null; }
    posterQueue = [];
  }

  function setupPosters() {
    var list = appEl.querySelectorAll('canvas[data-poster]');
    if (!list.length) return;
    if ('IntersectionObserver' in window) {
      posterIO = new IntersectionObserver(function (entries, obs) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            obs.unobserve(entries[i].target);
            queuePoster(entries[i].target);
          }
        }
      }, { rootMargin: '600px 0px' });
      for (var i = 0; i < list.length; i++) posterIO.observe(list[i]);
    } else {
      for (var j = 0; j < list.length; j++) queuePoster(list[j]);
    }
  }

  function queuePoster(cv) {
    posterQueue.push(cv);
    schedulePosters();
  }

  function schedulePosters() {
    if (posterPending) return;
    posterPending = true;
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(drainPosters, { timeout: 1200 });
    } else {
      setTimeout(function () { drainPosters(null); }, 60);
    }
  }

  function drainPosters(deadline) {
    posterPending = false;
    var start = now();
    while (posterQueue.length) {
      drawPoster(posterQueue.shift());
      if (deadline && typeof deadline.timeRemaining === 'function') {
        if (deadline.timeRemaining() < 6) break;
      } else if (now() - start > 14) {
        break;
      }
    }
    if (posterQueue.length) schedulePosters();
  }

  function drawPoster(cv) {
    if (!cv || !appEl || !appEl.contains(cv)) return;
    var C = window.CINEMA;
    if (!C || typeof C.poster !== 'function') return;
    var box = cv.parentNode;
    var w = box ? box.clientWidth : 0;
    if (!w) return;
    var dpr = Math.min(window.devicePixelRatio || 1, POSTER_DPR);
    var pw = Math.max(320, Math.min(POSTER_MAX_W, Math.round(w * dpr)));
    cv.width = pw;
    cv.height = Math.round(pw / 2.35);
    var ok = false;
    try { ok = C.poster(cv.getAttribute('data-poster'), cv, { lang: lang }); } catch (e) { ok = false; }
    if (ok !== false && ok !== null) addClass(box, 'is-drawn');
  }

  /* ------------------------------------------------------------------ scroll spy (marquee and nav) */

  function setupSpy() {
    if (!('IntersectionObserver' in window)) return;
    spyIO = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) continue;
        var el = entries[i].target;
        var key = el.getAttribute('data-month');
        if (key) setCurrentMonth(key);
        var sec = el.getAttribute('data-spy');
        if (sec) setCurrentSection(sec);
      }
    }, { rootMargin: '-38% 0px -58% 0px', threshold: 0 });
    var list = appEl.querySelectorAll('.exhibit, [data-spy]');
    for (var i = 0; i < list.length; i++) spyIO.observe(list[i]);
  }

  function setCurrentMonth(key) {
    if (key === curMonth) return;
    curMonth = key;
    var old = appEl.querySelector('.mq.is-current');
    if (old) { removeClass(old, 'is-current'); old.removeAttribute('aria-current'); }
    var tile = appEl.querySelector('.mq[data-mq="' + key + '"]');
    if (!tile) return;
    addClass(tile, 'is-current');
    tile.setAttribute('aria-current', 'true');
    var track = closest(tile, '.marquee-board');
    if (track) {
      var r = track.getBoundingClientRect();
      if (r.bottom < 0 || r.top > (window.innerHeight || 0)) {
        track.scrollLeft = Math.max(0, tile.offsetLeft - track.clientWidth / 2 + tile.offsetWidth / 2);
      }
    }
  }

  function setCurrentSection(id) {
    if (id === curSection) return;
    curSection = id;
    var old = appEl.querySelector('.topnav-list a.is-current');
    if (old) { removeClass(old, 'is-current'); old.removeAttribute('aria-current'); }
    var a = appEl.querySelector('.topnav-list a[data-nav="' + id + '"]');
    if (!a) return;
    addClass(a, 'is-current');
    a.setAttribute('aria-current', 'location');
    var list = closest(a, '.topnav-list');
    if (list && list.scrollWidth > list.clientWidth + 2) {
      var left = a.offsetLeft - list.clientWidth / 2 + a.offsetWidth / 2;
      try { list.scrollTo({ left: left, behavior: reduceMotion ? 'auto' : 'smooth' }); } catch (e) { list.scrollLeft = left; }
    }
  }

  /* ------------------------------------------------------------------ find */

  function buildIndex() {
    var list = [];
    function add(id, date, h, x, tags) {
      var hs = plain(L(h));
      var xs = plain(L(x));
      list.push({ id: id, date: date, h: hs, x: xs, tags: tags, f: fold(date + '\n' + hs + '\n' + xs) });
    }
    var i;
    for (i = 0; i < M.prelude.length; i++) add(M.prelude[i].id, tlDate(M.prelude[i]), M.prelude[i].h, M.prelude[i].x, M.prelude[i].tags);
    for (i = 0; i < M.months.length; i++) {
      var mo = M.months[i];
      for (var j = 0; j < mo.events.length; j++) {
        var ev = mo.events[j];
        add('ev-' + mo.key + '-' + (ev.i + 1), evDate(ev, mo.m, mo.y), ev.h, ev.x, ev.tags);
      }
    }
    for (i = 0; i < M.aftermath.length; i++) add(M.aftermath[i].id, tlDate(M.aftermath[i]), M.aftermath[i].h, M.aftermath[i].x, M.aftermath[i].tags);
    return list;
  }

  function terms(q) {
    var f = fold(q).split(/[\s"'.,;:!?()]+/);
    var out = [];
    for (var i = 0; i < f.length; i++) if (f[i]) out.push(f[i]);
    return out;
  }

  function search() {
    if (!searchIndex) searchIndex = buildIndex();
    var ts = terms(find.q);
    var tagKeys = [];
    for (var k in find.tags) if (hasOwn.call(find.tags, k) && find.tags[k]) tagKeys.push(k);
    if (!ts.length && !tagKeys.length) return null;
    var out = [];
    for (var i = 0; i < searchIndex.length; i++) {
      var e = searchIndex[i];
      if (tagKeys.length) {
        var hit = false;
        for (var j = 0; j < tagKeys.length; j++) if (e.tags.indexOf(tagKeys[j]) >= 0) { hit = true; break; }
        if (!hit) continue;
      }
      var ok = true;
      for (var n = 0; n < ts.length; n++) if (e.f.indexOf(ts[n]) < 0) { ok = false; break; }
      if (ok) out.push(e);
    }
    return { list: out, terms: ts };
  }

  function marked(s, ts, maxLen) {
    var fm = foldMap(s);
    var ranges = [];
    for (var i = 0; i < ts.length; i++) {
      var from = 0;
      var idx;
      while (ts[i] && (idx = fm.f.indexOf(ts[i], from)) >= 0) {
        ranges.push([fm.map[idx], fm.map[idx + ts[i].length - 1] + 1]);
        from = idx + ts[i].length;
      }
    }
    ranges.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var merged = [];
    for (var r = 0; r < ranges.length; r++) {
      var last = merged[merged.length - 1];
      if (last && ranges[r][0] <= last[1]) last[1] = Math.max(last[1], ranges[r][1]);
      else merged.push([ranges[r][0], ranges[r][1]]);
    }
    var start = 0;
    var end = s.length;
    if (maxLen && s.length > maxLen) {
      var first = merged.length ? merged[0][0] : 0;
      start = Math.max(0, first - Math.round(maxLen * 0.3));
      if (start > 0) { var sp = s.indexOf(' ', start); if (sp >= 0 && sp < first) start = sp + 1; }
      end = Math.min(s.length, start + maxLen);
      if (end < s.length) { var sp2 = s.lastIndexOf(' ', end); if (sp2 > start + maxLen * 0.6) end = sp2; }
    }
    var out = start > 0 ? '… ' : '';
    var pos = start;
    for (var q = 0; q < merged.length; q++) {
      var a = Math.max(merged[q][0], start);
      var b = Math.min(merged[q][1], end);
      if (b <= a) continue;
      out += esc(s.slice(pos, a)) + '<mark>' + esc(s.slice(a, b)) + '</mark>';
      pos = b;
    }
    out += esc(s.slice(pos, end)) + (end < s.length ? ' …' : '');
    return out;
  }

  function renderResults() {
    var list = doc.getElementById('find-results');
    var count = doc.getElementById('find-count');
    var more = appEl ? appEl.querySelector('.find-more') : null;
    if (!list || !count) return;
    var res = search();
    if (!res) {
      list.innerHTML = '';
      count.textContent = searchIndex && searchIndex.length ? t('findHint') : t('findEmpty');
      if (more) more.hidden = true;
      return;
    }
    count.textContent = res.list.length ? countLabel(res.list.length, 'oneEvent', 'nEvents') : t('findNone');
    var n = Math.min(res.list.length, find.limit);
    var s = '';
    for (var i = 0; i < n; i++) {
      var e = res.list[i];
      s += '<li class="fr"><a class="fr-a" href="#' + e.id + '" data-jump="' + e.id + '">' +
        '<span class="fr-d">' + marked(e.date, res.terms) + '</span>' +
        '<span class="fr-h">' + marked(e.h, res.terms) + '</span>' +
        (e.x ? '<span class="fr-x">' + marked(e.x, res.terms, 170) + '</span>' : '') +
        (e.tags.length ? '<span class="fr-r" aria-hidden="true">' + e.tags.map(function (k) {
          return '<i class="ribbon ribbon--' + k + '" title="' + esc(tagLabel(k)) + '"></i>';
        }).join('') + '</span>' : '') +
        '</a></li>';
    }
    list.innerHTML = s;
    if (more) more.hidden = res.list.length <= n;
  }

  function setFindExpanded(v) {
    var b = appEl ? appEl.querySelector('.find-btn') : null;
    if (b) b.setAttribute('aria-expanded', v ? 'true' : 'false');
  }

  function openFind(trigger) {
    var box = doc.getElementById('find');
    if (!box) return;
    find.open = true;
    find.fid = trigger && trigger.getAttribute ? trigger.getAttribute('data-fid') : null;
    box.hidden = false;
    addClass(root, 'find-lock');
    setFindExpanded(true);
    var q = doc.getElementById('find-q');
    if (q) { q.value = find.q; focusEl(q); }
    renderResults();
  }

  function closeFind(keepFocus) {
    var box = doc.getElementById('find');
    if (box) box.hidden = true;
    find.open = false;
    removeClass(root, 'find-lock');
    setFindExpanded(false);
    if (!keepFocus) {
      var b = find.fid ? appEl.querySelector('[data-fid="' + find.fid + '"]') : null;
      focusEl(b || appEl.querySelector('.find-btn'));
    }
  }

  function toggleTag(k) {
    if (!hasOwn.call(TAGS, k)) return;
    if (find.tags[k]) delete find.tags[k]; else find.tags[k] = 1;
    var chips = appEl.querySelectorAll('.tagchip[data-tag="' + k + '"]');
    for (var i = 0; i < chips.length; i++) chips[i].setAttribute('aria-pressed', find.tags[k] ? 'true' : 'false');
    find.limit = 40;
    renderResults();
  }

  function clearFind() {
    find.tags = {};
    find.q = '';
    find.limit = 40;
    var chips = appEl.querySelectorAll('.tagchip');
    for (var i = 0; i < chips.length; i++) chips[i].setAttribute('aria-pressed', 'false');
    var q = doc.getElementById('find-q');
    if (q) { q.value = ''; focusEl(q); }
    renderResults();
  }

  function trapFocus(e) {
    var panel = appEl.querySelector('.find-panel');
    if (!panel) return;
    var all = panel.querySelectorAll('a[href], button, input, summary, [tabindex]:not([tabindex="-1"])');
    var list = [];
    for (var i = 0; i < all.length; i++) {
      if (!all[i].disabled && (all[i].offsetWidth || all[i].offsetHeight)) list.push(all[i]);
    }
    if (!list.length) return;
    var first = list[0];
    var last = list[list.length - 1];
    var a = doc.activeElement;
    if (e.shiftKey && (a === first || !panel.contains(a))) { e.preventDefault(); focusEl(last); }
    else if (!e.shiftKey && (a === last || !panel.contains(a))) { e.preventDefault(); focusEl(first); }
  }

  /* ------------------------------------------------------------------ navigation */

  /* Near targets glide; far ones cut straight there (like a jump cut), then realign once
     in case late layout (fonts, posters) nudged them. */
  function scrollToEl(el, instant) {
    if (!el) return;
    var vh = window.innerHeight || root.clientHeight || 800;
    if (instant || reduceMotion || Math.abs(el.getBoundingClientRect().top) > vh * 1.5) {
      withInstantScroll(function () { el.scrollIntoView(true); });
      var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
      var y = el.getBoundingClientRect().top;
      raf(function () {
        raf(function () {
          if (!appEl || !appEl.contains(el)) return;
          if (Math.abs(el.getBoundingClientRect().top - y) > 1) withInstantScroll(function () { el.scrollIntoView(true); });
        });
      });
      return;
    }
    try { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(true); }
  }

  function jumpTo(id, keepFind) {
    if (find.open && !keepFind) closeFind(true);
    var el = doc.getElementById(id);
    if (!el) return;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    scrollToEl(el);
    focusEl(el);
    if (el.classList && el.classList.contains('ev')) {
      addClass(el, 'is-found');
      setTimeout(function () { removeClass(el, 'is-found'); }, 2600);
    }
    try { if (window.history && history.replaceState) history.replaceState(null, '', '#' + id); } catch (e) { /* ignore */ }
  }

  function jumpToHash() {
    var h = '';
    try { h = decodeURIComponent(String(window.location.hash || '').replace(/^#/, '')); } catch (e) { h = ''; }
    if (!h) return;
    var el = doc.getElementById(h);
    if (el) scrollToEl(el, true);
  }

  /* ------------------------------------------------------------------ chart tooltip */

  function showTip(row) {
    var tip = doc.getElementById('cost-tip');
    if (!tip || !M) return;
    var idx = +row.getAttribute('data-stat');
    var R = null;
    for (var i = 0; i < M.stats.length; i++) if (M.stats[i].i === idx) { R = M.stats[i]; break; }
    if (!R) return;
    while (tip.firstChild) tip.removeChild(tip.firstChild);
    function line(cls, text) {
      var p = doc.createElement('p');
      p.className = cls;
      p.appendChild(doc.createTextNode(text));
      tip.appendChild(p);
    }
    var f = function (v) { return R.pct ? tickLabel(v, false, true) : groupInt(v); };
    line('tip-v', R.lo === R.hi ? f(R.lo) : f(R.lo) + ' – ' + f(R.hi));
    line('tip-k', plain(L(R.k)));
    if (R.lo !== R.hi) line('tip-r', t('tipLo') + ' ' + f(R.lo) + ' · ' + t('tipHi') + ' ' + f(R.hi));
    if (hasText(R.note)) line('tip-n', plain(L(R.note)));
    tip.hidden = false;
    var fig = closest(row, '.cost-fig');
    var track = row.querySelector('.cost-track');
    if (!fig || !track) return;
    var fr = fig.getBoundingClientRect();
    var rr = row.getBoundingClientRect();
    var tr = track.getBoundingClientRect();
    var bar = row.querySelector('.cost-range') || row.querySelector('.cost-tick') || row.querySelector('.cost-lead');
    var br = bar ? bar.getBoundingClientRect() : tr;
    var x = Math.min(br.right - fr.left + 12, fr.width - tip.offsetWidth - 4);
    x = Math.max(4, x);
    var y = rr.bottom - fr.top + 6;
    if (rr.bottom + tip.offsetHeight + 12 > (window.innerHeight || 0)) y = rr.top - fr.top - tip.offsetHeight - 6;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  function hideTip() {
    var tip = doc.getElementById('cost-tip');
    if (tip) tip.hidden = true;
  }

  /* ------------------------------------------------------------------ events */

  function isTyping(el) {
    if (!el) return false;
    var tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }

  function onClick(e) {
    var el = e.target;
    if (!appEl || !el || !appEl.contains(el)) return;
    var b;
    if ((b = closest(el, '[data-lang]'))) { e.preventDefault(); setLang(b.getAttribute('data-lang')); return; }
    if ((b = closest(el, '[data-listen]'))) { e.preventDefault(); toggleListen(b); return; }
    if ((b = closest(el, '[data-film]'))) { e.preventDefault(); playFilm(b); return; }
    if ((b = closest(el, '[data-screen]'))) {
      var fb = appEl.querySelector('.film-btn[data-film="' + b.getAttribute('data-screen') + '"]');
      if (fb) { focusEl(fb); playFilm(fb); }
      return;
    }
    if ((b = closest(el, '[data-tag]'))) { e.preventDefault(); toggleTag(b.getAttribute('data-tag')); return; }
    if ((b = closest(el, '[data-jump]'))) { e.preventDefault(); jumpTo(b.getAttribute('data-jump')); return; }
    if ((b = closest(el, '[data-action]'))) {
      var act = b.getAttribute('data-action');
      if (act === 'find') { e.preventDefault(); if (find.open) closeFind(); else openFind(b); }
      else if (act === 'find-close') { e.preventDefault(); closeFind(); }
      else if (act === 'find-clear') { e.preventDefault(); clearFind(); }
      else if (act === 'find-more') { e.preventDefault(); find.limit += 60; renderResults(); }
      return;
    }
    if ((b = closest(el, 'a[href^="#"]'))) {
      var id = b.getAttribute('href').slice(1);
      var target = id ? doc.getElementById(id) : null;
      if (!target) return;
      e.preventDefault();
      if (id === 'main' || id === 'top') {
        scrollToEl(target);
        if (id === 'main') focusEl(target);
      } else {
        scrollToEl(target);
      }
      try { if (window.history && history.replaceState) history.replaceState(null, '', '#' + id); } catch (err) { /* ignore */ }
    }
  }

  function onKey(e) {
    var k = e.key;
    if (hasClass(root, 'cinema-lock')) return;          // the player owns the keyboard
    if (find.open) {
      if (k === 'Escape' || k === 'Esc') { e.preventDefault(); closeFind(); return; }
      if (k === 'Tab') trapFocus(e);
      return;
    }
    if (k === '/' && !isTyping(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      openFind(appEl ? appEl.querySelector('.find-btn') : null);
    }
  }

  function onInput(e) {
    var el = e.target;
    if (!el || el.id !== 'find-q') return;
    find.q = el.value || '';
    find.limit = 40;
    if (find.timer) clearTimeout(find.timer);
    find.timer = setTimeout(function () { find.timer = 0; renderResults(); }, 80);
  }

  function onOver(e) {
    var row = closest(e.target, '.cost-row');
    if (row) showTip(row);
  }
  function onOut(e) {
    var row = closest(e.target, '.cost-row');
    if (!row) return;
    var to = e.relatedTarget;
    if (to && row.contains(to)) return;
    hideTip();
  }
  function onFocusIn(e) {
    var row = e.target && hasClass(e.target, 'cost-row') ? e.target : null;
    if (row) showTip(row);
  }
  function onFocusOut(e) {
    if (e.target && hasClass(e.target, 'cost-row')) hideTip();
  }

  function bind() {
    doc.addEventListener('click', onClick, false);
    doc.addEventListener('keydown', onKey, false);
    doc.addEventListener('input', onInput, false);
    doc.addEventListener('mouseover', onOver, false);
    doc.addEventListener('mouseout', onOut, false);
    doc.addEventListener('focusin', onFocusIn, false);
    doc.addEventListener('focusout', onFocusOut, false);
    window.addEventListener('resize', queueLayout, false);
    if (doc.fonts && doc.fonts.ready && typeof doc.fonts.ready.then === 'function') {
      doc.fonts.ready.then(queueLayout, function () { /* ignore */ });
    }
    try {
      var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq) {
        reduceMotion = !!mq.matches;
        var onChange = function () { reduceMotion = !!mq.matches; };
        if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
      }
    } catch (e) { reduceMotion = false; }
  }

  /* ------------------------------------------------------------------ boot */

  var booted = false;
  function boot() {
    if (booted) return;
    appEl = doc.getElementById('app');
    if (!appEl && !doc.body) return;
    booted = true;
    lang = readLang();
    bind();
    watchLock();
    render();
    jumpToHash();
  }

  window.WW2APP = {
    lang: function () { return lang; },
    setLang: function (l) { if (!booted) { lang = (l === 'tr') ? 'tr' : 'en'; saveLang(lang); return lang; } return setLang(l); },
    render: function () { if (!booted) { boot(); return; } renderKeep(); }
  };

  if (doc.getElementById('app')) boot();
  else if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
