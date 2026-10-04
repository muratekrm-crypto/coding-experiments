#!/usr/bin/env node
/* Builds the static site from content/*.js and js/films/*.js.
   usage: node tools/build.js          → writes index.html, 1914–1918.html, perspectives.html, films.html, sources.html
          node tools/build.js --dist   → also writes dist/ for the Artifact preview (main page without its own skeleton) */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const DIST = process.argv.includes("--dist");
const P = require(path.join(ROOT, "content/pages.js"));
const FACTS = require(path.join(ROOT, "content/factcheck.js"));
const YEARS = [1914, 1915, 1916, 1917, 1918];
const ENGINE = ["core", "geo-land", "geo-places", "art", "actors", "figures", "fx", "sets", "sets2", "player"].map(m => "js/film/" + m + ".js");
const FILM_FILES = { 1914: ["1914.js", "1914b.js"], 1915: ["1915.js"], 1916: ["1916.js"], 1917: ["1917.js"], 1918: ["1918.js"] };
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

/* ---------- load films (without a browser) for titles, parts and running times ---------- */
function loadFilms() {
  const stub = () => new Proxy(function () {}, { get: () => stub(), apply: () => stub() });
  const ctx = { console, Math, JSON, Object, Array, String, Number, Promise, setTimeout, performance: { now: () => 0 } };
  ctx.window = ctx;
  ctx.document = { createElement: () => ({ getContext: () => stub() }), documentElement: { getAttribute: () => "en", classList: { add() {}, remove() {} } }, addEventListener() {}, querySelectorAll: () => [], fonts: null };
  vm.createContext(ctx);
  const run = f => { const p = path.join(ROOT, f); if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, "utf8"), ctx, { filename: f }); };
  ENGINE.forEach(run);
  run("js/films/speakers.js");
  Object.keys(FILM_FILES).forEach(y => FILM_FILES[y].forEach(f => run("js/films/" + f)));
  const out = {};
  Object.keys(ctx.GW.FILMS).forEach(id => {
    const f = ctx.GW.FILMS[id], C = ctx.GW.compileFilm(f);
    out[id] = { title: f.title, date: f.date, dur: C.dur, parts: C.topics.map(t => ({ title: t.title, dur: t.t1 - t.t0 })) };
  });
  return out;
}
const FILMS = loadFilms();

/* ---------- ledgers ---------- */
function loadLedgers() {
  const rows = [], seen = new Set();
  fs.readdirSync(path.join(ROOT, "research")).filter(f => /-sources\.tsv$/.test(f)).sort().forEach(f => {
    const sheet = f.replace("-sources.tsv", "");
    fs.readFileSync(path.join(ROOT, "research", f), "utf8").split("\n").forEach(line => {
      const cols = line.split("\t"); const i = cols.findIndex(c => /^https?:\/\//.test(c.trim()));
      if (i < 0) return;
      const url = cols[i].trim(), title = (cols.slice(0, i).join(" ").trim() || url), used = /^y/i.test((cols[i + 1] || "").trim());
      rows.push({ sheet, url, title, used }); seen.add(url);
    });
  });
  return { rows, unique: seen.size };
}
const LEDGER = loadLedgers();

/* ---------- helpers ---------- */
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fill = s => String(s).replace(/LEDGER_ROWS/g, LEDGER.rows.length.toLocaleString("en-GB")).replace(/LEDGER_UNIQUE/g, LEDGER.unique.toLocaleString("en-GB"));
const fillTr = s => String(s).replace(/LEDGER_ROWS/g, LEDGER.rows.length.toLocaleString("tr-TR")).replace(/LEDGER_UNIQUE/g, LEDGER.unique.toLocaleString("tr-TR"));
/* bilingual inline: <tag class="l-en" lang="en">…</tag><tag class="l-tr" lang="tr">…</tag> */
function t(pair, tag, cls) {
  tag = tag || "span"; const c = cls ? " " + cls : "";
  if (!Array.isArray(pair)) return "<" + tag + (cls ? ' class="' + cls + '"' : "") + ">" + esc(pair) + "</" + tag + ">";
  return "<" + tag + ' class="l-en' + c + '" lang="en">' + esc(fill(pair[0])) + "</" + tag + "><" + tag + ' class="l-tr' + c + '" lang="tr">' + esc(fillTr(pair[1])) + "</" + tag + ">";
}
function paras(pp, cls) {
  if (!pp) return "";
  return '<div class="l-en' + (cls ? " " + cls : "") + '" lang="en">' + pp[0].map(p => "<p>" + esc(fill(p)) + "</p>").join("") + "</div>" +
    '<div class="l-tr' + (cls ? " " + cls : "") + '" lang="tr">' + pp[1].map(p => "<p>" + esc(fillTr(p)) + "</p>").join("") + "</div>";
}
const pick = (v, l) => Array.isArray(v) ? v[l === "tr" ? 1 : 0] : v;
function fmt(ms) { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

/* ---------- page shell ---------- */
function shell(o) {
  const titleEn = o.title[0], titleTr = o.title[1];
  const head =
    "<title>" + esc(titleEn) + "</title>\n" +
    '<meta name="description" content="' + esc(o.desc || "A bilingual month-by-month chronicle of the First World War, with an animated film for every month.") + '">\n' +
    '<meta name="gw-title-en" content="' + esc(titleEn) + '"><meta name="gw-title-tr" content="' + esc(titleTr) + '">\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,500;0,6..96,600;0,6..96,700;1,6..96,500&family=Courier+Prime:wght@400;700&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&display=swap">\n' +
    '<link rel="stylesheet" href="css/site.css"><link rel="stylesheet" href="css/film.css">\n' +
    '<script>try{var l=localStorage.getItem("gw-lang");if(l==="tr"||l==="en"){document.documentElement.setAttribute("data-lang",l);document.documentElement.setAttribute("lang",l);}}catch(e){}</script>\n';
  const nav = [["1914", "1914.html"], ["1915", "1915.html"], ["1916", "1916.html"], ["1917", "1917.html"], ["1918", "1918.html"], [P.site.nav.persp, "perspectives.html"], [P.site.nav.films, "films.html"], [P.site.nav.sources, "sources.html"]]
    .map(n => '<a href="' + n[1] + '"' + (o.active === n[1] ? ' aria-current="page"' : "") + ">" + (Array.isArray(n[0]) ? t(n[0]) : n[0]) + "</a>").join("");
  const body =
    '<a class="skip" href="#main">' + t(["Skip to content", "İçeriğe geç"]) + "</a>\n" +
    '<header class="mast"><div class="wrap mast__in">' +
    '<a class="brand" href="index.html"><span class="brand__t">' + t(P.site.name) + '</span><span class="brand__s">' + t(P.site.tagline) + "</span></a>" +
    '<nav class="nav" aria-label="Site">' + nav + "</nav>" +
    '<div class="lang" role="group" aria-label="Language / Dil"><button type="button" data-set-lang="en" aria-pressed="true">EN</button><button type="button" data-set-lang="tr" aria-pressed="false">TR</button></div>' +
    "</div></header>\n" +
    '<main id="main">\n' + o.body + "\n</main>\n" +
    '<footer class="foot"><div class="wrap foot__in"><div><div class="brand__t">' + t(P.site.name) + "</div><p>" + t(P.site.footer) + "</p></div>" +
    '<div><div class="panel__h">' + t(P.site.nav.years) + '</div><p><a href="1914.html">1914</a> · <a href="1915.html">1915</a> · <a href="1916.html">1916</a> · <a href="1917.html">1917</a> · <a href="1918.html">1918</a></p>' +
    '<p><a href="perspectives.html">' + t(P.site.nav.persp) + '</a> · <a href="films.html">' + t(P.site.nav.films) + '</a> · <a href="sources.html">' + t(P.site.nav.sources) + "</a></p></div></div></footer>\n" +
    (o.scripts || []).map(s => '<script src="' + s + '"></script>').join("\n") + '\n<script src="js/site.js"></script>\n';
  return { head, body };
}
function writePage(file, o) {
  const s = shell(o);
  const html = '<!doctype html>\n<html lang="en" data-lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + s.head + "</head>\n<body>\n" + s.body + "</body>\n</html>\n";
  fs.writeFileSync(path.join(ROOT, file), html.replace('<html lang="en" data-lang="en">', '<html lang="en">'));
  if (DIST) {
    fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
    if (file === "index.html") fs.writeFileSync(path.join(ROOT, "dist", file), s.head + s.body);
    else fs.writeFileSync(path.join(ROOT, "dist", file), html.replace('<html lang="en" data-lang="en">', '<html lang="en">'));
  }
  console.log("wrote " + file);
}
const filmScripts = years => ENGINE.concat(["js/films/speakers.js"]).concat([].concat.apply([], years.map(y => (FILM_FILES[y] || []).map(f => "js/films/" + f)).filter(Boolean)))
  .filter(f => fs.existsSync(path.join(ROOT, f)));

/* ---------- film card ---------- */
function filmCard(id, title) {
  const f = FILMS[id];
  if (!f) return '<div class="film"><div class="film__screen"></div><div class="film__info"><div class="film__kick type">' + t(P.site.filmKick) + '</div><p class="film__note">' + t(P.site.filmSoon) + "</p></div></div>";
  const parts = f.parts.map((p, i) => "<li><i>" + ROMAN[i] + "</i>" + t(p.title) + "<span>" + fmt(p.dur) + "</span></li>").join("");
  return '<div class="film">' +
    '<div class="film__screen"><canvas data-film="' + id + '" aria-hidden="true"></canvas>' +
    '<button type="button" class="film__play" data-play="' + id + '" aria-label="' + esc(P.site.playFilm[0] + ": " + f.title[0]) + '">' + PLAY + t(P.site.playFilm) + "</button></div>" +
    '<div class="film__info"><div class="film__kick type">' + t(P.site.filmKick) + '</div><div class="film__t">' + t(f.title) + "</div>" +
    '<div class="film__meta type">' + f.parts.length + " " + t(P.site.parts) + " · " + fmt(f.dur) + " · EN / TR</div>" +
    '<ol class="film__parts">' + parts + "</ol>" +
    '<p class="film__note">' + t(P.site.subsNote) + "</p></div></div>";
}

/* ---------- a month ---------- */
function monthHTML(m, i, n, year) {
  const idNo = m.id === "aftermath" ? "1919–23" : m.id.replace("-", "/");
  const diaryRows = (m.diary || []).map(d =>
    "<tr><td>" + t(d.p) + "</td><td>" + esc(d.d) + "</td><td>" + esc(d.h || "") + "</td><td>" + t(d.e) + "</td><td>" + (d.r && (d.r[0] || d.r[1]) ? t(d.r) : "") + "</td></tr>").join("");
  const cols = P.site.diaryCols;
  const thead = "<tr>" + cols[0].map((c, k) => '<th scope="col">' + t([c, cols[1][k]]) + "</th>").join("") + "</tr>";
  const nums = (m.numbers || []).map(x => "<div><b>" + esc(x.v) + "</b>" + t(x.l) + "</div>").join("");
  const voices = (m.voices || []).map(v => {
    const rk = v.rel ? String(v.rel).toLowerCase().split(/[\/ ,+]/)[0] : null; /* "PRIMARY", "primary", "PRIMARY/REPORTED" */
    const rel = rk && P.site.rel[rk] ? '<span class="voice__rel">' + t(P.site.rel[rk]) + "</span>" : "";
    const who = v.src ? '<a href="' + esc(v.src) + '" rel="noopener" target="_blank">' + esc(v.who) + "</a>" : esc(v.who);
    return '<figure class="voice' + (v.k === "quote" ? " is-quote" : "") + '"><blockquote>' + t(v.q, "p") + "</blockquote><cite><b>" + who + "</b> · " + esc(v.work) + rel + "</cite></figure>";
  }).join("");
  const myths = (m.myths || []).map(x => {
    const vd = P.site.verdicts[x.v] || P.site.verdicts.disputed;
    return '<div class="myth"><div><div class="myth__lab">' + t(P.site.myth) + '</div><p class="myth__m">' + t(x.m) + "</p></div><div>" +
      '<span class="stamp stamp--' + x.v + '">' + t(vd) + '</span><div class="myth__lab">' + t(P.site.record) + "</div><p>" + t(x.r) + "</p></div></div>";
  }).join("");
  const src = (m.sources || []).map(s => "<li>" + esc(s) + "</li>").join("");
  return '<section class="month" id="m-' + m.id + '" aria-labelledby="h-' + m.id + '"><div class="wrap">' +
    '<div class="month__file type"><span><b>W.D. ' + esc(idNo) + "</b></span><span>" + t(P.site.folio) + " " + (i + 1) + " " + t(P.site.of) + " " + n + "</span><span>" + t(P.site.diaryForm) + "</span></div>" +
    '<div class="month__name">' + t(m.name) + '</div><h2 id="h-' + m.id + '">' + t(m.title) + "</h2>" +
    '<p class="month__lede">' + t(m.lede) + "</p>" +
    filmCard(m.id) +
    '<div class="month__grid"><div class="narr">' + paras(m.narrative) + "</div>" +
    '<aside class="side">' + (nums ? '<div class="panel"><div class="panel__h">' + t(P.site.keyFigures) + '</div><div class="nums">' + nums + "</div></div>" : "") + "</aside></div>" +
    (diaryRows ? '<div class="diary"><h3 class="diary__title">' + t(P.site.diaryTitle) + " · " + t(m.name) + '</h3><div class="diary__form"><span>' + t(P.site.diaryForm) + "</span><span>" + esc(idNo) + '</span></div><div class="diary__scroll"><table><thead>' + thead + "</thead><tbody>" + diaryRows + "</tbody></table></div></div>" : "") +
    '<div class="lower">' +
    (m.ottoman ? '<div class="ott"><div class="type ott__k">' + t(P.site.ottoman) + "</div><h3>" + t(m.ottoman.t) + "</h3>" + paras(m.ottoman.p) + "</div>" : "") +
    (voices ? '<div><div class="panel__h">' + t(P.site.voices) + '</div><div class="voices">' + voices + "</div></div>" : "") + "</div>" +
    (myths ? '<div class="myths">' + myths + "</div>" : "") +
    (src ? '<div class="sources"><div class="panel__h">' + t(P.site.sources) + "</div><ol>" + src + "</ol></div>" : "") +
    "</div></section>";
}

/* ---------- year pages ---------- */
const CONTENT = {};
YEARS.forEach(y => { const f = path.join(ROOT, "content", y + ".js"); if (fs.existsSync(f)) { delete require.cache[require.resolve(f)]; CONTENT[y] = require(f); } });
/* Films that exist but whose month text is not written yet still get a section, so every film is reachable. */
function withFilmStubs(y, c) {
  const ids = Object.keys(FILMS).filter(id => id.slice(0, 4) === String(y) || (y === 1918 && id === "aftermath"));
  if (!c) c = { year: y, title: [String(y), String(y)], lede: ["The chronicle for this year is being written; its films can already be watched below.", "Bu yılın kroniği yazılıyor; filmleri şimdiden aşağıda izlenebilir."], intro: null, glance: [], months: [], stub: true };
  const have = new Set((c.months || []).map(m => m.id));
  ids.filter(id => !have.has(id)).forEach(id => {
    const f = FILMS[id];
    c.months.push({ id: id, name: f.date, title: f.title, lede: ["The detailed chronicle for this month is being written.", "Bu ayın ayrıntılı kroniği yazılıyor."], stub: true });
  });
  c.months.sort((a, b) => (a.id === "aftermath") - (b.id === "aftermath") || a.id.localeCompare(b.id));
  return c;
}
YEARS.forEach((y, yi) => {
  const c = CONTENT[y] = withFilmStubs(y, CONTENT[y]);
  const months = c.months || [];
  const idx = months.map(m => '<a href="#m-' + m.id + '">' + t(m.id === "aftermath" ? ["Aftermath", "Sonrası"] : [pick(m.name, "en").split(" ")[0].slice(0, 3), pick(m.name, "tr").split(" ")[0].slice(0, 3)]) + "</a>").join("");
  const glance = (c.glance || []).map(g => '<div><div class="tally__v">' + esc(g.v) + '</div><div class="tally__l">' + t(g.l) + "</div></div>").join("");
  const prev = YEARS[yi - 1], next = YEARS[yi + 1];
  const body =
    '<header class="yhead"><div class="wrap"><div class="eyebrow">' + t(["The Great War · year " + (yi + 1) + " of 5", "Büyük Savaş · 5 yılın " + (yi + 1) + ". yılı"]) + "</div>" +
    "<h1>" + t(c.title) + '</h1><p class="lede" style="margin-top:18px">' + t(c.lede) + "</p>" +
    '<div class="yhead__intro"><div class="prose">' + paras(c.intro) + '</div><div class="tally" style="margin-top:0">' + glance + "</div></div></div></header>" +
    '<nav class="mindex" aria-label="' + esc(P.site.monthsLabel[0]) + '"><div class="wrap mindex__in">' + idx + "</div></nav>" +
    months.map((m, i) => monthHTML(m, i, months.length, y)).join("\n") +
    '<nav class="wrap pager" aria-label="Years">' + (prev ? '<a href="' + prev + '.html"><small>' + t(P.site.prevYear) + "</small>" + prev + "</a>" : "<span></span>") +
    (next ? '<a href="' + next + '.html" style="text-align:right"><small>' + t(P.site.nextYear) + "</small>" + next + "</a>" : "<span></span>") + "</nav>";
  writePage(y + ".html", { title: [y + " — " + P.site.name[0], y + " — " + P.site.name[1]], active: y + ".html", body, scripts: filmScripts([y]),
    desc: pick(c.lede, "en") });
});

/* ---------- home ---------- */
(function () {
  const H = P.home;
  const years = YEARS.map(y => {
    const c = CONTENT[y], n = c ? c.months.length : 0;
    const title = c ? c.title : [String(y), String(y)];
    const tt = [String(pick(title, "en")).replace(/^\d{4}\s*[—-]\s*/, ""), String(pick(title, "tr")).replace(/^\d{4}\s*[—-]\s*/, "")];
    return '<a class="yc" href="' + y + '.html"><span class="yc__y">' + y + '</span><span class="yc__t">' + t(tt) + '</span><span class="yc__m type">' + n + " " + t([n === 1 ? "month" : "months", "ay"]) + " · " + n + " " + t([n === 1 ? "film" : "films", "film"]) + "</span></a>";
  }).join("");
  const how = H.how.map((h, i) => '<div class="cause"><h3>' + t([h[0][0], h[1][0]]) + "</h3><p>" + t([h[0][1], h[1][1]]) + "</p></div>").join("");
  const causes = H.causes.map(cz => '<div class="cause"><h3>' + t([cz[0][0], cz[1][0]]) + "</h3><p>" + t([cz[0][1], cz[1][1]]) + "</p></div>").join("");
  const sides = H.sides.map(sd => '<div class="panel"><div class="panel__h">' + t([sd[0][0], sd[1][0]]) + "</div><p style=\"margin:0\">" + t([sd[0][1], sd[1][1]]) + "</p></div>").join("");
  const numbers = H.numbers.map(x => '<div><div class="tally__v">' + esc(x.v) + '</div><div class="tally__l">' + t(x.l) + "</div></div>").join("");
  const body =
    '<section class="hero"><canvas class="hero__film" data-ambient="ambient" aria-hidden="true"></canvas><div class="hero__veil"></div>' +
    '<div class="hero__text"><div class="wrap"><div class="type hero__kicker">' + t(H.kicker) + "</div><h1>" + t(H.title) + '</h1><p class="hero__lede">' + t(H.lede) + "</p>" +
    '<div class="hero__cta"><a class="btn btn--gold" href="1914.html#m-1914-06">' + t(H.ctaStart) + '</a><a class="btn btn--ghost" href="films.html">' + t(H.ctaFilms) + "</a></div></div></div></section>" +
    '<section class="band"><div class="wrap"><div class="eyebrow">' + t(["Start here", "Buradan başlayın"]) + '</div><h2 class="h-section">' + t(H.howTitle) + '</h2><div class="causes">' + how + '</div><div class="years">' + years + "</div></div></section>" +
    '<section class="band band--alt"><div class="wrap"><div class="eyebrow">' + t(["Origins", "Kökenler"]) + '</div><h2 class="h-section">' + t(H.causesTitle) + '</h2><p class="lede">' + t(H.causesLede) + '</p><div class="causes">' + causes + "</div></div></section>" +
    '<section class="band"><div class="wrap"><div class="eyebrow">' + t(["The belligerents", "Savaşan taraflar"]) + '</div><h2 class="h-section">' + t(H.sidesTitle) + '</h2><div class="cols" style="margin-top:24px">' + sides + "</div>" +
    '<h2 class="h-section" style="margin-top:56px">' + t(H.numbersTitle) + '</h2><div class="tally">' + numbers + '</div><p style="margin-top:14px;color:var(--ink-3);font-size:.9rem">' + t(H.numbersNote) + "</p></div></section>" +
    '<section class="band band--alt"><div class="wrap cols"><div><div class="eyebrow">' + t(["Method", "Yöntem"]) + '</div><h2 class="h-section">' + t(H.verifyTitle) + '</h2><div class="prose">' + paras(H.verify) + '</div><p><a href="sources.html">' + t(P.site.nav.sources) + " →</a></p></div>" +
    '<div><div class="eyebrow">' + t(P.site.nav.persp) + '</div><h2 class="h-section">' + t(H.perspTitle) + '</h2><p class="lede">' + t(H.perspText) + '</p><p><a class="btn btn--gold" href="perspectives.html">' + t(H.perspCta) + "</a></p></div></div></section>";
  writePage("index.html", { title: P.site.name, active: "index.html", body, scripts: ENGINE.concat(["js/films/speakers.js", "js/films/ambient.js"]) });
})();

/* ---------- perspectives ---------- */
/* "5 Aug 2018", "April 2016", "c. 2022" → the same date in Turkish */
const TR_MONTHS = { Jan: "Ocak", Feb: "Şubat", Mar: "Mart", Apr: "Nisan", May: "Mayıs", Jun: "Haziran", Jul: "Temmuz", Aug: "Ağustos", Sep: "Eylül", Oct: "Ekim", Nov: "Kasım", Dec: "Aralık" };
function dateT(d) {
  if (!d) return "";
  const tr = String(d).replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/g, m => TR_MONTHS[m.slice(0, 3)]).replace(/^c\. /, "y. ");
  return t([String(d), tr]);
}
(function () {
  const X = P.persp;
  const grades = X.grades.map(g => '<div><span class="tag tag--' + (g === X.grades[0] ? "primary" : g === X.grades[1] ? "reported" : "weak") + '">' + t([g[0][0], g[1][0]]) + "</span><p style=\"margin:8px 0 0\">" + t([g[0][1], g[1][1]]) + "</p></div>").join("");
  const items = X.ortaylı.map(o => '<article class="card"><div class="card__meta">' + t(o.topic) + (o.date ? " · " + dateT(o.date) : "") + "</div>" +
    '<p class="q-tr" lang="tr">' + esc(o.tr) + "</p><p>" + esc(o.en) + "</p>" +
    '<p class="card__meta" style="margin-top:auto"><span class="tag tag--' + o.rel + '">' + t(P.site.rel[o.rel]) + '</span> <a href="' + esc(o.url) + '" rel="noopener" target="_blank">' + esc(o.venue) + "</a></p></article>").join("");
  const sengorItems = (X.sengorItems || []).map(o => '<article class="card"><div class="card__meta">' + t(o.kind) + " · " + dateT(o.date) + "</div><h3>" + t(o.t) + "</h3><p>" + t(o.p) + "</p>" +
    '<p class="card__meta" style="margin-top:auto"><span class="tag tag--' + o.rel + '">' + t(P.site.rel[o.rel]) + '</span> <a href="' + esc(o.url) + '" rel="noopener" target="_blank">' + esc(o.venue) + "</a></p></article>").join("");
  const debate = X.debate.map(d => '<article class="card"><div class="card__meta">' + esc(d.who) + " · " + esc(d.work) + "</div><h3>" + t(d.t) + "</h3><p>" + t(d.p) + "</p></article>").join("");
  const body =
    '<header class="page-head"><div class="wrap"><div class="eyebrow">' + t(P.site.nav.persp) + "</div><h1>" + t(X.title) + '</h1><p class="lede" style="margin-top:16px">' + t(X.lede) + "</p>" +
    '<h2 class="h-section" style="margin-top:36px;font-size:1.4rem">' + t(X.gradeTitle) + '</h2><div class="legend">' + grades + "</div></div></header>" +
    '<section class="band"><div class="wrap"><div class="eyebrow">' + t(["Historian", "Tarihçi"]) + '</div><h2 class="h-section">' + t(X.ortaylıTitle) + '</h2><p class="lede">' + t(X.ortaylıIntro) + '</p><div class="card-grid">' + items + "</div>" +
    '<div class="cols" style="margin-top:40px"><div><h3 style="font-size:1.5rem;margin-bottom:12px">' + t(X.contestedTitle) + '</h3><div class="prose">' + paras(X.contested) + "</div></div>" +
    '<div><h3 style="font-size:1.5rem;margin-bottom:12px">' + t(X.overallTitle) + '</h3><div class="prose"><p>' + t(X.overall) + "</p></div></div></div></div></section>" +
    '<section class="band band--alt"><div class="wrap"><div class="eyebrow">' + t(["Geologist · public intellectual", "Jeolog · kamusal aydın"]) + '</div><h2 class="h-section">' + t(X.sengorTitle) + '</h2><div class="prose sengor-intro">' + paras(X.sengor) + '</div><div class="card-grid card-grid--2">' + sengorItems + '</div><p class="card__meta" style="margin-top:18px;text-transform:none;letter-spacing:0">' + t(X.sengorNotUsed) + "</p></div></section>" +
    '<section class="band"><div class="wrap"><div class="eyebrow">' + t(["Historiography", "Tarih yazımı"]) + '</div><h2 class="h-section">' + t(X.debateTitle) + '</h2><div class="card-grid">' + debate + "</div></div></section>";
  writePage("perspectives.html", { title: [X.title[0] + " — " + P.site.name[0], X.title[1] + " — " + P.site.name[1]], active: "perspectives.html", body, scripts: [] });
})();

/* ---------- films ---------- */
(function () {
  const X = P.films;
  const legend = X.legend.map(l => "<div><b>" + esc(l.m) + "</b>" + t(l.t, "strong") + "<p style=\"margin:6px 0 0\">" + t(l.d) + "</p></div>").join("");
  const works = X.works.map((w, i) => '<article class="card"><div class="card__meta">' + (i + 1) + " · " + esc(w.y) + " · " + esc(w.by) + "</div><h3>" + esc(w.n) + "</h3><p>" + t(w.took) + '</p><p class="card__meta" style="margin-top:auto"><span class="tag tag--' + (w.v ? "s" : "u") + '">' + t(w.v ? ["Checked in research", "Araştırmada doğrulandı"] : ["Reference · details unverified", "Referans · ayrıntılar doğrulanmadı"]) + "</span></p></article>").join("");
  const ids = Object.keys(FILMS).filter(id => id !== "ambient").sort((a, b) => (a === "aftermath") - (b === "aftermath") || a.localeCompare(b));
  let total = 0;
  const rows = ids.map(id => {
    const f = FILMS[id]; total += f.dur;
    const y = id === "aftermath" ? 1918 : +id.slice(0, 4);
    return "<tr><td><a href=\"" + y + ".html#m-" + id + "\">" + t(f.date) + "</a></td><td>" + t(f.title) + "</td><td>" + f.parts.length + "</td><td>" + fmt(f.dur) + "</td></tr>";
  }).join("");
  const cols = X.indexCols;
  const body =
    '<header class="page-head"><div class="wrap"><div class="eyebrow">' + t(P.site.nav.films) + "</div><h1>" + t(X.title) + '</h1><p class="lede" style="margin-top:16px">' + t(X.lede) + "</p></div></header>" +
    '<section class="band"><div class="wrap cols"><div><h2 class="h-section">' + t(X.howTitle) + '</h2><div class="prose">' + paras(X.how) + "</div></div>" +
    '<div><h2 class="h-section">' + t(["Reading the subtitles", "Altyazıları okumak"]) + '</h2><div class="legend">' + legend + "</div>" +
    '<h2 class="h-section" style="margin-top:40px">' + t(X.btasTitle) + '</h2><div class="prose">' + paras(X.btas) + "</div></div></div></section>" +
    '<section class="band band--alt"><div class="wrap"><h2 class="h-section">' + t(X.styleTitle) + '</h2><p class="lede">' + t(X.styleLede) + '</p><div class="card-grid">' + works + "</div></div></section>" +
    '<section class="band"><div class="wrap"><h2 class="h-section">' + t(X.indexTitle) + '</h2><p class="lede">' + ids.length + " " + t(["films", "film"]) + " · " + Math.round(total / 60000) + " " + t(["minutes in all", "dakika toplam"]) + "</p>" +
    '<div class="tscroll" style="max-height:none"><table class="tbl"><thead><tr>' + cols[0].map((c, k) => '<th scope="col">' + t([c, cols[1][k]]) + "</th>").join("") + "</tr></thead><tbody>" + rows + "</tbody></table></div></div></section>";
  writePage("films.html", { title: [X.title[0] + " — " + P.site.name[0], X.title[1] + " — " + P.site.name[1]], active: "films.html", body, scripts: [] });
})();

/* ---------- sources ---------- */
(function () {
  const X = P.sources;
  const bib = X.bib.map(b => '<div><div class="panel__h">' + t([b[0], b[1]]) + '</div><ul style="margin:0;padding-left:1.1em">' + b[2].map(x => '<li style="margin-bottom:6px">' + esc(x) + "</li>").join("") + "</ul></div>").join("");
  const facts = FACTS.map(f => {
    const vd = P.site.verdicts[f.v] || P.site.verdicts.disputed;
    const src = (f.s || []).map((u, k) => '<a href="' + esc(u) + '" rel="noopener" target="_blank">[' + (k + 1) + "]</a>").join(" ");
    return '<tr data-group="' + (f.checked ? "checked" : "std") + '"><td>' + f.n + "</td><td>" + t(f.c) + '</td><td><span class="verdict verdict--' + f.v + '">' + t(vd) + "</span></td><td>" + t(f.r) + (src ? " " + src : "") + "</td><td>" +
      t(f.checked ? ["Checked", "Doğrulandı"] : ["Standard histories", "Standart kaynaklar"]) + "</td></tr>";
  }).join("");
  const sheets = Object.keys(X.ledgerNames);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; } };
  const ledgerRows = LEDGER.rows.map(r => '<tr data-group="' + r.sheet + '"><td>' + esc((X.ledgerNames[r.sheet] || [r.sheet])[0]) + '</td><td><a href="' + esc(r.url) + '" rel="noopener" target="_blank">' + esc(r.title) + '</a><div class="url">' + esc(host(r.url)) + "</div></td><td>" + (r.used ? "✓" : "") + "</td></tr>").join("");
  const body =
    '<header class="page-head"><div class="wrap"><div class="eyebrow">' + t(P.site.nav.sources) + "</div><h1>" + t(X.title) + '</h1><p class="lede" style="margin-top:16px">' + t(X.lede) + "</p></div></header>" +
    '<section class="band"><div class="wrap"><h2 class="h-section">' + t(X.bibTitle) + '</h2><p class="lede">' + t(X.bibLede) + '</p><div class="cols" style="margin-top:24px">' + bib + "</div></div></section>" +
    '<section class="band band--alt"><div class="wrap"><h2 class="h-section">' + t(X.factTitle) + '</h2><p class="lede">' + t(X.factLede) + "</p>" +
    '<div class="tools" data-filter-table="facts"><input type="search" placeholder="' + esc(X.search[0]) + '" aria-label="' + esc(X.search[0]) + '"><select aria-label="Filter"><option value="">' + esc(X.all[0]) + '</option><option value="checked">Checked · Doğrulandı</option><option value="std">Standard histories · Standart kaynaklar</option></select><span class="type"><span data-count></span> ' + t(X.shown) + "</span></div>" +
    '<div class="tscroll"><table class="tbl" id="facts"><thead><tr><th>#</th><th>' + t(["Claim", "İddia"]) + "</th><th>" + t(["Verdict", "Hüküm"]) + "</th><th>" + t(["What the record shows", "Kaydın gösterdiği"]) + "</th><th>" + t(["Status", "Durum"]) + "</th></tr></thead><tbody>" + facts + "</tbody></table></div></div></section>" +
    '<section class="band"><div class="wrap"><h2 class="h-section">' + t(X.ledgerTitle) + '</h2><p class="lede">' + t(X.ledgerLede) + "</p>" +
    '<div class="tally" style="margin-bottom:10px"><div><div class="tally__v">' + LEDGER.rows.length.toLocaleString("en-GB") + '</div><div class="tally__l">' + t(["source records in the ledgers", "kayıtlardaki kaynak kaydı"]) + '</div></div><div><div class="tally__v">' + LEDGER.unique.toLocaleString("en-GB") + '</div><div class="tally__l">' + t(["distinct web addresses", "birbirinden farklı web adresi"]) + '</div></div><div><div class="tally__v">' + LEDGER.rows.filter(r => r.used).length + '</div><div class="tally__l">' + t(["cited as directly supporting a statement", "bir ifadeyi doğrudan desteklediği için kullanılan"]) + "</div></div></div>" +
    '<div class="tools" data-filter-table="ledger"><input type="search" placeholder="' + esc(X.search[0]) + '" aria-label="' + esc(X.search[0]) + '"><select aria-label="Sheet"><option value="">' + esc(X.all[0]) + "</option>" + sheets.map(s => '<option value="' + s + '">' + esc(X.ledgerNames[s][0]) + "</option>").join("") + '</select><span class="type"><span data-count></span> ' + t(X.shown) + "</span></div>" +
    '<div class="tscroll"><table class="tbl" id="ledger"><thead><tr>' + X.ledgerCols[0].map((c, k) => "<th>" + t([c, X.ledgerCols[1][k]]) + "</th>").join("") + "</tr></thead><tbody>" + ledgerRows + "</tbody></table></div></div></section>";
  writePage("sources.html", { title: [X.title[0] + " — " + P.site.name[0], X.title[1] + " — " + P.site.name[1]], active: "sources.html", body, scripts: [] });
})();

/* ---------- dist assets for the Artifact preview ---------- */
if (DIST) {
  const copy = rel => { const src = path.join(ROOT, rel), dst = path.join(ROOT, "dist", rel); if (!fs.existsSync(src)) return; fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); };
  ["css/site.css", "css/film.css", "js/site.js", "js/films/speakers.js", "js/films/ambient.js"].concat(ENGINE).forEach(copy);
  Object.keys(FILM_FILES).forEach(y => FILM_FILES[y].forEach(f => copy("js/films/" + f)));
  console.log("dist ready");
}
