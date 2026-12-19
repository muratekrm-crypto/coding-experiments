/* ============================================================
   BlueHorizon Holiday Planner — app logic
   Flow: holiday style → budget → days → destinations → full plan
   ============================================================ */

const state = {
  step: 1,          // 1 style, 2 budget, 3 days, 4 results, 5 plan
  type: null,
  budget: 1500,
  days: 5,
  destId: null,
  tier: null,
  budgetError: false,
};

const STEPS = ["Style", "Budget", "Days", "Matches", "Your plan"];
const MIN_BUDGET = 100;
const MAX_BUDGET = 1000000;
const MIN_DAYS = 2;
const MAX_DAYS = 21;
const MEAL_TYPES = ["breakfast", "lunch", "dinner"];
const MEAL_LABEL = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner" };
const TIER_RANK = { budget: 0, comfort: 1, luxury: 2 };
/* Winter middle days follow this pattern: ski, ski, rest, ski, rest (60% ski). */
const WINTER_PATTERN = [true, true, false, true, false];

const root = document.getElementById("app-root");
const fmt = (n) => "$" + Math.round(n).toLocaleString("en-US");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/* ------------------------------------------------------------
   Itinerary engine
   ------------------------------------------------------------ */

/* The venues a hotel tier eats at. Budget trips use the cheaper part of
   each list, luxury trips the dearer part, comfort the middle. The subset
   is never smaller than the trip length (up to the whole list), so a venue
   still does not repeat within a 7-day trip. Venues tied to an activity
   (`near`) are kept out of the daily rotation. */
function tierVenues(list, tier, days) {
  const pool = list.filter((m) => !m.near);
  const n = pool.length;
  const k = Math.min(n, Math.max(Math.ceil(n / 2), days));
  if (k >= n) return pool;
  const sorted = pool.slice().sort((a, b) => a.price - b.price);
  const start = tier === "budget" ? 0 : tier === "luxury" ? n - k : Math.floor((n - k) / 2);
  const chosen = new Set(sorted.slice(start, start + k));
  return pool.filter((m) => chosen.has(m));
}

/* Least-recently-used pick: items never used come first, in list order. */
function leastRecent(items, lastUsed) {
  let best = null;
  let bestDay = Infinity;
  for (const it of items) {
    const day = lastUsed.has(it) ? lastUsed.get(it) : -Infinity;
    if (day < bestDay) { best = it; bestDay = day; }
  }
  return best;
}

/* Which activity `when` values fit each slot. */
const SLOT_FITS = {
  sunrise:   (w) => w === "sunrise",
  morning:   (w) => w === "morning" || w === "any",
  allday:    (w) => w === "morning" || w === "fullday" || w === "any",
  afternoon: (w) => w === "afternoon" || w === "any",
  evening:   (w) => w === "evening",
};

function buildPlan(dest, days, tier) {
  const hotel = dest.hotels.find((h) => h.tier === tier);
  const nights = Math.max(1, days - 1);
  const isWinter = dest.type === "winter";
  const skiDays = dest.activities.filter((a) => a.ski && a.when === "fullday");

  const venues = {};
  const mealLast = {};
  MEAL_TYPES.forEach((m) => {
    venues[m] = tierVenues(dest.meals[m], tier, days);
    mealLast[m] = new Map();
  });

  const used = new Set();          // activities already scheduled
  const lastDay = new Map();       // activity / free-time item → last day used
  let sunriseBlockedDay = 0;       // a balloon backup morning
  const plan = [];

  const mark = (item, d) => { used.add(item); lastDay.set(item, d); };
  const freshToday = (item, d) => !(lastDay.get(item) >= d - 1);

  /* Pick an activity for a slot.
     1. the first unused activity that fits (data order = curated order)
     2. otherwise a repeatable activity or a free-time filler, least recently
        used and never on back-to-back days
     3. otherwise plain free time */
  function pickActivity(slotKey, d, opts = {}) {
    const fits = SLOT_FITS[slotKey];
    const ok = (a) => fits(a.when) && !(opts.exclude && opts.exclude(a));
    const fresh = dest.activities.find((a) => !used.has(a) && ok(a));
    if (fresh) return fresh;
    if (opts.freshOnly) return null;
    const repeats = dest.activities.filter((a) => a.repeatable && ok(a) && freshToday(a, d));
    const fillers = dest.freeTime.filter((f) => fits(f.when) && freshToday(f, d));
    const pick = leastRecent([...repeats, ...fillers], lastDay);
    if (pick) return pick;
    return {
      t: `Free time in ${dest.city}`,
      d: "Nothing booked: wander, shop, rest or go back to a favourite spot.",
      cost: 0, when: "any", generic: true,
    };
  }

  function activitySlot(time, act, d) {
    if (!act.generic) mark(act, d);
    const rental = act.ski ? dest.rental : 0;
    let note = "";
    if (act.ski && act.when === "fullday") note = "incl. lift pass + ski/board hire";
    else if (act.ski) note = "incl. ski/board hire";
    return {
      time, kind: "activity", title: act.t, desc: act.d,
      cost: act.cost + rental, rental, costNote: note,
      act,
    };
  }

  /* One meal slot. Order of preference: included in an activity,
     hotel breakfast, a venue next to today's activity, the rotation. */
  function mealSlot(meal, d, ctx) {
    const time = MEAL_LABEL[meal];
    const incl = ctx.acts.find((a) => a.includes && a.includes.includes(meal));
    if (incl) {
      return { time, kind: "meal", meal, title: `Included in ${incl.t}`, desc: "No separate booking needed: it is part of the activity price.", cost: 0, included: true };
    }
    if (meal === "breakfast" && ctx.hotelBreakfast) {
      return { time, kind: "meal", meal, title: `Breakfast at ${hotel.name}`, desc: hotel.breakfastDesc, cost: 0, hotelMeal: true };
    }
    const last = mealLast[meal];
    const notYesterday = (m) => last.get(m) !== d - 1;
    const ids = new Set(ctx.acts.map((a) => a.id).filter(Boolean));
    const nearby = dest.meals[meal].filter((m) => m.near && m.near.some((id) => ids.has(id)) && notYesterday(m));
    // A venue next to today's activity, unless it was used in the last week.
    // On a ski day the on-piste hut wins anyway: there is nowhere else to eat.
    const notThisWeek = (m) => !(last.get(m) > d - 7);
    let venue = leastRecent(nearby.filter(notThisWeek), last) || (ctx.skiDay ? leastRecent(nearby, last) : null);
    if (!venue) venue = leastRecent(venues[meal].filter(notYesterday), last);
    last.set(venue, d);
    let desc = venue.dish;
    if (ctx.prefix) desc = `${ctx.prefix} ${desc}`;
    if (ctx.suffix) desc += ctx.suffix;
    return { time, kind: "meal", meal, title: venue.name, desc, cost: venue.price, venue };
  }

  for (let d = 1; d <= days; d++) {
    const isFirst = d === 1;
    const isLast = d === days;
    const mid = d - 2;                     // index among middle days
    const before = [];                     // slots before breakfast
    const morning = [];
    const afternoon = [];
    const evening = [];
    const tail = [];                       // notes after dinner
    let label;
    let skiDay = false;
    let slowDay = false;

    if (isFirst) {
      label = "Arrival day";
      morning.push({ time: "Morning", kind: "note", title: `Arrive & drop your bags at ${hotel.name}`, desc: "Check-in is usually from 2 pm; reception will hold your luggage so you can head straight out." });
      afternoon.push(activitySlot("Afternoon", pickActivity("afternoon", d), d));
      // Winter evenings (après-ski, night sledding) are kept for ski days.
      const ev = isWinter ? null : pickActivity("evening", d, { freshOnly: true });
      if (ev) evening.push(activitySlot("Evening", ev, d));
    } else if (isLast) {
      label = "Departure day";
      morning.push({ time: "Morning", kind: "note", title: "Check out", desc: "Most hotels check out around 11:00; leave your bags at reception." });
      morning.push(activitySlot("Late morning", pickActivity("morning", d), d));
      afternoon.push({ time: "Afternoon", kind: "note", title: "Last stroll & souvenirs", desc: "Keep the afternoon loose so you are not rushing to the airport." });
      tail.push({ time: "Evening", kind: "note", title: "Collect your bags & depart", desc: "Flights and the airport run are not included in the estimate." });
    } else {
      skiDay = isWinter && skiDays.length > 0 && WINTER_PATTERN[mid % WINTER_PATTERN.length];
      slowDay = !isWinter && days >= 6 && (mid + 1) % 4 === 0;

      if (skiDay) {
        const area = leastRecent(skiDays.filter((a) => freshToday(a, d)), lastDay) || leastRecent(skiDays, lastDay);
        morning.push(activitySlot("All day", area, d));
        const ev = pickActivity("evening", d, { exclude: (a) => a.ski });
        if (ev && !ev.generic) evening.push(activitySlot("Evening", ev, d));
        label = "Ski day";
      } else {
        const noSkiDay = isWinter ? (a) => a.ski && a.when === "fullday" : null;
        // Sunrise trips only on full middle days, never on day 1 or the last day.
        const sunrise = !slowDay && d !== sunriseBlockedDay ? pickActivity("sunrise", d, { freshOnly: true }) : null;
        if (sunrise) {
          const s = activitySlot("Sunrise", sunrise, d);
          if (/balloon/i.test(sunrise.t) && d + 1 < days) {
            sunriseBlockedDay = d + 1;
            s.desc += ` Flights are often cancelled for wind, so Day ${d + 1}'s sunrise is kept free as a backup.`;
          }
          before.push(s);
          morning.push({ time: "Morning", kind: "note", title: "Slow morning after the early start", desc: "Back to the hotel for a rest before lunch." });
        } else {
          const exclude = (a) => (noSkiDay && noSkiDay(a)) || (slowDay && a.when === "fullday");
          const m = pickActivity(slowDay ? "morning" : "allday", d, { exclude });
          morning.push(activitySlot(m.when === "fullday" ? "All day" : "Morning", m, d));
        }
        const fullDay = morning.some((s) => s.kind === "activity" && s.act.when === "fullday");
        if (!fullDay) {
          const a = slowDay
            ? pickActivity("afternoon", d, { exclude: (x) => dest.activities.includes(x) })
            : pickActivity("afternoon", d, { exclude: noSkiDay });
          afternoon.push(activitySlot(slowDay ? "Free afternoon" : "Afternoon", a, d));
        }
        const ev = pickActivity("evening", d, { freshOnly: true });
        if (ev) evening.push(activitySlot("Evening", ev, d));

        const acts0 = () => [...before, ...morning, ...afternoon].filter((s) => s.kind === "activity").map((s) => s.act);
        const hasSki = acts0().some((a) => a.ski);
        if (isWinter) label = hasSki ? "Easy day" : "Rest & culture day";
        else if (slowDay) label = "Slow day";
        else if (!acts0().some((a) => dest.activities.includes(a))) label = "Free day";
        else if (fullDay) label = "Big day out";
        else label = `Explore ${dest.city}`;
      }
    }

    const acts = [...before, ...morning, ...afternoon, ...evening].filter((s) => s.kind === "activity" && !s.act.generic).map((s) => s.act);
    const ctx = { acts, skiDay };
    const breakfastCtx = {
      acts,
      hotelBreakfast: !isFirst && hotel.breakfastIncluded && !(d % 3 === 0 && !isLast),
      prefix: isFirst ? "On arrival:" : "",
      suffix: isFirst ? " (or eat before you travel if you land later)." : "",
    };
    const dinnerCtx = { acts, suffix: isLast ? " · An early farewell dinner, or grab something at the airport if your flight leaves sooner." : "" };

    // A ski day's rental is charged once even if two ski items share the day.
    let rentalSeen = false;
    [...before, ...morning, ...afternoon, ...evening].forEach((s) => {
      if (s.rental) {
        if (rentalSeen) { s.cost -= s.rental; s.rental = 0; s.costNote = ""; }
        rentalSeen = true;
      }
    });

    // An activity that includes dinner (a dinner show) comes before the dinner slot.
    const slots = [
      ...before,
      mealSlot("breakfast", d, breakfastCtx),
      ...morning,
      mealSlot("lunch", d, ctx),
      ...afternoon,
      ...evening,
      mealSlot("dinner", d, dinnerCtx),
      ...tail,
    ];

    plan.push({ n: d, label, slots, skiDay, slowDay });
  }

  const all = plan.flatMap((p) => p.slots);
  const mealsTotal = all.filter((s) => s.kind === "meal").reduce((a, s) => a + s.cost, 0);
  const rentalTotal = all.reduce((a, s) => a + (s.rental || 0), 0);
  const rentalDays = dest.rental ? Math.round(rentalTotal / dest.rental) : 0;
  const activitiesTotal = all.filter((s) => s.kind === "activity").reduce((a, s) => a + s.cost, 0) - rentalTotal;
  const includedMeals = all.filter((s) => s.kind === "meal" && s.cost === 0).length;
  const hotelTotal = hotel.perNight * nights;
  const transport = dest.transportPerDay * days;
  const total = hotelTotal + mealsTotal + activitiesTotal + rentalTotal + transport;

  return { dest, hotel, nights, plan, hotelTotal, mealsTotal, includedMeals, activitiesTotal, rentalTotal, rentalDays, transport, total };
}

/* Pick the best hotel tier that keeps the whole trip within budget. */
function bestTier(dest, budget, days) {
  for (const tier of ["luxury", "comfort", "budget"]) {
    if (buildPlan(dest, days, tier).total <= budget) return tier;
  }
  return null;
}

const stars = (h) => `${h.stars}★ ${h.kind}`;

/* ------------------------------------------------------------
   Rendering
   ------------------------------------------------------------ */
let lastStep = null;

function focusKey(el) {
  if (!el || !root.contains(el)) return null;
  if (el.id) return `#${el.id}`;
  for (const attr of ["data-days", "data-budget", "data-hotel-tier", "data-type", "data-nav", "data-dest"]) {
    if (el.hasAttribute(attr)) return `[${attr}="${el.getAttribute(attr)}"]`;
  }
  return null;
}

function render() {
  const keep = focusKey(document.activeElement);

  const items = STEPS.map((label, i) => {
    const n = i + 1;
    const st = n === state.step ? "active" : n < state.step ? "done" : "";
    const sr = n < state.step ? " (done)" : n === state.step ? " (current step)" : "";
    return `<li class="dot ${st}"${n === state.step ? ' aria-current="step"' : ""}><span class="sr-only">${label}${sr}</span></li>`;
  }).join("");
  let html = `<ol class="progress" aria-label="Planning progress">${items}</ol>
    <p class="progress-label">Step ${state.step} of ${STEPS.length} · ${STEPS[state.step - 1]}</p>`;

  if (state.step === 1) html += renderStyleStep();
  if (state.step === 2) html += renderBudgetStep();
  if (state.step === 3) html += renderDaysStep();
  if (state.step === 4) html += renderResults();
  if (state.step === 5) html += renderPlan();

  root.innerHTML = html;
  bindEvents();

  if (state.step !== lastStep) {
    window.scrollTo({ top: 0 });
    // Move focus to the new step's heading so screen readers announce it
    // (not on first load, where the page itself is announced).
    const h = root.querySelector(".step-title, .plan-summary h2");
    if (h && lastStep !== null) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  } else if (state.budgetError) {
    const input = root.querySelector("#budget-input");
    if (input) input.focus();
  } else if (keep) {
    let el = root.querySelector(keep);
    if (el && el.disabled) el = root.querySelector('[data-days]:not([disabled])');
    if (el) el.focus({ preventScroll: true });
  }
  lastStep = state.step;
}

function renderStyleStep() {
  return `
    <h2 class="step-title">What kind of holiday do you dream of?</h2>
    <p class="step-sub">Pick a style and we'll match destinations to it.</p>
    <div class="choice-grid">
      ${HOLIDAY_TYPES.map((t) => `
        <button type="button" class="choice-card ${t.id === state.type ? "selected" : ""}" data-type="${t.id}" aria-pressed="${t.id === state.type}">
          <span class="emoji" aria-hidden="true">${t.emoji}</span>
          <h3>${t.title}</h3>
          <p>${t.desc}</p>
        </button>`).join("")}
    </div>`;
}

function renderBudgetStep() {
  const presets = [500, 1000, 1500, 2500, 5000];
  const err = state.budgetError;
  return `
    <h2 class="step-title">What's your budget?</h2>
    <p class="step-sub">Total per person: hotel, meals, activities and local transport (flights excluded).</p>
    <form id="budget-form" novalidate>
      <div class="panel">
        <label class="field-label" for="budget-input">Total holiday budget</label>
        <div class="money-input">
          <span aria-hidden="true">$</span>
          <input id="budget-input" type="number" min="${MIN_BUDGET}" max="${MAX_BUDGET}" step="50" value="${state.budget || ""}" inputmode="numeric"
            aria-describedby="${err ? "budget-error " : ""}budget-hint"${err ? ' aria-invalid="true"' : ""} />
        </div>
        ${err ? `<p class="field-error" id="budget-error" role="alert">Please enter a budget between ${fmt(MIN_BUDGET)} and ${fmt(MAX_BUDGET)}.</p>` : ""}
        <div class="chips">
          ${presets.map((p) => `<button type="button" class="chip ${p === state.budget ? "selected" : ""}" data-budget="${p}" aria-pressed="${p === state.budget}">${fmt(p)}</button>`).join("")}
        </div>
        <p class="hint" id="budget-hint">💡 We'll pick the best hotel class your budget allows, from guesthouses to 5-star hotels, and choose restaurants to match.</p>
      </div>
      <div class="actions">
        <button type="button" class="btn btn-ghost" data-nav="back">← Back</button>
        <button type="submit" class="btn btn-primary">Continue →</button>
      </div>
    </form>`;
}

function renderDaysStep() {
  return `
    <h2 class="step-title">How many days do you have?</h2>
    <p class="step-sub">Including arrival and departure days.</p>
    <div class="panel">
      <div class="stepper" role="group" aria-label="Number of days">
        <button type="button" data-days="-1" aria-label="Fewer days"${state.days <= MIN_DAYS ? " disabled" : ""}>−</button>
        <div class="days-value" role="status" aria-live="polite"><strong>${state.days}</strong><span>${plural(state.days, "day")} · ${plural(state.days - 1, "night")}</span></div>
        <button type="button" data-days="1" aria-label="More days"${state.days >= MAX_DAYS ? " disabled" : ""}>+</button>
      </div>
      <p class="hint center">That's about ${fmt(state.budget / state.days)} per day to play with.</p>
    </div>
    <div class="actions">
      <button type="button" class="btn btn-ghost" data-nav="back">← Back</button>
      <button type="button" class="btn btn-primary" data-nav="next">Show my destinations →</button>
    </div>`;
}

function renderResults() {
  const matches = DESTINATIONS.filter((d) => d.type === state.type);
  const scored = matches.map((d) => {
    const tier = bestTier(d, state.budget, state.days);
    const est = buildPlan(d, state.days, tier || "budget");
    return { dest: d, tier, est };
  });
  // Best hotel class first, then the plan that uses the budget most sensibly (~90%).
  const fit = (s) => Math.abs(s.est.total / state.budget - 0.9);
  const affordable = scored.filter((s) => s.tier).sort((a, b) => TIER_RANK[b.tier] - TIER_RANK[a.tier] || fit(a) - fit(b));
  const over = scored.filter((s) => !s.tier).sort((a, b) => a.est.total - b.est.total);

  const typeTitle = HOLIDAY_TYPES.find((t) => t.id === state.type).title;
  let html = `
    <h2 class="step-title">Your best matches</h2>
    <p class="step-sub">${typeTitle} · ${plural(state.days, "day")} · ${fmt(state.budget)} budget</p>
    <div class="result-list">`;

  if (affordable.length === 0) {
    html += `<p class="over-note">😕 No destination fully fits this budget for ${plural(state.days, "day")}. Here's how close each one gets: try fewer days or a higher budget.</p>`;
  }

  affordable.forEach((s, i) => {
    const { dest, tier, est } = s;
    html += `
      <div class="dest-card">
        ${i === 0 ? `<span class="badge">★ Best match</span>` : ""}
        <div class="dest-head">
          <span class="emoji" aria-hidden="true">${dest.emoji}</span>
          <h3>${dest.city}</h3>
          <span class="country">${dest.country}</span>
        </div>
        <p class="tagline">${dest.tagline}</p>
        <div class="dest-meta">
          <span class="meta-pill">🏨 ${est.hotel.name} (${stars(est.hotel)})</span>
          <span class="meta-pill">📅 Best time: ${dest.bestTime}</span>
          <span class="meta-pill ok">Est. ${fmt(est.total)}, ${fmt(state.budget - est.total)} under budget</span>
        </div>
        <div class="dest-cta">
          <button type="button" class="btn btn-primary" data-dest="${dest.id}" data-tier="${tier}">See full plan →</button>
        </div>
      </div>`;
  });

  if (over.length && affordable.length) {
    html += `<p class="over-note">These need a bigger budget for ${plural(state.days, "day")}:</p>`;
  }
  over.forEach((s) => {
    const { dest, est } = s;
    html += `
      <div class="dest-card">
        <div class="dest-head">
          <span class="emoji" aria-hidden="true">${dest.emoji}</span>
          <h3>${dest.city}</h3>
          <span class="country">${dest.country}</span>
        </div>
        <p class="tagline">${dest.tagline}</p>
        <div class="dest-meta">
          <span class="meta-pill">🏨 ${est.hotel.name} (${stars(est.hotel)})</span>
          <span class="meta-pill over">Needs ~${fmt(est.total)} (${fmt(est.total - state.budget)} over)</span>
        </div>
        <div class="dest-cta">
          <button type="button" class="btn btn-ghost" data-dest="${dest.id}" data-tier="budget">See plan anyway →</button>
        </div>
      </div>`;
  });

  html += `</div>
    <div class="actions">
      <button type="button" class="btn btn-ghost" data-nav="back">← Adjust days</button>
      <button type="button" class="btn btn-ghost" data-nav="restart">Start over</button>
    </div>`;
  return html;
}

function costLabel(s) {
  if (s.included) return "Included";
  if (s.hotelMeal) return "Included in your room rate";
  if (s.cost === 0) return "Free";
  return `~${fmt(s.cost)}${s.costNote ? " " + s.costNote : ""}`;
}

function renderPlan() {
  const dest = DESTINATIONS.find((d) => d.id === state.destId);
  const est = buildPlan(dest, state.days, state.tier);
  const diff = state.budget - est.total;
  const mealCount = state.days * 3;

  let budgetNote;
  if (diff < 0) budgetNote = `⚠ ${fmt(-diff)} over your ${fmt(state.budget)} budget: try another hotel or fewer days`;
  else budgetNote = `✓ ${fmt(diff)} under your ${fmt(state.budget)} budget`;
  const roomToSpare = state.budget > est.total * 3
    ? `<p class="budget-note ok">You have room to spare: consider a longer trip, a second destination or premium experiences.</p>`
    : "";

  let html = `
    <div class="plan-summary">
      <h2>${dest.emoji} ${plural(state.days, "day")} in ${dest.city}, ${dest.country}</h2>
      <p class="sub">${dest.tagline}</p>
      <div class="plan-stats">
        <div class="stat"><strong>${fmt(est.total)}</strong><span>estimated total</span></div>
        <div class="stat"><strong>${est.hotel.name}</strong><span>${stars(est.hotel)} · ${est.hotel.area} · ${plural(est.nights, "night")}</span></div>
        <div class="stat"><strong>${dest.bestTime}</strong><span>best time to go</span></div>
      </div>
    </div>

    <div class="hotel-picker">
      <h3>🏨 Your hotel: tap to switch</h3>
      <div class="hotel-options">
        ${dest.hotels.map((h) => {
          const t = buildPlan(dest, state.days, h.tier).total;
          return `
          <button type="button" class="hotel-option ${h.tier === state.tier ? "selected" : ""}" data-hotel-tier="${h.tier}" aria-pressed="${h.tier === state.tier}">
            <div>
              <div class="h-name">${h.name} · ${h.kind} · <span aria-label="${h.stars} stars">${"★".repeat(h.stars)}</span></div>
              <div class="h-meta">${h.area}: ${h.perks.join(" · ")}</div>
              ${h.boardOption ? `<div class="h-meta">Optional: ${h.boardOption} (not in the estimate)</div>` : ""}
            </div>
            <div class="h-price">${fmt(h.perNight)}/night<span>trip est. ${fmt(t)}</span></div>
          </button>`;
        }).join("")}
      </div>
    </div>

    <div class="cost-card">
      <h3>💰 Cost breakdown (per person)</h3>
      <div class="cost-row"><span>Hotel: ${plural(est.nights, "night")} × ${fmt(est.hotel.perNight)}</span><span>${fmt(est.hotelTotal)}</span></div>
      <div class="cost-row"><span>Meals: ${mealCount} breakfasts, lunches & dinners${est.includedMeals ? ` (${est.includedMeals} included)` : ""}</span><span>${fmt(est.mealsTotal)}</span></div>
      <div class="cost-row"><span>Activities${dest.rental ? ", lift passes" : ""} & experiences</span><span>${fmt(est.activitiesTotal)}</span></div>
      ${est.rentalTotal ? `<div class="cost-row"><span>Ski/board hire: ${plural(est.rentalDays, "day")} × ${fmt(dest.rental)}</span><span>${fmt(est.rentalTotal)}</span></div>` : ""}
      <div class="cost-row"><span>Local transport: ${plural(state.days, "day")} × ${fmt(dest.transportPerDay)}</span><span>${fmt(est.transport)}</span></div>
      <div class="cost-row total"><span>Total estimate</span><span>${fmt(est.total)}</span></div>
      <p class="budget-note ${diff >= 0 ? "ok" : "over"}">${budgetNote}</p>
      ${roomToSpare}
    </div>

    <div class="cost-card tips-card">
      <h3>💡 Good to know in ${dest.city}</h3>
      <ul class="tips">${dest.tips.map((t) => `<li>${t}</li>`).join("")}</ul>
    </div>`;

  est.plan.forEach((day) => {
    html += `
      <div class="day-card">
        <div class="day-head">
          <span class="day-num">DAY ${day.n}</span>
          <span class="day-label">${day.label}</span>
        </div>
        ${day.slots.map((s) => `
          <div class="slot ${s.kind === "meal" ? "meal" : ""}">
            <div class="slot-time"><span aria-hidden="true">${iconFor(s)}</span> ${s.time}</div>
            <div class="slot-body">
              <div class="slot-title">${s.title}</div>
              <div class="slot-desc">${s.desc}</div>
              ${s.kind !== "note" ? `<div class="slot-cost">${costLabel(s)}</div>` : ""}
            </div>
          </div>`).join("")}
      </div>`;
  });

  html += `
    <div class="actions">
      <button type="button" class="btn btn-ghost" data-nav="back">← Other destinations</button>
      <button type="button" class="btn btn-primary" data-print="1">🖨 Print / save plan</button>
      <button type="button" class="btn btn-ghost" data-nav="restart">Start over</button>
    </div>
    <p class="disclaimer">All prices are per-person estimates to help you plan; actual prices vary by season and availability.</p>`;
  return html;
}

function iconFor(s) {
  if (s.kind === "meal") return { Breakfast: "☕", Lunch: "🥗", Dinner: "🍽" }[s.time] || "🍽";
  if (s.kind === "note") return "🧳";
  if (s.act && s.act.ski) return "⛷";
  return { Sunrise: "🌅", Evening: "🌙", "All day": "🗺" }[s.time] || "📍";
}

/* ------------------------------------------------------------
   Events
   ------------------------------------------------------------ */
function validBudget(v) {
  return Number.isFinite(v) && v >= MIN_BUDGET && v <= MAX_BUDGET;
}

function bindEvents() {
  root.querySelectorAll("[data-type]").forEach((el) =>
    el.addEventListener("click", () => { state.type = el.dataset.type; state.step = 2; render(); })
  );

  const budgetInput = root.querySelector("#budget-input");
  if (budgetInput) {
    budgetInput.addEventListener("input", () => {
      const v = Number(budgetInput.value);
      state.budget = Number.isFinite(v) ? Math.round(v) : 0;
      root.querySelectorAll("[data-budget]").forEach((c) => {
        const on = Number(c.dataset.budget) === state.budget;
        c.classList.toggle("selected", on);
        c.setAttribute("aria-pressed", String(on));
      });
    });
  }
  const budgetForm = root.querySelector("#budget-form");
  if (budgetForm) {
    budgetForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!validBudget(state.budget)) { state.budgetError = true; render(); return; }
      state.budgetError = false;
      state.step = 3;
      render();
    });
  }
  root.querySelectorAll("[data-budget]").forEach((el) =>
    el.addEventListener("click", () => { state.budget = Number(el.dataset.budget); state.budgetError = false; render(); })
  );

  root.querySelectorAll("[data-days]").forEach((el) =>
    el.addEventListener("click", () => { state.days = Math.min(MAX_DAYS, Math.max(MIN_DAYS, state.days + Number(el.dataset.days))); render(); })
  );

  root.querySelectorAll("[data-dest]").forEach((el) =>
    el.addEventListener("click", () => { state.destId = el.dataset.dest; state.tier = el.dataset.tier; state.step = 5; render(); })
  );

  root.querySelectorAll("[data-hotel-tier]").forEach((el) =>
    el.addEventListener("click", () => { state.tier = el.dataset.hotelTier; render(); })
  );

  root.querySelectorAll("[data-nav]").forEach((el) =>
    el.addEventListener("click", () => {
      const nav = el.dataset.nav;
      if (nav === "restart") { state.step = 1; state.type = null; state.destId = null; }
      else if (nav === "back") state.step = Math.max(1, state.step - 1);
      else if (nav === "next") state.step = Math.min(5, state.step + 1);
      state.budgetError = false;
      render();
    })
  );

  root.querySelectorAll("[data-print]").forEach((el) => el.addEventListener("click", () => window.print()));
}

render();
