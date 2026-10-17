// The Great War, Month by Month — site shell: routing, language, page rendering.
import { t, pick, frontLabel, monthName, formatDate, weekday, formatNumber, formatDuration, RELIABILITY, VERDICTS, MONTHS_SHORT } from "./i18n.js";
import { methodPage } from "./pages.js";

const $ = (s, el = document) => el.querySelector(s);
const main = $("#main");

// ---------------------------------------------------------------- state
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};
let lang = store.get("gw-lang") || ((navigator.language || "").toLowerCase().startsWith("tr") ? "tr" : "en");
let index = null;
const cache = new Map();
const getJSON = (url) => {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url + " " + r.status); return r.json(); }));
  return cache.get(url);
};
const groupOf = (id) => (id === "prologue" || id === "epilogue" ? id : id.slice(0, 4));
async function chapter(id) {
  const list = await getJSON(`data/bundle/${groupOf(id)}.json`);
  return list.find((c) => c.id === id);
}

// ---------------------------------------------------------------- text helpers
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const inline = (s) => esc(s).replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
const L = (obj) => pick(obj, lang);
const paras = (obj, first = "") => L(obj).split(/\n\s*\n/).filter(Boolean).map((p, i) => `<p${i === 0 && first ? ` class="${first}"` : ""}>${inline(p.trim())}</p>`).join("");
const tt = (k) => t(k, lang);

function chapterLabel(id) {
  if (id === "prologue") return { big: lang === "tr" ? "Prolog" : "Prologue", small: "1871–1914", short: lang === "tr" ? "Prolog" : "Prologue" };
  if (id === "epilogue") return { big: lang === "tr" ? "Epilog" : "Epilogue", small: "1918–1923", short: lang === "tr" ? "Epilog" : "Epilogue" };
  const [y, m] = id.split("-").map(Number);
  return { big: monthName(m, lang), small: String(y), short: MONTHS_SHORT[lang][m - 1], y, m };
}
const isChapter = (id) => !!index?.chapters.some((c) => c.id === id);

function sourceText(s) {
  const who = s.author ? `${esc(s.author)}, ` : "";
  const title = s.type === "book" ? `<em>${esc(s.title)}</em>` : `“${esc(s.title)}”`;
  const bits = [s.publisher, s.site && s.site !== s.publisher ? s.site : null, s.year].filter(Boolean).map(esc);
  const link = s.url ? ` <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(hostOf(s.url))}</a>` : "";
  return `${who}${title}${bits.length ? ` (${bits.join(", ")})` : ""}${link}`;
}
function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "link"; } }

// ---------------------------------------------------------------- shell
function paintShell() {
  document.documentElement.lang = lang;
  for (const b of document.querySelectorAll("#lang button")) b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
  $("#lang").setAttribute("aria-label", tt("langLabel"));
  $("#brand b").textContent = tt("siteName");
  $("#brand span").textContent = tt("siteSub");
  for (const a of document.querySelectorAll("[data-k]")) a.textContent = tt(a.dataset.k);
  $("#menuBtn").textContent = tt("menu");
  $("#skip").textContent = tt("skip");
  $("#foot1").textContent = tt("footer1");
  $("#foot2").textContent = tt("footer2");
  player?.setLang(lang);
}

function setCurrentNav(route) {
  const key = route === "home" || isChapter(route) ? "home" : route;
  for (const a of document.querySelectorAll(".nav a, .drawer a")) {
    if (a.getAttribute("href") === "#" + key) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

// ---------------------------------------------------------------- film player (loaded on first use)
let player = null;
async function openFilm(id, at = 0) {
  if (!player) {
    const { Player } = await import("./player.js");
    player = new Player($("#player"), {
      lang,
      chapterTitle: (cid) => { const c = index.chapters.find((x) => x.id === cid); return c ? L(c.title) : ""; },
      chapterLabel: (cid) => { const l = chapterLabel(cid); return l.y ? `${l.big} ${l.small}` : `${l.big} · ${l.small}`; },
      nextFilm: (cid) => { const i = index.chapters.findIndex((x) => x.id === cid); const n = index.chapters.slice(i + 1).find((x) => x.film && !x.film.pending); return n ? n.id : null; },
      onRead: (cid) => { if (location.hash !== "#" + cid) location.hash = cid; },
      onLang: (l) => setLang(l),
    });
  }
  player.open(id, at);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-film]");
  if (b && !b.classList.contains("pending")) { e.preventDefault(); openFilm(b.dataset.film, +(b.dataset.at || 0)); }
});

// ---------------------------------------------------------------- pages
function filmChip(c) {
  if (!c.film || c.film.pending) return "";
  return `<button type="button" class="chip-play" data-film="${c.id}" aria-label="${esc(tt("play"))}: ${esc(L(c.film.title))}"><span class="play-ico"></span>${esc(tt("film"))}${c.film.duration ? ` ${formatDuration(c.film.duration)}` : ""}</button>`;
}
function monthCell(c) {
  const lb = chapterLabel(c.id);
  const pos = lb.m ? ` style="--c6:${(lb.m - 1) % 6 + 1};--c4:${(lb.m - 1) % 4 + 1};--c3:${(lb.m - 1) % 3 + 1};--c2:${(lb.m - 1) % 2 + 1}"` : "";
  return `<div class="mcell${c.key ? " turning" : ""}"${pos}>
    <a class="cover" href="#${c.id}" aria-label="${esc(lb.big + " " + lb.small + ": " + L(c.title))}"></a>
    <span class="m">${esc(lb.y ? lb.big : lb.big + " · " + lb.small)}</span>
    <span class="t">${esc(L(c.title))}</span>
    <span class="foot"><span>${c.eventCount} ${esc(tt("events"))}</span>${filmChip(c)}</span>
  </div>`;
}

function renderHome() {
  const s = index.stats;
  const first = index.chapters.find((c) => c.film && !c.film.pending);
  const years = ["1914", "1915", "1916", "1917", "1918"];
  const pro = index.chapters.find((c) => c.id === "prologue");
  const epi = index.chapters.find((c) => c.id === "epilogue");
  const stat = (n, k) => (n ? `<span><b>${formatNumber(n, lang)}</b> ${esc(tt(k))}</span>` : "");
  main.innerHTML = `
  <section class="hero">
    <div class="hero-art"${index.hero ? ` style="background-image:url('${index.hero}')"` : ""}></div>
    <div class="wrap">
      <div class="eyebrow">${esc(tt("heroEyebrow"))}</div>
      <h1>${tt("heroTitle")}</h1>
      <p class="lede">${esc(tt("heroLede"))}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#prologue">${esc(tt("heroStart"))}</a>
        ${first ? `<button type="button" class="btn btn-ghost" data-film="${first.id}"><span class="play-ico"></span>${esc(tt("heroPlay"))}</button>` : ""}
      </div>
      <div class="stats">${stat(s.chapters, "statChapters")}${stat(s.events, "statEvents")}${stat(s.allSources ?? s.sources, "statSources")}${stat(s.films, "statFilms")}</div>
    </div>
  </section>
  <section class="section" aria-labelledby="calH">
    <div class="wrap">
      <div class="section-head"><h2 id="calH">${esc(tt("calTitle"))}</h2><p>${esc(tt("calNote"))}</p></div>
      <div class="cal">
        ${pro ? `<div class="cal-year words"><h3>${esc(tt("before"))}</h3><div class="wide-cells">${monthCell(pro)}</div></div>` : ""}
        ${years.map((y) => {
          const list = index.chapters.filter((c) => c.group === y);
          return list.length ? `<div class="cal-year"><h3>${y}</h3><div class="cal-months">${list.map(monthCell).join("")}</div></div>` : "";
        }).join("")}
        ${epi ? `<div class="cal-year words"><h3>${esc(tt("after"))}</h3><div class="wide-cells">${monthCell(epi)}</div></div>` : ""}
      </div>
    </div>
  </section>
  <section class="section" style="padding-top:0" aria-labelledby="aboutH">
    <div class="wrap">
      <div class="section-head"><h2 id="aboutH">${esc(tt("aboutTitle"))}</h2></div>
      <div class="intro-cols">
        <div><p>${esc(tt("about1"))}</p><p>${esc(tt("about2"))}</p></div>
        <div><p class="note">${esc(tt("aboutNote"))}</p></div>
      </div>
    </div>
  </section>`;
  document.title = tt("docTitle");
}

function rail(currentId) {
  const groups = [["prologue", tt("before")], ["1914"], ["1915"], ["1916"], ["1917"], ["1918"], ["epilogue", tt("after")]];
  return `<aside class="rail" aria-label="${esc(tt("allChapters"))}">${groups.map(([g, label]) => {
    const list = index.chapters.filter((c) => c.group === g);
    if (!list.length) return "";
    return `<h4>${esc(label || g)}</h4>${list.map((c) => {
      const lb = chapterLabel(c.id);
      return `<a href="#${c.id}"${c.id === currentId ? ' aria-current="page"' : ""}><span class="mn">${esc(lb.y ? lb.short : "·")}</span><span>${esc(L(c.title))}</span></a>`;
    }).join("")}`;
  }).join("")}</aside>`;
}

async function renderChapter(id) {
  const d = await chapter(id);
  if (!d) return renderNotFound();
  const pos = index.chapters.findIndex((c) => c.id === id);
  const entry = index.chapters[pos];
  const prev = index.chapters[pos - 1], next = index.chapters[pos + 1];
  const lb = chapterLabel(id);
  const film = entry.film;
  const ready = film && !film.pending;

  const reel = film ? `
    <section class="reel" aria-label="${esc(tt("film"))}">
      <button type="button" class="reel-frame${ready ? "" : " pending"}" ${ready ? `data-film="${id}"` : "disabled"}${film.poster ? ` style="background-image:url('${film.poster}')"` : ""}>
        <span class="reel-play" aria-hidden="true"><span class="play-ico"></span></span>
        <span class="reel-meta">
          <span><span>${esc(tt("film"))}${film.duration ? ` · ${formatDuration(film.duration)}` : ""}</span><b>${esc(L(film.title))}</b></span>
          <span>${esc(ready ? tt("watch") : tt("filmPending"))}</span>
        </span>
      </button>
      <p class="reel-caption">${d.film?.logline ? esc(L(d.film.logline)) + " " : ""}${esc(tt("filmNote"))}</p>
    </section>` : "";

  const events = (d.events || []).map((e) => {
    const wd = weekday(e.date, lang);
    const sub = [wd, e.time, L(e.place)].filter(Boolean).map(esc).join(" · ");
    return `<li class="imp${e.importance || 1}">
      <div class="when"><b>${esc(formatDate(e.date, lang))}</b>${sub ? `<span>${sub}</span>` : ""}<span class="front">${esc(frontLabel(e.front, lang))}</span></div>
      <div><h3>${inline(L(e.title))}${e.importance === 3 ? `<span class="sr-only"> (${esc(tt("turning"))})</span>` : ""}</h3>${paras(e.body)}</div>
    </li>`;
  }).join("");

  const block = (key, html, extra = "") => (html ? `<section class="block" ${extra}><h2>${esc(tt(key))}</h2>${html}</section>` : "");
  const fronts = (d.fronts || []).map((f) => `<div class="front-card"><h3>${esc(frontLabel(f.front, lang))}</h3>${paras(f.text)}</div>`).join("");
  const voices = (d.voices || []).map((v) => `<figure class="view tr">${paras(v.text)}<figcaption><b>${esc(v.historian)}</b> · ${inline(v.source)}</figcaption></figure>`).join("");
  const hist = (d.historians || []).map((h) => `<figure class="view">${paras(h.text)}<figcaption><b>${esc(h.historian)}</b>${h.work ? `, <em>${esc(h.work)}</em>` : ""}</figcaption></figure>`).join("");
  const nums = (d.numbers || []).map((n) => `<tr><th scope="row">${inline(L(n.label))}</th><td><b>${inline(L(n.value))}</b>${n.note ? `<small>${inline(L(n.note))}</small>` : ""}</td></tr>`).join("");
  const quotes = (d.quotes || []).map((q) => {
    const r = RELIABILITY[q.reliability];
    return `<figure class="quote"><blockquote>${inline(L(q.text))}</blockquote>
      ${q.original && q.original !== L(q.text) ? `<span class="orig">${esc(tt("original"))}: ${inline(q.original)}</span>` : ""}
      <figcaption><b>${esc(L(q.speaker))}</b>${q.date ? `<span>${esc(formatDate(q.date, lang))}</span>` : ""}<span>${inline(q.source)}</span>${r ? `<span class="rel ${q.reliability}" title="${esc(lang === "tr" ? r[3] : r[2])}">${esc(lang === "tr" ? r[1] : r[0])}</span>` : ""}</figcaption></figure>`;
  }).join("");
  const checks = (d.factcheck || []).map((f) => {
    const v = VERDICTS[f.verdict] || [f.verdict, f.verdict];
    return `<div class="check"><span class="stamp ${esc(f.verdict)}">${esc(lang === "tr" ? v[1] : v[0])}</span><h3><span class="sr-only">${esc(tt("claim"))}: </span>${inline(L(f.claim))}</h3>${paras(f.explanation)}</div>`;
  }).join("");
  const people = (d.people || []).map((p) => `<dt>${esc(L(p.name))}</dt><dd>${inline(L(p.role))}</dd>`).join("");
  const gloss = (d.glossary || []).map((g) => `<dt>${inline(L(g.term))}</dt><dd>${inline(L(g.definition))}</dd>`).join("");
  const srcs = (d.sources || []).map((s) => `<li>${sourceText(s)}</li>`).join("");
  const pagerLink = (c, cls, key) => {
    if (!c) return "<span></span>";
    const l = chapterLabel(c.id);
    return `<a class="${cls}" href="#${c.id}"><small>${esc(tt(key))} · ${esc(l.y ? l.big + " " + l.small : l.big)}</small><b>${esc(L(c.title))}</b></a>`;
  };

  main.innerHTML = `<div class="wrap chapter-grid">
    ${rail(id)}
    <article class="chapter">
      <div class="crumbs"><span>${esc(tt("chapter"))} ${pos + 1} ${esc(tt("of"))} ${index.chapters.length}</span>${entry.key ? `<span>· ${esc(tt("turning"))}</span>` : ""}</div>
      <header class="masthead">
        <p class="month">${esc(lb.big)} <small>${esc(lb.small)}</small></p>
        <h1>${inline(L(d.title))}</h1>
        <p class="tagline">${inline(L(d.tagline))}</p>
      </header>
      ${reel}
      <div class="prose">${paras(d.lead, "lead")}</div>
      ${d.context ? `<aside class="context"><h3>${esc(tt("context"))}</h3><div class="prose">${paras(d.context)}</div></aside>` : ""}
      ${block("chronicle", events ? `<ol class="chron">${events}</ol>` : "")}
      ${block("fronts", fronts ? `<div class="fronts">${fronts}</div>` : "")}
      ${d.ottoman ? `<section class="block"><h2>${esc(tt("ottoman"))}</h2><div class="ottoman"><h3>${inline(L(d.ottoman.title))}</h3><div class="prose">${paras(d.ottoman.body)}</div></div></section>` : ""}
      ${block("voices", voices ? `<div class="views">${voices}</div>` : "")}
      ${block("historians", hist ? `<div class="views">${hist}</div>` : "")}
      ${block("numbers", nums ? `<div class="tablewrap"><table class="numbers"><tbody>${nums}</tbody></table></div>` : "")}
      ${block("quotes", quotes ? `<div class="quotes">${quotes}</div>` : "")}
      ${block("factcheck", checks ? `<div class="checks">${checks}</div>` : "")}
      ${people || gloss ? `<section class="block two">
        ${people ? `<div><h2>${esc(tt("people"))}</h2><dl class="deflist">${people}</dl></div>` : ""}
        ${gloss ? `<div><h2>${esc(tt("glossary"))}</h2><dl class="deflist">${gloss}</dl></div>` : ""}
      </section>` : ""}
      ${srcs ? `<section class="block"><details class="sources"><summary>${esc(tt("sources"))} (${(d.sources || []).length})</summary><ol class="srclist">${srcs}</ol></details></section>` : ""}
      <nav class="pager" aria-label="${esc(tt("allChapters"))}">${pagerLink(prev, "prev", "prev")}${pagerLink(next, "next", "next")}</nav>
    </article>
  </div>`;
  document.title = `${lb.y ? lb.big + " " + lb.small : lb.big} · ${L(d.title)} — ${tt("docTitle")}`;
  const cur = $(".rail a[aria-current]");
  if (cur) cur.scrollIntoView({ block: "center" });
}

function renderFilms() {
  const cards = index.chapters.filter((c) => c.film).map((c) => {
    const lb = chapterLabel(c.id);
    const ready = !c.film.pending;
    return `<button type="button" class="fcard${ready ? "" : " pending"}" ${ready ? `data-film="${c.id}"` : "disabled"}>
      <span class="ph"${c.film.poster ? ` style="background-image:url('${c.film.poster}')"` : ""}><span class="reel-play" aria-hidden="true"><span class="play-ico"></span></span></span>
      <span class="m">${esc(lb.y ? lb.big + " " + lb.small : lb.big + " · " + lb.small)}</span>
      <b>${esc(L(c.film.title))}</b>
      <small>${esc(L(c.title))}${c.film.duration ? ` · ${formatDuration(c.film.duration)}` : ready ? "" : ` · ${esc(tt("filmPending"))}`}</small>
    </button>`;
  }).join("");
  main.innerHTML = `<div class="wrap page wide">
    <div class="eyebrow">${esc(tt("heroEyebrow"))}</div>
    <h1>${esc(tt("filmsTitle"))}</h1>
    <p>${esc(tt("filmsLede"))}${index.stats.figures ? ` <a href="#films" id="toFigures">${esc(tt("figuresJump"))}</a>` : ""}</p>
    <div class="filmgrid">${cards}</div>
    <section class="figures" id="figures" aria-labelledby="figH"></section>
  </div>`;
  document.title = `${tt("filmsTitle")} — ${tt("docTitle")}`;
  const jump = $("#toFigures");
  if (jump) jump.addEventListener("click", (e) => { e.preventDefault(); $("#figures").scrollIntoView({ behavior: "smooth", block: "start" }); });
  renderFigures();
}

// Who appears in the films: each figure with a chip per film, opening it where they first appear.
async function renderFigures() {
  const box = $("#figures");
  if (!box || !index.stats.figures) return;
  let list;
  try { list = await getJSON("data/bundle/figures.json"); } catch { return; }
  if (!box.isConnected) return;
  const chip = (f) => {
    const lb = chapterLabel(f.id);
    const when = lb.y ? `${lb.short} ${lb.small}` : lb.big;
    const role = f.role ? L(f.role) : "";
    return `<button type="button" class="fig-chip" data-film="${f.id}" data-at="${Math.max(0, f.t - 0.6)}" title="${esc(role)}" aria-label="${esc(tt("play"))}: ${esc(when)}${role ? " — " + esc(role) : ""}"><span class="play-ico"></span>${esc(when)}</button>`;
  };
  // Turkish capitals for Turkish names only (VLADIMIR LENIN, not VLADİMİR LENİN)
  const nl = (n) => lang === "tr" && !/[ğüşöçıİĞÜŞÖÇ]|Paşa|Bey\b/.test(n) ? ' lang="en"' : "";
  const card = (g) => `<div class="fig">
      <b${nl(L(g.name))}>${esc(L(g.name))}</b>${g.aka ? `<span class="aka">${esc(L(g.aka))}</span>` : ""}
      <small>${esc(L(g.films[0].role))}${g.films.length > 1 ? " …" : ""}</small>
      <div class="fig-films">${g.films.map(chip).join("")}</div>
    </div>`;
  const major = list.filter((g) => g.major), others = list.filter((g) => !g.major);
  box.innerHTML = `<h2 id="figH">${esc(tt("figuresTitle"))}</h2>
    <p class="muted">${esc(tt("figuresLede"))}</p>
    <div class="figgrid">${major.map(card).join("")}</div>
    ${others.length ? `<h3>${esc(tt("figuresAlso"))}</h3><div class="figgrid small">${others.map(card).join("")}</div>` : ""}`;
}

async function renderSources() {
  const [sources, bib] = await Promise.all([getJSON("data/bundle/sources.json"), index.stats.bibliography ? getJSON("data/bundle/bibliography.json").catch(() => null) : null]);
  const chLink = (cid) => { const l = chapterLabel(cid); return `<a href="#${cid}">${esc(l.y ? l.short + " " + l.small : l.big)}</a>`; };
  const citedRows = sources.map((s) => `<li data-q="${esc([s.author, s.title, s.year, s.site, s.publisher].filter(Boolean).join(" ").toLowerCase())}">${sourceText(s)}<small>${esc(tt("citedIn"))}: ${s.chapters.map(chLink).join(", ")}</small></li>`).join("");
  let bibHtml = "";
  if (bib && Array.isArray(bib.works)) {
    const cats = bib.categories || [];
    const byCat = new Map();
    for (const w of bib.works) { const k = w.category || "general"; if (!byCat.has(k)) byCat.set(k, []); byCat.get(k).push(w); }
    const catName = (k) => { const c = cats.find((x) => x.id === k); return c ? L(c.title || c.name) : k; };
    bibHtml = `<h2 id="bibH">${esc(tt("bibliography"))} <span class="muted">(${formatNumber(bib.works.length, lang)})</span></h2>
      ${bib.intro || bib.note ? `<div class="prose">${paras(bib.intro || bib.note)}</div>` : ""}
      ${[...byCat.entries()].map(([k, list]) => `<div class="bib-cat"><h2>${esc(catName(k))}</h2><ul class="bib">${list.map((w) => `<li data-q="${esc([w.author, w.title, w.year, w.publisher].filter(Boolean).join(" ").toLowerCase())}">${sourceText({ ...w, type: w.type || "book" })}${w.note ? `<small>${inline(L(w.note))}</small>` : ""}</li>`).join("")}</ul></div>`).join("")}`;
  }
  main.innerHTML = `<div class="wrap page">
    <div class="eyebrow">${esc(tt("navSources"))}</div>
    <h1>${esc(tt("sourcesTitle"))}</h1>
    <p>${esc(tt("sourcesLede"))}</p>
    <div class="filter"><label class="sr-only" for="srcFilter">${esc(tt("filterPh"))}</label><input id="srcFilter" type="search" placeholder="${esc(tt("filterPh"))}" autocomplete="off"><span class="muted" id="srcCount"></span></div>
    <h2>${esc(tt("cited"))} <span class="muted">(${formatNumber(sources.length, lang)})</span></h2>
    <ul class="bib" id="citedList">${citedRows}</ul>
    ${bibHtml}
  </div>`;
  const input = $("#srcFilter"), count = $("#srcCount");
  const items = [...main.querySelectorAll("li[data-q]")];
  const apply = () => {
    const q = input.value.trim().toLowerCase();
    let n = 0;
    for (const li of items) { const show = !q || li.dataset.q.includes(q); li.hidden = !show; if (show) n++; }
    count.textContent = q ? `${formatNumber(n, lang)} ${tt("shown")}` : "";
  };
  input.addEventListener("input", apply);
  document.title = `${tt("sourcesTitle")} — ${tt("docTitle")}`;
}

function renderMethod() {
  main.innerHTML = `<div class="wrap page">${methodPage(lang, index.stats)}</div>`;
  document.title = `${tt("methodTitle")} — ${tt("docTitle")}`;
}

async function renderScholars() {
  const data = await getJSON("data/research/turkish-scholars.json").catch(() => null);
  const onsite = (ids) => (ids || []).filter(isChapter).map((cid) => { const l = chapterLabel(cid); return `<a href="#${cid}">${esc(l.y ? l.big + " " + l.small : l.big)}</a>`; }).join(", ");
  const body = !data ? `<p class="muted">${esc(tt("loadError"))}</p>` : `
    <div class="prose">${paras(data.intro)}</div>
    ${data.scholars.map((s) => `<section class="scholar">
      <h2>${esc(s.name)}${s.dates ? ` <span class="muted">(${esc(s.dates)})</span>` : ""}</h2>
      <p class="tagline">${inline(L(s.role))}</p>
      <div class="prose">${paras(s.bio)}</div>
      ${s.works?.length ? `<h3>${esc(tt("works"))}</h3><ul class="bib">${s.works.map((w) => `<li><em>${esc(w.title)}</em>${w.year ? ` (${esc(w.year)})` : ""}${w.note ? `<small>${inline(L(w.note))}</small>` : ""}</li>`).join("")}</ul>` : ""}
      ${s.themes?.length ? `<h3>${esc(tt("themes"))}</h3><div class="views">${s.themes.map((th) => `<figure class="view tr"><p><b>${inline(L(th.title))}</b></p>${paras(th.text)}<figcaption>${esc(tt("where"))}: ${inline(th.where || "")}</figcaption></figure>`).join("")}</div>` : ""}
      ${onsite(s.onsite) ? `<p class="muted">${esc(tt("quotedIn"))}: ${onsite(s.onsite)}</p>` : ""}
    </section>`).join("")}
    ${data.limits ? `<p class="note">${inline(L(data.limits))}</p>` : ""}`;
  main.innerHTML = `<div class="wrap page"><div class="eyebrow">${esc(tt("navScholars"))}</div><h1>${esc(tt("scholarsTitle"))}</h1>${body}</div>`;
  document.title = `${tt("scholarsTitle")} — ${tt("docTitle")}`;
}

function renderNotFound() {
  main.innerHTML = `<div class="wrap page"><h1>${esc(tt("notFound"))}</h1><p><a href="#home">${esc(tt("backHome"))}</a></p></div>`;
}

// ---------------------------------------------------------------- router
let lastRoute = null;
async function route({ keepScroll = false } = {}) {
  const r = decodeURIComponent(location.hash.replace(/^#/, "")) || "home";
  const y = window.scrollY;
  setCurrentNav(r);
  $("#drawer").hidden = true;
  $("#menuBtn").setAttribute("aria-expanded", "false");
  try {
    if (r === "home") renderHome();
    else if (r === "films") renderFilms();
    else if (r === "sources") await renderSources();
    else if (r === "method") renderMethod();
    else if (r === "scholars") await renderScholars();
    else if (isChapter(r)) await renderChapter(r);
    else renderNotFound();
  } catch (err) {
    console.error(err);
    main.innerHTML = `<div class="wrap loading">${esc(tt("loadError"))}</div>`;
  }
  if (keepScroll) window.scrollTo(0, y);
  else if (lastRoute !== r) { window.scrollTo(0, 0); if (lastRoute !== null) main.focus({ preventScroll: true }); }
  lastRoute = r;
}

function setLang(l) {
  if (l === lang) return;
  lang = l;
  store.set("gw-lang", l);
  paintShell();
  route({ keepScroll: true });
}

// ---------------------------------------------------------------- boot
for (const b of document.querySelectorAll("#lang button")) b.addEventListener("click", () => setLang(b.dataset.lang));
$("#menuBtn").addEventListener("click", () => {
  const d = $("#drawer");
  d.hidden = !d.hidden;
  $("#menuBtn").setAttribute("aria-expanded", String(!d.hidden));
});
window.addEventListener("hashchange", () => route());

(async () => {
  paintShell();
  try {
    index = await getJSON("data/bundle/index.json");
  } catch (err) {
    console.error(err);
    main.innerHTML = `<div class="wrap loading">${esc(tt("loadError"))}</div>`;
    return;
  }
  await route();
  window.siteReady = true;
})();
