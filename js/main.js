/* Language toggle + small comforts for The Great War site */
(function () {
  "use strict";

  function applyLang(lang) {
    if (lang !== "en" && lang !== "tr") lang = "en";
    document.documentElement.setAttribute("data-lang", lang);
    document.documentElement.setAttribute("lang", lang);
    var t = document.querySelector("title");
    if (t) {
      var wanted = t.getAttribute("data-" + lang);
      if (wanted) document.title = wanted;
    }
    var btns = document.querySelectorAll(".lang-switch button");
    for (var i = 0; i < btns.length; i++) {
      var isActive = btns[i].getAttribute("data-set-lang") === lang;
      btns[i].classList.toggle("active", isActive);
      btns[i].setAttribute("aria-pressed", isActive ? "true" : "false");
    }
    try { localStorage.setItem("gw-lang", lang); } catch (e) { /* private mode */ }
  }

  function initialLang() {
    var saved = null;
    try { saved = localStorage.getItem("gw-lang"); } catch (e) { /* ignore */ }
    if (saved === "en" || saved === "tr") return saved;
    var nav = (navigator.language || navigator.userLanguage || "").toLowerCase();
    return nav.indexOf("tr") === 0 ? "tr" : "en";
  }

  applyLang(initialLang());

  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest("[data-set-lang]") : null;
    if (btn) applyLang(btn.getAttribute("data-set-lang"));
  });

  /* back-to-top */
  var top = document.getElementById("totop");
  if (top) {
    window.addEventListener("scroll", function () {
      top.classList.toggle("show", window.scrollY > 600);
    }, { passive: true });
    top.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
})();
