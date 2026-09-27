// GPWS-style radio-altitude callouts and aural warnings (pure logic + a small speech wrapper).

/** Boeing-style automatic radio altitude callouts (feet AGL). */
export const RA_CALLOUTS = [2500, 1000, 500, 100, 50, 40, 30, 20, 10];

export const CALLOUT_WORDS = {
  2500: 'twenty five hundred',
  1000: 'one thousand',
  500: 'five hundred',
  100: 'one hundred',
  50: 'fifty',
  40: 'forty',
  30: 'thirty',
  20: 'twenty',
  10: 'ten',
};

/**
 * Tracks radio-altitude crossings. Each threshold fires once while descending through it and
 * re-arms after climbing clearly above it again (go-around) or after reset().
 */
export function createCalloutTracker(thresholds = RA_CALLOUTS) {
  const fired = new Set();
  let prev = null;
  return {
    reset() {
      fired.clear();
      prev = null;
    },
    /**
     * @param {number} aglFt current radio altitude (ft)
     * @param {boolean} active false on the ground / when disabled (keeps tracking, never fires)
     * @returns {number|null} the threshold just crossed (lowest one if several), or null
     */
    update(aglFt, active = true) {
      let hit = null;
      if (prev !== null && Number.isFinite(aglFt)) {
        for (const th of thresholds) {
          if (prev > th && aglFt <= th && !fired.has(th)) {
            fired.add(th);
            if (active && (hit === null || th < hit)) hit = th;
          }
          // re-arm with hysteresis once well above the threshold
          if (fired.has(th) && aglFt > th * 1.25 + 40) fired.delete(th);
        }
      }
      prev = Number.isFinite(aglFt) ? aglFt : prev;
      return hit;
    },
  };
}

/** Aural warning phrases by HUD warning id (jets). STALL / OVERSPEED use synthesized sounds. */
export const WARNING_PHRASES = {
  'PULL UP': { text: 'pull up', every: 1.6, priority: 0 },
  TERRAIN: { text: 'terrain, terrain', every: 3.0, priority: 1 },
  'SINK RATE': { text: 'sink rate', every: 2.6, priority: 2 },
  GEAR: { text: 'too low, gear', every: 3.5, priority: 3 },
  'BANK ANGLE': { text: 'bank angle', every: 3.0, priority: 4 },
};

/** Picks the highest-priority aural warning from a warnings list, or null. */
export function pickAuralWarning(list) {
  let best = null;
  for (const w of list ?? []) {
    const p = WARNING_PHRASES[w.id];
    if (p && (!best || p.priority < best.priority)) best = { id: w.id, ...p };
  }
  return best;
}

/** Minimal speechSynthesis wrapper (no-op when unavailable). */
export function createSpeech() {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  let voice = null;
  const pickVoice = () => {
    const voices = synth?.getVoices?.() ?? [];
    voice = voices.find((v) => /en[-_]US/i.test(v.lang) && /male|david|alex|fred/i.test(v.name)) ??
      voices.find((v) => /en[-_]US/i.test(v.lang)) ?? voices.find((v) => /^en/i.test(v.lang)) ?? null;
  };
  if (synth) {
    pickVoice();
    synth.addEventListener?.('voiceschanged', pickVoice);
  }
  return {
    available: !!synth,
    speak(text, { volume = 1, rate = 1.1, interrupt = false } = {}) {
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;
      if (interrupt) synth.cancel();
      else if (synth.speaking || synth.pending) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      if (voice) u.voice = voice;
      u.volume = Math.max(0, Math.min(1, volume));
      u.rate = rate;
      u.pitch = 0.9;
      synth.speak(u);
    },
    cancel() {
      synth?.cancel();
    },
  };
}
