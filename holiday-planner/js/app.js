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
};

const root = document.getElementById("app-root");
const fmt = (n) => "$" + Math.round(n).toLocaleString("en-US");

/* ------------------------------------------------------------
   Cost engine: build the full plan for a destination + hotel
   tier, and price every element of it.
   ------------------------------------------------------------ */
function buildPlan(dest, days, tier) {
  const hotel = dest.hotels.find((h) => h.tier === tier);
  const nights = Math.max(1, days - 1);
  const { breakfast, lunch, dinner } = dest.meals;
  const plan = [];
  let actIdx = 0;
  const nextActivity = () => dest.activities[actIdx++ % dest.activities.length];

  for (let d = 1; d <= days; d++) {
    const isFirst = d === 1;
    const isLast = d === days && days > 1;
    const slots = [];

    if (isFirst) {
      slots.push({ time: "Morning", kind: "note", title: "Arrival & hotel check-in", desc: `Settle into ${hotel.name} (${hotel.area}) and drop your bags.` });
      slots.push(mealSlot("Lunch", lunch, d));
      slots.push(activitySlot("Afternoon", nextActivity()));
      slots.push(mealSlot("Dinner", dinner, d));
    } else if (isLast) {
      slots.push(mealSlot("Breakfast", breakfast, d));
      slots.push(activitySlot("Morning", nextActivity()));
      slots.push(mealSlot("Lunch", lunch, d));
      slots.push({ time: "Afternoon", kind: "note", title: "Check-out & departure", desc: "Pick up your bags, grab a last coffee and head home with full batteries." });
    } else {
      slots.push(mealSlot("Breakfast", breakfast, d));
      slots.push(activitySlot("Morning", nextActivity()));
      slots.push(mealSlot("Lunch", lunch, d));
      slots.push(activitySlot("Afternoon", nextActivity()));
      slots.push(mealSlot("Dinner", dinner, d));
    }

    plan.push({
      n: d,
      label: isFirst ? "Arrival day" : isLast ? "Departure day" : `Explore ${dest.city}`,
      slots,
    });
  }

  const mealsTotal = plan.flatMap((p) => p.slots).filter((s) => s.kind === "meal").reduce((a, s) => a + s.cost, 0);
  const activitiesTotal = plan.flatMap((p) => p.slots).filter((s) => s.kind === "activity").reduce((a, s) => a + s.cost, 0);
  const hotelTotal = hotel.perNight * nights;
  const transport = Math.round((mealsTotal + activitiesTotal + hotelTotal) * 0.1);
  const total = hotelTotal + mealsTotal + activitiesTotal + transport;

  return { dest, hotel, nights, plan, hotelTotal, mealsTotal, activitiesTotal, transport, total };
}

function mealSlot(label, list, dayNum) {
  const m = list[(dayNum - 1) % list.length];
  return { time: label, kind: "meal", title: m.name, desc: m.dish, cost: m.price };
}

function activitySlot(label, act) {
  return { time: label, kind: "activity", title: act.t, desc: act.d, cost: act.cost };
}

/* Pick the best hotel tier that keeps the whole trip within budget. */
function bestTier(dest, budget, days) {
  for (const tier of ["luxury", "comfort", "budget"]) {
    if (buildPlan(dest, days, tier).total <= budget) return tier;
  }
  return null;
}

/* ------------------------------------------------------------
   Rendering
   ------------------------------------------------------------ */
function render() {
  const dots = [1, 2, 3, 4]
    .map((i) => `<div class="dot ${i === Math.min(state.step, 4) ? "active" : i < state.step ? "done" : ""}"></div>`)
    .join("");
  let html = `<div class="progress">${dots}</div>`;

  if (state.step === 1) html += renderStyleStep();
  if (state.step === 2) html += renderBudgetStep();
  if (state.step === 3) html += renderDaysStep();
  if (state.step === 4) html += renderResults();
  if (state.step === 5) html += renderPlan();

  root.innerHTML = html;
  bindEvents();
  window.scrollTo({ top: 0 });
}

function renderStyleStep() {
  return `
    <h2 class="step-title">What kind of holiday do you dream of?</h2>
    <p class="step-sub">Pick a style and we'll match destinations to it.</p>
    <div class="choice-grid">
      ${HOLIDAY_TYPES.map(
        (t) => `
        <button class="choice-card" data-type="${t.id}">
          <span class="emoji">${t.emoji}</span>
          <h3>${t.title}</h3>
          <p>${t.desc}</p>
        </button>`
      ).join("")}
    </div>`;
}

function renderBudgetStep() {
  const presets = [500, 1000, 1500, 2500, 5000];
  return `
    <h2 class="step-title">What's your budget?</h2>
    <p class="step-sub">Total per person — hotel, meals and activities included (flights excluded).</p>
    <div class="panel">
      <label class="field-label" for="budget-input">Total holiday budget</label>
      <div class="money-input">
        <span>$</span>
        <input id="budget-input" type="number" min="100" step="50" value="${state.budget}" inputmode="numeric" />
      </div>
      <div class="chips">
        ${presets.map((p) => `<button class="chip ${p === state.budget ? "selected" : ""}" data-budget="${p}">${fmt(p)}</button>`).join("")}
      </div>
      <p class="hint">💡 We'll automatically pick the best hotel class your budget allows — from cosy guesthouses to 5-star resorts.</p>
    </div>
    <div class="actions">
      <button class="btn btn-ghost" data-nav="back">← Back</button>
      <button class="btn btn-primary" data-nav="next">Continue →</button>
    </div>`;
}

function renderDaysStep() {
  return `
    <h2 class="step-title">How many days do you have?</h2>
    <p class="step-sub">Including arrival and departure days.</p>
    <div class="panel">
      <div class="stepper">
        <button data-days="-1" aria-label="Fewer days">−</button>
        <div class="days-value"><strong>${state.days}</strong><span>day${state.days > 1 ? "s" : ""} · ${Math.max(1, state.days - 1)} night${state.days > 2 ? "s" : ""}</span></div>
        <button data-days="1" aria-label="More days">+</button>
      </div>
      <p class="hint" style="text-align:center">That's about ${fmt(state.budget / state.days)} per day to play with.</p>
    </div>
    <div class="actions">
      <button class="btn btn-ghost" data-nav="back">← Back</button>
      <button class="btn btn-primary" data-nav="next">Show my destinations →</button>
    </div>`;
}

function renderResults() {
  const matches = DESTINATIONS.filter((d) => d.type === state.type);
  const scored = matches.map((d) => {
    const tier = bestTier(d, state.budget, state.days);
    const est = tier ? buildPlan(d, state.days, tier) : buildPlan(d, state.days, "budget");
    return { dest: d, tier, est };
  });
  const affordable = scored.filter((s) => s.tier).sort((a, b) => b.est.total - a.est.total);
  const over = scored.filter((s) => !s.tier).sort((a, b) => a.est.total - b.est.total);

  const typeTitle = HOLIDAY_TYPES.find((t) => t.id === state.type).title;
  let html = `
    <h2 class="step-title">Your best matches</h2>
    <p class="step-sub">${typeTitle} · ${state.days} days · ${fmt(state.budget)} budget</p>
    <div class="result-list">`;

  if (affordable.length === 0) {
    html += `<p class="over-note">😕 No destination fully fits this budget for ${state.days} days — here's how close each one gets. Try fewer days or a higher budget.</p>`;
  }

  affordable.forEach((s, i) => {
    const { dest, tier, est } = s;
    html += `
      <div class="dest-card">
        ${i === 0 ? `<span class="badge">★ Best match</span>` : ""}
        <div class="dest-head">
          <span class="emoji">${dest.emoji}</span>
          <h3>${dest.city}</h3>
          <span class="country">${dest.country}</span>
        </div>
        <p class="tagline">${dest.tagline}</p>
        <div class="dest-meta">
          <span class="meta-pill">🏨 ${est.hotel.name} (${est.hotel.stars}★)</span>
          <span class="meta-pill">📅 Best time: ${dest.bestTime}</span>
          <span class="meta-pill ok">Est. ${fmt(est.total)} — ${fmt(state.budget - est.total)} under budget</span>
        </div>
        <div class="dest-cta">
          <button class="btn btn-primary" data-dest="${dest.id}" data-tier="${tier}">See full plan →</button>
        </div>
      </div>`;
  });

  if (over.length && affordable.length) {
    html += `<p class="over-note">These need a slightly bigger budget for ${state.days} days:</p>`;
  }
  over.forEach((s) => {
    const { dest, est } = s;
    html += `
      <div class="dest-card">
        <div class="dest-head">
          <span class="emoji">${dest.emoji}</span>
          <h3>${dest.city}</h3>
          <span class="country">${dest.country}</span>
        </div>
        <p class="tagline">${dest.tagline}</p>
        <div class="dest-meta">
          <span class="meta-pill">🏨 ${est.hotel.name} (${est.hotel.stars}★)</span>
          <span class="meta-pill over">Needs ~${fmt(est.total)} (${fmt(est.total - state.budget)} over)</span>
        </div>
        <div class="dest-cta">
          <button class="btn btn-ghost" data-dest="${dest.id}" data-tier="budget">See plan anyway →</button>
        </div>
      </div>`;
  });

  html += `</div>
    <div class="actions">
      <button class="btn btn-ghost" data-nav="back">← Adjust days</button>
      <button class="btn btn-ghost" data-nav="restart">Start over</button>
    </div>`;
  return html;
}

function renderPlan() {
  const dest = DESTINATIONS.find((d) => d.id === state.destId);
  const est = buildPlan(dest, state.days, state.tier);
  const diff = state.budget - est.total;

  let html = `
    <div class="plan-summary">
      <h2>${dest.emoji} ${state.days} days in ${dest.city}, ${dest.country}</h2>
      <p class="sub">${dest.tagline}</p>
      <div class="plan-stats">
        <div class="stat"><strong>${fmt(est.total)}</strong><span>estimated total</span></div>
        <div class="stat"><strong>${est.hotel.stars}★ ${est.hotel.name}</strong><span>${est.hotel.area} · ${est.nights} night${est.nights > 1 ? "s" : ""}</span></div>
        <div class="stat"><strong>${dest.bestTime}</strong><span>best time to go</span></div>
      </div>
    </div>

    <div class="hotel-picker">
      <h3>🏨 Your hotel — tap to switch</h3>
      <div class="hotel-options">
        ${dest.hotels.map((h) => {
          const t = buildPlan(dest, state.days, h.tier).total;
          return `
          <button class="hotel-option ${h.tier === state.tier ? "selected" : ""}" data-hotel-tier="${h.tier}">
            <div>
              <div class="h-name">${h.name} · ${"★".repeat(h.stars)}</div>
              <div class="h-meta">${h.area} — ${h.perks.join(" · ")}</div>
            </div>
            <div class="h-price">${fmt(h.perNight)}/night<span>trip est. ${fmt(t)}</span></div>
          </button>`;
        }).join("")}
      </div>
    </div>

    <div class="cost-card">
      <h3>💰 Cost breakdown (per person)</h3>
      <div class="cost-row"><span>Hotel — ${est.nights} night${est.nights > 1 ? "s" : ""} × ${fmt(est.hotel.perNight)}</span><span>${fmt(est.hotelTotal)}</span></div>
      <div class="cost-row"><span>Meals — breakfast, lunch & dinner</span><span>${fmt(est.mealsTotal)}</span></div>
      <div class="cost-row"><span>Activities & experiences</span><span>${fmt(est.activitiesTotal)}</span></div>
      <div class="cost-row"><span>Local transport & extras (~10%)</span><span>${fmt(est.transport)}</span></div>
      <div class="cost-row total"><span>Total estimate</span><span>${fmt(est.total)}</span></div>
      <p class="budget-note ${diff >= 0 ? "ok" : "over"}">
        ${diff >= 0 ? `✓ ${fmt(diff)} under your ${fmt(state.budget)} budget` : `⚠ ${fmt(-diff)} over your ${fmt(state.budget)} budget — try another hotel or fewer days`}
      </p>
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
            <div class="slot-time">${iconFor(s)} ${s.time}</div>
            <div class="slot-body">
              <div class="slot-title">${s.title}</div>
              <div class="slot-desc">${s.desc}</div>
              ${s.kind !== "note" ? `<div class="slot-cost">${s.cost === 0 ? "Free / included" : "~" + fmt(s.cost)}</div>` : ""}
            </div>
          </div>`).join("")}
      </div>`;
  });

  html += `
    <div class="actions">
      <button class="btn btn-ghost" data-nav="back">← Other destinations</button>
      <button class="btn btn-primary" data-print="1">🖨 Print / save plan</button>
      <button class="btn btn-ghost" data-nav="restart">Start over</button>
    </div>
    <p class="disclaimer">All prices are per-person estimates to help you plan — actual prices vary by season and availability.</p>`;
  return html;
}

function iconFor(s) {
  if (s.kind === "meal") return { Breakfast: "☕", Lunch: "🥗", Dinner: "🍽" }[s.time] || "🍽";
  if (s.kind === "note") return "🧳";
  return "📍";
}

/* ------------------------------------------------------------
   Events
   ------------------------------------------------------------ */
function bindEvents() {
  root.querySelectorAll("[data-type]").forEach((el) =>
    el.addEventListener("click", () => { state.type = el.dataset.type; state.step = 2; render(); })
  );

  const budgetInput = root.querySelector("#budget-input");
  if (budgetInput) {
    budgetInput.addEventListener("input", () => {
      state.budget = Math.max(0, Number(budgetInput.value) || 0);
      root.querySelectorAll("[data-budget]").forEach((c) => c.classList.toggle("selected", Number(c.dataset.budget) === state.budget));
    });
  }
  root.querySelectorAll("[data-budget]").forEach((el) =>
    el.addEventListener("click", () => { state.budget = Number(el.dataset.budget); render(); })
  );

  root.querySelectorAll("[data-days]").forEach((el) =>
    el.addEventListener("click", () => { state.days = Math.min(21, Math.max(2, state.days + Number(el.dataset.days))); render(); })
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
      else if (nav === "next") {
        if (state.step === 2 && (!state.budget || state.budget < 100)) { state.budget = 500; }
        state.step = Math.min(5, state.step + 1);
      }
      render();
    })
  );

  root.querySelectorAll("[data-print]").forEach((el) => el.addEventListener("click", () => window.print()));
}

render();
