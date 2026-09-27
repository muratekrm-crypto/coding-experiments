// Radio effects around ATC transmissions: squelch-open click, band-limited static bed while the
// transmission lasts and the classic squelch "kshh" tail when it ends. (speechSynthesis output
// cannot be routed through WebAudio, so the voice itself stays clean; this sells the radio.)
import { VoiceBase, Param } from '../nodes.js';

export function createRadioVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;

  const white = v.noise(B.white, { offset: 0.91 });
  const hp = v.filter('highpass', 380, 0.7);
  const lp = v.filter('lowpass', 3000, 0.7);
  const am = v.gain(0.75);
  const flutterSrc = v.noise(B.wander, { rate: 4, offset: 0.05 });
  const flutter = v.gain(0.25);
  flutterSrc.connect(flutter).connect(am.gain);
  const bed = v.gain(0);
  white.connect(hp).connect(lp).connect(am).connect(bed).connect(v.extOut);
  const P = { bed: new Param(bed.gain, { tau: 0.015 }) };
  let open = false;

  /** Squelch opens: click + static bed. level ≈ 0..1 (radio volume). */
  v.open = (t, level = 1) => {
    if (open) return;
    open = true;
    playBurst(t, 0.05, 0.5 * level, 2200);
    playClick(t, 0.35 * level);
    P.bed.set(0.05 * level, t + 0.01, false, 0.012);
  };

  /** Squelch closes: static stops and the tail burst plays. */
  v.close = (t, level = 1) => {
    if (!open) return;
    open = false;
    P.bed.set(0, t, false, 0.02);
    playBurst(t + 0.01, 0.16, 0.4 * level, 1700);
  };

  v.isOpen = () => open;

  function playClick(t, level) {
    const s = ac.createBufferSource();
    s.buffer = B.click;
    const g = ac.createGain();
    g.gain.value = level;
    s.connect(g).connect(v.extOut);
    s.onended = () => g.disconnect();
    s.start(t);
  }

  function playBurst(t, dur, level, centre) {
    const s = ac.createBufferSource();
    s.buffer = B.white;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = centre;
    f.Q.value = 0.6;
    const g = ac.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.004);
    g.gain.setTargetAtTime(0, t + dur * 0.35, dur / 4);
    s.connect(f).connect(g).connect(v.extOut);
    s.onended = () => {
      f.disconnect();
      g.disconnect();
    };
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur * 2.5);
  }

  v.update = () => {};
  return v;
}
