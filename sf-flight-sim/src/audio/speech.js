// Speech output via the Web Speech API (speechSynthesis), feature-detected and optional.
// Our own priority queue sits in front of it (we only ever hand one utterance to the browser at a
// time) so GPWS can interrupt ATC, stale messages are dropped, and an ATC exchange (controller
// line + pilot readback) is spoken in order with natural radio gaps. Radio roles trigger the
// squelch/hiss callbacks (the browser's voice cannot be routed through WebAudio, so the radio
// "sound" is built around it).

/** Voice roles: radio = squelch + hiss; rate/pitch/volume are relative (× master volume). */
export const ROLES = Object.freeze({
  gpws: { radio: false, rate: 1.0, pitch: 0.55, volume: 0.95, prefer: /(male|daniel|david|alex|fred|george|guy|mark|ryan)/i },
  tower: { radio: true, rate: 1.12, pitch: 1.0, volume: 0.42, prefer: /(us english|samantha|zira|aria|jenny|female|karen)/i },
  ground: { radio: true, rate: 1.12, pitch: 1.05, volume: 0.4, prefer: /(uk english female|serena|moira|libby|sonia|tessa)/i },
  approach: { radio: true, rate: 1.14, pitch: 0.95, volume: 0.42, prefer: /(uk english male|daniel|arthur|ryan|guy)/i },
  departure: { radio: true, rate: 1.14, pitch: 0.92, volume: 0.42, prefer: /(us english|alex|david|guy|male)/i },
  pilot: { radio: true, rate: 1.16, pitch: 1.0, volume: 0.36, prefer: null },
  system: { radio: false, rate: 1.0, pitch: 1.0, volume: 0.8, prefer: null },
});
const ROLE_ALIASES = { atc: 'tower', norcal: 'approach', center: 'approach' };

/** ROLES key of a line's role (aliases resolved; an unknown role speaks as the tower). */
function roleNameOf(line) {
  const r = line?.role;
  return ROLES[r] ? r : ROLE_ALIASES[r] ?? 'tower';
}
const roleOf = (line) => ROLES[roleNameOf(line)];

/** Rough spoken duration (s) of a text at a speech rate. */
export function estimateDuration(text, rate = 1) {
  const words = String(text).trim().split(/\s+/).filter(Boolean).length;
  const commas = (String(text).match(/[,.]/g) ?? []).length;
  return (0.35 + words * 0.36 + commas * 0.12) / Math.max(0.5, rate);
}

/** Small stable hash → 0..1 (per-callsign pilot voice pitch). */
export function hash01(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10007) / 10007;
}

/**
 * Utterance volume for a role at master volume v (0..1). The WebAudio master uses a perceptual
 * v² curve (mixer.js); speech follows the same curve so the radio keeps its place in the mix at
 * any volume. Normalised so the default volume 0.7 gives role.volume × 0.875 (as tuned).
 */
export function speechVolume(roleVolume, v) {
  const x = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0.7));
  return Math.max(0, Math.min(1, roleVolume * x * x * SPEECH_K));
}
const SPEECH_K = 0.875 / (0.7 * 0.7);

/**
 * @param {{synth?: SpeechSynthesis|null, Utterance?: Function|null, now?: () => number,
 *          onRadio?: (on:boolean, role:string) => void, onSpeak?: (item) => void, random?: () => number}} opts
 */
export function createSpeech({ synth = globalThis.speechSynthesis ?? null, Utterance = globalThis.SpeechSynthesisUtterance ?? null, now = () => performance.now() / 1000, onRadio = () => {}, onSpeak = () => {}, random = Math.random } = {}) {
  const available = !!(synth && Utterance);
  const queue = [];
  let current = null; // { item, line, started, token, est, keyed }
  let gapUntil = 0;
  let token = 0;
  let voices = [];
  let volume = 0.7;
  let enabled = true;
  const voiceCache = new Map();
  let spoken = 0;
  let dropped = 0;

  function loadVoices() {
    try {
      voices = (synth?.getVoices?.() ?? []).filter((v) => /^en([-_]|$)/i.test(v.lang));
      voiceCache.clear();
    } catch {
      voices = [];
    }
  }
  if (available) {
    loadVoices();
    try {
      synth.addEventListener?.('voiceschanged', loadVoices);
    } catch {
      /* old browsers: onvoiceschanged only */
    }
  }

  function voiceFor(roleName, key) {
    const ck = `${roleName}:${roleName === 'pilot' ? key : ''}`;
    if (voiceCache.has(ck)) return voiceCache.get(ck);
    if (voiceCache.size > 64) voiceCache.clear(); // one entry per AI pilot: keep it bounded
    let v = null;
    if (voices.length) {
      const role = ROLES[roleName];
      const local = voices.filter((x) => x.localService !== false);
      const pool = local.length ? local : voices;
      if (role?.prefer) v = pool.find((x) => role.prefer.test(x.name)) ?? null;
      if (!v) {
        const idx = roleName === 'pilot' ? Math.floor(hash01(key ?? '') * pool.length) : Object.keys(ROLES).indexOf(roleName);
        v = pool[Math.abs(idx) % pool.length];
      }
    }
    voiceCache.set(ck, v);
    return v;
  }

  /**
   * Queues an exchange or a single line.
   * @param {{lines: {role:string, text:string, voiceKey?:string}[], priority?:number, kind?:string,
   *          interrupt?:boolean, maxAge?:number, whoop?:boolean}} item
   */
  function enqueue(item) {
    if (!enabled || !item?.lines?.length) return false;
    // the same object twice (a caller re-sending it) would be spoken twice and run past its lines
    if (queue.includes(item) || item === pending || item === current?.item) return false;
    const t = now();
    item.priority ??= 10;
    item.maxAge ??= item.priority >= 30 ? 2.5 : 25;
    item.at = t;
    item.index = 0;
    // GPWS: a newer message replaces queued ones of the same or lower importance (only the latest
    // altitude matters) — but a callout never evicts a queued warning ("Fifty" can't drop "Pull up")
    if (item.priority >= 30) {
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].priority >= 30 && queue[i].priority <= item.priority) queue.splice(i, 1);
    }
    queue.push(item);
    if (current && item.interrupt && item.priority > current.item.priority) stopCurrent(true);
    pump();
    return true;
  }

  function stopCurrent(dropRest) {
    if (!current) return;
    const c = current;
    current = null;
    token++;
    try {
      synth?.cancel();
    } catch {
      /* ignore */
    }
    if (c.keyed) onRadio(false, c.line.role);
    if (!dropRest && c.item.index < c.item.lines.length) queue.unshift(c.item);
  }

  /** Index of the queued item to speak next (stale and exhausted items dropped), −1 if none. */
  function nextIndex(t) {
    for (let i = queue.length - 1; i >= 0; i--) {
      if (t - queue[i].at > queue[i].maxAge || queue[i].index >= queue[i].lines.length) {
        if (queue[i].index < queue[i].lines.length) dropped++;
        queue.splice(i, 1);
      }
    }
    let bi = -1;
    for (let i = 0; i < queue.length; i++) if (bi < 0 || queue[i].priority > queue[bi].priority) bi = i;
    return bi;
  }

  let pending = null; // exchange in progress between lines
  let auralUntil = 0; // short spacing between two non-radio lines (consecutive GPWS callouts)

  function pump() {
    if (!available || !enabled || current) return;
    const t = now();
    // a higher-priority item may pre-empt the rest of an exchange: the exchange then goes back to
    // the queue (and only there — it must not stay pending as well, or its next line would be
    // spoken twice and the item run past its last line)
    if (pending && (pending.index >= pending.lines.length || queue.some((q) => q.priority > pending.priority))) {
      if (pending.index < pending.lines.length) queue.push(pending);
      pending = null;
    }
    let qi = -1;
    if (!pending) {
      qi = nextIndex(t);
      if (qi < 0) return;
    }
    const next = pending ?? queue[qi];
    const nextLine = next.lines[next.index];
    // the radio gap spaces radio transmissions only: a GPWS aural never waits for radio traffic
    // (its low callouts are ~0.4 s apart — a radio gap would delay or scramble them)
    if (t < (roleOf(nextLine).radio ? gapUntil : auralUntil)) return;
    if (pending) pending = null;
    else queue.splice(qi, 1);
    const item = next;
    const line = item.lines[item.index++];
    const roleName = roleNameOf(line);
    const role = ROLES[roleName];
    const u = new Utterance(line.text);
    u.lang = 'en-US';
    const v = voiceFor(roleName, line.voiceKey);
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    }
    u.rate = role.rate;
    u.pitch = roleName === 'pilot' ? 0.82 + 0.4 * hash01(line.voiceKey ?? '') : role.pitch;
    u.volume = speechVolume(role.volume, volume);
    const my = ++token;
    const est = estimateDuration(line.text, role.rate);
    current = { item, line, started: t, token: my, est, keyed: false };
    if (role.radio) {
      onRadio(true, roleName);
      current.keyed = true;
    }
    const done = () => {
      if (!current || current.token !== my) return;
      const c = current;
      current = null;
      if (c.keyed) onRadio(false, roleName);
      spoken++;
      const more = c.item.index < c.item.lines.length;
      const end = now();
      // radio gap: readbacks follow quickly, a new exchange waits a little longer, and the radio
      // gives a warning a moment of its own before it carries on
      if (role.radio) gapUntil = end + (more ? 0.45 + random() * 0.4 : 1.2);
      else gapUntil = Math.max(gapUntil, end + 0.6);
      auralUntil = end + 0.05;
      if (more) pending = c.item;
    };
    u.onend = done;
    u.onerror = done;
    onSpeak({ text: line.text, role: roleName, kind: item.kind });
    try {
      synth.speak(u);
      // Chrome occasionally leaves the engine paused after a tab switch
      if (synth.paused) synth.resume();
    } catch {
      done();
    }
  }

  /** Call every frame: watchdog (lost onend events), gaps, queue. */
  function update() {
    if (!available) return;
    const t = now();
    if (current && t - current.started > current.est * 1.8 + 4) {
      // the browser never reported the end: recover
      const c = current;
      current = null;
      token++;
      try {
        synth.cancel();
      } catch {
        /* ignore */
      }
      if (c.keyed) onRadio(false, c.line.role);
      gapUntil = t + 0.3;
      auralUntil = t + 0.05;
      // the rest of the exchange (the readback) still follows, unless something newer pre-empts it
      if (c.item.index < c.item.lines.length && t - c.item.at < c.item.maxAge + 10) pending = c.item;
    }
    pump();
  }

  return {
    available,
    enqueue,
    update,
    /** Single line convenience. */
    say(text, { role = 'tower', priority = 10, interrupt = false, maxAge, voiceKey } = {}) {
      return enqueue({ lines: [{ role, text, voiceKey: voiceKey ?? role }], priority, interrupt, maxAge, kind: role });
    },
    /** Cancels everything (pause, crash, aircraft change, callouts disabled). */
    cancelAll() {
      queue.length = 0;
      pending = null;
      stopCurrent(true);
    },
    /** Drops queued (not current) items below a priority. */
    dropBelow(priority) {
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].priority < priority) queue.splice(i, 1);
      if (pending && pending.priority < priority) pending = null;
    },
    setVolume(v) {
      volume = Number.isFinite(v) ? v : volume;
    },
    setEnabled(on) {
      enabled = !!on;
      if (!enabled) this.cancelAll();
    },
    get speaking() {
      return !!current;
    },
    get busy() {
      return !!current || !!pending || queue.length > 0;
    },
    stats() {
      return { available, voices: voices.length, queue: queue.length, speaking: !!current, spoken, dropped, current: current?.line.text ?? null };
    },
  };
}
