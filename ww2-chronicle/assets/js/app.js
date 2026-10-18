/* WW2 Chronicle — site application: routing, EN/TR language, views. No framework. */
(function () {
  'use strict';

  // ------------------------------------------------------------------ strings
  const T = {
    en: {
      brand: 'The Second World War',
      years: '1939–1945',
      navChronicle: 'Chronicle',
      navTurkey: 'Turkey in the War',
      navSources: 'Sources & Method',
      heroEyebrow: 'A chronicle in seventy-five chapters',
      heroTitle: 'The Second World War',
      heroDates: '1 September 1939 — 2 September 1945',
      heroLead: 'Month by month, from the invasion of Poland to the surrender in Tokyo Bay: what happened on every front, why it mattered, what the people who lived it said, and how historians read it today. Every chapter has its own short film.',
      watchPrologue: 'Watch the prologue',
      begin: 'Begin the chronicle',
      introTitle: 'How to read this chronicle',
      intro: [
        'Each month is a chapter. Open it for the full story, told front by front: Europe, the Soviet Union, the Mediterranean and Africa, the Atlantic, Asia and the Pacific, the Holocaust, diplomacy and the home fronts.',
        'Every chapter also looks at Turkey — neutral for most of the war, but never out of it — and gathers the views of historians, including İlber Ortaylı where his statements could be traced.',
        'Beneath each month you will find a play button. The films are dramatisations drawn in a dark graphic style; the words the characters speak come from speeches, broadcasts, documents and memoirs, and every line is sourced beneath the film.',
      ],
      asideTitle: 'In this edition',
      play: 'Play the film',
      read: 'Read the chapter',
      prologue: 'Prologue',
      epilogue: 'Epilogue',
      prologueSub: 'The road to war, 1919–1939',
      epilogueSub: 'After the war',
      monthsInYear: (n) => `${n} chapters`,
      keyDates: 'Key dates',
      inNumbers: 'In numbers',
      voices: 'Voices of the month',
      historians: 'What historians say',
      whyItMatters: 'Why it matters',
      turkeyThisMonth: 'Turkey',
      sources: 'Sources for this chapter',
      dialogue: 'Film dialogue and its sources',
      dialogueNote: 'Lines marked QUOTE are documented words; REPORTED lines come from a witness or memoir; DOCUMENT lines are quoted from texts; NARRATION is the chronicle’s own voice.',
      prev: 'Previous',
      next: 'Next',
      film: 'Film',
      minutes: (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`,
      loading: 'Loading…',
      notFound: 'This chapter is still being written.',
      kind: { quote: 'quote', reported: 'reported', document: 'document', narration: 'narration' },
      noUrl: 'print',
      turkeyTitle: 'Turkey in the Second World War',
      ortayli: 'İlber Ortaylı',
      sengor: 'Celal Şengör',
      otherHistorians: 'Other historians',
      debates: 'Open questions',
      timeline: 'Timeline',
      sourcesTitle: 'Sources & Method',
      search: 'Search authors, titles, notes…',
      allTypes: 'All types',
      allTopics: 'All topics',
      showMore: 'Show more',
      shown: (a, b) => `Showing ${a} of ${b}`,
      footer: 'A bilingual chronicle of the Second World War. Films are dramatisations based on the historical record.',
      themeNote: '',
      navPeople: 'Characters',
      peopleTitle: 'Characters of the War',
      peopleDek: 'The leaders, commanders and figures who made the Second World War — and Lenin, whose revolution built the state that Stalin led into it. Each profile tells the life, the war month by month, their own documented words, the controversies and what historians argue.',
      featured: 'Five who shaped the century',
      camps: { allies: 'The Allies', axis: 'The Axis and its collaborators', neutral: 'The neutrals', prewar: 'Before the war' },
      portraitNote: 'The portraits are engravings made from the 3D models of the chronicle’s films: likenesses, not photographs.',
      portraitAlt: (n) => `Engraved portrait of ${n}`,
      allPeople: 'All characters',
      pLife: 'Life',
      pWar: 'The war, month by month',
      pWords: 'In their own words',
      pDebates: 'Controversies',
      pLegacy: 'Legacy',
      pDyk: 'Did you know?',
      pSources: 'Sources',
      pFacts: 'Key facts',
      pFilms: 'In the films',
      pChapters: 'In the chronicle',
      pBorn: 'Born',
      pDied: 'Died',
      pInFilms: (n, m) => `Appears in ${n} ${n === 1 ? 'scene' : 'scenes'} of ${m} ${m === 1 ? 'film' : 'films'}`,
      pNotInFilms: 'Does not appear on screen in the films',
      pMentions: (n) => `Named in ${n} ${n === 1 ? 'chapter' : 'chapters'}`,
      pPlayFirst: 'Play the first appearance',
      pPlayScene: 'Play from this scene',
      pSpeaks: (n) => `${n} ${n === 1 ? 'line' : 'lines'}`,
      pChecked: 'checked online',
      pOriginal: 'Original',
      peopleInChapter: 'Characters in this chapter',
      peopleTeaser: 'The people of the war',
      peopleTeaserLead: 'Hitler, Churchill, Roosevelt, Stalin, Lenin and twenty more: their lives, their words and their part in each month of the war.',
      listen: 'Listen to this month',
      listenPause: 'Pause',
      listenResume: 'Resume',
      listenLoading: 'Loading…',
      listenBy: (v) => `A spoken summary of the month, read by ${v} (ElevenLabs voice)`,
      listenText: 'Read along',
      listenWhy: 'Why it mattered',
      listenFail: 'The narration could not be played in this browser.',
      listenSeek: 'Narration position',
      listenNotes: 'Corrections to the recording',
      listenNoted: (n) => ` · ${n} ${n === 1 ? 'correction' : 'corrections'}`,
    },
    tr: {
      brand: 'İkinci Dünya Savaşı',
      years: '1939–1945',
      navChronicle: 'Kronik',
      navTurkey: 'Savaşta Türkiye',
      navSources: 'Kaynaklar ve Yöntem',
      heroEyebrow: 'Yetmiş beş bölümlük bir kronik',
      heroTitle: 'İkinci Dünya Savaşı',
      heroDates: '1 Eylül 1939 — 2 Eylül 1945',
      heroLead: 'Polonya’nın işgalinden Tokyo Körfezi’ndeki teslimiyete kadar, ay ay: her cephede ne oldu, neden önemliydi, o günleri yaşayanlar ne dedi ve tarihçiler bugün nasıl yorumluyor. Her bölümün kendi kısa filmi var.',
      watchPrologue: 'Girişi izle',
      begin: 'Kroniğe başla',
      introTitle: 'Bu kronik nasıl okunur',
      intro: [
        'Her ay bir bölümdür. Bölümü açtığınızda olayları cephe cephe anlatan ayrıntılı metni bulursunuz: Avrupa, Sovyetler Birliği, Akdeniz ve Afrika, Atlantik, Asya ve Pasifik, Holokost, diplomasi ve iç cepheler.',
        'Her bölüm Türkiye’ye de ayrıca bakar — savaşın büyük kısmında tarafsız kalan ama hiçbir zaman savaşın dışında olmayan Türkiye’ye — ve tarihçilerin görüşlerini, izi sürülebildiği ölçüde İlber Ortaylı’nınkiler de dahil, bir araya getirir.',
        'Her ayın altında bir oynat düğmesi var. Filmler karanlık bir grafik üslupla çizilmiş dramatizasyonlardır; karakterlerin söylediği sözler konuşmalardan, radyo yayınlarından, belgelerden ve anılardan alınmıştır ve her cümlenin kaynağı filmin altında verilir.',
      ],
      asideTitle: 'Bu baskıda',
      play: 'Filmi oynat',
      read: 'Bölümü oku',
      prologue: 'Giriş',
      epilogue: 'Sonsöz',
      prologueSub: 'Savaşa giden yol, 1919–1939',
      epilogueSub: 'Savaştan sonra',
      monthsInYear: (n) => `${n} bölüm`,
      keyDates: 'Önemli tarihler',
      inNumbers: 'Rakamlarla',
      voices: 'Ayın sözleri',
      historians: 'Tarihçiler ne diyor',
      whyItMatters: 'Neden önemli',
      turkeyThisMonth: 'Türkiye',
      sources: 'Bu bölümün kaynakları',
      dialogue: 'Film diyalogları ve kaynakları',
      dialogueNote: 'ALINTI olarak işaretlenen satırlar belgelenmiş sözlerdir; AKTARILAN satırlar bir tanık ya da anı kaynağından gelir; BELGE satırları metinlerden alıntıdır; ANLATIM ise kroniğin kendi sesidir.',
      prev: 'Önceki',
      next: 'Sonraki',
      film: 'Film',
      minutes: (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`,
      loading: 'Yükleniyor…',
      notFound: 'Bu bölüm henüz yazılıyor.',
      kind: { quote: 'alıntı', reported: 'aktarılan', document: 'belge', narration: 'anlatım' },
      noUrl: 'basılı',
      turkeyTitle: 'İkinci Dünya Savaşı’nda Türkiye',
      ortayli: 'İlber Ortaylı',
      sengor: 'Celal Şengör',
      otherHistorians: 'Diğer tarihçiler',
      debates: 'Tartışmalı sorular',
      timeline: 'Kronoloji',
      sourcesTitle: 'Kaynaklar ve Yöntem',
      search: 'Yazar, başlık, not ara…',
      allTypes: 'Tüm türler',
      allTopics: 'Tüm konular',
      showMore: 'Daha fazla göster',
      shown: (a, b) => `${b} kaynaktan ${a} tanesi gösteriliyor`,
      footer: 'İkinci Dünya Savaşı’nın iki dilli kroniği. Filmler, tarihî kayıtlara dayanan dramatizasyonlardır.',
      themeNote: '',
      navPeople: 'Şahsiyetler',
      peopleTitle: 'Savaşın Şahsiyetleri',
      peopleDek: 'İkinci Dünya Savaşı’nı yapan liderler, komutanlar ve figürler — ve devrimiyle Stalin’in savaşa soktuğu devleti kuran Lenin. Her profil hayatı, ay ay savaşı, belgelenmiş kendi sözlerini, tartışmaları ve tarihçilerin görüşlerini anlatır.',
      featured: 'Yüzyılı biçimlendiren beş kişi',
      camps: { allies: 'Müttefikler', axis: 'Mihver ve işbirlikçileri', neutral: 'Tarafsızlar', prewar: 'Savaştan önce' },
      portraitNote: 'Portreler, kroniğin filmlerindeki 3B modellerden yapılmış gravürlerdir: fotoğraf değil, benzetmedir.',
      portraitAlt: (n) => `${n} gravür portresi`,
      allPeople: 'Tüm şahsiyetler',
      pLife: 'Hayatı',
      pWar: 'Ay ay savaş',
      pWords: 'Kendi sözleriyle',
      pDebates: 'Tartışmalar',
      pLegacy: 'Miras',
      pDyk: 'Biliyor muydunuz?',
      pSources: 'Kaynaklar',
      pFacts: 'Temel bilgiler',
      pFilms: 'Filmlerde',
      pChapters: 'Kronikte',
      pBorn: 'Doğum',
      pDied: 'Ölüm',
      pInFilms: (n, m) => `${m} filmde, ${n} sahnede görünüyor`,
      pNotInFilms: 'Filmlerde ekranda görünmüyor',
      pMentions: (n) => `${n} bölümde adı geçiyor`,
      pPlayFirst: 'İlk göründüğü sahneyi oynat',
      pPlayScene: 'Bu sahneden oynat',
      pSpeaks: (n) => `${n} satır`,
      pChecked: 'çevrimiçi doğrulandı',
      pOriginal: 'Aslı',
      peopleInChapter: 'Bu bölümdeki şahsiyetler',
      peopleTeaser: 'Savaşın insanları',
      peopleTeaserLead: 'Hitler, Churchill, Roosevelt, Stalin, Lenin ve yirmi kişi daha: hayatları, sözleri ve savaşın her ayındaki rolleri.',
      listen: 'Bu ayı dinle',
      listenPause: 'Duraklat',
      listenResume: 'Sürdür',
      listenLoading: 'Yükleniyor…',
      listenBy: (v) => `Ayın sesli özeti; seslendiren: ${v} (ElevenLabs sesi)`,
      listenText: 'Okunan metin',
      listenWhy: 'Neden önemliydi',
      listenFail: 'Anlatım bu tarayıcıda oynatılamadı.',
      listenSeek: 'Anlatımın konumu',
      listenNotes: 'Kayıttaki düzeltmeler',
      listenNoted: (n) => ` · ${n} düzeltme`,
    },
  };
  const MONTHS = {
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  };
  const THEATERS = {
    'europe-west': ['Western Europe', 'Batı Avrupa'], 'europe-east': ['Eastern Front', 'Doğu Cephesi'], 'europe-north': ['Northern Europe', 'Kuzey Avrupa'],
    balkans: ['Balkans', 'Balkanlar'], mediterranean: ['Mediterranean', 'Akdeniz'], africa: ['Africa', 'Afrika'], 'middle-east': ['Middle East', 'Orta Doğu'],
    atlantic: ['Atlantic', 'Atlantik'], 'air-war': ['Air war', 'Hava savaşı'], pacific: ['Pacific', 'Pasifik'], china: ['China', 'Çin'],
    'southeast-asia': ['Southeast Asia', 'Güneydoğu Asya'], diplomacy: ['Diplomacy', 'Diplomasi'], 'home-front': ['Home fronts', 'İç cepheler'],
    holocaust: ['The Holocaust', 'Holokost'], resistance: ['Resistance', 'Direniş'], 'science-tech': ['Science & technology', 'Bilim ve teknoloji'], turkey: ['Turkey', 'Türkiye'],
    people: ['Characters', 'Şahsiyetler'],
  };
  const TYPES = { book: ['Books', 'Kitaplar'], memoir: ['Memoirs & diaries', 'Anılar ve günlükler'], document: ['Documents', 'Belgeler'], article: ['Articles', 'Makaleler'], speech: ['Speeches', 'Konuşmalar'], web: ['Web references', 'Web kaynakları'], archive: ['Archives', 'Arşivler'], video: ['Film & video', 'Film ve video'] };

  // ------------------------------------------------------------------ state
  const App = (window.App = {
    lang: 'en',
    data: {},
    listeners: [],
    base: document.documentElement.getAttribute('data-base') || '',
  });
  try {
    const saved = localStorage.getItem('ww2lang');
    if (saved === 'tr' || saved === 'en') App.lang = saved;
    else if ((navigator.language || '').toLowerCase().startsWith('tr')) App.lang = 'tr';
  } catch (e) {
    /* storage unavailable */
  }
  const t = (k) => T[App.lang][k];
  App.t = t;
  App.monthName = (m, lang) => MONTHS[lang || App.lang][m - 1];
  App.chapterLabel = function (ch, lang) {
    lang = lang || App.lang;
    if (!ch) return '';
    if (ch.kind === 'prologue') return T[lang].prologue;
    if (ch.kind === 'epilogue') return T[lang].epilogue;
    return `${MONTHS[lang][ch.month - 1]} ${ch.year}`;
  };
  App.setLang = function (lang) {
    if (lang === App.lang) return;
    App.lang = lang;
    try {
      localStorage.setItem('ww2lang', lang);
    } catch (e) {
      /* ignore */
    }
    document.documentElement.lang = lang;
    renderChrome();
    route();
    App.listeners.forEach((fn) => fn(lang));
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  App.esc = esc;
  const cache = {};
  App.json = function (path) {
    if (!cache[path]) {
      cache[path] = fetch(App.base + path).then((r) => {
        if (!r.ok) throw new Error(r.status + ' ' + path);
        return r.json();
      });
      cache[path].catch(() => delete cache[path]);
    }
    return cache[path];
  };

  // ------------------------------------------------------------------ chrome
  const $ = (sel, el) => (el || document).querySelector(sel);
  function renderChrome() {
    const L = App.lang;
    $('#brand-mark').textContent = t('brand');
    $('#brand-yrs').textContent = t('years');
    const nav = $('#nav');
    nav.innerHTML = `<a href="#home" data-r="home">${t('navChronicle')}</a><a href="#people" data-r="people">${t('navPeople')}</a><a href="#turkey" data-r="turkey">${t('navTurkey')}</a><a href="#sources" data-r="sources">${t('navSources')}</a>`;
    document.querySelectorAll('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === L)));
    $('#foot-text').textContent = t('footer');
    const fs = $('#foot-src');
    if (fs) fs.textContent = t('navSources');
    document.title = t('brand') + ' · ' + t('years');
  }
  function markNav(r) {
    document.querySelectorAll('#nav a').forEach((a) => {
      if (a.dataset.r === r) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  // ------------------------------------------------------------------ router
  const view = () => $('#view');
  async function route() {
    const h = (location.hash || '#home').slice(1);
    let r = 'home';
    try {
      if (h === 'home' || h === '') {
        r = 'home';
        await viewHome();
      } else if (/^m\d{4}-\d{2}$/.test(h)) {
        r = 'chapter';
        await viewChapter(h.slice(1));
      } else if (h === 'prologue' || h === 'epilogue') {
        r = 'chapter';
        await viewChapter(h);
      } else if (h === 'people') {
        r = 'people';
        await viewPeople();
      } else if (/^p-[a-z_]+$/.test(h)) {
        r = 'people';
        await viewPerson(h.slice(2));
      } else if (h === 'turkey') {
        r = 'turkey';
        await viewTurkey();
      } else if (h === 'sources') {
        r = 'sources';
        await viewSources();
      } else if (/^y\d{4}$/.test(h)) {
        r = 'home';
        await viewHome();
        const el = document.getElementById(h);
        if (el) el.scrollIntoView();
        syncListen();
        return markNav(r);
      } else {
        await viewHome();
      }
    } catch (e) {
      console.error(e);
      view().innerHTML = `<div class="wrap loading">${esc(t('notFound'))}</div>`;
    }
    syncListen();
    markNav(r);
  }
  App.route = route;
  App.narrationOf = (id) => App.json(`data/months/${id}.json`).then((mo) => mo.narration || null, () => null);
  App.filmBrief = (id) => App.json(`data/months/${id}.json`).then((mo) => mo.brief || App.json(`data/films/${id}.json`));
  window.addEventListener('hashchange', () => {
    route().then(() => window.scrollTo(0, 0));
  });

  function chapterHref(ch) {
    return ch.kind === 'month' ? `#m${ch.id}` : `#${ch.id}`;
  }
  App.chapterHref = chapterHref;
  function tagList(theaters) {
    const L = App.lang === 'tr' ? 1 : 0;
    return `<ul class="tags">${(theaters || []).slice(0, 7).map((x) => `<li class="t-${esc(x)}">${esc((THEATERS[x] || [x, x])[L])}</li>`).join('')}</ul>`;
  }
  function playButton(ch, cls) {
    if (!ch.film) return '';
    return `<button class="${cls || 'play-sm'}" type="button" data-play="${esc(ch.id)}" aria-label="${esc(t('play'))}: ${esc(App.chapterLabel(ch))}"><span class="tri" aria-hidden="true"></span>${esc(t('play'))} <span class="dur">${t('minutes')(ch.film.dur)}</span></button>`;
  }

  // ------------------------------------------------------------------ HOME
  async function viewHome() {
    const idx = await App.json('data/index.json');
    App.index = idx;
    const L = App.lang;
    const st = idx.stats;
    const chapters = idx.chapters;
    const pro = chapters.find((c) => c.kind === 'prologue');
    const epi = chapters.find((c) => c.kind === 'epilogue');
    const byYear = {};
    chapters.filter((c) => c.kind === 'month').forEach((c) => (byYear[c.year] = byYear[c.year] || []).push(c));
    const fmt = (n) => n.toLocaleString(L === 'tr' ? 'tr-TR' : 'en-GB');
    const entry = (c) => `
      <article class="entry" id="e${esc(c.id)}">
        <div class="when"><b>${esc(MONTHS[L][c.month - 1])}</b>${c.year}</div>
        <div>
          <h3><a href="${chapterHref(c)}">${esc(c[L].title)}</a></h3>
          <p class="dek">${esc(c[L].dek)}</p>
          ${tagList(c.theaters)}
          <div class="row">${playButton(c)}<a class="read" href="${chapterHref(c)}">${esc(t('read'))} →</a></div>
        </div>
      </article>`;
    const special = (c, label, sub) => (c ? `
      <article class="entry special" id="e${esc(c.id)}">
        <div class="when"><b>${esc(label)}</b>${esc(sub)}</div>
        <div>
          <h3><a href="${chapterHref(c)}">${esc(c[L].title)}</a></h3>
          <p class="dek">${esc(c[L].dek)}</p>
          ${tagList(c.theaters)}
          <div class="row">${playButton(c)}<a class="read" href="${chapterHref(c)}">${esc(t('read'))} →</a></div>
        </div>
      </article>` : '');
    view().innerHTML = `
      <section class="hero" aria-labelledby="hero-h">
        <canvas id="hero-canvas" aria-hidden="true"></canvas>
        <div class="wrap">
          <div class="eyebrow">${esc(t('heroEyebrow'))}</div>
          <h1 id="hero-h">${esc(t('heroTitle'))}</h1>
          <div class="hero-dates">${esc(t('heroDates'))}</div>
          <p class="lead">${esc(t('heroLead'))}</p>
          <div class="actions">
            ${pro && pro.film ? `<button class="btn btn-play" type="button" data-play="prologue"><span class="tri" aria-hidden="true"></span>${esc(t('watchPrologue'))}</button>` : ''}
            <a class="btn btn-ghost" href="#y1939">${esc(t('begin'))} ↓</a>
          </div>
          <div class="meta">
            <span><b>${st.chapters}</b> ${L === 'tr' ? 'bölüm' : 'chapters'}</span>
            <span><b>${st.films}</b> ${L === 'tr' ? 'film' : 'films'}</span>
            <span><b>${fmt(L === 'tr' ? st.words_tr : st.words_en)}</b> ${L === 'tr' ? 'kelime' : 'words'}</span>
            <span><b>${fmt(st.sources_unique)}</b> ${L === 'tr' ? 'kaynak' : 'sources'}</span>
          </div>
        </div>
      </section>
      <div class="wrap">
        <section class="intro">
          <div>
            <h2>${esc(t('introTitle'))}</h2>
            ${t('intro').map((p) => `<p>${esc(p)}</p>`).join('')}
          </div>
          <aside>
            <h3>${esc(t('asideTitle'))}</h3>
            <p>${L === 'tr'
              ? `${st.months} aylık bölüm, bir giriş ve bir sonsöz; toplam ${fmt(st.words_tr)} kelime Türkçe, ${fmt(st.words_en)} kelime İngilizce metin. ${st.films} film, yaklaşık ${st.film_minutes} dakika; ${st.film_lines} altyazı satırının ${st.film_quotes} tanesi belgelenmiş sözlerdir.`
              : `${st.months} monthly chapters plus a prologue and an epilogue: ${fmt(st.words_en)} words in English and ${fmt(st.words_tr)} in Turkish. ${st.films} films, about ${st.film_minutes} minutes in all; ${st.film_quotes} of their ${st.film_lines} subtitle lines are documented words.`}${st.people
              ? (L === 'tr'
                ? ` Ayrıca ${st.people} şahsiyet profili: ${fmt(st.people_words_tr)} kelime Türkçe, ${fmt(st.people_words_en)} kelime İngilizce.`
                : ` And ${st.people} character profiles: ${fmt(st.people_words_en)} words in English and ${fmt(st.people_words_tr)} in Turkish.`)
              : ''}</p>
            <p><a href="#people">${esc(t('navPeople'))} →</a><br><a href="#turkey">${esc(t('navTurkey'))} →</a><br><a href="#sources">${esc(t('navSources'))} →</a></p>
          </aside>
        </section>
        <section class="pteaser" id="home-people" aria-labelledby="pt-h"></section>
        ${special(pro, t('prologue'), t('prologueSub'))}
        ${Object.keys(byYear).sort().map((y) => `
          <section class="year" id="y${y}" aria-label="${y}">
            <div class="year-label"><div class="num">${y}</div><div class="sub">${esc(t('monthsInYear')(byYear[y].length))}</div></div>
            <div class="months">${byYear[y].map(entry).join('')}</div>
          </section>`).join('')}
        ${special(epi, t('epilogue'), t('epilogueSub'))}
      </div>`;
    if (App.renderHero) App.renderHero($('#hero-canvas'));
    peopleIndex()
      .then((ix) => {
        const box = $('#home-people');
        const feat = (ix.people || []).filter((p) => p.featured);
        if (!box || !feat.length || App.lang !== L) return;
        box.innerHTML = `<div class="pt-text"><h2 id="pt-h">${esc(t('peopleTeaser'))}</h2><p>${esc(t('peopleTeaserLead'))}</p><a class="read" href="#people">${esc(t('allPeople'))} (${(ix.people || []).length}) →</a></div>
          <ul class="pt-row">${feat.map((p) => `<li><a href="#p-${esc(p.id)}">${pimg(p.id, 'small', t('portraitAlt')((p[L] || p.en).name), '(max-width: 720px) 30vw, 150px', 176, 220, true)}<span>${esc((p[L] || p.en).name)}</span></a></li>`).join('')}</ul>`;
      })
      .catch(() => {});
  }

  // ------------------------------------------------------------------ CHAPTER
  const fmtDate = (iso, L) => {
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(iso || '');
    if (!m) return esc(iso);
    const mn = MONTHS[L][+m[2] - 1];
    return m[3] ? `${+m[3]} ${mn} ${m[1]}` : `${mn} ${m[1]}`;
  };
  App.fmtDate = fmtDate;
  function srcLine(s, L) {
    const au = s.author ? `${esc(s.author)}, ` : '';
    const ti = s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>` : `<span class="t">${esc(s.title || '')}</span>`;
    const pub = [s.publisher, s.year].filter(Boolean).map(esc).join(', ');
    return `<li>${au}${ti}${pub ? ' — ' + pub : ''}${s.url ? '' : ` <span class="flag">${esc(T[L].noUrl)}</span>`}</li>`;
  }
  async function viewChapter(id) {
    view().innerHTML = `<div class="wrap loading">${esc(t('loading'))}</div>`;
    const idx = App.index || (App.index = await App.json('data/index.json'));
    const ch = idx.chapters.find((c) => c.id === id);
    if (!ch) {
      view().innerHTML = `<div class="wrap loading">${esc(t('notFound'))}</div>`;
      return;
    }
    const mo = await App.json(`data/months/${id}.json`);
    // the published copy of a month file carries its sources and film (tools/publish_page.py)
    const [srcmap, film] = await Promise.all([
      mo.srcmap || App.json(`data/srcmap/${id}.json`).catch(() => ({ sources: [], aliases: {} })),
      ch.film ? mo.brief || App.json(`data/films/${id}.json`).catch(() => null) : null,
    ]);
    const L = App.lang;
    const c = mo[L] || mo.en;
    const pos = idx.chapters.indexOf(ch);
    const prev = idx.chapters[pos - 1], next = idx.chapters[pos + 1];
    const label = App.chapterLabel(ch, L);
    const sec = (s) => `<h2><span class="theatre">${esc((THEATERS[s.theater] || [s.theater, s.theater])[L === 'tr' ? 1 : 0])}</span>${esc(s.heading)}</h2>${(s.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')}`;
    const lines = [];
    if (film) film.scenes.forEach((sc) => (sc.lines || []).forEach((ln) => lines.push(ln)));
    const srcById = {};
    (srcmap.sources || []).forEach((s) => (srcById[s.id] = s));
    const refs = (ids) => (ids || []).map((sid) => srcById[(srcmap.aliases || {})[sid] || sid]).filter(Boolean);
    view().innerHTML = `
      <div class="wrap">
        <header class="chapter-head">
          <div class="crumbs mono"><a href="#home">${esc(t('navChronicle'))}</a><span>·</span>${ch.kind === 'month' ? `<a href="#y${ch.year}">${ch.year}</a>` : `<span>${esc(label)}</span>`}</div>
          <div class="month">${esc(label)}</div>
          <h1>${esc(c.title)}</h1>
          <p class="dek">${esc(c.dek)}</p>
          ${mo.narration ? listenBlock(id, mo.narration, L) : ''}
        </header>
        ${ch.film ? `
        <div class="screen" id="poster">
          <canvas id="poster-canvas" aria-hidden="true"></canvas>
          <div class="poster-title">${esc((film && film.title && (film.title[L] || film.title.en)) || '')}</div>
          <button class="big-play" type="button" data-play="${esc(id)}" aria-label="${esc(t('play'))}"><span class="tri" aria-hidden="true"></span></button>
        </div>
        <div class="film-bar"><span>${esc(t('film'))} · ${esc((film && film.title && (film.title[L] || film.title.en)) || '')} · ${t('minutes')(ch.film.dur)}</span>${playButton(ch)}</div>` : ''}
        <div class="layout">
          <article class="prose">
            <div class="lead">${(c.summary || []).map((p) => `<p>${esc(p)}</p>`).join('')}</div>
            ${(c.sections || []).map(sec).join('')}
            ${c.turkey ? `<section class="turkey-box"><h2><span class="theatre">${esc(t('turkeyThisMonth'))}</span>${esc(c.turkey.heading)}</h2>${(c.turkey.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')}</section>` : ''}
            ${(c.voices || []).length ? `<h2>${esc(t('voices'))}</h2><div class="voices">${c.voices.map((v) => `
              <figure class="voice"><blockquote>${esc(v.quote)}</blockquote>
              <figcaption><b>${esc(v.speaker)}</b>${v.role ? ', ' + esc(v.role) : ''} · ${fmtDate(v.date, L)}${v.context ? ' · ' + esc(v.context) : ''}${refs(v.sourceIds).length ? `<br><span>${refs(v.sourceIds).map((s) => esc((s.author ? s.author + ', ' : '') + (s.title || ''))).join('; ')}</span>` : ''}</figcaption></figure>`).join('')}</div>` : ''}
            ${(c.historians || []).length ? `<h2>${esc(t('historians'))}</h2><div class="hist">${c.historians.map((h) => `
              <article><h3>${esc(h.historian)}</h3><span class="work">${esc(h.work || '')}</span><p>${esc(h.point)}</p></article>`).join('')}</div>` : ''}
            ${c.whyItMatters ? `<section class="why"><h2>${esc(t('whyItMatters'))}</h2><p>${esc(c.whyItMatters)}</p></section>` : ''}
            ${lines.length ? `<details class="box"><summary>${esc(t('dialogue'))}</summary><p style="font-size:14px;color:var(--ink-3)">${esc(t('dialogueNote'))}</p><ol class="dialogue">${lines.map((ln) => {
              const who = ln.speaker === 'narrator' ? '' : (window.NF && NF.charName ? NF.charName(ln.speaker, L) : ln.speaker);
              const kind = ln.type || 'narration';
              const rs = refs(ln.sourceIds);
              return `<li><span class="who">${esc(who)}</span><span class="kind ${esc(kind)}">${esc(T[L].kind[kind] || kind)}</span><br>${esc(ln[L] || ln.en)}${rs.length ? `<br><small style="color:var(--ink-3)">${rs.map((s) => esc((s.author ? s.author + ', ' : '') + (s.title || ''))).join('; ')}</small>` : ''}</li>`;
            }).join('')}</ol></details>` : ''}
            <h2>${esc(t('sources'))}</h2>
            <ol class="srcs">${(srcmap.sources || []).map((s) => srcLine(s, L)).join('')}</ol>
            <nav class="pager" aria-label="${esc(L === 'tr' ? 'Bölümler' : 'Chapters')}">
              ${prev ? `<a class="prev" href="${chapterHref(prev)}"><small>← ${esc(t('prev'))}</small>${esc(App.chapterLabel(prev, L))}: ${esc(prev[L].title)}</a>` : '<span></span>'}
              ${next ? `<a class="next" href="${chapterHref(next)}"><small>${esc(t('next'))} →</small>${esc(App.chapterLabel(next, L))}: ${esc(next[L].title)}</a>` : '<span></span>'}
            </nav>
          </article>
          <aside class="side">
            <div id="ch-people"></div>
            ${(c.keyDates || []).length ? `<section><h2>${esc(t('keyDates'))}</h2><ol class="dates">${c.keyDates.map((d) => `<li><time datetime="${esc(d.date)}">${fmtDate(d.date, L)}</time>${esc(d.text)}</li>`).join('')}</ol></section>` : ''}
            ${(c.numbers || []).length ? `<section><h2>${esc(t('inNumbers'))}</h2><div class="numbers">${c.numbers.map((n) => `<div><b>${esc(n.value)}</b><span>${esc(n.label)}</span></div>`).join('')}</div></section>` : ''}
          </aside>
        </div>
      </div>`;
    if (App.renderPoster && ch.film && film) App.renderPoster($('#poster-canvas'), film, ch);
    peopleIndex()
      .then((ix) => {
        const box = $('#ch-people');
        if (box && App.lang === L) box.innerHTML = chapterPeople(ix, id, L);
      })
      .catch(() => {});
  }

  // ------------------------------------------------------------------ CHARACTERS
  const peopleIndex = () => App.json('data/people/index.json');
  const lifeYears = (p) => `${(p.born || '').slice(0, 4)}–${(p.died || '').slice(0, 4)}`;
  // Portrait files come in two families that are never mixed in one srcset (tools/portraits.js):
  // Chrome reuses any larger candidate already in its cache, and engraved lines scaled down by
  // much break into moiré. Engraved for the profile plate and the featured cards (which share no
  // file a 1x screen would load: the profile's _m in a card is such a case), tonal for the small
  // cards and strips. [srcset entries, fallback]
  const PSETS = {
    plate: [[['_m', 432], ['', 720]], '_m'],
    card: [[['_s', 288], ['', 720]], '_s'],
    small: [[['_xxs', 88], ['_xs', 176], ['_xs2', 352]], '_xs'],
  };
  const pfile = (id, s) => `assets/img/people/${id}${s}.jpg`;
  const pimg = (id, set, alt, sizes, w, h, lazy) =>
    `<img src="${pfile(id, PSETS[set][1])}" srcset="${PSETS[set][0].map(([s, px]) => `${pfile(id, s)} ${px}w`).join(', ')}" sizes="${sizes}" alt="${esc(alt)}" width="${w}" height="${h}"${lazy ? ' loading="lazy"' : ''}>`;
  App.peopleIndex = peopleIndex;
  // films a person appears in: [{ch, scenes: [...]}] in chronicle order
  function filmGroups(p) {
    const out = [];
    for (const a of p.films || []) {
      const last = out[out.length - 1];
      if (last && last.ch === a.ch) last.scenes.push(a);
      else out.push({ ch: a.ch, scenes: [a] });
    }
    return out;
  }
  function personCard(p, L, big) {
    const c = p[L] || p.en;
    return `<a class="pcard${big ? ' big' : ''}" href="#p-${esc(p.id)}">
      ${pimg(p.id, big ? 'card' : 'small', t('portraitAlt')(c.name), big ? '(max-width: 720px) 45vw, (max-width: 980px) 30vw, 210px' : '(max-width: 720px) 45vw, 176px', big ? 288 : 176, big ? 360 : 220, true)}
      <span class="pc-body"><span class="pc-name">${esc(c.name)}</span><span class="pc-dates mono">${lifeYears(p)}</span><span class="pc-role">${esc(c.role)}</span></span></a>`;
  }
  async function viewPeople() {
    view().innerHTML = `<div class="wrap loading">${esc(t('loading'))}</div>`;
    const ix = await peopleIndex();
    const L = App.lang;
    const all = ix.people || [];
    const feat = all.filter((p) => p.featured);
    const camps = ['allies', 'axis', 'neutral', 'prewar'];
    view().innerHTML = `
      <div class="wrap page people">
        <div class="crumbs mono"><a href="#home">${esc(t('navChronicle'))}</a><span>·</span><span>${esc(t('navPeople'))}</span></div>
        <h1>${esc(t('peopleTitle'))}</h1>
        <p class="dek">${esc(t('peopleDek'))}</p>
        ${feat.length ? `<section class="pfeat" aria-labelledby="pf-h"><h2 id="pf-h" class="camp-h">${esc(t('featured'))}</h2><div class="pgrid-big">${feat.map((p) => personCard(p, L, true)).join('')}</div></section>` : ''}
        ${camps.map((k) => {
          const list = all.filter((p) => !p.featured && p.camp === k);
          return list.length ? `<section class="pcamp" aria-labelledby="pc-${k}"><h2 id="pc-${k}" class="camp-h">${esc(t('camps')[k])}</h2><div class="pgrid">${list.map((p) => personCard(p, L)).join('')}</div></section>` : '';
        }).join('')}
        <p class="pnote">${esc(t('portraitNote'))}</p>
      </div>`;
  }
  async function viewPerson(id) {
    view().innerHTML = `<div class="wrap loading">${esc(t('loading'))}</div>`;
    const [ix, pr, idx] = await Promise.all([peopleIndex(), App.json(`data/people/${id}.json`), App.index ? Promise.resolve(App.index) : App.json('data/index.json')]);
    App.index = idx;
    const L = App.lang;
    const c = pr[L] || pr.en;
    const all = ix.people || [];
    const me = all.find((p) => p.id === id) || { films: [], mentions: { chapters: 0 } };
    const pos = all.indexOf(me);
    const prev = all[pos - 1], next = all[pos + 1];
    const chOf = (cid) => idx.chapters.find((x) => x.id === cid);
    const chLabel = (cid) => {
      const ch = chOf(cid);
      return ch ? App.chapterLabel(ch, L) : cid;
    };
    const srcById = {};
    (pr.sources || []).forEach((x) => (srcById[x.id] = x));
    const srcName = (sid) => {
      const x = srcById[sid];
      return x ? (x.author ? x.author + ', ' : '') + (x.title || '') : '';
    };
    const groups = filmGroups(me);
    const nScenes = (me.films || []).length;
    const first = (me.films || [])[0];
    const sceneBtn = (a, label) => `<button class="play-sm" type="button" data-play="${esc(a.ch)}" data-scene="${a.i}" aria-label="${esc(label)}: ${esc(chLabel(a.ch))}"><span class="tri" aria-hidden="true"></span>${esc(label)}</button>`;
    const born = `${fmtDate(pr.born, L)}${c.bornPlace ? ', ' + esc(c.bornPlace) : ''}`;
    const died = `${fmtDate(pr.died, L)}${c.diedPlace ? ', ' + esc(c.diedPlace) : ''}`;
    const srcLi = (x) => {
      const au = x.author ? `${esc(x.author)}, ` : '';
      const ti = x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title || x.url)}</a>` : `<span class="t">${esc(x.title || '')}</span>`;
      const pub = [x.publisher, x.year].filter(Boolean).map(esc).join(', ');
      const flag = x.checked && x.url ? ` <span class="flag ok">${esc(t('pChecked'))}</span>` : x.url ? '' : ` <span class="flag">${esc(T[L].noUrl)}</span>`;
      return `<li id="src-${esc(x.id)}">${au}${ti}${pub ? ' — ' + pub : ''}${flag}</li>`;
    };
    view().innerHTML = `
      <div class="wrap page person">
        <div class="crumbs mono"><a href="#home">${esc(t('navChronicle'))}</a><span>·</span><a href="#people">${esc(t('navPeople'))}</a><span>·</span><span>${esc(c.name)}</span></div>
        <header class="p-head">
          <figure class="p-plate">
            ${pimg(id, 'plate', t('portraitAlt')(c.name), '(max-width: 720px) 260px, 300px', 432, 540)}
            <figcaption>${esc(t('portraitNote'))}</figcaption>
          </figure>
          <div class="p-title">
            <div class="p-camp mono">${esc((t('camps')[pr.camp] || '') + (c.nation ? ' · ' + c.nation : ''))}</div>
            <h1>${esc(c.name)}</h1>
            ${c.fullName && c.fullName !== c.name ? `<div class="p-full">${esc(c.fullName)}</div>` : ''}
            <div class="p-life mono">${lifeYears(pr)}</div>
            <p class="p-role">${esc(c.role)}</p>
            <p class="p-summary">${esc(c.summary)}</p>
            <div class="row p-actions">${first ? sceneBtn(first, t('pPlayFirst')) : ''}<span class="mono p-count">${nScenes ? esc(t('pInFilms')(nScenes, groups.length)) : esc(t('pNotInFilms'))}${me.mentions && me.mentions.chapters ? ' · ' + esc(t('pMentions')(me.mentions.chapters)) : ''}</span></div>
          </div>
        </header>
        <div class="layout">
          <article class="prose">
            ${(c.sections || []).map((x, i) => `<h2>${i === 0 ? `<span class="theatre">${esc(t('pLife'))}</span>` : ''}${esc(x.heading)}</h2>${(x.paragraphs || []).map((q) => `<p>${esc(q)}</p>`).join('')}`).join('')}
            ${(c.war || []).length ? `<h2>${esc(t('pWar'))}</h2><ol class="dates pwar">${c.war.map((w) => `<li><time datetime="${esc(w.date)}">${fmtDate(w.date, L)}</time>${esc(w.text)}${chOf(w.month) ? ` <a class="pw-ch" href="${chapterHref(chOf(w.month))}">${esc(chLabel(w.month))} →</a>` : ''}</li>`).join('')}</ol>` : ''}
            ${(c.quotes || []).length ? `<h2>${esc(t('pWords'))}</h2><div class="voices">${c.quotes.map((q) => `
              <figure class="voice"><blockquote>${esc(q.text)}</blockquote>${q.original ? `<p class="orig"><span class="mono">${esc(t('pOriginal'))}:</span> ${esc(q.original)}</p>` : ''}
              <figcaption>${q.date ? fmtDate(q.date, L) : ''}${q.context ? (q.date ? ' · ' : '') + esc(q.context) : ''}${(q.sourceIds || []).length ? `<br><span>${q.sourceIds.map(srcName).filter(Boolean).map(esc).join('; ')}</span>` : ''}</figcaption></figure>`).join('')}</div>` : ''}
            ${(c.debates || []).length ? `<h2>${esc(t('pDebates'))}</h2>${c.debates.map((d) => `<section class="why"><h3>${esc(d.question)}</h3>${(d.positions || []).map((q) => `<p>${esc(q)}</p>`).join('')}</section>`).join('')}` : ''}
            ${(c.historians || []).length ? `<h2>${esc(t('historians'))}</h2><div class="hist">${c.historians.map((h) => `<article><h3>${esc(h.historian)}</h3><span class="work">${esc(h.work || '')}</span><p>${esc(h.point)}</p></article>`).join('')}</div>` : ''}
            ${(c.legacy || []).length ? `<h2>${esc(t('pLegacy'))}</h2>${c.legacy.map((q) => `<p>${esc(q)}</p>`).join('')}` : ''}
            ${(c.didYouKnow || []).length ? `<h2>${esc(t('pDyk'))}</h2><ul class="dyk">${c.didYouKnow.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}
            <h2>${esc(t('pSources'))}</h2>
            <ol class="srcs">${(pr.sources || []).map(srcLi).join('')}</ol>
            <nav class="pager" aria-label="${esc(t('navPeople'))}">
              ${prev ? `<a class="prev" href="#p-${esc(prev.id)}"><small>← ${esc(t('prev'))}</small>${esc((prev[L] || prev.en).name)}</a>` : `<a class="prev" href="#people"><small>← ${esc(t('allPeople'))}</small>${esc(t('peopleTitle'))}</a>`}
              ${next ? `<a class="next" href="#p-${esc(next.id)}"><small>${esc(t('next'))} →</small>${esc((next[L] || next.en).name)}</a>` : `<a class="next" href="#people"><small>${esc(t('allPeople'))} →</small>${esc(t('peopleTitle'))}</a>`}
            </nav>
          </article>
          <aside class="side">
            <section><h2>${esc(t('pFacts'))}</h2><dl class="facts">
              <dt>${esc(t('pBorn'))}</dt><dd>${born}</dd>
              <dt>${esc(t('pDied'))}</dt><dd>${died}${c.deathNote ? `<br><span class="dn">${esc(c.deathNote)}</span>` : ''}</dd>
              ${(c.facts || []).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}
            </dl></section>
            ${groups.length ? `<section><h2>${esc(t('pFilms'))}</h2><ol class="pfilms">${groups.map((g) => `<li><a href="${chOf(g.ch) ? chapterHref(chOf(g.ch)) : '#people'}" class="pf-ch">${esc(chLabel(g.ch))}</a>${g.scenes.map((a) => `<div class="pf-scene"><span>${esc((a.cap && (a.cap[L] || a.cap.en)) || '')}${a.lines ? ` <i class="mono">· ${esc(t('pSpeaks')(a.lines))}</i>` : ''}</span><button class="pf-play" type="button" data-play="${esc(a.ch)}" data-scene="${a.i}" aria-label="${esc(t('pPlayScene'))}: ${esc(chLabel(a.ch))}"><span class="tri" aria-hidden="true"></span></button></div>`).join('')}</li>`).join('')}</ol></section>` : ''}
            ${(pr.months || []).length ? `<section><h2>${esc(t('pChapters'))}</h2><ul class="pch">${pr.months.filter(chOf).map((m) => `<li><a href="${chapterHref(chOf(m))}">${esc(chLabel(m))}</a> <span>${esc((chOf(m)[L] || chOf(m).en).title)}</span></li>`).join('')}</ul></section>` : ''}
          </aside>
        </div>
      </div>`;
  }
  // a strip of the characters of one chapter (the chapter page's sidebar)
  function chapterPeople(ix, cid, L) {
    const list = (ix.people || []).filter((p) => (p.months || []).includes(cid) || (p.films || []).some((a) => a.ch === cid));
    if (!list.length) return '';
    return `<section class="pstrip"><h2>${esc(t('peopleInChapter'))}</h2><ul>${list.map((p) => `<li><a href="#p-${esc(p.id)}">${pimg(p.id, 'small', '', '80px', 88, 110, true)}<span>${esc((p[L] || p.en).name)}</span></a></li>`).join('')}</ul></section>`;
  }

  // ------------------------------------------------------------------ TURKEY
  async function viewTurkey() {
    view().innerHTML = `<div class="wrap loading">${esc(t('loading'))}</div>`;
    const tk = await App.json('data/extra/turkey.json');
    const srcmap = tk.srcmap || (await App.json('data/srcmap/turkey.json').catch(() => ({ sources: [] })));
    const L = App.lang;
    const c = tk[L] || tk.en;
    const views = (block) => (block && block.views ? block.views.map((v) => `
      <article><h3>${esc(v.topic)}</h3>${v.quote ? `<blockquote style="margin:0 0 8px;font-style:italic">“${esc(v.quote)}”</blockquote>` : ''}<p style="margin:0 0 6px">${esc(v.summary)}</p><span class="where">${esc(v.where || '')}</span></article>`).join('') : '');
    view().innerHTML = `
      <div class="wrap page">
        <div class="crumbs mono"><a href="#home">${esc(t('navChronicle'))}</a><span>·</span><span>${esc(t('navTurkey'))}</span></div>
        <h1>${esc(c.title || t('turkeyTitle'))}</h1>
        <p class="dek">${esc(c.dek || '')}</p>
        <div class="layout">
          <article class="prose">
            ${(c.essay || []).map((s, i) => `<h2>${esc(s.heading)}</h2>${(s.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')}`).join('')}
            ${c.ortayli ? `<section class="turkey-box"><h2><span class="theatre">${esc(t('historians'))}</span>${esc(t('ortayli'))}</h2><p>${esc(c.ortayli.intro || '')}</p><div class="views">${views(c.ortayli)}</div><p></p></section>` : ''}
            ${c.sengor ? `<section class="turkey-box"><h2><span class="theatre">${esc(t('historians'))}</span>${esc(t('sengor'))}</h2><p>${esc(c.sengor.intro || '')}</p><div class="views">${views(c.sengor)}</div><p></p></section>` : ''}
            ${(c.otherHistorians || []).length ? `<h2>${esc(t('otherHistorians'))}</h2><div class="hist">${c.otherHistorians.map((h) => `<article><h3>${esc(h.historian)}</h3><span class="work">${esc(h.work || '')}</span><p>${esc(h.point)}</p></article>`).join('')}</div>` : ''}
            ${(c.debates || []).length ? `<h2>${esc(t('debates'))}</h2>${c.debates.map((d) => `<section class="why"><h2 style="font-size:19px">${esc(d.question)}</h2>${(d.positions || []).map((p) => `<p>${esc(p)}</p>`).join('')}</section>`).join('')}` : ''}
            <h2>${esc(t('sources'))}</h2>
            <ol class="srcs">${(srcmap.sources || []).map((s) => srcLine(s, L)).join('')}</ol>
          </article>
          <aside class="side">
            <section><h2>${esc(t('timeline'))}</h2><ol class="dates">${(c.timeline || []).map((d) => `<li><time datetime="${esc(d.date)}">${fmtDate(d.date, L)}</time>${esc(d.text)}</li>`).join('')}</ol></section>
          </aside>
        </div>
      </div>`;
  }

  // ------------------------------------------------------------------ SOURCES & METHOD
  const METHOD = {
    en: [
      ['How this chronicle was made', [
        'The chronicle was researched and written chapter by chapter, in English and Turkish, by a team of AI research agents working from the published historiography of the war, under a common brief: verify dates, numbers and names; never invent quotations; name crimes plainly whoever committed them; and give ranges where historians disagree.',
        'Live web search was available only for the first part of the research: the session had a fixed budget of 200 searches, which was spent early. After that, the writers worked from established scholarship and cited standard works and document collections they could name with certainty. Sources with a web address come from live search results or from well-known stable pages; entries marked “print” are standard books and documents that were not re-checked online during this session.',
        'Each writer listed statements that should be verified again when search becomes available; those lists were kept, and the most uncertain points are phrased with care in the text (“about”, “estimates vary”).',
      ]],
      ['Checking', [
        'After the chapters were written, a second team of agents re-read every chapter and every film, in both languages, claim by claim — roughly 19,000 statements — against the same standard works. Wrong dates, names, ranks, places and figures were corrected; doubtful claims were softened or given as ranges; quotations whose wording could not be confirmed were turned into narration. Every change was logged with its reason, and the full list is below.',
        'This checking was done without live web access, from the historiography the agents know. It catches many errors, but it is not the same as checking every point against the archive; the points the checkers still found doubtful are listed in their notes.',
      ]],
      ['The films', [
        'Each chapter has a short film rendered live in your browser by the chronicle’s own engine: three-dimensional sets, crowds and faces (built on open MakeHuman models and three.js), noir lighting, rain, smoke and film grain in the manner of a dark graphic-novel animation. The films are dramatisations: the scenes are reconstructions, not archival footage, and the faces are likenesses rather than portraits.',
        'The words spoken on screen come from speeches, broadcasts, official documents, and the memoirs of witnesses such as interpreters and aides. Every quoted line is listed with its source beneath the film. Lines of narration are the chronicle’s own voice.',
        'Out of respect for the victims, the Holocaust and other mass crimes are shown through symbols — rails, gates, candles, names — and never through violence on screen.',
      ]],
      ['The narration', [
        'Every month from September 1939 to September 1945 can also be heard: the Listen button under the headline plays a spoken summary of about a minute, in English or in Turkish to match the page, and the month’s film uses the same recording as its voice-over, from the title card through its first minute or so, with the music and atmosphere lowered beneath it. The film’s subtitles keep showing its own lines, so in that first minute you hear the summary and read the scenes. The recordings were made with ElevenLabs (model Eleven v3) in two voices from its voice library, “K. V. Hagen” for English and “Göksel” for Turkish, and brought to one loudness.',
        'The narration was written for an earlier edition of this chronicle, so its wording differs from the chapter text; “Read along” shows exactly what is said. Before it was added, every narration was checked claim by claim, in both languages, against the chapters of this edition. Where the recorded words are inexact or wrong, a correction is printed beneath the text, because a recording cannot be quietly edited.',
      ]],
      ['Turkish historians', [
        'The Turkey page collects what could be documented of İlber Ortaylı’s public views on the war; no quotation is given unless its wording was found. For Celal Şengör, the geologist and public intellectual, his research on the North Anatolian Fault is used where the chronicle discusses the 1939–1944 earthquakes; his comments on the war itself could not be documented in this edition.',
      ]],
      ['The characters', [
        'The Characters section was added in a later edition. Live web search was available again but rationed (about two hundred searches at a time, shared by all the researchers), and the tool for opening web pages did not work in this environment. The researchers therefore spent their searches above all on the exact wording of quotations. A source is marked “checked online” when a search showed the quoted words, or the fact it is cited for, on that specific page of an archive, library, museum, university or reputable newspaper. A second pass then went through every quotation that was still unconfirmed: those that could be traced were confirmed or corrected, and those that could not were removed or turned into plain narration, except for a few standard texts (famous speeches and orders) whose wording there is no reason to doubt, which keep the mark “print”. Standard books cited from the historiography are also marked “print”.',
        'The portraits are engravings made by the chronicle itself from the 3D models used in its films: likenesses built from proportions, hair, moustaches, glasses and hats, not photographs. The lists of film scenes on each profile are generated from the films, so a Play button opens the film at the moment that person appears.',
      ]],
    ],
    tr: [
      ['Bu kronik nasıl hazırlandı', [
        'Kronik, savaşla ilgili yayımlanmış tarih yazımına dayanarak çalışan yapay zekâ araştırma ajanlarından oluşan bir ekip tarafından, İngilizce ve Türkçe olarak, bölüm bölüm araştırılıp yazıldı. Ortak ilkeler şunlardı: tarihleri, sayıları ve adları doğrulamak; hiçbir alıntıyı uydurmamak; suçları, kim işlemiş olursa olsun, açıkça adlandırmak; tarihçilerin ayrıştığı yerde aralık vermek.',
        'Canlı web araması araştırmanın yalnızca ilk bölümünde kullanılabildi: oturumun 200 aramalık sabit bir sınırı vardı ve bu sınır erken doldu. Ardından yazarlar yerleşik akademik literatüre dayanarak çalıştı ve kesin olarak adlandırabildikleri standart eserleri ve belge derlemelerini kaynak gösterdi. Web adresi olan kaynaklar canlı arama sonuçlarından ya da iyi bilinen kalıcı sayfalardan gelir; “basılı” olarak işaretlenenler bu oturumda yeniden çevrimiçi kontrol edilmemiş standart kitap ve belgelerdir.',
        'Her yazar, arama yeniden mümkün olduğunda tekrar doğrulanması gereken ifadeleri listeledi; bu listeler saklandı ve metindeki en belirsiz noktalar dikkatli bir dille (“yaklaşık”, “tahminler farklıdır”) yazıldı.',
      ]],
      ['Doğrulama', [
        'Bölümler yazıldıktan sonra ikinci bir ajan ekibi her bölümü ve her filmi, iki dilde, ifade ifade — kabaca 19.000 ifade — aynı standart eserlere karşı yeniden okudu. Yanlış tarihler, adlar, rütbeler, yerler ve sayılar düzeltildi; şüpheli iddialar yumuşatıldı ya da aralık olarak verildi; ifadesi doğrulanamayan alıntılar anlatıma çevrildi. Her değişiklik gerekçesiyle kaydedildi; tam liste aşağıdadır.',
        'Bu denetim canlı web erişimi olmadan, ajanların bildiği tarih yazımına dayanarak yapıldı. Birçok hatayı yakalar ama her noktayı arşive karşı kontrol etmekle aynı şey değildir; denetçilerin hâlâ şüpheli bulduğu noktalar notlarında listelenmiştir.',
      ]],
      ['Filmler', [
        'Her bölümün, kroniğin kendi motoruyla tarayıcınızda canlı olarak çizilen kısa bir filmi vardır: üç boyutlu mekânlar, kalabalıklar ve yüzler (açık kaynaklı MakeHuman modelleri ve three.js üzerine kurulu), kara film ışığı, yağmur, duman ve film greni; karanlık bir grafik roman animasyonunun üslubunda. Filmler dramatizasyondur: sahneler arşiv görüntüsü değil yeniden kurgudur ve yüzler portre değil, benzetmedir.',
        'Ekranda söylenen sözler konuşmalardan, radyo yayınlarından, resmî belgelerden ve tercümanlar, yaverler gibi tanıkların anılarından alınmıştır. Alıntılanan her satır, kaynağıyla birlikte filmin altında listelenir. Anlatım satırları kroniğin kendi sesidir.',
        'Kurbanlara saygı gereği Holokost ve diğer toplu suçlar semboller aracılığıyla — raylar, kapılar, mumlar, isimler — gösterilir; ekranda asla şiddet gösterilmez.',
      ]],
      ['Seslendirme', [
        'Eylül 1939’dan Eylül 1945’e kadar her ay dinlenebilir de: başlığın altındaki Dinle düğmesi, sayfanın diline göre İngilizce ya da Türkçe, yaklaşık bir dakikalık sesli bir özet çalar; ayın filmi de aynı kaydı seslendirme olarak kullanır: jenerikten başlayıp ilk dakikası boyunca, müzik ve ortam sesleri altında kısılarak. Filmin altyazıları kendi sözlerini göstermeye devam eder; yani o ilk dakikada özeti dinler, sahneleri okursunuz. Kayıtlar ElevenLabs ile (Eleven v3 modeli), ses kütüphanesindeki iki sesle yapıldı: İngilizce için “K. V. Hagen”, Türkçe için “Göksel”; ses düzeyleri birbirine eşitlendi.',
        'Seslendirme metni bu kroniğin daha önceki bir baskısı için yazıldığından ifadeleri bölüm metninden farklıdır; “Okunan metin” tam olarak ne söylendiğini gösterir. Eklenmeden önce her anlatım iki dilde, ifade ifade, bu baskının bölümlerine karşı denetlendi. Kaydedilmiş sözlerin eksik ya da yanlış olduğu yerlerde metnin altına bir düzeltme notu konmuştur; çünkü bir kayıt sessizce değiştirilemez.',
      ]],
      ['Türk tarihçiler', [
        'Türkiye sayfası, İlber Ortaylı’nın savaş hakkındaki kamuya açık görüşlerinden belgelenebilenleri bir araya getirir; ifadesi bulunamayan hiçbir söz alıntı olarak verilmez. Jeolog ve kamusal aydın Celal Şengör’ün Kuzey Anadolu Fayı üzerine araştırmaları, kroniğin 1939–1944 depremlerini ele aldığı yerlerde kullanılmıştır; savaşın kendisine ilişkin yorumları bu baskıda belgelenemedi.',
      ]],
      ['Şahsiyetler', [
        'Şahsiyetler bölümü daha sonraki bir baskıda eklendi. Canlı web araması yeniden kullanılabiliyordu ama sınırlıydı (bütün araştırmacıların paylaştığı, her seferinde iki yüz kadar arama) ve web sayfalarını açan araç bu ortamda çalışmadı. Bu yüzden araştırmacılar aramalarını her şeyden önce alıntıların tam ifadesine harcadı. Bir kaynak, bir arama alıntılanan sözleri ya da kaynak gösterildiği bilgiyi bir arşivin, kütüphanenin, müzenin, üniversitenin ya da saygın bir gazetenin o sayfasında gösterdiğinde “çevrimiçi doğrulandı” olarak işaretlenmiştir. Ardından ikinci bir tarama hâlâ doğrulanmamış her alıntıyı yeniden ele aldı: izi bulunabilenler doğrulandı ya da düzeltildi; bulunamayanlar çıkarıldı ya da düz anlatıma çevrildi. Yalnızca ifadesinden şüphe etmek için bir neden olmayan birkaç standart metin (ünlü konuşmalar ve emirler) “basılı” işaretiyle kaldı. Tarih yazımından gösterilen standart kitaplar da “basılı” olarak işaretlenmiştir.',
        'Portreler, kroniğin filmlerinde kullanılan 3B modellerden yine kroniğin kendisinin yaptığı gravürlerdir: oranlardan, saçtan, bıyıktan, gözlükten ve şapkadan kurulmuş benzetmelerdir, fotoğraf değildir. Her profildeki film sahneleri listesi doğrudan filmlerden üretilir; böylece Oynat düğmesi filmi o kişinin göründüğü anda açar.',
      ]],
    ],
  };
  let srcState = { q: '', type: '', topic: '', n: 120 };
  async function viewSources() {
    view().innerHTML = `<div class="wrap loading">${esc(t('loading'))}</div>`;
    const [all, idx, pix] = await Promise.all([App.json('data/sources/all.json'), App.index ? Promise.resolve(App.index) : App.json('data/index.json'), peopleIndex().catch(() => ({ people: [] }))]);
    App.index = idx;
    const L = App.lang;
    const st = all.stats;
    const fmt = (n) => n.toLocaleString(L === 'tr' ? 'tr-TR' : 'en-GB');
    const topics = new Set();
    all.sources.forEach((s) => (s.topics || []).forEach((x) => topics.add(x)));
    view().innerHTML = `
      <div class="wrap page">
        <div class="crumbs mono"><a href="#home">${esc(t('navChronicle'))}</a><span>·</span><span>${esc(t('navSources'))}</span></div>
        <h1>${esc(t('sourcesTitle'))}</h1>
        <div class="stats stats-src">
          <div><b>${fmt(st.sources_unique)}</b><span>${L === 'tr' ? 'benzersiz kaynak' : 'unique sources'}</span></div>
          <div><b>${fmt(st.sources_with_url)}</b><span>${L === 'tr' ? 'web adresli kaynak' : 'with a web address'}</span></div>
          <div><b>${fmt((st.sources_by_type.book || 0) + (st.sources_by_type.memoir || 0))}</b><span>${L === 'tr' ? 'kitap ve anı' : 'books and memoirs'}</span></div>
          <div><b>${fmt((st.sources_by_type.document || 0) + (st.sources_by_type.speech || 0))}</b><span>${L === 'tr' ? 'belge ve konuşma' : 'documents and speeches'}</span></div>
          <div><b>${fmt(L === 'tr' ? st.words_tr : st.words_en)}</b><span>${L === 'tr' ? 'kelime (bu dilde)' : 'words (this language)'}</span></div>
          <div><b>${st.films}</b><span>${L === 'tr' ? `film · ${st.film_minutes} dk` : `films · ${st.film_minutes} min`}</span></div>
          ${st.factcheck_corrections ? `<div><b>${fmt(st.factcheck_corrections)}</b><span>${L === 'tr' ? 'kayıtlı düzeltme' : 'logged corrections'}</span></div>` : ''}
          ${st.factcheck_notes ? `<div><b>${fmt(st.factcheck_notes)}</b><span>${L === 'tr' ? 'tartışmalı nokta notu' : 'notes on disputed points'}</span></div>` : ''}
        </div>
        <div class="layout">
          <article class="prose">
            ${METHOD[L].map(([h, ps]) => `<h2>${esc(h)}</h2>${ps.map((p) => `<p>${esc(p)}</p>`).join('')}`).join('')}
            <h2>${L === 'tr' ? 'Doğrulamada yapılan düzeltmeler' : 'What the fact-check changed'}</h2>
            <div id="fc-list"><p class="mono" style="font-size:13px;color:var(--ink-3)">${esc(t('loading'))}</p></div>
            <h2>${L === 'tr' ? 'Kaynakça' : 'Bibliography'}</h2>
            <div class="filters">
              <label class="sr-only" for="src-q">${esc(t('search'))}</label>
              <input id="src-q" type="search" placeholder="${esc(t('search'))}" value="${esc(srcState.q)}">
              <label class="sr-only" for="src-type">${esc(t('allTypes'))}</label>
              <select id="src-type"><option value="">${esc(t('allTypes'))}</option>${Object.keys(TYPES).map((k) => `<option value="${k}"${srcState.type === k ? ' selected' : ''}>${esc(TYPES[k][L === 'tr' ? 1 : 0])}</option>`).join('')}</select>
              <label class="sr-only" for="src-topic">${esc(t('allTopics'))}</label>
              <select id="src-topic"><option value="">${esc(t('allTopics'))}</option>${[...topics].sort().map((k) => `<option value="${esc(k)}"${srcState.topic === k ? ' selected' : ''}>${esc((THEATERS[k] || [k, k])[L === 'tr' ? 1 : 0])}</option>`).join('')}</select>
            </div>
            <p id="src-count" class="mono" style="font-size:13px;color:var(--ink-3)"></p>
            <ul class="biblist" id="src-list"></ul>
            <p><button class="btn btn-ghost" id="src-more" type="button" style="color:var(--ink)">${esc(t('showMore'))}</button></p>
          </article>
          <aside class="side">
            <section><h2>${L === 'tr' ? 'Türlere göre' : 'By type'}</h2><div class="numbers">${Object.entries(st.sources_by_type).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><b>${fmt(v)}</b><span>${esc((TYPES[k] || [k, k])[L === 'tr' ? 1 : 0])}</span></div>`).join('')}</div></section>
          </aside>
        </div>
      </div>`;
    // the fact-check log, grouped by chapter, in the reader's language
    App.json('data/factcheck/summary.json')
      .then((fc) => {
        const box = $('#fc-list');
        if (!box) return;
        // one entry per reason; film-only changes (speaker, sources) count for both languages
        const byCh = {}, seen = {};
        let untranslated = 0;
        (fc.groups || []).filter((g) => g.lang === L || g.lang === 'meta').forEach((g) => {
          const key = g.chapter + '|' + g.reason;
          if (!seen[key]) {
            const why = L === 'tr' && g.reason_tr ? g.reason_tr : g.reason;
            if (L === 'tr' && !g.reason_tr) untranslated++;
            seen[key] = { why, pairs: [] };
            (byCh[g.chapter] = byCh[g.chapter] || []).push(seen[key]);
          }
          seen[key].pairs.push(...g.pairs);
        });
        const chOf = (id) => (idx.chapters || []).find((c) => c.id === id);
        // corrections to the character profiles are logged as 'p-<id>'
        const personOf = (id) => /^p-/.test(id) && (pix.people || []).find((p) => p.id === id.slice(2));
        const order = (idx.chapters || []).map((c) => c.id).concat(['turkey'], (pix.people || []).map((p) => 'p-' + p.id));
        const ids = Object.keys(byCh).sort((a, b) => order.indexOf(a) - order.indexOf(b));
        const n = ids.reduce((s, id) => s + byCh[id].length, 0);
        const removed = L === 'tr' ? '(çıkarıldı)' : '(removed)';
        box.innerHTML =
          `<p>${L === 'tr' ? `Denetim ${fmt(fc.total)} ayrı düzeltme kaydetti (İngilizce ve Türkçe metin ayrı sayıldı). Aşağıda Türkçe metindeki ${fmt(n)} düzeltme, ${fmt(ids.length)} bölüme göre, gerekçesiyle birlikte listeleniyor: üstü çizili satır eski metin, altındaki yeni metindir. Ayrıca ${fmt(fc.notes)} not, kaynakların ayrıştığı ve şüpheli kalan noktaları kaydeder.` : `The checkers logged ${fmt(fc.total)} separate edits (English and Turkish text counted separately). Below are the ${fmt(n)} corrections to the English text, by chapter, each with its reason: the struck-out line is the old text, the line under it the new. A further ${fmt(fc.notes)} notes record points where sources disagree and doubt remains.`}</p>` +
          (untranslated ? '<p class="mono" style="font-size:12px;color:var(--ink-3)">Bazı gerekçeler denetçilerin İngilizce notlarıdır.</p>' : '') +
          ids
            .map((id) => {
              const ch = chOf(id);
              const pp = personOf(id);
              const label = id === 'turkey' ? t('navTurkey') : ch ? App.chapterLabel(ch, L) : pp ? `${t('navPeople')}: ${(pp[L] || pp.en).name}` : id;
              return `<details class="fc"><summary>${esc(label)} <span class="mono">· ${byCh[id].length}</span></summary><ul>${byCh[id]
                .map((it) => `<li><p class="fc-why">${esc(it.why)}</p>${it.pairs.map(([b, a]) => `${b ? `<p class="fc-was"><s>${esc(b)}</s></p>` : ''}<p class="fc-now">${a ? esc(a) : `<i>${removed}</i>`}</p>`).join('')}</li>`)
                .join('')}</ul></details>`;
            })
            .join('');
      })
      .catch(() => {
        const box = $('#fc-list');
        if (box) box.innerHTML = '';
      });
    const list = $('#src-list'), count = $('#src-count'), more = $('#src-more');
    const norm = (x) => (x || '').toLocaleLowerCase(L === 'tr' ? 'tr' : 'en');
    function apply() {
      const q = norm(srcState.q);
      const rows = all.sources.filter((s) => (!srcState.type || s.type === srcState.type) && (!srcState.topic || (s.topics || []).includes(srcState.topic)) && (!q || norm([s.author, s.title, s.publisher, s.note, s.year].join(' ')).includes(q)));
      const shown = rows.slice(0, srcState.n);
      list.innerHTML = shown.map((s) => `<li><span class="au">${esc(s.author || '')}</span>${s.author ? ', ' : ''}${s.url ? `<a class="ti" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>` : `<span class="ti">${esc(s.title || '')}</span>`}${s.publisher || s.year ? ' — ' + esc([s.publisher, s.year].filter(Boolean).join(', ')) : ''}${s.note ? `<span class="note">${esc(s.note)}</span>` : ''}</li>`).join('');
      count.textContent = t('shown')(shown.length.toLocaleString(), rows.length.toLocaleString());
      more.hidden = shown.length >= rows.length;
    }
    $('#src-q').addEventListener('input', (e) => {
      srcState.q = e.target.value;
      srcState.n = 120;
      apply();
    });
    $('#src-type').addEventListener('change', (e) => {
      srcState.type = e.target.value;
      srcState.n = 120;
      apply();
    });
    $('#src-topic').addEventListener('change', (e) => {
      srcState.topic = e.target.value;
      srcState.n = 120;
      apply();
    });
    more.addEventListener('click', () => {
      srcState.n += 240;
      apply();
    });
    apply();
  }

  // ------------------------------------------------------------------ NARRATION
  // Each month's spoken summary (ElevenLabs voices; audio in assets/audio/<lang>/<id>.mp3). One clip
  // plays at a time. It is fetched and played through Web Audio, so it needs nothing but a fetch of
  // a published file; the same button pauses and resumes, and the hairline under it seeks.
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function listenBlock(id, n, L) {
    const x = n[L] || n.en;
    const secs = (n.secs && n.secs[L]) || 0;
    const voice = (n.voice[L] || n.voice.en).replace(/ /g, '\u00a0');
    // what the fact-check found in the recorded words, which cannot be changed without a new recording
    const notes = (n.notes && n.notes[L]) || [];
    return `<div class="listen" data-id="${esc(id)}">
      <button class="listen-btn" type="button" data-listen="${esc(id)}" aria-pressed="false"><span class="listen-g" aria-hidden="true"></span><span class="listen-l">${esc(t('listen'))}</span><span class="listen-t">${clock(secs)}</span></button>
      <span class="listen-by">${esc(t('listenBy')(voice))}</span>
      <div class="listen-bar" role="progressbar" aria-label="${esc(t('listenSeek'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      <p class="listen-msg" role="status" hidden></p>
      <details class="listen-text"><summary>${esc(t('listenText'))}${notes.length ? esc(t('listenNoted')(notes.length)) : ''}</summary><h3>${esc(x.title)}</h3><p>${esc(x.intro)}</p><h4>${esc(t('listenWhy'))}</h4><p>${esc(x.why)}</p>${notes.length ? `<div class="listen-notes"><h4>${esc(t('listenNotes'))}</h4><ul>${notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</details>
    </div>`;
  }
  // iPhones mute Web Audio with the ring/silent switch unless the page says it plays media
  App.audioSession = function () {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    } catch (e) {
      /* not supported */
    }
  };
  // A clip plays in a media element, which streams and is never muted by a phone's silent switch.
  // If the element cannot play it, the clip is fetched and played through Web Audio instead.
  const narr = { id: null, lang: null, el: null, ctx: null, buf: null, src: null, at: 0, t0: 0, wa: false, loading: false, req: 0, timer: 0 };
  function narrCtx() {
    if (!narr.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        narr.ctx = new AC();
      } catch (e) {
        return null;
      }
    }
    if (narr.ctx.state !== 'running') narr.ctx.resume().catch(() => {});
    return narr.ctx;
  }
  const narrPlaying = () => (narr.el ? !narr.el.paused && !narr.el.ended : narr.wa);
  const narrDur = () => (narr.el ? (isFinite(narr.el.duration) ? narr.el.duration : 0) : narr.buf ? narr.buf.duration : 0);
  const narrPos = () => (narr.el ? narr.el.currentTime || 0 : Math.min(narrDur(), narr.wa ? narr.at + narr.ctx.currentTime - narr.t0 : narr.at));
  const listenBox = (id) => document.querySelector(`.listen[data-id="${id}"]`);
  function paintListen() {
    const box = narr.id && listenBox(narr.id);
    if (!box) return;
    const b = box.querySelector('.listen-btn');
    const dur = narrDur();
    const pos = narrPos();
    const on = narrPlaying() && !narr.loading;
    b.setAttribute('aria-pressed', String(on));
    b.classList.toggle('on', on);
    b.classList.toggle('wait', narr.loading);
    b.querySelector('.listen-l').textContent = narr.loading ? t('listenLoading') : on ? t('listenPause') : pos > 0.05 ? t('listenResume') : t('listen');
    if (dur) b.querySelector('.listen-t').textContent = `${clock(pos)} / ${clock(dur)}`;
    const bar = box.querySelector('.listen-bar');
    const p = dur ? Math.min(100, (pos / dur) * 100) : 0;
    bar.style.setProperty('--p', p.toFixed(2) + '%');
    bar.setAttribute('aria-valuenow', String(Math.round(p)));
    box.classList.toggle('active', on || narr.loading || pos > 0.05);
  }
  function resetBox(id) {
    const box = id && listenBox(id);
    if (!box) return;
    const b = box.querySelector('.listen-btn');
    b.setAttribute('aria-pressed', 'false');
    b.classList.remove('on', 'wait');
    b.querySelector('.listen-l').textContent = t('listen');
    box.querySelector('.listen-bar').style.setProperty('--p', '0%');
    box.classList.remove('active');
  }
  function tick(on) {
    clearInterval(narr.timer);
    if (on) narr.timer = setInterval(paintListen, 250);
  }
  // Web Audio: start the decoded clip at narr.at
  function waPlay() {
    const ctx = narr.ctx;
    if (!ctx || !narr.buf) return;
    if (narr.at >= narr.buf.duration - 0.05) narr.at = 0;
    const src = ctx.createBufferSource();
    src.buffer = narr.buf;
    src.connect(ctx.destination);
    src.onended = () => {
      if (narr.src !== src) return;
      narr.src = null;
      narr.wa = false;
      narr.at = 0;
      tick(false);
      paintListen();
    };
    narr.src = src;
    narr.t0 = ctx.currentTime;
    src.start(0, narr.at);
    narr.wa = true;
    tick(true);
    paintListen();
  }
  function narrPlay() {
    if (narr.el) {
      const p = narr.el.play();
      if (p && p.catch) p.catch(() => {});
      tick(true);
    } else waPlay();
    paintListen();
  }
  function narrHalt() {
    if (narr.el) narr.el.pause();
    if (narr.src) {
      narr.at = narrPos();
      const src = narr.src;
      narr.src = null;
      try {
        src.stop();
      } catch (e) {
        /* already stopped */
      }
    }
    narr.wa = false;
    tick(false);
  }
  function stopListen() {
    narrHalt();
    const id = narr.id;
    if (narr.el) {
      narr.el.removeAttribute('src');
      narr.el.load();
    }
    narr.el = null;
    narr.id = narr.lang = narr.buf = null;
    narr.at = 0;
    narr.loading = false;
    narr.req++;
    resetBox(id);
  }
  function toggleListen(id) {
    const L = App.lang;
    App.audioSession();
    if (narr.id === id && narr.lang === L) {
      if (narr.loading) return;
      if (narrPlaying()) narrHalt();
      else narrPlay();
      return paintListen();
    }
    stopListen();
    const box = listenBox(id);
    const msg = box && box.querySelector('.listen-msg');
    if (msg) msg.hidden = true;
    narr.id = id;
    narr.lang = L;
    narr.loading = true;
    const req = ++narr.req;
    const url = App.base + `assets/audio/${L}/${id}.mp3`;
    const ctx = narrCtx(); // made inside the click, in case the fallback needs it
    const el = typeof Audio === 'function' ? new Audio() : null;
    const mine = () => req === narr.req;
    // at: where to continue, play: whether to play on (a seek in a paused clip does not)
    const fallback = async (at, play) => {
      if (!mine() || narr.buf) return;
      if (narr.el) {
        narr.el.pause();
        narr.el.removeAttribute('src');
        narr.el = null;
      }
      tick(false);
      narr.loading = true;
      paintListen();
      try {
        if (!ctx) throw new Error('no Web Audio');
        const r = await fetch(url);
        if (!r.ok) throw new Error(r.status + ' ' + id);
        const data = await r.arrayBuffer();
        const buf = await new Promise((res, rej) => {
          const p = ctx.decodeAudioData(data, res, rej);
          if (p && p.catch) p.catch(rej);
        });
        if (!mine()) return;
        narr.buf = buf;
        narr.loading = false;
        narr.at = at || 0;
        if (play === false) paintListen();
        else waPlay();
      } catch (e) {
        if (!mine()) return;
        console.warn('narration', e);
        stopListen();
        failListen(id);
      }
    };
    narr.fallback = fallback;
    if (!el) return fallback();
    narr.el = el;
    el.preload = 'auto';
    const live = () => mine() && narr.el === el;
    el.addEventListener('playing', () => {
      if (!live()) return;
      narr.loading = false;
      tick(true);
      paintListen();
    });
    el.addEventListener('pause', () => live() && (tick(false), paintListen()));
    el.addEventListener('ended', () => {
      if (!live()) return;
      tick(false);
      el.currentTime = 0;
      paintListen();
    });
    el.addEventListener('error', () => live() && fallback());
    el.src = url;
    paintListen();
    const p = el.play(); // inside the click: the moment a page may start sound
    if (p && p.catch) p.catch((e) => live() && e && e.name !== 'AbortError' && fallback());
  }
  function failListen(id) {
    const box = listenBox(id);
    const msg = box && box.querySelector('.listen-msg');
    if (!msg) return;
    msg.textContent = t('listenFail');
    msg.hidden = false;
  }
  function seekListen(id, f) {
    const dur = narrDur();
    if (narr.id !== id || !dur) return;
    f = Math.max(0, Math.min(1, f));
    if (narr.el) {
      const sk = narr.el.seekable;
      if (sk && sk.length && sk.end(sk.length - 1) >= f * dur - 0.5) {
        narr.el.currentTime = f * dur;
        return paintListen();
      }
      // a server that cannot send part of a file: go on from there in Web Audio
      return narr.fallback(f * dur, narrPlaying());
    }
    const was = narr.wa;
    narrHalt();
    narr.at = f * dur;
    if (was) waPlay();
    else paintListen();
  }
  // after every page change: a narration whose page is gone, or in the other language, stops
  function syncListen() {
    if (!narr.id) return;
    if (narr.lang !== App.lang || !listenBox(narr.id)) stopListen();
    else paintListen();
  }
  // a film starting pauses the narration (assets/js/player.js)
  App.pauseNarration = function () {
    if (narr.id && narrPlaying()) {
      narrHalt();
      paintListen();
    }
  };

  // ------------------------------------------------------------------ events
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-play]');
    if (b) {
      e.preventDefault();
      if (App.openFilm) App.openFilm(b.dataset.play, b, b.dataset.scene != null ? +b.dataset.scene : null);
      return;
    }
    const nb = e.target.closest('[data-listen]');
    if (nb) {
      e.preventDefault();
      toggleListen(nb.dataset.listen);
      return;
    }
    const bar = e.target.closest('.listen-bar');
    if (bar) {
      const r = bar.getBoundingClientRect();
      seekListen(bar.closest('.listen').dataset.id, (e.clientX - r.left) / r.width);
      return;
    }
    const lb = e.target.closest('.lang button');
    if (lb) App.setLang(lb.dataset.lang);
  });

  document.documentElement.lang = App.lang;
  renderChrome();
  route();
})();
