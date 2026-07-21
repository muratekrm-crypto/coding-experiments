/* =============================================================
   Baros — Hyperbaric Systems · interactions
   Vanilla JS, no dependencies. Each feature guards its own nodes.
   ============================================================= */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };

  /* ---------- Theme toggle ---------- */
  (function themeToggle() {
    var root = document.documentElement;
    var btn = $("[data-theme-toggle]");
    var stored;
    try { stored = localStorage.getItem("baros-theme"); } catch (e) {}
    if (stored) root.setAttribute("data-theme", stored);
    if (!btn) return;
    btn.addEventListener("click", function () {
      var current = root.getAttribute("data-theme");
      if (!current) {
        current = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      }
      var next = current === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("baros-theme", next); } catch (e) {}
      window.dispatchEvent(new CustomEvent("baros:theme", { detail: next }));
    });
  })();

  /* ---------- Header scrolled state ---------- */
  (function header() {
    var el = $("[data-header]");
    if (!el) return;
    var onScroll = function () {
      if (window.scrollY > 12) el.setAttribute("data-scrolled", "");
      else el.removeAttribute("data-scrolled");
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  })();

  /* ---------- Mobile nav ---------- */
  (function mobileNav() {
    var toggle = $("[data-nav-toggle]");
    var nav = $(".site-nav");
    if (!toggle || !nav) return;
    var close = function () { nav.removeAttribute("data-open"); toggle.setAttribute("aria-expanded", "false"); };
    toggle.addEventListener("click", function () {
      var open = nav.hasAttribute("data-open");
      if (open) close();
      else { nav.setAttribute("data-open", ""); toggle.setAttribute("aria-expanded", "true"); }
    });
    $$(".site-nav a").forEach(function (a) { a.addEventListener("click", close); });
  })();

  /* ---------- Scroll reveal ---------- */
  (function reveal() {
    var items = $$("[data-reveal]");
    if (!items.length) return;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry, i) {
        if (entry.isIntersecting) {
          var el = entry.target;
          // gentle stagger for siblings that enter together
          setTimeout(function () { el.classList.add("is-visible"); }, Math.min(i * 60, 240));
          io.unobserve(el);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) { io.observe(el); });
  })();

  /* ---------- Count-up numbers ---------- */
  (function counters() {
    var nums = $$("[data-count]");
    if (!nums.length) return;
    var run = function (el) {
      var target = parseFloat(el.getAttribute("data-count"));
      var suffix = el.getAttribute("data-suffix") || "";
      if (reduceMotion) { el.textContent = target + suffix; return; }
      var dur = 1200, start = null;
      var tick = function (t) {
        if (start === null) start = t;
        var p = clamp((t - start) / dur, 0, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        var val = target * eased;
        el.textContent = (target % 1 === 0 ? Math.round(val) : val.toFixed(1)) + suffix;
        if (p < 1) requestAnimationFrame(tick);
        else el.textContent = target + suffix;
      };
      requestAnimationFrame(tick);
    };
    if (!("IntersectionObserver" in window)) { nums.forEach(run); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.6 });
    nums.forEach(function (el) { io.observe(el); });
  })();

  /* ---------- Hero gauge (decorative loop) ---------- */
  (function heroGauge() {
    var svg = $("[data-gauge]");
    var valueEl = $("[data-gauge-value]");
    if (!svg) return;
    var ticks = svg.querySelector(".gauge-ticks");
    var arc = svg.querySelector(".gauge-arc");
    var needle = svg.querySelector(".gauge-needle");
    var cx = 60, cy = 60, r = 44, minA = -120, maxA = 120;

    // ticks
    var frag = "";
    for (var i = 0; i <= 10; i++) {
      var a = (minA + (maxA - minA) * (i / 10)) * Math.PI / 180;
      var r1 = i % 5 === 0 ? 38 : 41, r2 = 46;
      frag += '<line x1="' + (cx + r1 * Math.sin(a)) + '" y1="' + (cy - r1 * Math.cos(a)) +
              '" x2="' + (cx + r2 * Math.sin(a)) + '" y2="' + (cy - r2 * Math.cos(a)) + '"/>';
    }
    ticks.innerHTML = frag;

    var setArc = function (frac) {
      var a0 = minA * Math.PI / 180, a1 = (minA + (maxA - minA) * frac) * Math.PI / 180;
      var large = (a1 - a0) > Math.PI ? 1 : 0;
      arc.setAttribute("d", "M " + (cx + r * Math.sin(a0)) + " " + (cy - r * Math.cos(a0)) +
        " A " + r + " " + r + " 0 " + large + " 1 " + (cx + r * Math.sin(a1)) + " " + (cy - r * Math.cos(a1)));
    };

    var set = function (ata) {
      var frac = clamp((ata - 1) / 2, 0, 1); // 1..3 ATA
      needle.style.transform = "rotate(" + (minA + (maxA - minA) * frac) + "deg)";
      setArc(frac);
      if (valueEl) valueEl.textContent = ata.toFixed(1);
    };

    if (reduceMotion) { set(2.4); return; }
    // slow, calming breathing sweep between 1.0 and 3.0
    var t = 0;
    var loop = function () {
      t += 0.006;
      var ata = 2 + Math.sin(t) * 1; // oscillate 1..3
      set(ata);
      requestAnimationFrame(loop);
    };
    set(1);
    requestAnimationFrame(loop);
  })();

  /* ---------- Hero bubbles (canvas particle field) ---------- */
  (function bubbles() {
    var canvas = $("[data-bubbles]");
    if (!canvas || reduceMotion) return;
    var ctx = canvas.getContext("2d");
    var w, h, dpr, parts = [];
    var colorOf = function () {
      return document.documentElement.getAttribute("data-theme") === "light"
        ? "rgba(31,150,150,ALPHA)" : "rgba(120,240,225,ALPHA)";
    };
    var resize = function () {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.round(clamp(w / 24, 24, 70));
      parts = [];
      for (var i = 0; i < count; i++) {
        parts.push({
          x: Math.random() * w, y: Math.random() * h,
          r: 1 + Math.random() * 3.2,
          vy: 0.2 + Math.random() * 0.7,
          drift: (Math.random() - 0.5) * 0.4,
          a: 0.12 + Math.random() * 0.35,
          ph: Math.random() * Math.PI * 2
        });
      }
    };
    var frame = function () {
      ctx.clearRect(0, 0, w, h);
      var base = colorOf();
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.y -= p.vy; p.ph += 0.02;
        p.x += p.drift + Math.sin(p.ph) * 0.25;
        if (p.y < -8) { p.y = h + 8; p.x = Math.random() * w; }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = base.replace("ALPHA", p.a.toFixed(2));
        ctx.fill();
        // subtle ring
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 1.4, 0, Math.PI * 2);
        ctx.strokeStyle = base.replace("ALPHA", (p.a * 0.4).toFixed(2));
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
      requestAnimationFrame(frame);
    };
    resize();
    window.addEventListener("resize", debounce(resize, 200));
    requestAnimationFrame(frame);
  })();

  /* ---------- Pressure Lab: dial + Henry's law simulation ---------- */
  (function pressureLab() {
    var lab = $("[data-lab]");
    if (!lab) return;
    var slider = $("[data-lab-slider]", lab);
    var dialNeedle = $(".dial-needle", lab);
    var dialFill = $(".dial-fill", lab);
    var dialTrack = $(".dial-track", lab);
    var dialTicks = $(".dial-ticks", lab);
    var ataEl = $("[data-lab-ata]", lab);
    var volEl = $("[data-lab-vol]", lab);
    var multEl = $("[data-lab-mult]", lab);
    var depthEl = $("[data-lab-depth]", lab);
    var canvas = $("[data-lab-canvas]", lab);

    // Dial geometry (270° sweep)
    var DC = 110, DR = 76, A0 = -135, A1 = 135;
    var polar = function (cx, cy, r, deg) {
      var a = deg * Math.PI / 180;
      return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
    };
    var arcPath = function (r, frac) {
      var p0 = polar(DC, DC, r, A0), p1 = polar(DC, DC, r, A0 + (A1 - A0) * frac);
      var large = (A1 - A0) * frac > 180 ? 1 : 0;
      return "M " + p0[0] + " " + p0[1] + " A " + r + " " + r + " 0 " + large + " 1 " + p1[0] + " " + p1[1];
    };
    if (dialTrack) dialTrack.setAttribute("d", arcPath(DR, 1));
    if (dialTicks) {
      var tf = "";
      for (var i = 0; i <= 8; i++) {
        var frac = i / 8, deg = A0 + (A1 - A0) * frac;
        var a = polar(DC, DC, 88, deg), b = polar(DC, DC, i % 2 === 0 ? 80 : 84, deg);
        tf += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] +
              '" stroke="var(--hairline-strong)" stroke-width="' + (i % 2 === 0 ? 2 : 1) + '"/>';
      }
      dialTicks.innerHTML = tf;
    }

    // Physiology model (breathing 100% O2)
    // dissolved O2 (vol%) ≈ 0.003 * PaO2 ; PaO2 ≈ 760*ATA - 87 mmHg
    var dissolvedAt = function (ata) { return 0.003 * (760 * ata - 87); };
    var BASELINE_AIR = 0.3; // dissolved O2 breathing room air at 1 ATA

    // ---- Canvas particle scene ----
    var ctx = canvas.getContext("2d");
    var W, H, dpr;
    var rbcs = [], o2 = [];
    var targetO2 = 40;

    var themeCells = function () {
      var light = document.documentElement.getAttribute("data-theme") === "light";
      return {
        rbc: light ? "#d94e66" : "#e8687f",
        rbcCore: light ? "#c23b53" : "#c9526a",
        o2: "#33e1cf"
      };
    };

    var sizeCanvas = function () {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight || 300;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    var makeRBC = function () {
      return {
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.5 + 0.35,
        vy: (Math.random() - 0.5) * 0.4,
        r: 12 + Math.random() * 6,
        rot: Math.random() * Math.PI
      };
    };
    var makeO2 = function () {
      return {
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 1.1, vy: (Math.random() - 0.5) * 1.1,
        r: 2 + Math.random() * 1.6, ph: Math.random() * Math.PI * 2,
        life: 0, fade: Math.random() < 0.5
      };
    };

    var initCells = function () {
      rbcs = [];
      for (var i = 0; i < 9; i++) rbcs.push(makeRBC());
      o2 = [];
      for (var j = 0; j < targetO2; j++) o2.push(makeO2());
    };

    var draw = function () {
      if (!W) { requestAnimationFrame(draw); return; }
      ctx.clearRect(0, 0, W, H);
      var col = themeCells();

      // adjust O2 population toward target
      if (o2.length < targetO2) { for (var a = 0; a < 2 && o2.length < targetO2; a++) o2.push(makeO2()); }
      else if (o2.length > targetO2) { o2.splice(0, Math.min(2, o2.length - targetO2)); }

      // red blood cells (biconcave-ish discs)
      for (var i = 0; i < rbcs.length; i++) {
        var c = rbcs[i];
        c.x += c.vx; c.y += c.vy; c.rot += 0.003;
        if (c.x - c.r > W) c.x = -c.r;
        if (c.x + c.r < 0) c.x = W + c.r;
        if (c.y - c.r > H) c.y = -c.r;
        if (c.y + c.r < 0) c.y = H + c.r;
        ctx.save();
        ctx.translate(c.x, c.y); ctx.rotate(c.rot);
        ctx.beginPath(); ctx.ellipse(0, 0, c.r, c.r * 0.82, 0, 0, Math.PI * 2);
        ctx.fillStyle = col.rbc; ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 0, c.r * 0.5, c.r * 0.42, 0, 0, Math.PI * 2);
        ctx.fillStyle = col.rbcCore; ctx.fill();
        ctx.restore();
      }

      // dissolved O2 (glowing cyan dots)
      for (var k = 0; k < o2.length; k++) {
        var p = o2[k];
        p.x += p.vx; p.y += p.vy; p.ph += 0.05; p.life += 1;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        var pulse = 0.6 + Math.sin(p.ph) * 0.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(51,225,207," + (0.10 * pulse).toFixed(3) + ")";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(120,245,230," + (0.55 + 0.35 * pulse).toFixed(3) + ")";
        ctx.fill();
      }
      requestAnimationFrame(draw);
    };

    // ---- Update from slider ----
    var update = function (ata) {
      ata = clamp(ata, 1, 3);
      var frac = (ata - 1) / 2;
      var vol = dissolvedAt(ata);
      var mult = Math.round(vol / BASELINE_AIR);
      var depth = Math.round((ata - 1) * 10);

      if (ataEl)   ataEl.textContent = ata.toFixed(1);
      if (volEl)   volEl.textContent = vol.toFixed(1);
      if (multEl)  multEl.textContent = mult;
      if (depthEl) depthEl.textContent = depth;

      var deg = A0 + (A1 - A0) * frac;
      if (dialNeedle) dialNeedle.style.transform = "rotate(" + deg + "deg)";
      if (dialFill)   dialFill.setAttribute("d", arcPath(DR, frac));

      // scale dissolved-O2 particle count with dissolved volume
      targetO2 = Math.round(clamp(vol * 22, 6, 170));
    };

    // init
    sizeCanvas();
    initCells();
    update(parseFloat(slider.value) || 1);
    if (!reduceMotion) requestAnimationFrame(draw);
    else draw(); // one static frame

    slider.addEventListener("input", function () { update(parseFloat(slider.value)); });
    window.addEventListener("resize", debounce(function () { sizeCanvas(); initCells(); }, 200));
  })();

  /* ---------- Product filter ---------- */
  (function productFilter() {
    var wrap = $("[data-products]");
    var buttons = $$(".filter-btn");
    if (!wrap || !buttons.length) return;
    var cards = $$(".product-card", wrap);
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var f = btn.getAttribute("data-filter");
        buttons.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", active ? "true" : "false");
        });
        cards.forEach(function (card) {
          var show = f === "all" || card.getAttribute("data-cat") === f;
          card.classList.toggle("is-hidden", !show);
        });
      });
    });
  })();

  /* ---------- FAQ: single-open accordion ---------- */
  (function faq() {
    var list = $("[data-faq]");
    if (!list) return;
    var items = $$(".faq-item", list);
    items.forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (item.open) items.forEach(function (o) { if (o !== item) o.open = false; });
      });
    });
  })();

  /* ---------- Contact form (demo, no backend) ---------- */
  (function contact() {
    var form = $("[data-contact]");
    if (!form) return;
    var status = $("[data-form-status]", form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = $("#c-name", form);
      var email = $("#c-email", form);
      var valid = name.value.trim() && /.+@.+\..+/.test(email.value);
      if (!valid) {
        status.setAttribute("data-error", "");
        status.textContent = "Please add your name and a valid email so we can reply.";
        (name.value.trim() ? email : name).focus();
        return;
      }
      status.removeAttribute("data-error");
      status.textContent = "Thanks, " + name.value.trim().split(" ")[0] +
        " — this is a demo form, but a real enquiry would be on its way to our engineers.";
      form.reset();
    });
  })();

  /* ---------- Footer year ---------- */
  (function year() {
    var el = $("[data-year]");
    if (el) el.textContent = new Date().getFullYear();
  })();

  /* ---------- util ---------- */
  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, ms);
    };
  }
})();
