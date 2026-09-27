// speechSynthesis wrapper: a small priority queue with interruption, staleness limits, gaps
// between radio transmissions, a watchdog for engines that never fire `onend`, and per-role
// voice/pitch/rate styles. Feature-detected and failure-tolerant: without speech support every
// call is a cheap no-op. `synth`/`Utterance`/`now` are injectable for unit tests.

/** Voice styles per speaking role. prefer: guessed voice gender to favour. */
export const ROLE_STYLES = {
  gpws: { rate: 1.05, pitch: 0.75, volume: 0.95, prefer: 'male', slot: 0 },
  betty: { rate: 1.1, pitch: 1.15, volume: 0.95, prefer: 'female', slot: 0 },
  tower: { rate: 1.12, pitch: 1.0, volume: 0.55, prefer: 'female', slot: 1 },
  ground: { rate: 1.1, pitch: 1.05, volume: 0.55, prefer: 'male', slot: 2 },
  approach: { rate: 1.15, pitch: 0.92, volume: 0.55, prefer: 'male', slot: 3 },
  departure: { rate: 1.15, pitch: 0.98, volume: 0.55, prefer: 'male', slot: 1 },
  pilot: { rate: 1.18, pitch: 1.0, volume: 0.45, prefer: null, slot: -1 },
};

const FEMALE = /female|woman|zira|samantha|victoria|karen|moira|tessa|susan|hazel|serena|allison|ava|kate|fiona|veena|joanna|salli|kimberly|libby|sonia|jenny|aria|emma|michelle/i;
const MALE = /\bmale\b|david|mark|alex|daniel|fred|tom\b|james|george|oliver|rishi|aaron|arthur|guy|ryan|eric|christopher|brian|roger|steffan|thomas/i;

export function guessGender(name = '') {
  if (/female/i.test(name)) return 'female';
  if (MALE.test(name)) return 'male';
  if (FEMALE.test(name)) return 'female';
  return null;
}

/** English voices, best first (en-US, then other English; local voices before network ones). */
export function rankVoices(voices) {
  const en = (voices ?? []).filter((v) => /^en([-_]|$)/i.test(v?.lang ?? ''));
  const score = (v) => (/^en[-_]US/i.test(v.lang) ? 0 : /^en[-_]GB/i.test(v.lang) ? 1 : 2) + (v.localService ? 0 : 0.5);
  return en.sort((a, b) => score(a) - score(b));
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Rough spoken duration (s) for the watchdog. */
export function estimateDuration(text, rate = 1) {
  const words = String(text).split(/\s+/).filter(Boolean).length;
  return (0.36 * words) / Math.max(0.5, rate) + 0.4;
}

export class SpeechQueue {
  /**
   * @param {{synth?:object|null, Utterance?:Function|null, now?:()=>number,
   *          onStart?:(item)=>void, onEnd?:(item, interrupted:boolean)=>void}} [opts]
   */
  constructor({ synth, Utterance, now, onStart, onEnd } = {}) {
    this.synth = synth !== undefined ? synth : (globalThis.speechSynthesis ?? null);
    this.Utterance = Utterance !== undefined ? Utterance : (globalThis.SpeechSynthesisUtterance ?? null);
    this.now = now ?? (() => performance.now() / 1000);
    this.onStart = onStart ?? null;
    this.onEnd = onEnd ?? null;
    this.supported = !!(this.synth && this.Utterance && typeof this.synth.speak === 'function');
    this.enabled = true;
    this.volume = 1;
    this.queue = [];
    this.current = null;
    this.cooldownUntil = 0;
    this.voices = [];
    this.voiceCount = 0;
    this.createdAt = this.now();
    if (this.supported) {
      this._loadVoices();
      const reload = () => this._loadVoices();
      try {
        if (typeof this.synth.addEventListener === 'function') this.synth.addEventListener('voiceschanged', reload);
        else this.synth.onvoiceschanged = reload;
      } catch {
        /* ignore */
      }
    }
  }

  /**
   * Usable right now: supported, enabled, and (after a grace period) at least one voice exists —
   * some platforms expose speechSynthesis with no voices at all and never speak.
   */
  get available() {
    if (!this.supported || !this.enabled) return false;
    return this.voiceCount > 0 || this.now() - this.createdAt < 3;
  }

  /** Something is being said or waiting. */
  get busy() {
    return !!this.current || this.queue.length > 0;
  }

  /** Call inside a user gesture: some browsers only allow speech after one. */
  unlock() {
    if (!this.supported) return;
    try {
      const u = new this.Utterance(' ');
      u.volume = 0;
      this.synth.speak(u);
    } catch {
      /* ignore */
    }
    this._loadVoices();
  }

  _loadVoices() {
    try {
      const all = this.synth.getVoices() ?? [];
      this.voiceCount = all.length;
      this.voices = rankVoices(all);
    } catch {
      this.voiceCount = 0;
      this.voices = [];
    }
  }

  /**
   * Queues a line. item: { text, role, priority=0, maxDelay=10 (s, dropped if not started by
   * then), gap=0 (s of silence before it), interrupt (may cut a lower-priority line),
   * supersede (may also cut an equal-priority line), radio, voiceKey, rate?, pitch?, volume? }
   */
  say(item) {
    if (!this.available || !item?.text) return false;
    const now = this.now();
    const it = { priority: 0, maxDelay: 10, gap: 0, interrupt: false, ...item, queuedAt: now };
    const cur = this.current?.item;
    if (cur && it.interrupt && (it.priority > cur.priority || (it.supersede && it.priority === cur.priority))) {
      this._cancelCurrent(now, 0.06);
      // Lines marked `retry` (the player's own clearances) are said again afterwards, once.
      if (cur.retry && !cur.retried) this.queue.push({ ...cur, retried: true, queuedAt: now, gap: 0.4 });
      // Drop chatter and older lines this one supersedes (e.g. "forty" when "thirty" is due).
      this.queue = this.queue.filter((q) => q.priority > 0 && !(it.supersede && q.priority === it.priority));
    }
    let i = this.queue.findIndex((q) => q.priority < it.priority);
    if (i < 0) i = this.queue.length;
    this.queue.splice(i, 0, it);
    if (this.queue.length > 8) this.queue.length = 8;
    this.update(now);
    return true;
  }

  /** Pump: watchdog, staleness, start the next line. Call every frame (cheap). */
  update(now = this.now()) {
    if (!this.supported) return;
    const cur = this.current;
    if (cur) {
      if (!cur.started && now - cur.startedAt > 0.35 && this.voiceCount > 0) this._markStarted(cur);
      if (now > cur.deadline) {
        this._cancelCurrent(now, 0.1);
      }
      return;
    }
    if (now < this.cooldownUntil || !this.enabled) return;
    while (this.queue.length) {
      const it = this.queue[0];
      if (now - it.queuedAt > it.maxDelay) {
        this.queue.shift();
        continue;
      }
      this.queue.shift();
      this._speak(it, now);
      return;
    }
  }

  /** Stops everything (pause, crash, reset, callouts disabled). */
  cancel() {
    this.queue.length = 0;
    if (this.current) this._cancelCurrent(this.now(), 0.06);
  }

  _voiceFor(it) {
    const vs = this.voices;
    if (!vs.length) return null;
    const style = ROLE_STYLES[it.role] ?? ROLE_STYLES.pilot;
    let pool = vs;
    if (style.prefer) {
      const p = vs.filter((v) => guessGender(v.name) === style.prefer);
      if (p.length) pool = p;
    }
    const idx = style.slot >= 0 ? style.slot : hash(String(it.voiceKey ?? it.text));
    return pool[idx % pool.length];
  }

  _speak(it, now) {
    let u;
    try {
      u = new this.Utterance(it.text);
    } catch {
      return;
    }
    const style = ROLE_STYLES[it.role] ?? ROLE_STYLES.pilot;
    const voice = this._voiceFor(it);
    u.lang = voice?.lang ?? 'en-US';
    if (voice) u.voice = voice;
    // Pilots: per-callsign pitch so different aircraft sound like different people.
    const jitter = style.slot < 0 ? ((hash(String(it.voiceKey ?? '')) % 1000) / 1000 - 0.5) * 0.3 : 0;
    u.rate = it.rate ?? style.rate;
    u.pitch = Math.max(0.1, Math.min(2, (it.pitch ?? style.pitch) + jitter));
    u.volume = Math.max(0, Math.min(1, (it.volume ?? style.volume) * this.volume));
    const cur = { item: it, utt: u, startedAt: now, started: false, deadline: now + estimateDuration(it.text, u.rate) + 2.5 };
    this.current = cur;
    u.onstart = () => this._markStarted(cur);
    u.onend = () => this._finish(cur, false);
    u.onerror = () => this._finish(cur, false);
    try {
      this.synth.speak(u);
    } catch {
      this._finish(cur, true);
    }
  }

  _markStarted(cur) {
    if (this.current !== cur || cur.started) return;
    cur.started = true;
    try {
      this.onStart?.(cur.item);
    } catch (e) {
      console.warn('[audio] speech onStart failed', e);
    }
  }

  _finish(cur, interrupted) {
    if (this.current !== cur) return;
    interrupted = interrupted || !!cur.cancelled;
    this.current = null;
    const next = this.queue[0];
    this.cooldownUntil = this.now() + Math.max(0.05, next?.gap ?? 0);
    if (cur.started) {
      try {
        this.onEnd?.(cur.item, interrupted);
      } catch (e) {
        console.warn('[audio] speech onEnd failed', e);
      }
    }
  }

  _cancelCurrent(now, cooldown) {
    const cur = this.current;
    if (cur) cur.cancelled = true; // some engines fire onerror/onend synchronously inside cancel()
    try {
      this.synth.cancel();
    } catch {
      /* ignore */
    }
    if (cur) this._finish(cur, true);
    // Chrome drops a speak() issued synchronously after cancel(): leave a short gap.
    this.cooldownUntil = Math.max(this.cooldownUntil, now + cooldown);
  }
}
