// UI / mission sounds (UI agent → ctx.audio.play(name)). Soft synthesized bells on their own mixer
// bus: not muffled in the cockpit, not distance-attenuated, still under the master volume, and
// audible while the sim is paused (a mission result screen may pause it). Low level by design.
//   ring            short two-note chime (root + fifth); consecutive rings within a few seconds
//                   climb a major-pentatonic scale, so a ring course "plays a tune"
//   missionComplete rising major arpeggio (C–E–G–C) over a warm sustained fifth
//   missionFail     gentle descending minor figure (G–E♭–C), muted timbre

const semis = (n) => 2 ** (n / 12);

/** Major pentatonic over two octaves (semitones above the base note). */
export const RING_STEPS = [0, 2, 4, 7, 9, 12, 14, 16];
/** A pause longer than this (s) starts the scale again. */
export const RING_RESET_S = 8;
const RING_BASE_HZ = 659.25; // E5

/** Pure: pentatonic step for a ring passed at time t (s), given the previous ring (or null). */
export function nextRingStep(prev, t) {
  if (!prev || t - prev.t > RING_RESET_S || t < prev.t) return { step: 0, t };
  return { step: Math.min(prev.step + 1, RING_STEPS.length - 1), t };
}

/** Frequency of a ring chime's first note for a step. */
export const ringHz = (step) => RING_BASE_HZ * semis(RING_STEPS[Math.max(0, Math.min(step, RING_STEPS.length - 1))]);

const TIMBRES = {
  // [frequency multiple, relative amplitude, relative decay] — 4.2 is a slightly inharmonic
  // partial that makes it read as a bell rather than an organ
  bell: [
    [1, 1, 1],
    [2, 0.18, 0.55],
    [3, 0.07, 0.35],
    [4.2, 0.035, 0.25],
  ],
  soft: [
    [1, 1, 1],
    [2, 0.1, 0.6],
    [3, 0.03, 0.4],
  ],
};

/** One bell note; returns the time its last partial stops. */
function bell(ac, dest, t, f, { peak = 0.2, decay = 0.6, attack = 0.005, timbre = 'bell' } = {}) {
  let end = t;
  for (const [mul, amp, dmul] of TIMBRES[timbre]) {
    const fq = f * mul;
    if (fq > ac.sampleRate * 0.45) continue;
    const o = ac.createOscillator();
    o.frequency.value = fq;
    const g = ac.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak * amp, t + attack);
    const d = decay * dmul;
    g.gain.setTargetAtTime(0, t + attack, d / 4); // ≈ −76 dB by the time the oscillator stops
    o.connect(g).connect(dest);
    const stop = t + attack + d * 2.2;
    o.start(t);
    o.stop(stop);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
    end = Math.max(end, stop);
  }
  return end;
}

/** Soft sustained chord (triangle waves) that swells in and fades. */
function pad(ac, dest, t, freqs, { peak = 0.05, dur = 1.2 } = {}) {
  const g = ac.createGain();
  g.gain.value = 0;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.15);
  g.gain.setTargetAtTime(0, t + 0.3, dur / 4);
  g.connect(dest);
  const stop = t + 0.3 + dur * 2.2;
  const oscs = freqs.map((f) => {
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    o.connect(g);
    o.start(t);
    o.stop(stop);
    return o;
  });
  oscs[0].onended = () => {
    for (const o of oscs) o.disconnect();
    g.disconnect();
  };
  return stop;
}

/** Ring chime at pentatonic `step`. Returns the end time (context seconds). */
export function playRing(ac, dest, t, { step = 0, level = 1 } = {}) {
  const f = ringHz(step);
  const a = bell(ac, dest, t, f, { peak: 0.2 * level, decay: 0.55 });
  const b = bell(ac, dest, t + 0.075, f * 1.5, { peak: 0.15 * level, decay: 0.7 });
  return Math.max(a, b);
}

/** Mission complete sting. Returns the end time. */
export function playMissionComplete(ac, dest, t, { level = 1 } = {}) {
  let end = t;
  for (const [dt, f, d] of [
    [0, 523.25, 0.5],
    [0.1, 659.25, 0.5],
    [0.2, 783.99, 0.55],
    [0.32, 1046.5, 1.4],
  ]) {
    end = Math.max(end, bell(ac, dest, t + dt, f, { peak: 0.16 * level, decay: d }));
  }
  return Math.max(end, pad(ac, dest, t + 0.32, [523.25, 783.99], { peak: 0.045 * level, dur: 1.3 }));
}

/** Mission failed sting (gentle, not a buzzer). Returns the end time. */
export function playMissionFail(ac, dest, t, { level = 1 } = {}) {
  let end = t;
  for (const [dt, f, d] of [
    [0, 392.0, 0.45],
    [0.2, 311.13, 0.45],
    [0.42, 261.63, 1.1],
  ]) {
    end = Math.max(end, bell(ac, dest, t + dt, f, { peak: 0.17 * level, decay: d, attack: 0.012, timbre: 'soft' }));
  }
  return end;
}

/** Names handled here (ctx.audio.play). */
export const UI_SOUNDS = Object.freeze(['ring', 'missionComplete', 'missionFail']);
