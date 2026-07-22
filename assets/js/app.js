/* =========================================================
   AURENQIA — interactions
   i18n · reveal-on-scroll · nav · mechanism · form
   ========================================================= */
(function () {
  "use strict";

  const D = document;
  const STORE_KEY = "aurenqia-lang";
  const SUPPORTED = ["en", "tr"];
  const T = window.TRANSLATIONS || {};

  /* ---------- i18n ---------- */
  function safeGet() { try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; } }
  function safeSet(v) { try { localStorage.setItem(STORE_KEY, v); } catch (e) { /* sandboxed */ } }

  function detectLang() {
    const saved = safeGet();
    if (saved && SUPPORTED.includes(saved)) return saved;
    const nav = (navigator.language || "en").slice(0, 2).toLowerCase();
    return SUPPORTED.includes(nav) ? nav : "en";
  }

  function applyLang(lang) {
    if (!SUPPORTED.includes(lang)) lang = "en";
    const dict = T[lang] || {};

    // text / inline-html nodes
    D.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key in dict) el.innerHTML = dict[key];
    });

    // attribute nodes  ->  data-i18n-attr="placeholder:key;aria-label:key2"
    D.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      el.getAttribute("data-i18n-attr").split(";").forEach((pair) => {
        const [attr, key] = pair.split(":").map((s) => s && s.trim());
        if (attr && key && key in dict) el.setAttribute(attr, dict[key]);
      });
    });

    D.documentElement.setAttribute("lang", lang);
    D.documentElement.setAttribute("data-lang", lang);
    safeSet(lang);

    D.querySelectorAll("[data-lang-set]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-lang-set") === lang);
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-lang-set") === lang));
    });
  }

  D.querySelectorAll("[data-lang-set]").forEach((btn) => {
    btn.addEventListener("click", () => applyLang(btn.getAttribute("data-lang-set")));
  });

  applyLang(detectLang());

  /* ---------- Nav: scrolled state + progress ---------- */
  const nav = D.getElementById("nav");
  const bar = D.querySelector(".scroll-progress span");

  function onScroll() {
    const y = window.scrollY || window.pageYOffset;
    if (nav) nav.classList.toggle("is-scrolled", y > 24);
    if (bar) {
      const h = D.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? (y / h) * 100 : 0) + "%";
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  const burger = D.querySelector(".nav__burger");
  const links = D.querySelector(".nav__links");
  if (burger && links) {
    burger.addEventListener("click", () => {
      const open = links.classList.toggle("is-open");
      burger.setAttribute("aria-expanded", String(open));
    });
    links.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", () => {
        links.classList.remove("is-open");
        burger.setAttribute("aria-expanded", "false");
      })
    );
  }

  /* ---------- Reveal on scroll ---------- */
  const reveals = D.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && reveals.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  /* ---------- Mechanism: moving oxygen molecules ---------- */
  const molHost = D.getElementById("mechMolecules");
  if (molHost) {
    const SVGNS = "http://www.w3.org/2000/svg";
    const count = 9;
    for (let i = 0; i < count; i++) {
      const base = document.createElementNS(SVGNS, "g");
      const y = 199 + (i % 5) * 5.4;          // spread across the vessel band
      base.setAttribute("transform", "translate(58 " + y.toFixed(1) + ")");
      const mover = document.createElementNS(SVGNS, "g");
      mover.setAttribute("class", "m");
      mover.style.animationDelay = (-(i * 0.62)).toFixed(2) + "s";
      mover.style.animationDuration = (4.6 + (i % 4) * 0.5).toFixed(2) + "s";
      const c1 = document.createElementNS(SVGNS, "circle");
      c1.setAttribute("r", "5");
      const c2 = document.createElementNS(SVGNS, "circle");
      c2.setAttribute("r", "5");
      c2.setAttribute("cx", "10");
      mover.appendChild(c1);
      mover.appendChild(c2);
      base.appendChild(mover);
      molHost.appendChild(base);
    }
  }

  /* ---------- Mechanism: cycle active step ---------- */
  const steps = Array.from(D.querySelectorAll(".step"));
  if (steps.length) {
    let idx = 0;
    let timer = null;
    const setActive = (n) => {
      steps.forEach((s, i) => s.classList.toggle("is-active", i === n));
      idx = n;
    };
    const start = () => {
      stop();
      timer = setInterval(() => setActive((idx + 1) % steps.length), 2800);
    };
    const stop = () => timer && clearInterval(timer);
    steps.forEach((s, i) => {
      s.addEventListener("mouseenter", () => {
        stop();
        setActive(i);
      });
      s.addEventListener("mouseleave", start);
    });
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) start();
  }

  /* ---------- Contact form (client-side demo) ---------- */
  const form = D.querySelector(".contact__form");
  if (form) {
    const ok = form.querySelector(".contact__ok");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      form.querySelectorAll("input, textarea, button").forEach((el) => (el.disabled = true));
      if (ok) ok.hidden = false;
    });
  }

  /* ---------- Year in footer (keeps © current) ---------- */
  // Static 2026 in copy; no dynamic date needed in this build.
})();
