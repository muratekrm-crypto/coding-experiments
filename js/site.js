/* The Great War · Büyük Savaş — page behaviour: language switch, month index, posters,
   the home-page film loop and the searchable ledgers. */
(function () {
  "use strict";
  var root = document.documentElement;
  function store(k, v) { try { if (v === undefined) return window.localStorage.getItem(k); window.localStorage.setItem(k, v); } catch (e) { return null; } }

  /* ---------- language ---------- */
  function setLang(l, save) {
    l = l === "tr" ? "tr" : "en";
    root.setAttribute("data-lang", l);
    root.setAttribute("lang", l);
    [].forEach.call(document.querySelectorAll(".lang button"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-set-lang") === l ? "true" : "false"); });
    var t = document.querySelector("meta[name='gw-title-" + l + "']");
    if (t) document.title = t.getAttribute("content");
    if (save) store("gw-lang", l);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-set-lang]");
    if (b) { e.preventDefault(); setLang(b.getAttribute("data-set-lang"), true); }
  });
  setLang(root.getAttribute("data-lang") || store("gw-lang") || "en", false);

  /* ---------- month index: highlight the month in view ---------- */
  var idx = document.querySelector(".mindex__in");
  if (idx && "IntersectionObserver" in window) {
    var links = {};
    [].forEach.call(idx.querySelectorAll("a"), function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var a = links[en.target.id]; if (!a) return;
        [].forEach.call(idx.querySelectorAll("a.is-on"), function (x) { x.classList.remove("is-on"); });
        a.classList.add("is-on");
        var r = a.getBoundingClientRect(), pr = idx.getBoundingClientRect();
        if (r.left < pr.left || r.right > pr.right) idx.scrollTo({ left: a.offsetLeft - 24, behavior: "smooth" });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    [].forEach.call(document.querySelectorAll("section.month"), function (s) { io.observe(s); });
  }

  /* ---------- films: posters and the hero loop ---------- */
  function films() {
    if (!window.GW || !GW.posters) return;
    GW.posters(document);
    var hero = document.querySelector("canvas[data-ambient]");
    if (hero && GW.ambient) GW.ambient(hero, hero.getAttribute("data-ambient"));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", films); else films();

  /* ---------- searchable tables (sources page) ---------- */
  [].forEach.call(document.querySelectorAll("[data-filter-table]"), function (box) {
    var table = document.getElementById(box.getAttribute("data-filter-table"));
    if (!table) return;
    var input = box.querySelector("input"), sel = box.querySelector("select"), count = box.querySelector("[data-count]");
    var rows = [].slice.call(table.tBodies[0].rows);
    function run() {
      var q = (input && input.value || "").trim().toLocaleLowerCase(), f = sel ? sel.value : "", n = 0;
      rows.forEach(function (r) {
        var ok = (!q || r.textContent.toLocaleLowerCase().indexOf(q) >= 0) && (!f || r.getAttribute("data-group") === f);
        r.hidden = !ok; if (ok) n++;
      });
      if (count) count.textContent = n;
    }
    if (input) input.addEventListener("input", run);
    if (sel) sel.addEventListener("change", run);
    run();
  });
})();
