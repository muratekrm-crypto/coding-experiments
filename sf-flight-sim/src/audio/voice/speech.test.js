import { describe, it, expect } from 'vitest';
import { SpeechQueue, rankVoices, guessGender, estimateDuration } from './speech.js';

/** Minimal fake speechSynthesis: records utterances; the test ends them explicitly. */
function fakeSynth(voices = [{ name: 'Alex', lang: 'en-US', localService: true }, { name: 'Samantha', lang: 'en-US', localService: true }]) {
  const synth = {
    spoken: [],
    speaking: null,
    cancelled: 0,
    getVoices: () => voices,
    speak(u) {
      this.spoken.push(u);
      this.speaking = u;
      u.onstart?.();
    },
    cancel() {
      this.cancelled++;
      const u = this.speaking;
      this.speaking = null;
      u?.onerror?.({ error: 'interrupted' });
    },
    end() {
      const u = this.speaking;
      this.speaking = null;
      u?.onend?.();
    },
    addEventListener() {},
  };
  return synth;
}
class FakeUtterance {
  constructor(text) {
    this.text = text;
  }
}

function setup(voices) {
  const synth = fakeSynth(voices);
  let now = 10;
  const events = [];
  const q = new SpeechQueue({
    synth,
    Utterance: FakeUtterance,
    now: () => now,
    onStart: (it) => events.push(['start', it.text]),
    onEnd: (it, interrupted) => events.push(['end', it.text, interrupted]),
  });
  return { q, synth, events, tick: (dt = 0.1) => ((now += dt), q.update(now)), time: () => now };
}

describe('speech queue', () => {
  it('speaks in priority order with gaps and staleness limits', () => {
    const { q, synth, tick } = setup();
    q.say({ text: 'chatter', role: 'tower', priority: 0, maxDelay: 5 });
    q.say({ text: 'readback', role: 'pilot', priority: 0, gap: 0.8, maxDelay: 8 });
    expect(synth.spoken.map((u) => u.text)).toEqual(['chatter']);
    synth.end();
    tick(0.3);
    expect(synth.spoken.length).toBe(1); // gap not over yet
    tick(0.6);
    expect(synth.spoken.map((u) => u.text)).toEqual(['chatter', 'readback']);
    synth.end();
    q.say({ text: 'stale', priority: 0, maxDelay: 0.5 });
    q.say({ text: 'blocker', priority: 1 }); // queued behind? no: stale is speaking already
    synth.end();
    tick(1);
    expect(synth.spoken.at(-1).text).toBe('blocker');
  });

  it('warnings interrupt lower priorities; interrupted player clearances are repeated once', () => {
    const { q, synth, events, tick } = setup();
    q.say({ text: 'cleared to land', role: 'tower', priority: 1, radio: true, retry: true });
    q.say({ text: 'chatter', role: 'approach', priority: 0 });
    q.say({ text: 'one thousand', role: 'gpws', priority: 2, interrupt: true });
    expect(synth.cancelled).toBe(1);
    expect(events).toContainEqual(['end', 'cleared to land', true]);
    tick(0.1);
    expect(synth.spoken.at(-1).text).toBe('one thousand');
    synth.end();
    tick(0.5);
    expect(synth.spoken.at(-1).text).toBe('cleared to land'); // repeated
    synth.end();
    tick(1);
    expect(synth.spoken.map((u) => u.text)).not.toContain('chatter'); // dropped by the interruption
  });

  it('newer altitude callouts supersede older ones', () => {
    const { q, synth, tick } = setup();
    q.say({ text: 'fifty', role: 'gpws', priority: 2, interrupt: true, supersede: true, maxDelay: 0.6 });
    q.say({ text: 'forty', role: 'gpws', priority: 2, interrupt: true, supersede: true, maxDelay: 0.6 });
    tick(0.1);
    expect(synth.spoken.map((u) => u.text)).toEqual(['fifty', 'forty']);
    // a lower-priority line does not interrupt
    q.say({ text: 'tower', role: 'tower', priority: 1, interrupt: true });
    expect(synth.spoken.at(-1).text).toBe('forty');
  });

  it('watchdog recovers when onend never fires; volume and styles apply', () => {
    const { q, synth, tick } = setup();
    q.volume = 0.5;
    q.say({ text: 'pull up', role: 'gpws', priority: 5 });
    const u = synth.spoken[0];
    expect(u.volume).toBeCloseTo(0.95 * 0.5); // GPWS stays loud; ATC is quieter
    expect(u.pitch).toBeLessThan(1);
    expect(u.lang).toMatch(/^en/);
    synth.speaking = null; // engine lost the utterance silently
    q.say({ text: 'next', priority: 0 });
    for (let i = 0; i < 50; i++) tick(0.1);
    expect(synth.spoken.at(-1).text).toBe('next');
  });

  it('is a safe no-op without speech support or voices, and when disabled', () => {
    const none = new SpeechQueue({ synth: null, Utterance: null });
    expect(none.supported).toBe(false);
    expect(none.say({ text: 'hello' })).toBe(false);
    none.update();
    none.cancel();
    let t = 0;
    const mute = new SpeechQueue({ synth: fakeSynth([]), Utterance: FakeUtterance, now: () => t });
    expect(mute.available).toBe(true); // grace period while voices load
    t = 5;
    expect(mute.available).toBe(false);
    const { q } = setup();
    q.enabled = false;
    expect(q.say({ text: 'x' })).toBe(false);
  });

  it('voice ranking and gender guess', () => {
    const ranked = rankVoices([
      { name: 'Google UK English Male', lang: 'en-GB', localService: false },
      { name: 'Thomas', lang: 'fr-FR', localService: true },
      { name: 'Samantha', lang: 'en-US', localService: true },
      { name: 'Google US English', lang: 'en-US', localService: false },
    ]);
    expect(ranked.map((v) => v.name)).toEqual(['Samantha', 'Google US English', 'Google UK English Male']);
    expect(guessGender('Microsoft David Desktop')).toBe('male');
    expect(guessGender('Google UK English Female')).toBe('female');
    expect(guessGender('Microsoft Zira')).toBe('female');
    expect(estimateDuration('one two three four', 1)).toBeGreaterThan(1);
  });
});
