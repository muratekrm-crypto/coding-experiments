// Cast helpers shared by the film engine and the tools (no browser APIs): casting-directory
// references with each figure's role at the film's date, and the name cards shown on screen.

// Cast entries may be { ref: "enver", ...overrides } (data/films/_casting.json).
export function applyCasting(film, dir) {
  const cast = film.cast || {};
  const out = {};
  for (const [id, c] of Object.entries(cast)) {
    if (!c || !c.ref) { out[id] = c; continue; }
    const { ref, ...over } = c;
    const base = dir[ref] || {};
    const { roles, ...rest } = base;
    const merged = { ...rest, ...over, face: { ...(base.face || {}), ...(over.face || {}) } };
    // the figure's office or rank at this film's date: the last role that began by then (a role
    // may also carry the name in use at the time, e.g. Talat Bey before he became a pasha). A film
    // that renames the figure (a look borrowed for someone else, or a name of the day) gives its
    // own role.
    const date = /^\d{4}-\d\d$/.test(film.id || "") ? film.id : null;
    const role = date && !over.role && !over.name ? (roles || []).filter((r) => r.from <= date).pop() : null;
    if (roles) merged.major = true;
    if (role) {
      merged.role = { en: role.en, tr: role.tr };
      if (role.name && !over.name) merged.name = role.name;
      if (role.aka && !over.aka) merged.aka = role.aka;
    }
    out[id] = merged;
  }
  return { ...film, cast: out };
}

// Name cards: a historical figure (a cast entry with a role) is named on screen once per film, at
// the first shot they act in. A shot can instead list the cards it shows: "names": ["kemal"] or
// [{ "id": "kemal", "t": 1.2, "d": 3.4, "role": { "en": …, "tr": … } }] (a "name" there makes a
// group card: "Clemenceau, Wilson, Lloyd George"); a figure listed anywhere
// is named only where listed (and may be named again later with another role). "card": false on
// the cast entry keeps a figure unnamed. Cards in one shot follow each other: listed cards first,
// then the automatic ones (figures from the casting directory before the others), which share the
// time left; a card that does not fit waits for the figure's next shot.
const CARD_D = 3.4, CARD_MIN = 2.4, CARD_MIN1 = 2.2, CARD_GAP = 0.25, CARD_END = 0.3;
// the first moment from t on when an actor is on screen (actors may enter hidden and "show" later)
function shownBy(a, t) {
  const keys = (a.acts || []).filter((x) => x.hide || x.show).sort((p, q) => p.t - q.t);
  let v = !a.hidden;
  for (const k of keys) if (k.t <= t) v = !!k.show;
  if (v) return t;
  const next = keys.find((k) => k.t > t && k.show);
  return next ? next.t + 0.4 : Infinity;
}
// the first start from t on at which a card for `id` lasting d would not run over a line spoken
// by someone else (a card naming one figure while another speaks would mislead)
function clearOfOthers(s, id, t, d, end) {
  const lines = (s.subs || []).filter((u) => u.who && u.who !== "narrator" && u.who !== "caption" && u.who !== id)
    .map((u) => [u.t, u.t + u.d]).sort((a, b) => a[0] - b[0]);
  let t0 = t;
  for (const [a, b] of lines) if (t0 < b && t0 + d > a) t0 = b + 0.15;
  return t0 + CARD_MIN1 <= end ? t0 : Infinity;
}
export function nameCards(film) {
  const cast = film.cast || {};
  const named = (id) => cast[id] && cast[id].role && cast[id].card !== false;
  const out = [];
  const explicit = new Set();
  film.shots.forEach((s) => (s.names || []).forEach((n) => explicit.add(typeof n === "string" ? n : n.id)));
  const done = new Set();
  film.shots.forEach((s, i) => {
    const dur = s.dur || 6;
    const end = dur - CARD_END;
    // a title card over the start of the shot: the names wait until it has gone
    const lead = Math.min(0.8, Math.max(0.4, dur * 0.12));
    let t = s.title ? Math.max(lead, (s.title.t ?? 0) + (s.title.d ?? 4) + 0.3) : lead;
    for (const n of s.names || []) {
      const w = typeof n === "string" ? { id: n } : n;
      if (!(named(w.id) || (w.role && cast[w.id] && cast[w.id].card !== false))) continue;
      const t0 = w.t ?? t;
      const d = Math.min(w.d ?? CARD_D, end - t0);
      if (d < 1.8) continue;
      out.push({ shot: i, t0, t1: t0 + d, id: w.id, role: w.role || null, name: w.name || null });
      done.add(w.id);
      if (w.t == null) t = t0 + d + CARD_GAP;
    }
    // figures the shot's narration names come first, then directory figures, then the rest
    const said = (s.subs || []).map((u) => u.en || "").join(" ");
    const named2 = (id) => { const n = (cast[id].name?.en || "").split(/\s+/).pop(); return n && n.length > 2 && said.includes(n) ? 1 : 0; };
    const auto = (s.actors || []).filter((a) => !a.as && named(a.id) && !explicit.has(a.id) && !done.has(a.id))
      .filter((a, k, all) => all.findIndex((b) => b.id === a.id) === k)
      .sort((p, q) => (named2(q.id) - named2(p.id)) * 2 + (cast[q.id].major ? 1 : 0) - (cast[p.id].major ? 1 : 0));
    if (!auto.length) return;
    const avail = end - t;
    let k = Math.floor((avail + CARD_GAP) / (CARD_MIN + CARD_GAP));
    if (k < 1 && avail >= CARD_MIN1) k = 1;
    const n = Math.min(k, auto.length);
    if (n < 1) return;
    const d = Math.min(CARD_D, (avail - (n - 1) * CARD_GAP) / n);
    for (const a of auto.slice(0, n)) {
      const t0 = clearOfOthers(s, a.id, shownBy(a, t), Math.max(CARD_MIN1, Math.min(d, end - shownBy(a, t))), end);
      const dd = Math.min(d, end - t0);
      if (dd < CARD_MIN1) continue;
      out.push({ shot: i, t0, t1: t0 + dd, id: a.id, role: null });
      done.add(a.id);
      t = t0 + dd + CARD_GAP;
    }
  });
  return out;
}
