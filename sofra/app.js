/* Sofra — quiz flow + matching engine. */

const QUESTIONS = [
  {
    id: "occasion", type: "single",
    eyebrow: "The table",
    title: "What brings you out?",
    hint: "The occasion decides everything else — a good host asks this first.",
    options: [
      { value: "romantic", emoji: "🌹", label: "A date", sub: "Romance is on the menu" },
      { value: "friends", emoji: "🎉", label: "Night with friends", sub: "Loud tables welcome" },
      { value: "family", emoji: "👨‍👩‍👧‍👦", label: "Family meal", sub: "All generations at once" },
      { value: "business", emoji: "💼", label: "Business meal", sub: "Impress without shouting" },
      { value: "celebration", emoji: "🥂", label: "A celebration", sub: "Birthday, deal, good news" },
      { value: "solo", emoji: "🎧", label: "Just me", sub: "A good table for one" },
    ],
  },
  {
    id: "cuisines", type: "multi",
    eyebrow: "The craving",
    title: "What are you hungry for?",
    hint: "Pick as many as you like — or let İstanbul decide.",
    exclusive: "surprise",
    options: [
      { value: "turkish", emoji: "🍲", label: "Classic Turkish", sub: "Lokanta & Ottoman kitchens" },
      { value: "kebab", emoji: "🍢", label: "Kebab & ocakbaşı", sub: "Charcoal, skewers, lavaş" },
      { value: "seafood", emoji: "🐟", label: "Seafood & meze", sub: "Fish, rakı-table spreads" },
      { value: "anatolian", emoji: "🫘", label: "Regional Anatolian", sub: "Hatay, Black Sea, the east" },
      { value: "modern", emoji: "✨", label: "Modern Turkish", sub: "Tasting menus, fine dining" },
      { value: "street", emoji: "🥙", label: "Street food", sub: "Döner, dürüm, börek" },
      { value: "breakfast", emoji: "🍳", label: "Turkish breakfast", sub: "Kahvaltı & brunch spreads" },
      { value: "international", emoji: "🍝", label: "Italian & international", sub: "Pasta, brasserie plates" },
      { value: "asian", emoji: "🍣", label: "Asian & sushi", sub: "Robata, izakaya, uramaki" },
      { value: "steak", emoji: "🥩", label: "Steak & burgers", sub: "Serious meat" },
      { value: "surprise", emoji: "🎲", label: "Surprise me", sub: "I trust the city" },
    ],
  },
  {
    id: "budget", type: "single",
    eyebrow: "The bill",
    title: "How deep should the bill go?",
    hint: "Per person, drinks included. No judgment either way.",
    options: [
      { value: 1, emoji: "🪙", label: "₺ · Easy", sub: "Great food, small bill" },
      { value: 2, emoji: "💵", label: "₺₺ · Moderate", sub: "The comfortable middle" },
      { value: 3, emoji: "💳", label: "₺₺₺ · Upscale", sub: "A proper night out" },
      { value: 4, emoji: "💎", label: "₺₺₺₺ · No limit", sub: "It's a special one" },
    ],
  },
  {
    id: "areas", type: "multi",
    eyebrow: "The map",
    title: "Which side of the city?",
    hint: "Choose one or more districts — or roam the whole map.",
    exclusive: "anywhere",
    options: [
      { value: "fatih", emoji: "🕌", label: "Old City & Golden Horn", sub: "Sultanahmet, Eminönü, Balat" },
      { value: "beyoglu", emoji: "🚋", label: "Beyoğlu & Karaköy", sub: "Galata, Cihangir, Asmalımescit" },
      { value: "sisli", emoji: "🛍️", label: "Nişantaşı & Şişli", sub: "Bomonti, Zorlu, city center" },
      { value: "bosphorus", emoji: "🌉", label: "Bosphorus villages", sub: "Beşiktaş to Tarabya, Çengelköy" },
      { value: "asian", emoji: "⛴️", label: "Kadıköy & Moda", sub: "The Asian side, Üsküdar" },
      { value: "anywhere", emoji: "🗺️", label: "Anywhere", sub: "The whole city is fair game" },
    ],
  },
  {
    id: "vibes", type: "multi",
    eyebrow: "The mood",
    title: "What should the room feel like?",
    hint: "Pick up to two moods.",
    max: 2,
    options: [
      { value: "intimate", emoji: "🕯️", label: "Intimate & quiet", sub: "Conversation-first" },
      { value: "lively", emoji: "🎶", label: "Lively & loud", sub: "Buzz, music, clinking glasses" },
      { value: "authentic", emoji: "🏺", label: "Old-school authentic", sub: "History on the walls" },
      { value: "stylish", emoji: "🖼️", label: "Modern & stylish", sub: "Design-forward rooms" },
      { value: "elegant", emoji: "🍷", label: "Elegant & refined", sub: "White tablecloths" },
      { value: "casual", emoji: "🌿", label: "Casual & easy", sub: "Come as you are" },
    ],
  },
  {
    id: "view", type: "single",
    eyebrow: "The window",
    title: "Does the table need a view?",
    hint: "In İstanbul, water views are half the meal — and half the bill.",
    options: [
      { value: "essential", emoji: "🌊", label: "Essential", sub: "Bosphorus or sea, please" },
      { value: "bonus", emoji: "⛵", label: "A nice bonus", sub: "Won't choose by it" },
      { value: "whatever", emoji: "🍽️", label: "Food comes first", sub: "I'll face the plate" },
    ],
  },
  {
    id: "meal", type: "single",
    eyebrow: "The hour",
    title: "When is this happening?",
    hint: "Kitchens here keep very different hours.",
    options: [
      { value: "breakfast", emoji: "🌅", label: "Breakfast / brunch", sub: "Kahvaltı hours" },
      { value: "lunch", emoji: "☀️", label: "Lunch", sub: "Midday" },
      { value: "dinner", emoji: "🌙", label: "Dinner", sub: "The main event" },
      { value: "latenight", emoji: "🌃", label: "Late night", sub: "After midnight appetite" },
    ],
  },
  {
    id: "dietary", type: "multi",
    eyebrow: "The must-haves",
    title: "Any non-negotiables on the plate?",
    hint: "We'll only show kitchens that can genuinely feed you.",
    exclusive: "none",
    options: [
      { value: "veg", emoji: "🥦", label: "Vegetarian options", sub: "Real ones, not garnish" },
      { value: "vegan", emoji: "🌱", label: "Vegan options", sub: "Plant-based plates" },
      { value: "gf", emoji: "🌾", label: "Gluten-free friendly", sub: "Grill & olive-oil dishes" },
      { value: "none", emoji: "🍽️", label: "No restrictions", sub: "Everything is on the table" },
    ],
  },
  {
    id: "alcohol", type: "single",
    eyebrow: "The glass",
    title: "What's in the glass?",
    hint: "Not every kitchen in the city serves alcohol — worth asking upfront.",
    options: [
      { value: "must", emoji: "🥃", label: "Rakı or wine, please", sub: "The table needs a bottle" },
      { value: "whatever", emoji: "🫖", label: "Either way", sub: "Çay works too" },
      { value: "none", emoji: "🚫", label: "Prefer alcohol-free", sub: "Şerbet and ayran era" },
    ],
  },
];

const OPTION_LABELS = {};
QUESTIONS.forEach((q) => q.options.forEach((o) => (OPTION_LABELS[`${q.id}:${o.value}`] = o.label)));

const CUISINE_TAGS = {
  turkish: ["turkish", "ottoman"],
  kebab: ["kebab"],
  seafood: ["seafood", "meze"],
  anatolian: ["anatolian"],
  modern: ["modern"],
  street: ["street"],
  breakfast: ["breakfast"],
  international: ["italian", "international"],
  asian: ["asian"],
  steak: ["steak"],
};

const OCCASION_PHRASE = {
  romantic: "a date", friends: "a night with friends", family: "a family meal",
  business: "a business meal", celebration: "a celebration", solo: "eating solo",
};

const PRICE_LABEL = { 1: "₺", 2: "₺₺", 3: "₺₺₺", 4: "₺₺₺₺" };

/* ---------- matching engine ---------- */

function matchedCuisines(answers, r) {
  const picked = answers.cuisines.filter((c) => c !== "surprise");
  return picked.filter((c) => CUISINE_TAGS[c].some((tag) => r.cuisines.includes(tag)));
}

function applyFilters(answers, opts = {}) {
  return RESTAURANTS.filter((r) => {
    if (!r.meals.includes(answers.meal)) return false;
    if (answers.dietary.includes("veg") && !r.veg) return false;
    if (answers.dietary.includes("vegan") && !r.vegan) return false;
    if (answers.dietary.includes("gf") && !r.gf) return false;
    if (!opts.relaxAlcohol && answers.alcohol === "must" && !r.alcohol) return false;
    if (!opts.relaxView && answers.view === "essential" && r.view === "none") return false;
    return true;
  });
}

function scoreRestaurant(answers, r) {
  let earned = 0;
  let applicable = 0;

  const wantsSurprise = answers.cuisines.includes("surprise");
  if (!wantsSurprise) {
    applicable += 25;
    if (matchedCuisines(answers, r).length > 0) earned += 25;
  }

  const anywhere = answers.areas.includes("anywhere");
  if (!anywhere) {
    applicable += 17;
    if (answers.areas.includes(r.area)) earned += 17;
  }

  applicable += 17;
  const diff = Math.abs(answers.budget - r.price);
  earned += diff === 0 ? 17 : diff === 1 ? 10 : diff === 2 ? 4 : 0;

  if (answers.vibes.length > 0) {
    applicable += 15;
    const hit = answers.vibes.filter((v) => r.vibes.includes(v)).length;
    earned += Math.round((hit / answers.vibes.length) * 15);
  }

  applicable += 10;
  if (r.occasions.includes(answers.occasion)) earned += 10;

  if (answers.view === "essential") {
    applicable += 8;
    earned += r.view === "bosphorus" || r.view === "sea" ? 8 : r.view === "city" ? 4 : 0;
  } else if (answers.view === "bonus") {
    applicable += 8;
    earned += r.view === "bosphorus" || r.view === "sea" ? 8 : r.view === "city" ? 5 : 2;
  }

  if (answers.alcohol === "none") {
    applicable += 8;
    earned += r.alcohol ? 3 : 8;
  }

  return Math.round((earned / applicable) * 100);
}

function buildReasons(answers, r) {
  const reasons = [];
  const cuisines = matchedCuisines(answers, r);
  if (cuisines.length > 0) {
    reasons.push(`Serves exactly what you're craving — ${cuisines.map((c) => OPTION_LABELS[`cuisines:${c}`]).join(", ")}`);
  } else if (answers.cuisines.includes("surprise")) {
    reasons.push(`A ${OPTION_LABELS[`cuisines:${r.cuisines[0]}`] || r.cuisines[0]} table the city would pick for you`);
  }
  if (answers.view !== "whatever" && (r.view === "bosphorus" || r.view === "sea")) {
    reasons.push(r.view === "bosphorus" ? "A Bosphorus view from the table" : "Looks straight over the sea");
  }
  if (answers.budget === r.price) reasons.push(`Sits right in your ${PRICE_LABEL[r.price]} budget`);
  if (!answers.areas.includes("anywhere") && answers.areas.includes(r.area)) {
    reasons.push(`In ${r.neighborhood} — your side of the map`);
  }
  if (r.occasions.includes(answers.occasion)) reasons.push(`A local favorite for ${OCCASION_PHRASE[answers.occasion]}`);
  const vibeHits = answers.vibes.filter((v) => r.vibes.includes(v));
  if (vibeHits.length > 0) reasons.push(`${vibeHits.map((v) => OPTION_LABELS[`vibes:${v}`]).join(" and ")} — the mood you asked for`);
  if (answers.alcohol === "must" && r.alcohol) reasons.push("Rakı and wine on the table");
  if (answers.alcohol === "none" && !r.alcohol) reasons.push("Alcohol-free by design");
  if (answers.dietary.includes("vegan") && r.vegan) reasons.push("Proper vegan plates, not an afterthought");
  return reasons.slice(0, 3);
}

function runMatch(answers) {
  let pool = applyFilters(answers);
  let note = null;
  if (pool.length < 3 && answers.view === "essential") {
    pool = applyFilters(answers, { relaxView: true });
    note = "Very few kitchens cleared every must-have, so we included some without a water view.";
  }
  if (pool.length < 3 && answers.alcohol === "must") {
    pool = applyFilters(answers, { relaxView: true, relaxAlcohol: true });
    note = "Very few kitchens cleared every must-have, so we loosened the drinks requirement too.";
  }
  const ranked = pool
    .map((r) => ({ r, score: scoreRestaurant(answers, r), reasons: buildReasons(answers, r) }))
    .sort((a, b) => b.score - a.score || b.r.rating - a.r.rating);
  return { ranked, note, poolSize: pool.length };
}

/* ---------- state & rendering ---------- */

const state = { step: 0, answers: {} };
const $ = (sel) => document.querySelector(sel);

const screens = ["hero", "quiz", "analyzing", "results"];
function showScreen(name) {
  screens.forEach((s) => $(`#screen-${s}`).toggleAttribute("hidden", s !== name));
  window.scrollTo({ top: 0, behavior: "instant" });
}

function esc(str) {
  return String(str).replace(/[&<>"']/g, (ch) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
  ));
}

function startQuiz(reset) {
  if (reset) state.answers = {};
  state.step = 0;
  renderStep();
  showScreen("quiz");
}

function renderStep() {
  const q = QUESTIONS[state.step];
  const picked = state.answers[q.id] ?? (q.type === "multi" ? [] : null);
  const isPicked = (v) => (q.type === "multi" ? picked.includes(v) : picked === v);

  $("#progress-fill").style.width = `${((state.step + 1) / QUESTIONS.length) * 100}%`;
  $("#progress-label").textContent = `Question ${state.step + 1} of ${QUESTIONS.length}`;

  $("#question").innerHTML = `
    <p class="eyebrow">${esc(q.eyebrow)}</p>
    <h2 class="q-title">${esc(q.title)}</h2>
    <p class="q-hint">${esc(q.hint)}</p>
    <div class="options ${q.options.length > 6 ? "options-dense" : ""}" role="group" aria-label="${esc(q.title)}">
      ${q.options.map((o, i) => `
        <button type="button" class="option tone-${(i % 5) + 1} ${isPicked(o.value) ? "is-selected" : ""}"
                data-value="${esc(o.value)}" aria-pressed="${isPicked(o.value)}">
          <span class="option-emoji" aria-hidden="true">${o.emoji}</span>
          <span class="option-text">
            <span class="option-label">${esc(o.label)}</span>
            <span class="option-sub">${esc(o.sub)}</span>
          </span>
          <svg class="option-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>`).join("")}
    </div>`;

  $("#quiz-back").disabled = state.step === 0;
  const next = $("#quiz-next");
  next.hidden = q.type !== "multi";
  next.disabled = q.type === "multi" && picked.length === 0;
  next.textContent = state.step === QUESTIONS.length - 1 ? "See my matches" : "Next";

  $("#question").querySelectorAll(".option").forEach((btn) => {
    btn.addEventListener("click", () => selectOption(q, btn));
  });

  const card = $("#quiz-card");
  card.classList.remove("enter");
  void card.offsetWidth;
  card.classList.add("enter");
}

function selectOption(q, btn) {
  const raw = btn.dataset.value;
  const value = q.id === "budget" ? Number(raw) : raw;

  if (q.type === "single") {
    state.answers[q.id] = value;
    $("#question").querySelectorAll(".option").forEach((b) => {
      b.classList.toggle("is-selected", b === btn);
      b.setAttribute("aria-pressed", b === btn);
    });
    setTimeout(advance, 240);
    return;
  }

  let picked = state.answers[q.id] ?? [];
  if (q.exclusive && value === q.exclusive) {
    picked = picked.includes(value) ? [] : [value];
  } else if (picked.includes(value)) {
    picked = picked.filter((v) => v !== value);
  } else {
    picked = picked.filter((v) => v !== q.exclusive);
    if (q.max && picked.length >= q.max) picked = picked.slice(1 - q.max);
    picked = [...picked, value];
  }
  state.answers[q.id] = picked;

  $("#question").querySelectorAll(".option").forEach((b) => {
    const val = q.id === "budget" ? Number(b.dataset.value) : b.dataset.value;
    const on = picked.includes(val);
    b.classList.toggle("is-selected", on);
    b.setAttribute("aria-pressed", on);
  });
  $("#quiz-next").disabled = picked.length === 0;
}

function advance() {
  if (state.step < QUESTIONS.length - 1) {
    state.step += 1;
    renderStep();
  } else {
    analyze();
  }
}

/* ---------- analyzing interstitial ---------- */

const ANALYZE_STEPS = [
  "Reading your answers…",
  "Building your taste profile…",
  `Scanning ${RESTAURANTS.length} hand-picked restaurants across İstanbul…`,
  "Ranking tables by match score…",
];

function analyze() {
  showScreen("analyzing");
  const list = $("#analyze-steps");
  list.innerHTML = ANALYZE_STEPS.map((s) => `<li>${esc(s)}</li>`).join("");
  const items = [...list.children];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    items.forEach((li) => li.classList.add("done"));
    renderResults();
    showScreen("results");
    return;
  }
  items.forEach((li, i) => setTimeout(() => li.classList.add("done"), 400 + i * 550));
  setTimeout(() => {
    renderResults();
    showScreen("results");
  }, 400 + items.length * 550 + 350);
}

/* ---------- results ---------- */

function profileChips(a) {
  const chips = [
    { t: OPTION_LABELS[`occasion:${a.occasion}`], c: 1 },
    ...a.cuisines.slice(0, 2).map((c) => ({ t: OPTION_LABELS[`cuisines:${c}`], c: 2 })),
    { t: `${PRICE_LABEL[a.budget]} budget`, c: 3 },
    ...(a.areas.includes("anywhere")
      ? [{ t: "Anywhere in İstanbul", c: 4 }]
      : a.areas.slice(0, 2).map((ar) => ({ t: AREAS[ar], c: 4 }))),
    ...a.vibes.map((v) => ({ t: OPTION_LABELS[`vibes:${v}`], c: 5 })),
    { t: OPTION_LABELS[`meal:${a.meal}`], c: 1 },
  ];
  if (a.view === "essential") chips.push({ t: "Water view — essential", c: 2 });
  if (a.alcohol === "must") chips.push({ t: "Rakı / wine", c: 3 });
  if (a.alcohol === "none") chips.push({ t: "Alcohol-free", c: 3 });
  a.dietary.filter((d) => d !== "none").forEach((d) => chips.push({ t: OPTION_LABELS[`dietary:${d}`], c: 4 }));
  return chips.map(({ t, c }) => `<span class="chip chip-${c}">${esc(t)}</span>`).join("");
}

function cardMeta(r) {
  return `
    <span class="meta-item">📍 ${esc(r.neighborhood)}</span>
    <span class="meta-item">${PRICE_LABEL[r.price]}</span>
    <span class="meta-item">★ ${r.rating.toFixed(1)}</span>
    ${r.view !== "none" ? `<span class="meta-item">🌊 ${r.view === "city" ? "City view" : r.view === "sea" ? "Sea view" : "Bosphorus view"}</span>` : ""}`;
}

function reasonList(reasons) {
  return `<ul class="reasons">${reasons.map((re) => `
    <li><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(re)}</li>`).join("")}</ul>`;
}

function renderResults() {
  const a = state.answers;
  const { ranked, note, poolSize } = runMatch(a);
  const top = ranked[0];
  const rest = ranked.slice(1, 8);

  $("#results-summary").innerHTML = `
    <p class="eyebrow">Your taste profile</p>
    <div class="chips">${profileChips(a)}</div>
    <p class="results-count">${RESTAURANTS.length} restaurants scanned · ${poolSize} cleared your must-haves · showing your top ${Math.min(ranked.length, 8)}</p>
    ${note ? `<p class="results-note">${esc(note)}</p>` : ""}`;

  if (!top) {
    $("#results-list").innerHTML = `<div class="empty-state">
      <h3>Even İstanbul has limits</h3>
      <p>No kitchen cleared every must-have. Loosen one answer — usually the meal hour or dietary filter — and try again.</p>
    </div>`;
    return;
  }

  $("#results-list").innerHTML = `
    <article class="card card-featured" style="--i:0">
      <div class="featured-badge">Best match</div>
      <div class="score-ring" style="--score:${top.score}"><span>${top.score}<small>%</small></span></div>
      <div class="card-body">
        <h3 class="card-name">${esc(top.r.name)}</h3>
        <p class="card-meta">${cardMeta(top.r)}</p>
        <p class="card-blurb">${esc(top.r.blurb)}</p>
        <p class="card-signature">🍴 <em>${esc(top.r.signature)}</em></p>
        ${reasonList(top.reasons)}
      </div>
    </article>
    <div class="cards-grid">
      ${rest.map(({ r, score, reasons }, i) => `
        <article class="card" style="--i:${i + 1}">
          <div class="card-top">
            <span class="rank">#${i + 2}</span>
            <span class="score-pill">${score}% match</span>
          </div>
          <h3 class="card-name">${esc(r.name)}</h3>
          <p class="card-meta">${cardMeta(r)}</p>
          <p class="card-blurb">${esc(r.blurb)}</p>
          ${reasonList(reasons.slice(0, 2))}
        </article>`).join("")}
    </div>`;
}

/* ---------- wiring ---------- */

function init() {
  $("#stat-count").textContent = RESTAURANTS.length;
  $("#stat-areas").textContent = Object.keys(AREAS).length;
  $("#stat-questions").textContent = QUESTIONS.length;

  $("#start-btn").addEventListener("click", () => startQuiz(true));
  $("#quiz-back").addEventListener("click", () => {
    if (state.step > 0) {
      state.step -= 1;
      renderStep();
    }
  });
  $("#quiz-next").addEventListener("click", advance);
  $("#tweak-btn").addEventListener("click", () => startQuiz(false));
  $("#restart-btn").addEventListener("click", () => startQuiz(true));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
