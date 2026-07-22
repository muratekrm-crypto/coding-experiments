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

  const parallax = Array.from(D.querySelectorAll("[data-parallax]"));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function onScroll() {
    const y = window.scrollY || window.pageYOffset;
    if (nav) nav.classList.toggle("is-scrolled", y > 24);
    if (bar) {
      const h = D.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? (y / h) * 100 : 0) + "%";
    }
    if (!reduceMotion) {
      for (const el of parallax) {
        const f = parseFloat(el.getAttribute("data-parallax")) || 0.15;
        if (y < window.innerHeight * 1.2) el.style.transform = "translate3d(0," + (y * f).toFixed(1) + "px,0)";
      }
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

  /* ---------- Model detail modal ---------- */
  const MD = window.MODEL_DETAILS;
  const modal = D.getElementById("modelModal");
  if (modal && MD) {
    const gid = (id) => D.getElementById(id);
    let currentKey = null, lastFocus = null, activeVariant = 0;
    const curLang = () => D.documentElement.getAttribute("data-lang") || "en";
    const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
    const row = (k, v) => "<div><dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd></div>";

    function renderModal(key, lang) {
      const item = MD.items[key]; if (!item) return;
      const L = MD.labels[lang] || MD.labels.en;
      const c = item[lang] || item.en;
      const unit = item.cap === 1 ? L.user : L.users;
      gid("mTag").textContent = c.tag;
      gid("mTitle").textContent = c.name;
      gid("mCapNum").textContent = item.cap;
      gid("mCapUnit").textContent = unit;
      gid("mDesc").textContent = c.desc;
      gid("mGlanceLabel").textContent = L.glance;
      gid("mGlance").innerHTML = row(L.capacity, item.cap + " " + unit) + row(L.format, c.format) + row(L.config, c.config) + row(L.setting, c.setting);
      gid("mIdealLabel").textContent = L.ideal;
      gid("mIdeal").innerHTML = c.ideal.map((x) => "<li>" + esc(x) + "</li>").join("");
      gid("mNote").textContent = L.note;
      gid("mCta").textContent = L.cta;
      renderVariants(item, lang);
    }

    function renderVariants(item, lang) {
      const sec = gid("mVariantsSection"), host = gid("mVariants");
      if (!item.variants) { sec.hidden = true; host.innerHTML = ""; return; }
      gid("mVariantsLabel").textContent = (MD.labels[lang] || MD.labels.en).glass;
      sec.hidden = false;
      host.innerHTML = item.variants.map((v, i) =>
        '<button type="button" class="modal__variant' + (i === activeVariant ? " is-active" : "") +
        '" data-vi="' + i + '">' + esc(v[lang] || v.en) + "</button>").join("");
      host.querySelectorAll(".modal__variant").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeVariant = +btn.getAttribute("data-vi");
          gid("mImg").src = item.variants[activeVariant].img;
          host.querySelectorAll(".modal__variant").forEach((b) => b.classList.toggle("is-active", b === btn));
        });
      });
    }

    function openModal(key, card) {
      currentKey = key;
      const item = MD.items[key];
      activeVariant = 0;
      modal.classList.toggle("is-shot", !!item.shot);
      const mImg = gid("mImg");
      if (item.variants) {
        mImg.src = item.variants[0].img; mImg.alt = "";
      } else {
        const cimg = card && card.querySelector("img");
        if (cimg) { mImg.src = cimg.currentSrc || cimg.src; mImg.alt = cimg.alt || ""; }
      }
      renderModal(key, curLang());
      lastFocus = D.activeElement;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      D.body.style.overflow = "hidden";
      const cb = modal.querySelector(".modal__close");
      if (cb) cb.focus();
    }
    function closeModal() {
      if (!modal.classList.contains("is-open")) return;
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      D.body.style.overflow = "";
      currentKey = null;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    D.querySelectorAll("[data-model]").forEach((card) => {
      const key = card.getAttribute("data-model");
      card.addEventListener("click", () => openModal(key, card));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openModal(key, card); }
      });
    });
    modal.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", closeModal));
    gid("mCta").addEventListener("click", closeModal);
    D.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

    // keep focus inside the dialog
    modal.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const f = modal.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && D.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && D.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    // re-render open modal when the language changes
    new MutationObserver(() => { if (currentKey) renderModal(currentKey, curLang()); })
      .observe(D.documentElement, { attributes: true, attributeFilter: ["data-lang"] });
  }
})();
