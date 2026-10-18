/* WW2 Chronicle — film player, lazy engine loader, hero and poster frames. */
(function () {
  'use strict';
  const App = window.App;
  const ENGINE = ['core', 'stage', 'post', 'fx', 'figures', 'props', 'sets', 'bust', 'bust3d', 'bust3d_style', 'shots', 'kits', 'kits2', 'kits3', 'world3d', 'people3d', 'sea3d', 'air3d', 'kits3d', 'docs3d', 'street3d', 'special3d', 'memorial3d', 'conf3d', 'voice3d', 'voice3d_expo', 'skysea3d', 'map', 'sound', 'film'];
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let enginePromise = null;

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = () => rej(new Error('failed ' + src));
      document.head.appendChild(s);
    });
  }
  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const faces = ['600 88px Cinzel', '500 34px Cinzel', '700 30px "Courier Prime"', '400 22px "Courier Prime"', 'italic 400 28px "Source Serif 4"', '400 34px "Source Serif 4"', '600 34px "Source Serif 4"', '700 34px "Source Sans 3"', '400 40px "Cedarville Cursive"'];
    return Promise.all(faces.map((f) => document.fonts.load(f).catch(() => null)));
  }
  App.loadEngine = function () {
    if (!enginePromise) {
      const have = window.NF && window.NF.Film && window.NF.KITS && window.NF.KITS.naval;
      const scripts = have ? Promise.resolve() : ENGINE.reduce((p, name) => p.then(() => loadScript(App.base + 'assets/film/' + name + '.js')), Promise.resolve());
      enginePromise = scripts.then(() => {
        window.NF.assetBase = App.base;
        return Promise.all([window.NF.loadGeo(App.base + 'data/geo.json'), fontsReady(), window.NF.B3 ? window.NF.B3.init(App.base) : null]);
      });
      enginePromise.catch(() => (enginePromise = null));
    }
    return enginePromise;
  };

  // shared offscreen renderer for stills (hero, posters): one WebGL context for all of them
  let still = null;
  function stillRenderer() {
    if (!still) {
      const cv = document.createElement('canvas');
      still = { cv, post: new NF.Post(cv), stage: new NF.Stage(1280) };
    }
    return still;
  }
  function drawStill(target, film, T, lang) {
    const S = stillRenderer();
    film.render(S.stage, S.post, T, { lang, reduced: true });
    const w = target.clientWidth || 800, h = target.clientHeight || 335;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    target.width = Math.round(w * dpr);
    target.height = Math.round(h * dpr);
    const g = target.getContext('2d');
    const src = S.cv;
    // cover-fit
    const sr = src.width / src.height, tr = target.width / target.height;
    let sw = src.width, sh = src.height, sx = 0, sy = 0;
    if (tr > sr) {
      sh = src.width / tr;
      sy = (src.height - sh) / 2;
    } else {
      sw = src.height * tr;
      sx = (src.width - sw) / 2;
    }
    g.drawImage(src, sx, sy, sw, sh, 0, 0, target.width, target.height);
  }

  const HERO = {
    id: '1940-09',
    title: { en: 'The Blitz', tr: 'Blitz' },
    scenes: [{ kit: 'city', params: { city: 'london', state: 'burning' }, lines: [] }],
  };
  // pre-rendered stills (tools/stills.js): cheaper than building a 3D world on page load
  function loadImg(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
  }
  function coverImg(target, im) {
    const w = target.clientWidth || 800, h = target.clientHeight || 335;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    target.width = Math.round(w * dpr);
    target.height = Math.round(h * dpr);
    const g = target.getContext('2d');
    const sr = im.naturalWidth / im.naturalHeight, tr = target.width / target.height;
    let sw = im.naturalWidth, sh = im.naturalHeight, sx = 0, sy = 0;
    if (tr > sr) {
      sh = sw / tr;
      sy = (im.naturalHeight - sh) / 2;
    } else {
      sw = sh * tr;
      sx = (im.naturalWidth - sw) / 2;
    }
    g.drawImage(im, sx, sy, sw, sh, 0, 0, target.width, target.height);
  }
  const HERO_STILLS = 4;
  App.renderHero = function (canvas) {
    if (!canvas) return;
    const box = canvas.parentNode;
    const live = () =>
      App.loadEngine()
        .then(() => {
          if (!document.body.contains(canvas)) return;
          const film = new NF.Film(HERO, { label: '', labelTr: '' });
          drawStill(canvas, film, NF.TITLE_DUR + 3.6, App.lang);
        })
        .catch((e) => console.warn('hero render skipped', e));
    // a slow cross-fade through stills from the films; the live render only if they are missing
    loadImg(App.base + 'assets/img/hero/1.jpg')
      .then((im) => {
        if (!document.body.contains(canvas)) return;
        coverImg(canvas, im);
        canvas.classList.add('hero-still');
        const t0 = performance.now();
        if (reduced || !box) return;
        let n = 1;
        const cycle = () => {
          if (!document.body.contains(canvas)) return;
          n = (n % HERO_STILLS) + 1;
          loadImg(App.base + 'assets/img/hero/' + n + '.jpg')
            .then((im2) => {
              if (!document.body.contains(canvas)) return;
              const c2 = canvas.cloneNode();
              c2.removeAttribute('id');
              c2.style.opacity = '0';
              // keep the slow drift of both layers in step
              c2.style.animationDelay = -((performance.now() - t0) / 1000) + 's';
              box.insertBefore(c2, canvas.nextSibling);
              coverImg(c2, im2);
              requestAnimationFrame(() => (c2.style.opacity = ''));
              setTimeout(() => {
                if (!document.body.contains(canvas)) return;
                coverImg(canvas, im2);
                c2.remove();
                setTimeout(cycle, 7000);
              }, 2600);
            })
            .catch(() => {});
        };
        setTimeout(cycle, 7000);
      })
      .catch(() => {
        if (window.requestIdleCallback) requestIdleCallback(live, { timeout: 1500 });
        else setTimeout(live, 300);
      });
  };
  App.renderPoster = function (canvas, brief, ch) {
    if (!canvas || !brief || !brief.scenes || !brief.scenes.length) return;
    const live = () =>
      App.loadEngine()
        .then(() => {
          if (!document.body.contains(canvas)) return;
          const film = new NF.Film(brief, metaFor(ch));
          // poster: the first dramatic scene (not the map or a document insert)
          const flat = { map: 1, telegram: 1 };
          const s0 = film.scenes.find((s) => !flat[s.sc.kit]) || film.scenes[0];
          drawStill(canvas, film, s0.start + s0.dur * 0.45, App.lang);
        })
        .catch((e) => console.warn('poster skipped', e));
    loadImg(App.base + 'assets/img/posters/' + ch.id + '.jpg')
      .then((im) => document.body.contains(canvas) && coverImg(canvas, im))
      .catch(() => {
        // no still on disk: draw one from the film once the page itself has settled
        if (window.requestIdleCallback) requestIdleCallback(live, { timeout: 2500 });
        else setTimeout(live, 500);
      });
  };
  function metaFor(ch) {
    return { label: App.chapterLabel(ch, 'en'), labelTr: App.chapterLabel(ch, 'tr'), nation: 'uk' };
  }

  // ------------------------------------------------------------------ player
  let P = null;
  function build() {
    const el = document.createElement('div');
    el.className = 'player';
    el.id = 'player';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = `
      <div class="top">
        <div class="ttl"><span id="pl-when"></span> · <b id="pl-title"></b></div>
        <div class="lang" role="group" aria-label="Language / Dil"><button type="button" data-lang="en" aria-pressed="false">EN</button><button type="button" data-lang="tr" aria-pressed="false">TR</button></div>
        <button class="x" id="pl-close" type="button"></button>
      </div>
      <div class="stagebox"><div class="frame" id="pl-frame">
        <canvas id="pl-canvas"></canvas>
        <div class="cap" id="pl-cap" aria-hidden="true"></div>
        <div class="subs" id="pl-subs" aria-live="polite"></div>
        <div class="spinner" id="pl-spin"></div>
      </div></div>
      <div class="bottom">
        <div class="scrub" id="pl-scrub" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="track"></div><div class="fill" id="pl-fill"></div><div class="knob" id="pl-knob"></div></div>
        <div class="row">
          <button class="ctl" id="pl-pp" type="button"></button>
          <span class="time" id="pl-time"></span>
          <span class="scene-name" id="pl-scene"></span>
          <span class="spacer"></span>
          <button class="ctl" id="pl-snd" type="button"></button>
          <button class="ctl" id="pl-fs" type="button"></button>
        </div>
        <div class="note" id="pl-note"></div>
      </div>`;
    document.body.appendChild(el);
    const q = (s) => el.querySelector(s);
    P = {
      el,
      canvas: q('#pl-canvas'),
      frame: q('#pl-frame'),
      cap: q('#pl-cap'),
      subs: q('#pl-subs'),
      spin: q('#pl-spin'),
      scrub: q('#pl-scrub'),
      fill: q('#pl-fill'),
      knob: q('#pl-knob'),
      pp: q('#pl-pp'),
      time: q('#pl-time'),
      scene: q('#pl-scene'),
      fs: q('#pl-fs'),
      snd: q('#pl-snd'),
      close: q('#pl-close'),
      when: q('#pl-when'),
      title: q('#pl-title'),
      note: q('#pl-note'),
      stage: null,
      post: null,
      film: null,
      T: 0,
      playing: false,
      raf: 0,
      last: 0,
      lastDraw: 0,
      opener: null,
      ch: null,
      marks: [],
      ac: null,
      sound: null,
      narration: null,
      vload: {},
    };
    P.close.addEventListener('click', close);
    P.pp.addEventListener('click', () => (P.playing ? pause() : play()));
    P.fs.addEventListener('click', toggleFs);
    P.snd.addEventListener('click', toggleSound);
    const seekAt = (clientX) => {
      if (!P.film) return;
      const r = P.scrub.getBoundingClientRect();
      P.T = Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * P.film.duration;
      draw(true);
    };
    let drag = false;
    P.scrub.addEventListener('pointerdown', (e) => {
      drag = true;
      P.scrub.setPointerCapture(e.pointerId);
      seekAt(e.clientX);
    });
    P.scrub.addEventListener('pointermove', (e) => drag && seekAt(e.clientX));
    P.scrub.addEventListener('pointerup', () => (drag = false));
    P.scrub.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') seek(5);
      if (e.key === 'ArrowLeft') seek(-5);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === ' ' || e.key === 'k') {
        if (e.target.tagName !== 'BUTTON') {
          e.preventDefault();
          P.playing ? pause() : play();
        }
      } else if (e.key === 'ArrowRight' && e.target !== P.scrub) seek(5);
      else if (e.key === 'ArrowLeft' && e.target !== P.scrub) seek(-5);
      else if (e.key === 'f') toggleFs();
      else if (e.key === 'm') toggleSound();
    });
    window.addEventListener('resize', () => P && !P.el.hidden && sizeStage());
    // a hidden tab stops the film's clock, so stop the sound's as well
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) voiceOff();
      if (!P.ac) return;
      if (document.hidden) P.ac.suspend().catch(() => {});
      else if (P.playing && soundOn && !P.el.hidden) P.ac.resume().catch(() => {});
    });
    App.listeners.push(() => {
      if (P && !P.el.hidden) {
        labels();
        draw(true);
      }
    });
  }
  function labels() {
    const L = App.lang;
    P.close.textContent = L === 'tr' ? 'Kapat ✕' : 'Close ✕';
    P.pp.textContent = P.playing ? (L === 'tr' ? 'Duraklat' : 'Pause') : L === 'tr' ? 'Oynat' : 'Play';
    P.fs.textContent = L === 'tr' ? 'Tam ekran' : 'Fullscreen';
    P.snd.textContent = soundOn ? (L === 'tr' ? '♪ Ses açık' : '♪ Sound on') : L === 'tr' ? '♪ Ses kapalı' : '♪ Sound off';
    P.snd.setAttribute('aria-pressed', String(soundOn));
    P.note.textContent = L === 'tr' ? 'Tarihî kayıtlara dayanan dramatizasyon · her sözün kaynağı filmin altında listelenir' : 'A dramatisation based on the historical record · every line is sourced beneath the film';
    const n = P.narration;
    if (n && n.voice) P.note.textContent += L === 'tr' ? ` · Seslendirme: ayın sesli özeti, ${n.voice.tr || n.voice.en} (ElevenLabs); altyazılar filmin kendi sözlerini gösterir` : ` · Voice-over: the month’s spoken summary, read by ${n.voice.en} (ElevenLabs); the subtitles show the film’s own lines`;
    P.el.setAttribute('aria-label', L === 'tr' ? 'Film oynatıcı' : 'Film player');
    P.el.querySelectorAll('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === L)));
    if (P.ch) {
      P.when.textContent = App.chapterLabel(P.ch);
      const brief = P.film && P.film.brief;
      P.title.textContent = (brief && brief.title && (brief.title[L] || brief.title.en)) || '';
    }
  }
  function sizeStage() {
    const w = P.frame.clientWidth || 960;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const target = Math.max(640, Math.min(window.innerWidth < 700 ? 960 : 1600, Math.round(w * dpr)));
    if (!P.stage) P.stage = new NF.Stage(target);
    else if (Math.abs(P.stage.pw - target) > 60) P.stage.resize(target);
    draw(true);
  }
  function fmt(s) {
    s = Math.max(0, Math.floor(s));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function draw(force) {
    if (!P.film || !P.stage) return;
    const now = performance.now();
    if (!force && now - P.lastDraw < 1000 / 30) return;
    P.lastDraw = now;
    const L = App.lang;
    P.film.render(P.stage, P.post, P.T, { lang: L, reduced });
    const tx = P.film.textAt(P.T, L);
    // place/date caption with a typewriter reveal
    if (tx.caption && tx.captionT > 0.35 && tx.captionT < 6.2) {
      const n = Math.floor((tx.captionT - 0.35) * 30);
      P.cap.textContent = tx.caption.slice(0, n);
      P.cap.classList.add('on');
    } else P.cap.classList.remove('on');
    // subtitles
    const line = tx.line;
    const key = line ? line.start + '|' + L : '';
    if (key !== P.subKey) {
      P.subKey = key;
      if (line) {
        const who = line.speaker && line.speaker !== 'narrator' ? NF.charName(line.speaker, L) : '';
        const narr = line.type === 'narration';
        P.subs.innerHTML = (who ? `<div class="who">${App.esc(who)}</div>` : '') + `<span class="txt${narr ? ' narr' : ''}">${App.esc(line[L] || line.en)}</span>`;
      } else P.subs.innerHTML = '';
    }
    const pct = (P.T / P.film.duration) * 100;
    P.fill.style.width = pct + '%';
    P.knob.style.left = pct + '%';
    P.scrub.setAttribute('aria-valuenow', String(Math.round(pct)));
    P.time.textContent = `${fmt(P.T)} / ${fmt(P.film.duration)}`;
    const a = P.film.at(P.T);
    P.scene.textContent = a.kind === 'scene' && a.s.sc.caption ? a.s.sc.caption[L] || a.s.sc.caption.en : '';
  }
  function loop(ts) {
    P.raf = requestAnimationFrame(loop);
    if (!P.playing) return;
    const dt = Math.min(0.1, (ts - (P.last || ts)) / 1000);
    P.last = ts;
    P.T += dt;
    if (P.T >= P.film.duration) {
      P.T = P.film.duration;
      pause();
      ended();
    }
    draw(false);
    if (soundOn) syncVoice();
    if (P.sound && soundOn) {
      if (P.vmode === 'wa' && !P.vload[App.lang]) voiceFor(App.lang);
      P.sound.update(P.T, P.playing, App.lang);
    }
  }
  function play() {
    if (!P.film) return;
    if (P.T >= P.film.duration - 0.05) P.T = 0;
    P.playing = true;
    P.last = 0;
    if (soundOn) wake();
    labels();
  }
  function pause() {
    P.playing = false;
    voiceOff();
    if (P.ac) P.ac.suspend().catch(() => {});
    labels();
  }

  // ------------------------------------------------------------------ sound
  // assets/film/sound.js synthesises it from each scene. Browsers let a page start sound only from
  // a click, so the audio context is made or woken inside the click that opens or plays a film.
  // (a new key, so a Sound button switched off before the films had voices starts on again)
  let soundOn = true;
  try {
    soundOn = localStorage.getItem('ww2sound2') !== 'off';
  } catch (e) {
    /* storage unavailable */
  }
  function wake() {
    if (App.audioSession) App.audioSession();
    if (!P.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        P.ac = new AC();
      } catch (e) {
        return null;
      }
    }
    if (P.ac.state !== 'running') P.ac.resume().catch(() => {});
    return P.ac;
  }
  function soundFor(film) {
    if (!soundOn || !window.NF.Sound || !wake()) return;
    try {
      if (!P.sound) P.sound = new NF.Sound(P.ac);
      P.sound.setFilm(film);
      P.sound.setEnabled(true);
      P.vload = {};
      if (P.vmode === 'wa') voiceFor(App.lang);
    } catch (e) {
      console.warn('sound unavailable', e);
      P.sound = null;
    }
  }
  // ------------------------------------------------------------------ voice-over
  // The month's narration (an ElevenLabs recording) is the film's voice-over, from VOICE_AT on. It
  // plays in a media element kept in step with the film clock: media elements stream, need no
  // Web Audio, and phones do not mute them with the silent switch. The element is started (muted)
  // inside the click that opens the film, so it may play later without one. If it cannot play or
  // seek, the clip is decoded and the sound engine plays it instead (vmode 'wa', voiceFor).
  const VOICE_AT = 1.0;
  const clipUrl = (lang, id) => App.base + `assets/audio/${lang}/${id || P.ch.id}.mp3`;
  function unlockVoice(id) {
    if (typeof Audio !== 'function' || !id) return;
    const el = P.vel || (P.vel = new Audio());
    el.preload = 'auto';
    el.muted = true;
    P.vsrc = clipUrl(App.lang, id);
    el.src = P.vsrc;
    P.vunlock = true;
    const done = () => {
      if (P.vunlock) el.pause();
      P.vunlock = false;
      el.muted = false;
    };
    const p = el.play();
    if (p && p.then) p.then(done, done);
    else done();
  }
  function voiceOff() {
    if (P && P.vel && !P.vel.paused) P.vel.pause();
    if (P && P.vmode === 'el' && P.sound) P.sound.duck(false);
  }
  function syncVoice() {
    if (P.vmode !== 'el') return;
    const n = P.narration, L = App.lang, el = P.vel;
    if (!el || !n || !n.secs || !n.secs[L]) return voiceOff();
    if (el.error) return toWebAudio();
    const url = clipUrl(L);
    if (P.vsrc !== url) {
      P.vsrc = url;
      el.src = url;
      P.vwant = true;
    }
    // a jump of the film clock (a seek, a replay): the voice follows it
    if (P.vT == null || Math.abs(P.T - P.vT) > 0.5) P.vwant = true;
    P.vT = P.T;
    const pos = P.T - VOICE_AT;
    if (!(P.playing && pos > -0.05 && pos < n.secs[L] - 0.25)) return voiceOff();
    if (P.vwant) {
      if (el.readyState < 1) return; // the clip's header is not in yet
      if (pos > 0.3) {
        const sk = el.seekable;
        if (!(sk && sk.length && sk.end(sk.length - 1) >= pos)) return toWebAudio(); // a server that cannot send part of a file
        el.currentTime = pos;
      } else el.currentTime = 0;
      P.vwant = false;
    }
    if (el.paused) {
      P.vunlock = false;
      el.muted = false;
      const p = el.play();
      if (p && p.catch) p.catch((e) => e && e.name === 'NotAllowedError' && toWebAudio());
    }
    if (P.sound) P.sound.duck(true);
  }
  function toWebAudio() {
    if (P.vmode !== 'el') return;
    voiceOff();
    P.vmode = 'wa';
    if (P.vel) P.vel.removeAttribute('src');
    P.vsrc = null;
    P.vload = {};
    voiceFor(App.lang);
  }
  // the Web Audio way: fetched and decoded for the language being shown, the first time it plays
  async function voiceFor(lang) {
    const film = P.film, ch = P.ch, n = P.narration;
    if (!P.sound || !film || !ch || !n || !n.secs || !n.secs[lang] || P.vload[lang]) return;
    P.vload[lang] = true;
    try {
      const r = await fetch(App.base + `assets/audio/${lang}/${ch.id}.mp3`);
      if (!r.ok) throw new Error(r.status + ' ' + ch.id);
      const data = await r.arrayBuffer();
      const buf = await new Promise((res, rej) => {
        const p = P.ac.decodeAudioData(data, res, rej);
        if (p && p.catch) p.catch(rej);
      });
      if (P.film === film && P.sound && P.sound.film === film) P.sound.setVoice(lang, buf);
    } catch (e) {
      console.warn('narration unavailable', e);
    }
  }
  function toggleSound() {
    soundOn = !soundOn;
    if (!soundOn) voiceOff();
    try {
      localStorage.setItem('ww2sound2', soundOn ? 'on' : 'off');
    } catch (e) {
      /* ignore */
    }
    if (soundOn) {
      if (P.film) soundFor(P.film);
      if (P.ch && P.vmode === 'el') unlockVoice(P.ch.id);
    } else if (P.sound) {
      P.sound.setEnabled(false);
      setTimeout(() => !soundOn && P.ac && P.ac.suspend().catch(() => {}), 400);
    }
    labels();
  }
  function seek(d) {
    if (!P.film) return;
    P.T = Math.max(0, Math.min(P.film.duration, P.T + d));
    draw(true);
  }
  function ended() {
    const L = App.lang;
    const idx = App.index;
    const pos = idx ? idx.chapters.findIndex((c) => c.id === P.ch.id) : -1;
    const next = pos >= 0 ? idx.chapters[pos + 1] : null;
    P.subs.innerHTML = `<div style="pointer-events:auto;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
      <button class="ctl" type="button" id="pl-replay">${L === 'tr' ? '↺ Yeniden oynat' : '↺ Play again'}</button>
      ${next && next.film ? `<button class="ctl" type="button" data-play="${App.esc(next.id)}">${L === 'tr' ? 'Sonraki: ' : 'Next: '}${App.esc(App.chapterLabel(next))} ▶</button>` : ''}</div>`;
    P.subKey = 'ended';
    const r = P.subs.querySelector('#pl-replay');
    if (r) r.addEventListener('click', () => {
      P.T = 0;
      P.subKey = '';
      play();
    });
  }
  function toggleFs() {
    const el = P.el;
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    } catch (e) {
      /* fullscreen not available */
    }
  }
  // at: optional scene index to start from (the Characters pages open a film where someone appears)
  async function open(id, opener, at) {
    if (!P) build();
    // still inside the click: the only moment a page may start sound
    if (soundOn) wake();
    if (App.pauseNarration) App.pauseNarration();
    // the voice-over's media element, started inside this click (see unlockVoice)
    P.vmode = typeof Audio === 'function' ? 'el' : 'wa';
    P.vT = null;
    if (soundOn) unlockVoice(id);
    const idx = App.index || (App.index = await App.json('data/index.json'));
    const ch = idx.chapters.find((c) => c.id === id);
    if (!ch) return;
    P.opener = opener || document.activeElement;
    P.ch = ch;
    P.film = null;
    P.narration = null;
    P.T = 0;
    P.subKey = '';
    P.subs.innerHTML = '';
    P.cap.classList.remove('on');
    P.el.hidden = false;
    document.body.style.overflow = 'hidden';
    P.spin.textContent = App.lang === 'tr' ? 'Film hazırlanıyor…' : 'Preparing the film…';
    P.spin.hidden = false;
    labels();
    P.close.focus();
    try {
      const [brief, narration] = await Promise.all([App.filmBrief(id), App.narrationOf(id), App.loadEngine()]);
      if (P.ch !== ch) return;
      P.narration = narration;
      if (!P.post) P.post = new NF.Post(P.canvas);
      const film = new NF.Film(brief, metaFor(ch));
      const from = at != null && film.scenes[at] ? at : 0;
      // build the sets of the first two scenes while the spinner shows, so the film starts
      // without a stall (the rest are built at their cuts, in the dip to black)
      for (const sc of film.scenes.slice(from, from + 2)) {
        await new Promise((r) => setTimeout(r, 30));
        if (P.ch !== ch) return;
        try {
          film.render(P.stage || (P.stage = new NF.Stage(960)), P.post, sc.start + sc.dur * 0.3, { lang: App.lang, reduced });
        } catch (e) {
          /* the scene draws itself (or its flat fallback) when it plays */
        }
      }
      if (P.ch !== ch) return;
      P.film = film;
      // start a moment before the scene, in the dip to black
      if (from) P.T = Math.max(0, film.scenes[from].start - 0.4);
      soundFor(film);
      sizeStage();
      labels();
      P.spin.hidden = true;
      if (!P.raf) P.raf = requestAnimationFrame(loop);
      play();
    } catch (e) {
      console.error(e);
      P.spin.textContent = App.lang === 'tr' ? 'Film yüklenemedi.' : 'The film could not be loaded.';
    }
  }
  function close() {
    if (!P) return;
    pause();
    if (P.sound) P.sound.stop();
    if (P.vel) P.vel.removeAttribute('src');
    P.vsrc = null;
    if (P.raf) cancelAnimationFrame(P.raf);
    P.raf = 0;
    P.el.hidden = true;
    document.body.style.overflow = '';
    try {
      if (document.fullscreenElement) document.exitFullscreen();
    } catch (e) {
      /* ignore */
    }
    if (P.opener && P.opener.focus) P.opener.focus();
  }
  App.openFilm = open;
  App.closeFilm = close;
  // used by the automated QA scripts: the film's sound engine, and a jump to a moment holding the frame
  App.__sound = () => P && P.sound;
  App.__voice = () => P && { mode: P.vmode, playing: !!(P.vel && !P.vel.paused), at: P.vel ? +P.vel.currentTime.toFixed(1) : null, src: P.vsrc ? P.vsrc.split('/').slice(-2).join('/') : null };
  // jump to a moment and hold the frame
  App.__seek = function (T) {
    if (!P || !P.film) return;
    pause();
    P.T = Math.max(0, Math.min(P.film.duration, T));
    P.subKey = '';
    draw(true);
  };
})();
