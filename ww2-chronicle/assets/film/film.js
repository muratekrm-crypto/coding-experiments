/* Noir Film engine — film runtime: builds shots from a brief, schedules subtitles, renders frames. */
(function () {
  'use strict';
  const NF = window.NF;

  const LEAD = 1.1, GAP = 0.3, TAIL = 1.3;
  const TITLE_DUR = 5.2, END_DUR = 5.5, FADE = 0.45;

  function lineDur(L) {
    const n = Math.max((L.en || '').length, (L.tr || '').length);
    return NF.clamp(1.5 + n / 15.5, 2.6, 9.5);
  }
  NF.lineDur = lineDur;

  class Film {
    constructor(brief, meta) {
      this.brief = brief;
      this.meta = meta || {};
      this.id = brief.id;
      if (brief.newCharacters) {
        NF.EXTRA_CHAR = NF.EXTRA_CHAR || {};
        for (const c of brief.newCharacters) NF.EXTRA_CHAR[c.id] = c;
      }
      this.scenes = [];
      let t = TITLE_DUR;
      const film = { id: brief.id, nation: this.meta.nation, meta: this.meta, scenes: brief.scenes || [] };
      for (const sc of brief.scenes || []) {
        const kit = NF.KITS[sc.kit] || NF.KITS.fallback;
        let shot;
        try {
          shot = kit(sc, film);
        } catch (e) {
          console.error('kit failed', sc.kit, e);
          shot = NF.KITS.fallback(sc, film);
        }
        // subtitle schedule (language independent timing)
        const lines = [];
        let lt = LEAD;
        for (const L of sc.lines || []) {
          const d = lineDur(L);
          lines.push({ speaker: L.speaker, type: L.type, en: L.en, tr: L.tr, start: lt, end: lt + d });
          lt += d + GAP;
        }
        const dur = Math.max(shot.minDur || 6, lt - GAP + TAIL);
        this.scenes.push({ sc, shot, start: t, dur, lines });
        t += dur;
      }
      this.duration = t + END_DUR;
      this.endStart = t;
    }

    // locate scene & local time
    at(T) {
      if (T < TITLE_DUR) return { kind: 'title', t: T };
      if (T >= this.endStart) return { kind: 'end', t: T - this.endStart };
      for (let i = 0; i < this.scenes.length; i++) {
        const s = this.scenes[i];
        if (T < s.start + s.dur) return { kind: 'scene', i, s, t: T - s.start };
      }
      return { kind: 'end', t: 0 };
    }

    // text state for overlays at time T
    textAt(T, lang) {
      const a = this.at(T);
      const out = { caption: null, captionT: 0, line: null, lineT: 0, kind: a.kind };
      if (a.kind !== 'scene') return out;
      const s = a.s;
      if (s.sc.caption) {
        out.caption = s.sc.caption[lang] || s.sc.caption.en;
        out.captionT = a.t;
      }
      for (const L of s.lines) {
        if (a.t >= L.start && a.t < L.end) {
          out.line = L;
          out.lineT = a.t - L.start;
          break;
        }
      }
      return out;
    }

    render(stage, post, T, opts) {
      opts = opts || {};
      const lang = opts.lang || 'en';
      NF.lang = lang;
      const a = this.at(T);
      let fade = 0, flash = 0, flicker = 1;
      const tt = T;
      flicker = 1 - 0.035 * NF.n1(tt * 18, 3) - 0.02 * NF.n1(tt * 5, 9);
      let grade = {};
      if (a.kind === 'title' || a.kind === 'end') {
        const dur = a.kind === 'title' ? TITLE_DUR : END_DUR;
        stage.begin(a.t, dur, { x: NF.W / 2, y: NF.H / 2, z: 1 + a.t * 0.01 }, 1);
        this._card(stage, a.t, dur, a.kind, lang);
        fade = 1 - NF.smooth(0, 0.9, a.t) * (1 - NF.smooth(dur - 0.9, dur, a.t));
        grade = { sat: 0.5, bloom: 0.8, thresh: 0.35, ink: 0 };
      } else {
        const s = a.s;
        const info = { dur: s.dur, p: a.t / s.dur, lines: s.lines, lang, speaker: null, lineT: 0, film: this };
        for (const L of s.lines) if (a.t >= L.start - 0.1 && a.t < L.end + 0.15) {
          info.speaker = L.speaker;
          info.lineT = a.t - L.start;
        }
        const cam = s.shot.cam ? s.shot.cam(a.t, info) : { x: NF.W / 2, y: NF.H / 2, z: 1 };
        stage.begin(a.t, s.dur, cam, NF.seedOf(this.id + a.i));
        try {
          s.shot.draw(stage, a.t, info);
        } catch (e) {
          console.error('draw failed', s.sc.kit, e);
        }
        if (s.shot.post) {
          const pf = s.shot.post(a.t, info) || {};
          flash = pf.flash || 0;
          if (pf.flicker != null) flicker *= pf.flicker;
          if (pf.fade) fade = Math.max(fade, pf.fade);
        }
        grade = s.shot.grade || {};
        // dip to black between scenes
        const fin = 1 - NF.smooth(0, FADE, a.t);
        const fout = NF.smooth(s.dur - FADE, s.dur, a.t);
        fade = Math.max(fade, fin, fout);
      }
      const weave = opts.reduced ? [0, 0] : [(NF.n1(tt * 7, 1) - 0.5) * 0.0011, (NF.n1(tt * 6, 2) - 0.5) * 0.0016];
      post.render(stage.main, grade, { time: tt, fade, flash, flicker, weave, reduced: opts.reduced });
      return a;
    }

    _card(S, t, dur, kind, lang) {
      const meta = this.meta || {};
      const title = (this.brief.title && (this.brief.title[lang] || this.brief.title.en)) || '';
      S.world(0.2, (g) => {
        g.fillStyle = '#030304';
        g.fillRect(-800, -500, NF.W + 1600, NF.H + 1000);
        NF.fx.band(g, t, { y: NF.H * 0.55, h: 520, color: '#39424e', alpha: 0.22, speed: 10, seed: 3, tex: 'fog' });
        NF.fx.band(g, t, { y: NF.H * 0.35, h: 420, color: '#4a3a30', alpha: 0.12, speed: -6, seed: 9, tex: 'fog' });
      });
      S.screen((g) => {
        const k = NF.smooth(0.3, 1.8, t);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (kind === 'title') {
          const when = lang === 'tr' ? meta.labelTr || meta.label || '' : meta.label || '';
          g.fillStyle = `rgba(214,190,140,${0.9 * k})`;
          g.font = `600 30px ${NF.fonts.mono}`;
          g.fillText(spaced(when.toUpperCase()), NF.W / 2, NF.H / 2 - 120);
          g.fillStyle = `rgba(236,230,218,${k})`;
          g.font = `600 ${title.length > 34 ? 70 : 88}px ${NF.fonts.title}`;
          g.fillText(title.toUpperCase(), NF.W / 2, NF.H / 2 - 10);
          g.fillStyle = `rgba(150,40,36,${0.9 * k})`;
          g.fillRect(NF.W / 2 - 120 * k, NF.H / 2 + 70, 240 * k, 3);
          g.fillStyle = `rgba(180,175,165,${0.8 * NF.smooth(1.2, 2.4, t)})`;
          g.font = `italic 400 28px ${NF.fonts.serif}`;
          const series = lang === 'tr' ? 'İkinci Dünya Savaşı · Ay Ay Kronik' : 'The Second World War · A Monthly Chronicle';
          g.fillText(series, NF.W / 2, NF.H / 2 + 125);
        } else {
          g.fillStyle = `rgba(214,190,140,${0.85 * k})`;
          g.font = `600 30px ${NF.fonts.mono}`;
          g.fillText(spaced(lang === 'tr' ? 'KAYNAKLAR VE DİYALOG NOTLARI' : 'SOURCES AND DIALOGUE NOTES'), NF.W / 2, NF.H / 2 - 60);
          g.fillStyle = `rgba(230,224,212,${k})`;
          g.font = `400 34px ${NF.fonts.serif}`;
          g.fillText(lang === 'tr' ? 'Bu filmdeki sözlerin kaynakları filmin altında listelenmiştir.' : 'The sources for every line of dialogue are listed beneath this film.', NF.W / 2, NF.H / 2 + 10);
          g.font = `italic 400 26px ${NF.fonts.serif}`;
          g.fillStyle = `rgba(170,165,155,${0.8 * k})`;
          g.fillText(lang === 'tr' ? 'Canlandırma: tarihî kayıtlara dayalı dramatizasyon' : 'A dramatisation based on the historical record', NF.W / 2, NF.H / 2 + 70);
        }
      });
    }
  }
  function spaced(s) {
    return s.split('').join(' ');
  }
  NF.Film = Film;
  NF.TITLE_DUR = TITLE_DUR;

  // fallback kit: moody landscape with fog, used if a kit is unknown
  NF.KITS = NF.KITS || {};
  NF.KITS.fallback = function (scene, film) {
    const seed = NF.seedOf(film.id + 'fb');
    return {
      minDur: 6,
      cam: (t, info) => ({ x: 960, y: 402, z: 1 + 0.12 * (t / info.dur) }),
      draw: (S, t) => {
        S.world(0.1, (g) => NF.fx.sky(g, 'storm'));
        S.world(0.3, (g) => NF.sets.ridge(g, { y: 560, amp: 60, seed, color: '#0d1014' }));
        S.world(0.6, (g) => NF.fx.fog(g, t, { y: 600, h: 300, color: '#5a6470', alpha: 0.3, seed }));
        S.world(0.8, (g) => NF.sets.ground(g, { y: 620, seed }));
        S.world(1.2, (g) => NF.fx.rain(g, t, { alpha: 0.22, seed }));
      },
    };
  };
})();
