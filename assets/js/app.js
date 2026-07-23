/* =========================================================
   AURENQIA — interaction engine
   i18n · theme · mega-menu · cursor · magnetic · premium reveals · modal
   ========================================================= */
(function () {
  "use strict";
  const D = document, root = D.documentElement;
  const T = window.TRANSLATIONS || {};
  const SUPPORTED = ["en", "tr"];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const store = {
    get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
    set(k,v){ try { localStorage.setItem(k,v); } catch(e){} }
  };

  /* ---------- reveal observer ---------- */
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add("is-in"); io.unobserve(e.target); } });
  }, { threshold:.14, rootMargin:"0px 0px -7% 0px" });

  /* Media wipes reveal via an UNCLIPPED ancestor. A .rmedia element clips itself
     to zero height (clip-path:inset(0 0 100%)), which also zeroes its own
     IntersectionObserver ratio — so it can never cross a positive threshold to
     trigger its own reveal (deadlock). Observing the parent, which keeps full
     area, avoids that entirely. */
  const ioMedia = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{ if(e.isIntersecting){ e.target.querySelectorAll(".rmedia").forEach(m=> m.classList.add("is-in")); ioMedia.unobserve(e.target); } });
  }, { threshold:.12, rootMargin:"0px 0px -6% 0px" });

  const HEAD_SEL = ".hero__title, .section__title, .chapter__name, .feels__title, .about__word";
  function splitHeadlines(){
    D.querySelectorAll(HEAD_SEL).forEach(el=>{
      const text = el.textContent;
      el.classList.add("rtext"); el.classList.remove("is-in", "reveal");
      el.innerHTML = text.split(/(\s+)/).map(tok =>
        /^\s+$/.test(tok) ? tok : '<span class="w"><span class="w-i">' + tok.replace(/&/g,"&amp;").replace(/</g,"&lt;") + "</span></span>"
      ).join("");
      el.querySelectorAll(".w-i").forEach((w,i)=> w.style.transitionDelay = (i*0.05).toFixed(2)+"s");
      if(el.closest(".hero")) return;                       // hero title is revealed by startHero()
      io.observe(el);
      if(el.getBoundingClientRect().top < innerHeight*0.9) requestAnimationFrame(()=> el.classList.add("is-in"));
    });
  }
  function initReveals(){
    D.querySelectorAll(".reveal").forEach(el=>{ if(!el.closest(".hero")) io.observe(el); });
    const mediaProxies = new Set();
    D.querySelectorAll(".chapter__media, .feature__media, .mechanism__stage").forEach(el=>{
      el.classList.add("rmedia");
      mediaProxies.add(el.parentElement || el);          // parent keeps full area → reliable trigger
    });
    mediaProxies.forEach(px=> ioMedia.observe(px));
  }

  /* ---------- i18n ---------- */
  function detectLang(){ const s = store.get("aurenqia-lang"); if(s && SUPPORTED.includes(s)) return s; return "en"; }
  function applyLang(lang){
    if(!SUPPORTED.includes(lang)) lang = "en";
    const dict = T[lang] || {};
    D.querySelectorAll("[data-i18n]").forEach(el=>{ const k = el.getAttribute("data-i18n"); if(k in dict) el.innerHTML = dict[k]; });
    D.querySelectorAll("[data-i18n-attr]").forEach(el=>{
      el.getAttribute("data-i18n-attr").split(";").forEach(pair=>{
        const [a,k] = pair.split(":").map(s=> s && s.trim()); if(a && k && k in dict) el.setAttribute(a, dict[k]);
      });
    });
    root.setAttribute("lang", lang); root.setAttribute("data-lang", lang); store.set("aurenqia-lang", lang);
    D.querySelectorAll("[data-lang-set]").forEach(b=> b.classList.toggle("is-active", b.getAttribute("data-lang-set")===lang));
    splitHeadlines();
  }
  D.querySelectorAll("[data-lang-set]").forEach(b=> b.addEventListener("click", ()=> applyLang(b.getAttribute("data-lang-set"))));

  /* ---------- theme (night shift) ---------- */
  function applyTheme(t){ root.setAttribute("data-theme", t); store.set("aurenqia-theme", t); }
  const themeBtn = D.querySelector(".nav__theme");
  applyTheme(store.get("aurenqia-theme") || "light");
  if(themeBtn) themeBtn.addEventListener("click", ()=> applyTheme(root.getAttribute("data-theme")==="dark" ? "light" : "dark"));

  /* ---------- nav: mega-menu + burger ---------- */
  const menu = D.querySelector(".nav__menu");
  const burger = D.querySelector(".nav__burger");
  const items = Array.from(D.querySelectorAll(".nav__item.has-menu"));
  const isDesktop = ()=> window.innerWidth > 960;
  function openItem(i){ i.classList.add("is-open"); const b=i.querySelector(".nav__link"); if(b) b.setAttribute("aria-expanded","true"); }
  function closeItem(i){ i.classList.remove("is-open"); const b=i.querySelector(".nav__link"); if(b) b.setAttribute("aria-expanded","false"); }
  function closeAllItems(){ items.forEach(closeItem); }
  items.forEach(item=>{
    const btn = item.querySelector(".nav__link");
    item.addEventListener("mouseenter", ()=>{ if(isDesktop()){ closeAllItems(); openItem(item); } });
    item.addEventListener("mouseleave", ()=>{ if(isDesktop()) closeItem(item); });
    if(btn) btn.addEventListener("click", (e)=>{ e.stopPropagation(); const open = item.classList.contains("is-open"); closeAllItems(); if(!open) openItem(item); });
  });
  D.addEventListener("click", (e)=>{ if(!e.target.closest(".nav__item")) closeAllItems(); });
  function closeMenu(){ if(menu) menu.classList.remove("is-open"); if(burger) burger.setAttribute("aria-expanded","false"); closeAllItems(); }
  if(burger && menu){
    burger.addEventListener("click", ()=>{ const open = menu.classList.toggle("is-open"); burger.setAttribute("aria-expanded", String(open)); });
    menu.querySelectorAll("a[href]").forEach(a=> a.addEventListener("click", closeMenu));
  }

  /* ---------- cursor ----------
     The custom cursor (a dot + ring overlay that hid the native pointer) was
     removed: over the nav's small controls it could read as low-contrast or
     "transparent," and the reference brands (Apple, Mercedes) use the native
     pointer anyway. We keep the standard OS cursor everywhere — it is always
     visible. `has-cursor` is never added, so `#cursor` stays hidden and the
     native pointer is never suppressed. */

  /* ---------- magnetic ---------- */
  if(canHover && !reduce){
    D.querySelectorAll(".magnetic").forEach(el=>{
      el.addEventListener("mousemove", (e)=>{ const r = el.getBoundingClientRect(); const x = (e.clientX-(r.left+r.width/2))*.3, y = (e.clientY-(r.top+r.height/2))*.4; el.style.transform = "translate("+x.toFixed(1)+"px,"+y.toFixed(1)+"px)"; });
      el.addEventListener("mouseleave", ()=>{ el.style.transform = ""; });
    });
  }

  /* ---------- scroll: nav state + progress + parallax ---------- */
  const nav = D.getElementById("nav"), bar = D.querySelector(".scroll-progress span");
  const parallax = Array.from(D.querySelectorAll("[data-parallax]"));
  function onScroll(){
    const y = window.scrollY || pageYOffset;
    if(nav) nav.classList.toggle("is-scrolled", y > 24);
    if(bar){ const h = D.documentElement.scrollHeight - innerHeight; bar.style.width = (h>0 ? (y/h)*100 : 0)+"%"; }
    if(!reduce){ for(const el of parallax){ const f = parseFloat(el.getAttribute("data-parallax"))||.15; if(y < innerHeight*1.3) el.style.transform = "translate3d(0,"+(y*f).toFixed(1)+"px,0)"; } }
  }
  window.addEventListener("scroll", onScroll, { passive:true }); onScroll();

  /* ---------- mechanism ---------- */
  const molHost = D.getElementById("mechMolecules");
  if(molHost){
    const NS = "http://www.w3.org/2000/svg";
    for(let i=0;i<9;i++){
      const base = D.createElementNS(NS,"g"); const yv = 199 + (i%5)*5.4;
      base.setAttribute("transform","translate(58 "+yv.toFixed(1)+")");
      const m = D.createElementNS(NS,"g"); m.setAttribute("class","m");
      m.style.animationDelay = (-(i*0.62)).toFixed(2)+"s"; m.style.animationDuration = (4.6+(i%4)*0.5).toFixed(2)+"s";
      const c1 = D.createElementNS(NS,"circle"); c1.setAttribute("r","5");
      const c2 = D.createElementNS(NS,"circle"); c2.setAttribute("r","5"); c2.setAttribute("cx","10");
      m.appendChild(c1); m.appendChild(c2); base.appendChild(m); molHost.appendChild(base);
    }
  }
  const steps = Array.from(D.querySelectorAll(".step"));
  if(steps.length){
    let idx = 0, timer = null;
    const setA = (n)=>{ steps.forEach((s,i)=> s.classList.toggle("is-active", i===n)); idx = n; };
    const start = ()=>{ stop(); timer = setInterval(()=> setA((idx+1)%steps.length), 2800); };
    const stop = ()=> timer && clearInterval(timer);
    steps.forEach((s,i)=>{ s.addEventListener("mouseenter", ()=>{ stop(); setA(i); }); s.addEventListener("mouseleave", start); });
    if(!reduce) start();
  }

  /* ---------- model detail modal ---------- */
  const MD = window.MODEL_DETAILS, modal = D.getElementById("modelModal");
  if(modal && MD){
    const gid = (id)=> D.getElementById(id);
    let currentKey = null, lastFocus = null, activeVariant = 0;
    const curLang = ()=> root.getAttribute("data-lang") || "en";
    const esc = (s)=> String(s).replace(/[&<>"]/g, m=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[m]));
    const row = (k,v)=> "<div><dt>"+esc(k)+"</dt><dd>"+esc(v)+"</dd></div>";
    function renderVariants(item, lang){
      const sec = gid("mVariantsSection"), host = gid("mVariants");
      if(!item.variants){ sec.hidden = true; host.innerHTML = ""; return; }
      gid("mVariantsLabel").textContent = (MD.labels[lang]||MD.labels.en).glass; sec.hidden = false;
      host.innerHTML = item.variants.map((v,i)=> '<button type="button" class="modal__variant'+(i===activeVariant?" is-active":"")+'" data-vi="'+i+'">'+esc(v[lang]||v.en)+"</button>").join("");
      host.querySelectorAll(".modal__variant").forEach(btn=> btn.addEventListener("click", ()=>{ activeVariant = +btn.getAttribute("data-vi"); gid("mImg").src = item.variants[activeVariant].img; host.querySelectorAll(".modal__variant").forEach(b=> b.classList.toggle("is-active", b===btn)); }));
    }
    function renderModal(key, lang){
      const item = MD.items[key]; if(!item) return;
      const L = MD.labels[lang]||MD.labels.en, c = item[lang]||item.en, unit = item.cap===1 ? L.user : L.users;
      gid("mTag").textContent = c.tag; gid("mTitle").textContent = c.name; gid("mCapNum").textContent = item.cap; gid("mCapUnit").textContent = unit;
      gid("mDesc").textContent = c.desc; gid("mGlanceLabel").textContent = L.glance;
      gid("mGlance").innerHTML = row(L.capacity, item.cap+" "+unit)+row(L.format, c.format)+row(L.config, c.config)+row(L.setting, c.setting);
      gid("mIdealLabel").textContent = L.ideal; gid("mIdeal").innerHTML = c.ideal.map(x=> "<li>"+esc(x)+"</li>").join("");
      gid("mNote").textContent = L.note; gid("mCta").textContent = L.cta; renderVariants(item, lang);
    }
    function openModal(key, card){
      const item = MD.items[key]; if(!item) return;
      closeMenu(); currentKey = key; activeVariant = 0;
      modal.classList.toggle("is-shot", !!item.shot);
      const mImg = gid("mImg");
      if(item.variants){ mImg.src = item.variants[0].img; mImg.alt = ""; }
      else { const ci = card && card.querySelector("img"); if(ci){ mImg.src = ci.currentSrc||ci.src; mImg.alt = ci.alt||""; } }
      renderModal(key, curLang());
      lastFocus = D.activeElement; modal.classList.add("is-open"); modal.setAttribute("aria-hidden","false"); D.body.style.overflow = "hidden";
      const cb = modal.querySelector(".modal__close"); if(cb) cb.focus();
    }
    function closeModal(){
      if(!modal.classList.contains("is-open")) return;
      modal.classList.remove("is-open"); modal.setAttribute("aria-hidden","true"); D.body.style.overflow = ""; currentKey = null;
      if(lastFocus && lastFocus.focus) lastFocus.focus();
    }
    D.querySelectorAll("[data-model]").forEach(card=>{
      const key = card.getAttribute("data-model");
      card.addEventListener("click", ()=> openModal(key, card));
      card.addEventListener("keydown", (e)=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); openModal(key, card); } });
    });
    modal.querySelectorAll("[data-close]").forEach(el=> el.addEventListener("click", closeModal));
    gid("mCta").addEventListener("click", closeModal);
    D.addEventListener("keydown", (e)=>{ if(e.key==="Escape") closeModal(); });
    modal.addEventListener("keydown", (e)=>{ if(e.key!=="Tab") return; const f = modal.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])'); if(!f.length) return; const first=f[0], last=f[f.length-1]; if(e.shiftKey && D.activeElement===first){ e.preventDefault(); last.focus(); } else if(!e.shiftKey && D.activeElement===last){ e.preventDefault(); first.focus(); } });
    new MutationObserver(()=>{ if(currentKey) renderModal(currentKey, curLang()); }).observe(root, { attributes:true, attributeFilter:["data-lang"] });
  }

  /* ---------- contact form ---------- */
  const form = D.querySelector(".contact__form");
  if(form){
    const ok = form.querySelector(".contact__ok");
    form.addEventListener("submit", (e)=>{ e.preventDefault(); if(!form.checkValidity()){ form.reportValidity(); return; } form.querySelectorAll("input, textarea, button").forEach(el=> el.disabled = true); if(ok) ok.hidden = false; });
  }

  /* ---------- intro ---------- */
  function startHero(){
    const h = D.querySelector(".hero"); if(!h) return;
    requestAnimationFrame(()=> h.classList.add("is-ready"));
    setTimeout(()=> h.querySelectorAll(".reveal, .rtext").forEach(el=> el.classList.add("is-in")), reduce ? 0 : 450);
  }
  function runIntro(){
    const intro = D.getElementById("intro");
    if(!intro){ startHero(); return; }
    if(reduce){ intro.remove(); startHero(); return; }
    requestAnimationFrame(()=> intro.classList.add("is-in"));
    setTimeout(()=>{ intro.classList.add("is-out"); startHero(); }, 1850);
    setTimeout(()=>{ intro.remove(); }, 2900);
  }

  /* ---------- init ---------- */
  applyLang(detectLang());
  initReveals();
  runIntro();
})();
