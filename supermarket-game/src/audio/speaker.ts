/**
 * Music from files, streamed by audio elements. In the shop it comes from a small radio: no bass, no brilliance, a
 * little hoarse, and from its place on the counter. On the title page it has the full range.
 */
import { glide, type Mixer } from './mixer';
import type { Heard } from './space';

export interface PlaySong {
  /** Seconds in which the last song goes and this one comes. */
  fade?: number;
  /** Seconds from its beginning. */
  from?: number;
  /** Its last note has faded. Not called if another song took its place. */
  onEnd?: () => void;
}

export interface Speaker {
  /** `url` relative to the page. Resolves to false if the browser does not let it play. */
  play(url: string, options?: PlaySong): Promise<boolean>;
  stop(fade?: number): void;
  /** true: the little radio. false: straight into the ears. */
  radio(on: boolean): void;
  /** Where the radio stands, as the ear hears it. */
  hear(heard: Heard): void;
  /** Seconds into the song, or null if none is playing. */
  readonly time: number | null;
}

interface Deck {
  element: HTMLAudioElement;
  volume: GainNode;
  end: (() => void) | null;
}

export function createSpeaker({ context, buses, rooms }: Mixer): Speaker {
  if (!(context instanceof AudioContext)) throw new TypeError('Music needs a live context');
  const live = context;
  const input = new GainNode(live);
  const plain = new GainNode(live, { gain: 0 });
  input.connect(plain).connect(buses.music);

  // A paper cone in a wooden box: one resonance, one bright spot, nothing at the ends.
  const mono = new GainNode(live, { channelCount: 1, channelCountMode: 'explicit' });
  const filters = [
    new BiquadFilterNode(live, { type: 'highpass', frequency: 210, Q: 0.9 }),
    new BiquadFilterNode(live, { type: 'peaking', frequency: 420, Q: 1.1, gain: 3 }),
    new BiquadFilterNode(live, { type: 'peaking', frequency: 2100, Q: 0.9, gain: 4 }),
    new BiquadFilterNode(live, { type: 'lowpass', frequency: 4600, Q: 0.8 }),
  ];
  const warm = new WaveShaperNode(live, { curve: hoarse(), oversample: '2x' });
  // What the filters take away in loudness, so that a song is as loud on the counter as in its file.
  const radio = new GainNode(live, { gain: 1.3 });
  const muffle = new BiquadFilterNode(live, { type: 'lowpass', frequency: 20000, Q: 0.3 });
  const place = new GainNode(live);
  const pan = new StereoPannerNode(live);
  const send = new GainNode(live, { gain: 0.15 });
  let last: AudioNode = input.connect(mono);
  for (const filter of filters) last = last.connect(filter);
  last.connect(warm).connect(radio).connect(muffle);
  muffle.connect(place).connect(pan).connect(buses.music);
  muffle.connect(send);
  send.connect(rooms.inside.input);

  const decks: Deck[] = [];
  let playing: Deck | null = null;

  function freeDeck(): Deck {
    const free = decks.find((deck) => deck !== playing && deck.element.paused);
    if (free) return free;
    const element = new Audio();
    element.preload = 'auto';
    const volume = new GainNode(live, { gain: 0 });
    new MediaElementAudioSourceNode(live, { mediaElement: element }).connect(volume).connect(input);
    const deck: Deck = { element, volume, end: null };
    element.addEventListener('ended', () => {
      if (playing !== deck) return;
      playing = null;
      deck.end?.();
    });
    decks.push(deck);
    return deck;
  }

  function leave(deck: Deck, fade: number): void {
    glide(deck.volume.gain, 0, live, fade / 4);
    setTimeout(() => {
      if (playing !== deck) deck.element.pause();
    }, fade * 1200);
  }

  return {
    async play(url, { fade = 1.5, from = 0, onEnd } = {}) {
      const before = playing;
      const deck = freeDeck();
      playing = deck;
      deck.end = onEnd ?? null;
      if (before) leave(before, fade);
      try {
        deck.element.src = url;
        if (from > 0) deck.element.currentTime = from;
        await deck.element.play();
      } catch {
        if (playing === deck) playing = null;
        return false;
      }
      glide(deck.volume.gain, 1, live, before ? fade / 4 : 0.02);
      return true;
    },
    stop(fade = 1.5) {
      const before = playing;
      playing = null;
      if (before) leave(before, fade);
    },
    radio(on) {
      glide(plain.gain, on ? 0 : 1, live, 0.15);
      glide(radio.gain, on ? 1.3 : 0, live, 0.15);
    },
    hear(heard) {
      glide(place.gain, heard.gain, live);
      glide(send.gain, heard.gain * heard.wet, live);
      glide(pan.pan, heard.pan, live);
      glide(muffle.frequency, Math.min(20000, heard.cutoff), live);
    },
    get time() {
      return playing && !playing.element.paused ? playing.element.currentTime : null;
    },
  };
}

/** Peaks are pressed a little, and not the same on both sides: that gives the even harmonics of an old valve. */
function hoarse(): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: 2049 }, (_, i) => {
    const x = i / 1024 - 1;
    return (Math.tanh(1.7 * x + 0.12) - Math.tanh(0.12)) / 1.7;
  });
}
