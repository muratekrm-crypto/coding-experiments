import { describe, it, expect } from 'vitest';
import { createSpeech, estimateDuration, hash01, ROLES, speechVolume } from './speech.js';

/** Fake speechSynthesis: utterances end when the test calls finish(). */
function fakeSynth() {
  const s = {
    spoken: [],
    current: null,
    cancelled: 0,
    paused: false,
    getVoices: () => [
      { name: 'Samantha', lang: 'en-US', localService: true },
      { name: 'Daniel', lang: 'en-GB', localService: true },
      { name: 'Amelie', lang: 'fr-FR', localService: true },
    ],
    addEventListener() {},
    speak(u) {
      s.spoken.push(u);
      s.current = u;
    },
    cancel() {
      s.cancelled++;
      s.current = null;
    },
    resume() {},
    finish() {
      const u = s.current;
      s.current = null;
      u?.onend?.();
    },
  };
  return s;
}
class U {
  constructor(text) {
    this.text = text;
  }
}

function setup() {
  let t = 0;
  const radio = [];
  const synth = fakeSynth();
  const sp = createSpeech({ synth, Utterance: U, now: () => t, onRadio: (on, role) => radio.push([on, role]) });
  return { sp, synth, radio, advance: (dt) => ((t += dt), sp.update()) };
}

describe('speech queue', () => {
  it('feature-detects: without speechSynthesis nothing happens and nothing throws', () => {
    const sp = createSpeech({ synth: null, Utterance: null });
    expect(sp.available).toBe(false);
    expect(() => sp.update()).not.toThrow();
    expect(sp.say('hello')).toBe(true); // queued but never spoken
    expect(sp.stats().available).toBe(false);
  });

  it('speaks an exchange in order with a short radio gap, squelch around each radio line', () => {
    const { sp, synth, radio, advance } = setup();
    sp.enqueue({ lines: [{ role: 'tower', text: 'Cleared to land.' }, { role: 'pilot', text: 'Cleared to land, Presidio two eighty-one.', voiceKey: 'player' }], priority: 10 });
    expect(synth.spoken.map((u) => u.text)).toEqual(['Cleared to land.']);
    expect(radio).toEqual([[true, 'tower']]);
    synth.finish();
    expect(radio).toEqual([[true, 'tower'], [false, 'tower']]);
    advance(0.2);
    expect(synth.spoken.length).toBe(1); // readback waits for the radio gap
    advance(1);
    expect(synth.spoken.length).toBe(2);
    expect(synth.spoken[1].text).toMatch(/Presidio/);
    expect(radio[2]).toEqual([true, 'pilot']);
  });

  it('only English voices are used; roles get distinct voices/pitches; volume follows the master', () => {
    const { sp, synth, advance } = setup();
    sp.setVolume(0.5);
    sp.say('Tower here.', { role: 'tower' });
    synth.finish();
    advance(2);
    sp.say('Pull up', { role: 'gpws', priority: 100 });
    const [tower, gpws] = synth.spoken;
    expect(tower.voice.lang).toMatch(/^en/);
    expect(gpws.voice.lang).toMatch(/^en/);
    // same perceptual curve as the WebAudio master (v²), normalised to the default volume 0.7
    expect(tower.volume).toBeCloseTo(ROLES.tower.volume * 0.875 * (0.5 * 0.5) / (0.7 * 0.7), 6);
    expect(gpws.pitch).not.toBe(tower.pitch);
    expect(tower.volume).toBeLessThan(gpws.volume); // ATC is tasteful and low-key
  });

  it('GPWS interrupts ATC; stale callouts are dropped; newer callouts replace queued ones', () => {
    const { sp, synth, advance } = setup();
    sp.enqueue({ lines: [{ role: 'tower', text: 'A long ATC transmission.' }], priority: 10 });
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Fifty' }], priority: 30, interrupt: true });
    expect(synth.cancelled).toBe(1);
    expect(synth.spoken.at(-1).text).toBe('Fifty');
    // while "Fifty" plays, two more callouts queue: only the latest survives
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Forty' }], priority: 30 });
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Thirty' }], priority: 30 });
    synth.finish();
    advance(0.1);
    expect(synth.spoken.map((u) => u.text)).toEqual(['A long ATC transmission.', 'Fifty', 'Thirty']);
    // a callout that waited too long is dropped
    sp.enqueue({ lines: [{ role: 'tower', text: 'Blocking line.' }], priority: 40 });
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Ten' }], priority: 30 });
    advance(5);
    synth.finish();
    advance(2);
    expect(synth.spoken.map((u) => u.text)).not.toContain('Ten');
    expect(sp.stats().dropped).toBeGreaterThan(0);
  });

  it('a later callout never evicts a queued warning', () => {
    const { sp, synth, advance } = setup();
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Sink rate. Sink rate.' }], priority: 80, interrupt: true });
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Pull up' }], priority: 100, interrupt: false }); // queued behind
    synth.current = null; // keep "Sink rate" logically current (no finish yet)
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Fifty' }], priority: 30, interrupt: true });
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Forty' }], priority: 30, interrupt: true });
    expect(sp.stats().queue).toBe(2); // "Pull up" + the latest callout
    synth.current = synth.spoken.at(-1);
    synth.finish();
    advance(0.1);
    expect(synth.spoken.at(-1).text).toBe('Pull up');
    synth.finish();
    advance(0.1);
    expect(synth.spoken.at(-1).text).toBe('Forty');
  });

  it('recovers when the browser never fires onend (watchdog)', () => {
    const { sp, synth, radio, advance } = setup();
    sp.say('Stuck transmission.', { role: 'approach' });
    expect(sp.speaking).toBe(true);
    advance(estimateDuration('Stuck transmission.', 1) * 2 + 5);
    expect(sp.speaking).toBe(false);
    expect(radio.at(-1)).toEqual([false, 'approach']); // squelch closed anyway
    sp.say('Next one.', { role: 'tower' });
    advance(1);
    expect(synth.spoken.at(-1).text).toBe('Next one.');
  });

  it('a warning in the radio gap of an exchange: warning first, readback once, never a throw', () => {
    const { sp, synth, advance } = setup();
    sp.enqueue({ lines: [{ role: 'approach', text: 'Radar contact, climb and maintain three thousand.' }, { role: 'pilot', text: 'Climb and maintain three thousand.' }], priority: 10 });
    synth.finish(); // controller line done → the readback waits for the radio gap
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Sink rate. Sink rate.' }], priority: 80, interrupt: true });
    advance(1); // gap over: the warning pre-empts the readback
    expect(synth.spoken.at(-1).text).toBe('Sink rate. Sink rate.');
    synth.finish();
    for (let i = 0; i < 6; i++) {
      expect(() => advance(1)).not.toThrow();
      synth.finish();
    }
    const texts = synth.spoken.map((u) => u.text);
    expect(texts.filter((x) => x === 'Climb and maintain three thousand.').length).toBe(1);
    expect(texts.indexOf('Climb and maintain three thousand.')).toBeGreaterThan(texts.indexOf('Sink rate. Sink rate.'));
    expect(sp.busy).toBe(false);
  });

  it('GPWS never waits for the radio gap (a warning right after ATC, callouts inside an exchange)', () => {
    const { sp, synth, advance } = setup();
    // a one-line ATC transmission ends; 0.1 s later the EGPWS says "Pull up"
    sp.enqueue({ lines: [{ role: 'approach', text: 'Traffic, two o clock, three miles.' }], priority: 8 });
    synth.finish();
    advance(0.1);
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Pull up' }], priority: 100, interrupt: true });
    expect(synth.spoken.at(-1).text).toBe('Pull up'); // at once, not 1.1 s later
    synth.finish();
    // an exchange: controller line done, the readback waits for its radio gap — callouts don't
    sp.enqueue({ lines: [{ role: 'tower', text: 'Cleared to land.' }, { role: 'pilot', text: 'Cleared to land, readback.' }], priority: 12 });
    advance(1.3); // radio gap after the warning is over: the controller line goes out
    expect(synth.spoken.at(-1).text).toBe('Cleared to land.');
    synth.finish();
    advance(0.1);
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Fifty' }], priority: 30, interrupt: true });
    expect(synth.spoken.at(-1).text).toBe('Fifty');
    synth.finish();
    advance(0.4);
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Forty' }], priority: 30, interrupt: true });
    expect(synth.spoken.at(-1).text).toBe('Forty'); // 0.4 s after "Fifty", on time
    synth.finish();
    // the readback follows once the radio has given the warning a moment (≥ 0.6 s), exactly once
    advance(0.3);
    expect(synth.spoken.at(-1).text).toBe('Forty');
    advance(0.5);
    expect(synth.spoken.at(-1).text).toBe('Cleared to land, readback.');
    synth.finish();
    advance(2);
    expect(synth.spoken.filter((u) => u.text === 'Cleared to land, readback.').length).toBe(1);
    expect(sp.busy).toBe(false);
  });

  it('consecutive GPWS callouts keep a tiny spacing only', () => {
    const { sp, synth, advance } = setup();
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Thirty' }], priority: 30, interrupt: true });
    sp.enqueue({ lines: [{ role: 'gpws', text: 'Twenty' }], priority: 30, interrupt: true }); // queued
    synth.finish();
    advance(0.02);
    expect(synth.spoken.at(-1).text).toBe('Thirty');
    advance(0.04);
    expect(synth.spoken.at(-1).text).toBe('Twenty');
  });

  it('a lost onend does not drop the readback of an exchange', () => {
    const { sp, synth, advance } = setup();
    sp.enqueue({ lines: [{ role: 'tower', text: 'Cleared for takeoff.' }, { role: 'pilot', text: 'Cleared for takeoff, readback.' }], priority: 12 });
    expect(synth.spoken.at(-1).text).toBe('Cleared for takeoff.');
    advance(estimateDuration('Cleared for takeoff.', 1) * 2 + 5); // the browser never fires onend
    advance(1.5);
    expect(synth.spoken.at(-1).text).toBe('Cleared for takeoff, readback.');
  });

  it('cancelAll / disable stops everything (pause, crash, callouts off)', () => {
    const { sp, synth } = setup();
    sp.say('One.', { role: 'tower' });
    sp.say('Two.', { role: 'tower' });
    sp.cancelAll();
    expect(sp.busy).toBe(false);
    expect(synth.cancelled).toBeGreaterThan(0);
    sp.setEnabled(false);
    expect(sp.say('Three.')).toBe(false);
  });

  it('helpers', () => {
    expect(estimateDuration('one two three four', 1)).toBeGreaterThan(estimateDuration('one', 1));
    expect(estimateDuration('one two three', 2)).toBeLessThan(estimateDuration('one two three', 1));
    expect(hash01('GGA417')).toBe(hash01('GGA417'));
    expect(hash01('GGA417')).not.toBe(hash01('PCR12'));
    expect(hash01('x')).toBeGreaterThanOrEqual(0);
  });
});

describe('speech volume curve', () => {
  it('drops by exactly as many dB as the WebAudio master (v²) when the volume is lowered', () => {
    const db = (x) => 20 * Math.log10(x);
    for (const v of [0.2, 0.4, 0.5, 1]) {
      const masterDrop = db((v * v) / (0.7 * 0.7));
      const speechDrop = db(speechVolume(ROLES.tower.volume, v) / speechVolume(ROLES.tower.volume, 0.7));
      expect(speechDrop).toBeCloseTo(masterDrop, 6);
    }
    expect(speechVolume(ROLES.tower.volume, 0.7)).toBeCloseTo(ROLES.tower.volume * 0.875, 6);
    expect(speechVolume(ROLES.gpws.volume, 1)).toBe(1); // clamped
    expect(speechVolume(ROLES.tower.volume, 0)).toBe(0);
  });
});
