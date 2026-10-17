// Film player: a full-screen dialog that runs a FilmEngine with subtitles, title cards and simple controls.
import { t, pick, formatDuration } from "./i18n.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const STEPS = [1, 0.85, 0.72, 0.6, 0.5, 0.42];

export class Player {
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;
    this.lang = opts.lang || "en";
    this.subLang = this.lang;
    this.el = {
      title: $("#pTitle", root), sub: $("#pSub", root), close: $("#pClose", root), screen: $("#pScreen", root), canvas: $("#pCanvas", root),
      card: $("#pCard", root), names: $("#pNames", root), subs: $("#pSubs", root), loading: $("#pLoading", root), loadText: $("#pLoadText", root), meter: $("#pMeter", root),
      end: $("#pEnd", root), play: $("#pPlay", root), restart: $("#pRestart", root), track: $("#pTrack", root), fill: $("#pFill", root),
      marks: $("#pMarks", root), time: $("#pTime", root), langBtn: $("#pLang", root), full: $("#pFull", root),
    };
    this.engine = null;
    this.film = null;
    this.isOpen = false;
    this.playing = false;
    this.time = 0;
    this.step = 0;
    this.tick = this.tick.bind(this);
    this.wire();
    this.labels();
  }

  tt(k) { return t(k, this.lang); }

  labels() {
    const e = this.el;
    e.close.setAttribute("aria-label", this.tt("pClose"));
    e.play.textContent = this.playing ? this.tt("pPause") : this.tt("pPlay");
    e.restart.textContent = this.tt("pRestart");
    e.full.textContent = this.tt("pFull");
    e.langBtn.textContent = this.subLang.toUpperCase();
    e.langBtn.setAttribute("aria-label", `${this.tt("pSubs")}: ${this.subLang.toUpperCase()}`);
    e.loadText.textContent = this.tt("pLoading");
    e.screen.title = this.tt("pKeys");
  }

  setLang(l) {
    this.lang = l;
    this.subLang = l;
    this.labels();
    if (this.film) { this.header(); this.subKey = null; this.cues(); if (!this.el.end.hidden) this.showEnd(); }
  }

  header() {
    const id = this.id;
    this.el.title.textContent = pick(this.film?.title, this.lang) || this.opts.chapterTitle(id);
    this.el.sub.textContent = `· ${this.opts.chapterLabel(id)}`;
  }

  wire() {
    const e = this.el;
    e.close.addEventListener("click", () => this.close());
    e.play.addEventListener("click", () => this.toggle());
    e.restart.addEventListener("click", () => this.seek(0, true));
    e.langBtn.addEventListener("click", () => { this.subLang = this.subLang === "en" ? "tr" : "en"; this.labels(); this.subKey = null; this.cues(); });
    e.full.addEventListener("click", () => this.fullscreen());
    e.screen.addEventListener("click", (ev) => { if (!ev.target.closest("button, a") && this.film && e.end.hidden) this.toggle(); });
    // scrubbing
    let dragging = false;
    const at = (ev) => { const r = e.track.getBoundingClientRect(); return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)); };
    e.track.addEventListener("pointerdown", (ev) => { if (!this.film) return; dragging = true; e.track.setPointerCapture(ev.pointerId); this.seek(at(ev) * this.engine.duration); });
    e.track.addEventListener("pointermove", (ev) => { if (dragging) this.seek(at(ev) * this.engine.duration); });
    e.track.addEventListener("pointerup", () => { dragging = false; });
    e.track.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); ev.stopPropagation(); this.seek(this.time + (ev.key === "ArrowLeft" ? -5 : 5)); }
    });
    document.addEventListener("keydown", (ev) => {
      if (!this.isOpen) return;
      if (ev.key === "Escape") { if (!document.fullscreenElement) this.close(); }
      else if (ev.key === " " || ev.key === "k") { if (ev.target.closest && ev.target.closest("button")) return; ev.preventDefault(); this.toggle(); }
      else if (ev.key === "ArrowLeft") { ev.preventDefault(); this.seek(this.time - 5); }
      else if (ev.key === "ArrowRight") { ev.preventDefault(); this.seek(this.time + 5); }
      else if (ev.key === "f" || ev.key === "F") this.fullscreen();
      else if (ev.key === "Tab") this.trap(ev);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden && this.playing) this.pause(); });
    window.addEventListener("resize", () => { if (this.isOpen) this.fit(); });
    document.addEventListener("fullscreenchange", () => { if (this.isOpen) setTimeout(() => this.fit(), 50); });
    e.canvas.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); this.fail(this.tt("pFail")); });
  }

  trap(ev) {
    const f = [...this.root.querySelectorAll("button:not([disabled]), [tabindex='0'], a[href]")].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (ev.shiftKey && (i <= 0)) { ev.preventDefault(); f[f.length - 1].focus(); }
    else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
  }

  // at: start the film at this moment (seconds), e.g. where a figure first appears
  async open(id, at = 0) {
    this.opener = document.activeElement;
    this.id = id;
    this.isOpen = true;
    this.root.hidden = false;
    document.documentElement.style.overflow = "hidden";
    const e = this.el;
    e.end.hidden = true;
    e.card.className = "p-title";
    e.card.innerHTML = "";
    e.names.innerHTML = "";
    e.subs.innerHTML = "";
    e.loading.hidden = false;
    e.loading.innerHTML = `<div><span id="pLoadText">${esc(this.tt("pLoading"))}</span><div class="meter"><i id="pMeter"></i></div></div>`;
    e.loadText = $("#pLoadText", this.root);
    e.meter = $("#pMeter", this.root);
    e.fill.style.width = "0%";
    e.marks.innerHTML = "";
    e.time.textContent = "0:00 / 0:00";
    this.film = null;
    this.playing = false;
    this.labels();
    this.el.title.textContent = this.opts.chapterTitle(id);
    this.el.sub.textContent = `· ${this.opts.chapterLabel(id)}`;
    e.close.focus();
    const token = (this.token = {});
    try {
      if (!this.engine) {
        const { FilmEngine } = await import("./film/engine.js");
        try {
          this.engine = new FilmEngine(e.canvas, { lang: this.lang });
        } catch (err) {
          console.error(err);
          return this.fail(this.tt("pNoGL"));
        }
      }
      this.fit();
      const res = await fetch(`data/films/${id}.json`);
      if (!res.ok) throw new Error("film " + res.status);
      const film = await res.json();
      if (document.fonts?.ready) await document.fonts.ready;
      await this.engine.load(film, (p) => { if (this.token === token) this.el.meter.style.width = `${Math.round(p * 100)}%`; });
      if (this.token !== token || !this.isOpen) return;
      this.film = film;
      this.header();
      this.marks();
      this.fit();
      e.loading.hidden = true;
      this.time = Math.max(0, Math.min(this.engine.duration - 1, +at || 0));
      this.subKey = null;
      this.frames = 0;
      this.ema = 16;
      this.play();
      this.last = 0;
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(this.tick);
    } catch (err) {
      console.error(err);
      if (this.token === token) this.fail(this.tt("pFail"));
    }
  }

  fail(msg) {
    const e = this.el;
    e.loading.hidden = false;
    e.loading.innerHTML = `<div style="max-width:52ch;padding:0 20px;text-transform:none;letter-spacing:0">${esc(msg)}</div>`;
    this.playing = false;
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.playing = false;
    this.token = null;
    cancelAnimationFrame(this.raf);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.root.hidden = true;
    document.documentElement.style.overflow = "";
    if (this.engine) this.engine.dispose();
    this.film = null;
    if (this.opener && this.opener.focus) this.opener.focus();
  }

  fit() {
    if (!this.engine) return;
    const r = this.el.screen.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = r.width * dpr * STEPS[this.step];
    w = Math.min(1920, Math.max(320, w));
    const h = w / 2.39;
    this.engine.setSize(Math.round(w), Math.round(h));
    this.dirty = true;
  }

  marks() {
    const d = this.engine.duration;
    this.el.marks.innerHTML = this.engine.starts.slice(1).map((s) => `<i style="left:${(s / d) * 100}%"></i>`).join("");
  }

  play() {
    if (!this.film) return;
    if (this.time >= this.engine.duration - 0.05) this.time = 0;
    this.el.end.hidden = true;
    this.playing = true;
    this.labels();
  }
  pause() { this.playing = false; this.labels(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }

  seek(s, andPlay = false) {
    if (!this.film) return;
    this.time = Math.max(0, Math.min(this.engine.duration - 0.05, s));
    this.el.end.hidden = true;
    this.dirty = true;
    if (andPlay) this.play();
  }

  fullscreen() {
    const r = this.root;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (r.requestFullscreen) r.requestFullscreen().catch(() => {});
  }

  tick(now) {
    if (!this.isOpen) return;
    this.raf = requestAnimationFrame(this.tick);
    if (!this.film) return;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    const frameMs = this.last ? now - this.last : 16;
    this.last = now;
    if (this.playing) {
      this.time += dt;
      if (this.time >= this.engine.duration) { this.time = this.engine.duration - 0.001; this.playing = false; this.labels(); this.showEnd(); }
    }
    if (this.playing || this.dirty) {
      this.dirty = false;
      this.engine.renderAt(this.time);
      this.cues();
      this.engine.buildPending();
      if (this.playing) this.adapt(frameMs);
    }
    const f = this.time / this.engine.duration;
    this.el.fill.style.width = `${(f * 100).toFixed(2)}%`;
    this.el.track.setAttribute("aria-valuenow", String(Math.round(f * 100)));
    this.el.time.textContent = `${formatDuration(this.time)} / ${formatDuration(this.engine.duration)}`;
  }

  // Lower the internal resolution when frames are slow; raise it again when there is headroom.
  adapt(ms) {
    this.frames++;
    this.ema = this.ema * 0.93 + Math.min(ms, 200) * 0.07;
    if (this.frames < 40) return;
    if (this.ema > 40 && this.step < STEPS.length - 1) { this.step++; this.frames = 0; this.fit(); }
    else if (this.ema < 19 && this.step > 0 && this.frames > 240) { this.step--; this.frames = 0; this.fit(); }
  }

  cues() {
    if (!this.film) return;
    const c = this.engine.cuesAt(this.time);
    const L = this.subLang;
    const key = `${L}|${c.index}|${c.subs.map((s) => s.t + s.who).join(",")}|${c.title ? "T" : ""}|${c.names.map((n) => n.id).join(",")}`;
    if (key === this.subKey) return;
    this.subKey = key;
    this.nameCards(c.names, L);
    const card = this.el.card;
    if (c.title) {
      card.innerHTML = `<h2>${esc(pick(c.title, L))}</h2>${c.title.sub ? `<p>${esc(pick(c.title.sub, L))}</p>` : ""}`;
      requestAnimationFrame(() => card.classList.add("on"));
    } else card.classList.remove("on");
    const cast = this.engine.film?.cast || this.film.cast || {};
    this.el.subs.innerHTML = c.subs.map((s) => {
      const cls = s.who === "caption" ? "cap" : !s.who || s.who === "narrator" ? "narr" : "";
      const name = cls ? "" : pick(cast[s.who]?.name, L) || s.who;
      // *words* in a subtitle are set in italics (titles of papers, ships, foreign words)
      const text = esc(pick(s, L)).replace(/\*([^*]+)\*/g, "<em>$1</em>");
      return `<span class="p-sub ${cls}">${name ? `<b>${esc(name)}</b>` : ""}${text}</span>`;
    }).join("<br>");
    requestAnimationFrame(() => { for (const el of this.el.subs.children) el.classList.add("on"); });
  }

  // Name cards fade in and out on their own, so a card leaving and the next arriving can overlap.
  nameCards(list, L) {
    const box = this.el.names;
    box.lang = L;
    const cur = new Map([...box.children].filter((el) => !el.dataset.out).map((el) => [el.dataset.id, el]));
    for (const [id, el] of cur) {
      if (list.some((n) => n.id === id)) continue;
      el.dataset.out = "1";
      el.classList.remove("on");
      setTimeout(() => el.remove(), 900);
    }
    for (const n of list) {
      let el = cur.get(n.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "p-nm";
        el.dataset.id = n.id;
        box.appendChild(el);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
      }
      const nm = pick(n.name, L);
      // Turkish capitals for Turkish names only (VLADIMIR LENIN, not VLADİMİR LENİN)
      const nl = L === "tr" && !/[ğüşöçıİĞÜŞÖÇ]|Paşa|Bey\b/.test(nm) ? ' lang="en"' : "";
      const h = `<span class="nm-n"${nl}>${esc(nm)}</span>${n.role ? `<span class="nm-r">${esc(pick(n.role, L))}</span>` : ""}${n.aka ? `<span class="nm-a">${esc(pick(n.aka, L))}</span>` : ""}`;
      if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
    }
  }

  showEnd() {
    const e = this.el, L = this.lang;
    const next = this.opts.nextFilm(this.id);
    const src = this.film.sources || [];
    e.end.innerHTML = `<h3>${esc(this.tt("pEnd"))}</h3>
      <p style="max-width:60ch;margin:0;color:#cfc4aa;font-size:0.92rem">${esc(this.tt("pHonest"))}</p>
      ${src.length ? `<div><p style="margin:0 0 6px;font-size:0.74rem;letter-spacing:0.16em;text-transform:uppercase;color:#a89f88">${esc(this.tt("pCredits"))}</p><ol>${src.map((s) => `<li>${esc(pick(s, L))}</li>`).join("")}</ol></div>` : `<p style="margin:0;color:#a89f88;font-size:0.86rem">${esc(this.tt("pNoQuotes"))}</p>`}
      <div class="row">
        <button type="button" class="btn btn-primary" data-act="replay">${esc(this.tt("pReplay"))}</button>
        <button type="button" class="btn btn-ghost" data-act="read">${esc(this.tt("pRead"))}</button>
        ${next ? `<button type="button" class="btn btn-ghost" data-act="next">${esc(this.tt("pNext"))}</button>` : ""}
      </div>`;
    e.end.hidden = false;
    e.end.onclick = (ev) => {
      const b = ev.target.closest("[data-act]");
      if (!b) return;
      if (b.dataset.act === "replay") this.seek(0, true);
      else if (b.dataset.act === "read") { const id = this.id; this.close(); this.opts.onRead(id); }
      else if (b.dataset.act === "next" && next) this.open(next);
    };
    const first = e.end.querySelector("button");
    if (first) first.focus();
  }
}
